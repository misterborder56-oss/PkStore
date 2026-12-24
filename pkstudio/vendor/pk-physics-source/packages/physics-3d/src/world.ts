import { FixedStepClock } from "@pk-physics/core";
import type { AdvanceResult } from "@pk-physics/core";
import { Aabb3, EPSILON, Quaternion, Vector3 } from "@pk-physics/math";
import { Body3D } from "./body.js";
import { collideBodies, collisionFilterAllows } from "./collision.js";
import type { ContactManifold3D } from "./collision.js";
import type { Constraint3D } from "./constraints.js";
import { overlapsSphere, raycastBody } from "./queries.js";
import type { Ray3D, RayHit3D } from "./queries.js";
import type { ForceField3D } from "./fields.js";
import { SpatialHash3D } from "./spatial-hash.js";

export interface World3DOptions {
  gravity?: Vector3;
  fixedDeltaSeconds?: number;
  maxSubSteps?: number;
  maxFrameDeltaSeconds?: number;
  solverIterations?: number;
  positionCorrectionPercent?: number;
  penetrationSlop?: number;
  spatialCellSize?: number;
  maxCcdSubSteps?: number;
}

export interface ContactEvent3D {
  phase: "begin" | "end";
  bodyA: Body3D;
  bodyB: Body3D;
  normal: Vector3;
  point: Vector3;
  penetration: number;
  isSensor: boolean;
}

export type ContactListener3D = (event: ContactEvent3D) => void;
export type ForceGenerator3D = (
  body: Body3D,
  world: World3D,
  deltaSeconds: number,
) => Vector3 | void;
export type BodyPredicate3D = (body: Body3D) => boolean;

export interface BodyState3D {
  bodyId: number;
  position: [number, number, number];
  orientation: [number, number, number, number];
  velocity: [number, number, number];
  angularVelocity: [number, number, number];
}

/** Body transforms and velocities for restoring state in the same world instance. */
export interface WorldState3D {
  schemaVersion: 1;
  bodies: BodyState3D[];
}

export class World3D {
  public readonly clock: FixedStepClock;
  public gravity: Vector3;
  public readonly solverIterations: number;
  public readonly positionCorrectionPercent: number;
  public readonly penetrationSlop: number;
  public readonly maxCcdSubSteps: number;
  public readonly spatialCellSize: number;

  private readonly bodyList: Body3D[] = [];
  private readonly constraints = new Set<Constraint3D>();
  private readonly forceGenerators = new Set<ForceGenerator3D>();
  private readonly beginListeners = new Set<ContactListener3D>();
  private readonly endListeners = new Set<ContactListener3D>();
  private readonly broadPhase: SpatialHash3D;
  private currentContacts = new Map<string, ContactManifold3D>();

  public constructor(options: World3DOptions = {}) {
    this.gravity = options.gravity ?? new Vector3(0, -9.81, 0);
    if (![this.gravity.x, this.gravity.y, this.gravity.z].every(Number.isFinite)) {
      throw new RangeError("World gravity must contain finite components.");
    }
    this.clock = new FixedStepClock(options);
    this.solverIterations = options.solverIterations ?? 8;
    this.positionCorrectionPercent = options.positionCorrectionPercent ?? 0.8;
    this.penetrationSlop = options.penetrationSlop ?? 0.005;
    this.maxCcdSubSteps = options.maxCcdSubSteps ?? 8;
    this.spatialCellSize = options.spatialCellSize ?? 4;
    this.broadPhase = new SpatialHash3D(this.spatialCellSize);

    if (!Number.isInteger(this.solverIterations) || this.solverIterations < 1) {
      throw new RangeError("solverIterations must be a positive integer.");
    }
    if (
      !Number.isFinite(this.positionCorrectionPercent) ||
      this.positionCorrectionPercent < 0 ||
      this.positionCorrectionPercent > 1
    ) {
      throw new RangeError("positionCorrectionPercent must be between zero and one.");
    }
    if (!Number.isFinite(this.penetrationSlop) || this.penetrationSlop < 0) {
      throw new RangeError("penetrationSlop must be finite and non-negative.");
    }
    if (!Number.isInteger(this.maxCcdSubSteps) || this.maxCcdSubSteps < 1) {
      throw new RangeError("maxCcdSubSteps must be a positive integer.");
    }
  }

  public get bodies(): readonly Body3D[] {
    return this.bodyList;
  }

  public get contactCount(): number {
    return this.currentContacts.size;
  }

  public captureState(): WorldState3D {
    return {
      schemaVersion: 1,
      bodies: this.bodyList.map((body) => ({
        bodyId: body.id,
        position: body.position.toArray(),
        orientation: [
          body.orientation.x,
          body.orientation.y,
          body.orientation.z,
          body.orientation.w,
        ],
        velocity: body.velocity.toArray(),
        angularVelocity: body.angularVelocity.toArray(),
      })),
    };
  }

  public restoreState(state: WorldState3D): void {
    if (state.schemaVersion !== 1 || !Array.isArray(state.bodies)) {
      throw new TypeError("Unsupported or malformed 3D world state.");
    }
    if (state.bodies.length !== this.bodyList.length) {
      throw new RangeError("World state body count does not match this world.");
    }
    const bodiesById = new Map(this.bodyList.map((body) => [body.id, body]));
    const seen = new Set<number>();
    for (const bodyState of state.bodies) {
      if (
        !Number.isInteger(bodyState.bodyId) ||
        !bodiesById.has(bodyState.bodyId) ||
        seen.has(bodyState.bodyId) ||
        bodyState.position.length !== 3 ||
        bodyState.orientation.length !== 4 ||
        bodyState.velocity.length !== 3 ||
        bodyState.angularVelocity.length !== 3 ||
        ![
          ...bodyState.position,
          ...bodyState.orientation,
          ...bodyState.velocity,
          ...bodyState.angularVelocity,
        ].every(Number.isFinite)
      ) {
        throw new TypeError("World state contains an invalid or unknown 3D body state.");
      }
      seen.add(bodyState.bodyId);
    }

    for (const bodyState of state.bodies) {
      const body = bodiesById.get(bodyState.bodyId);
      if (!body) throw new Error("Validated body disappeared during state restoration.");
      body.position = new Vector3(...bodyState.position);
      body.orientation = new Quaternion(...bodyState.orientation).normalized();
      body.velocity = new Vector3(...bodyState.velocity);
      body.angularVelocity = new Vector3(...bodyState.angularVelocity);
      body.rememberPreviousTransform();
      body.clearForces();
    }
    const endedContacts = [...this.currentContacts.values()];
    this.currentContacts.clear();
    for (const contact of endedContacts) this.emitContact(contact, "end");
  }

  public get constraintCount(): number {
    return this.constraints.size;
  }

  public get constraintsSnapshot(): readonly Constraint3D[] {
    return [...this.constraints];
  }

  public addBody(body: Body3D): Body3D {
    if (this.bodyList.includes(body)) throw new Error(`Body ${body.id} is already in this world.`);
    this.bodyList.push(body);
    return body;
  }

  public removeBody(body: Body3D): boolean {
    const index = this.bodyList.indexOf(body);
    if (index < 0) return false;
    this.bodyList.splice(index, 1);
    for (const constraint of this.constraints) {
      if (constraint.bodyA === body || constraint.bodyB === body)
        this.constraints.delete(constraint);
    }
    for (const [key, contact] of this.currentContacts) {
      if (contact.bodyA === body || contact.bodyB === body) {
        this.emitContact(contact, "end");
        this.currentContacts.delete(key);
      }
    }
    return true;
  }

  public clear(): void {
    for (const contact of this.currentContacts.values()) this.emitContact(contact, "end");
    this.currentContacts.clear();
    this.constraints.clear();
    this.bodyList.length = 0;
    this.broadPhase.clear();
  }

  public update(frameDeltaSeconds: number): AdvanceResult {
    return this.clock.advance(frameDeltaSeconds, (fixedDeltaSeconds) => {
      this.simulateFixedStep(fixedDeltaSeconds);
    });
  }

  public stepOnce(): void {
    this.clock.stepOnce((fixedDeltaSeconds) => this.simulateFixedStep(fixedDeltaSeconds));
  }

  public addForceGenerator(generator: ForceGenerator3D): () => void {
    this.forceGenerators.add(generator);
    return () => this.forceGenerators.delete(generator);
  }

  public addForceField(field: ForceField3D): () => void {
    return this.addForceGenerator((body) => field.forceOn(body));
  }

  public addConstraint(constraint: Constraint3D): Constraint3D {
    if (!this.bodyList.includes(constraint.bodyA) || !this.bodyList.includes(constraint.bodyB)) {
      throw new Error("Both constraint bodies must belong to this world.");
    }
    this.constraints.add(constraint);
    return constraint;
  }

  public removeConstraint(constraint: Constraint3D): boolean {
    return this.constraints.delete(constraint);
  }

  public onBeginContact(listener: ContactListener3D): () => void {
    this.beginListeners.add(listener);
    return () => this.beginListeners.delete(listener);
  }

  public onEndContact(listener: ContactListener3D): () => void {
    this.endListeners.add(listener);
    return () => this.endListeners.delete(listener);
  }

  public queryAabb(bounds: Aabb3, predicate: BodyPredicate3D = () => true): Body3D[] {
    return this.bodyList.filter(
      (body) =>
        predicate(body) && body.shape.computeAabb(body.position, body.orientation).overlaps(bounds),
    );
  }

  public queryPoint(point: Vector3, predicate: BodyPredicate3D = () => true): Body3D[] {
    return this.bodyList.filter(
      (body) => predicate(body) && body.shape.containsPoint(point, body.position, body.orientation),
    );
  }

  public querySphere(
    center: Vector3,
    radius: number,
    predicate: BodyPredicate3D = () => true,
  ): Body3D[] {
    if (!Number.isFinite(radius) || radius < 0) {
      throw new RangeError("Query radius must be finite and non-negative.");
    }
    const bounds = Aabb3.fromCenterHalfExtents(center, new Vector3(radius, radius, radius));
    return this.bodyList.filter(
      (body) =>
        predicate(body) &&
        body.shape.computeAabb(body.position, body.orientation).overlaps(bounds) &&
        overlapsSphere(body, center, radius),
    );
  }

  public raycast(ray: Ray3D, predicate: BodyPredicate3D = () => true): RayHit3D | null {
    const maxDistance = ray.maxDistance ?? Number.POSITIVE_INFINITY;
    if (Number.isNaN(maxDistance) || maxDistance < 0) {
      throw new RangeError("Ray maxDistance must be non-negative.");
    }
    if (ray.direction.lengthSquared === 0) throw new RangeError("Ray direction must not be zero.");
    const normalizedRay = { ...ray, direction: ray.direction.normalized(), maxDistance };
    let nearestHit: RayHit3D | null = null;
    for (const body of this.bodyList) {
      if (!predicate(body)) continue;
      const hit = raycastBody(body, normalizedRay);
      if (hit && (!nearestHit || hit.distance < nearestHit.distance)) nearestHit = hit;
    }
    return nearestHit;
  }

  private simulateFixedStep(deltaSeconds: number): void {
    for (const body of this.bodyList) body.rememberPreviousTransform();
    for (const body of this.bodyList) {
      if (!body.isDynamic) continue;
      for (const generator of this.forceGenerators) {
        const generatedForce = generator(body, this, deltaSeconds);
        if (generatedForce) body.applyForce(generatedForce);
      }
    }

    const subSteps = this.estimateCcdSubSteps(deltaSeconds);
    const subDeltaSeconds = deltaSeconds / subSteps;
    for (let step = 0; step < subSteps; step += 1) {
      for (const body of this.bodyList) body.integrateVelocity(this.gravity, subDeltaSeconds);
      for (const body of this.bodyList) body.integratePosition(subDeltaSeconds);
      this.detectAndResolveContacts(subDeltaSeconds);
    }
    for (const body of this.bodyList) body.clearForces();
  }

  private estimateCcdSubSteps(deltaSeconds: number): number {
    let requiredSteps = 1;
    for (const body of this.bodyList) {
      if (!body.isDynamic || !body.bullet) continue;
      const travelDistance = body.velocity.length * deltaSeconds;
      const safeTravelDistance = Math.max(body.shape.minFeatureSize * 0.5, 0.005);
      requiredSteps = Math.max(requiredSteps, Math.ceil(travelDistance / safeTravelDistance));
    }
    return Math.min(requiredSteps, this.maxCcdSubSteps);
  }

  private detectAndResolveContacts(deltaSeconds: number): void {
    const detectedContacts = new Map<string, ContactManifold3D>();
    for (const [bodyA, bodyB] of this.broadPhase.candidatePairs(this.bodyList)) {
      if (bodyA.inverseMass === 0 && bodyB.inverseMass === 0) continue;
      if (!collisionFilterAllows(bodyA, bodyB)) continue;
      const contact = collideBodies(bodyA, bodyB);
      if (contact) detectedContacts.set(this.contactKey(bodyA, bodyB), contact);
    }

    const contacts = [...detectedContacts.values()];
    for (let iteration = 0; iteration < this.solverIterations; iteration += 1) {
      for (const contact of contacts) {
        if (!contact.bodyA.sensor && !contact.bodyB.sensor) this.solveVelocity(contact);
      }
      for (const constraint of this.constraints) constraint.solveVelocity(deltaSeconds);
    }
    for (const contact of contacts) {
      if (!contact.bodyA.sensor && !contact.bodyB.sensor) this.correctPosition(contact);
    }
    for (let iteration = 0; iteration < this.solverIterations; iteration += 1) {
      for (const constraint of this.constraints) constraint.solvePosition();
    }

    for (const [key, contact] of detectedContacts) {
      if (!this.currentContacts.has(key)) this.emitContact(contact, "begin");
    }
    for (const [key, contact] of this.currentContacts) {
      if (!detectedContacts.has(key)) this.emitContact(contact, "end");
    }
    this.currentContacts = detectedContacts;
  }

  private solveVelocity(contact: ContactManifold3D): void {
    const { bodyA, bodyB, normal, point } = contact;
    const inverseMassSum = bodyA.inverseMass + bodyB.inverseMass;
    if (inverseMassSum === 0) return;
    const leverA = point.subtract(bodyA.position);
    const leverB = point.subtract(bodyB.position);
    const velocityAtA = bodyA.velocity.add(bodyA.angularVelocity.cross(leverA));
    const velocityAtB = bodyB.velocity.add(bodyB.angularVelocity.cross(leverB));
    const relativeVelocity = velocityAtB.subtract(velocityAtA);
    const velocityAlongNormal = relativeVelocity.dot(normal);
    if (velocityAlongNormal > 0) return;

    const angularA = bodyA.applyInverseInertiaWorld(leverA.cross(normal)).cross(leverA).dot(normal);
    const angularB = bodyB.applyInverseInertiaWorld(leverB.cross(normal)).cross(leverB).dot(normal);
    const normalDenominator = inverseMassSum + angularA + angularB;
    if (normalDenominator <= 0) return;

    const restitution =
      Math.abs(velocityAlongNormal) < 0.5
        ? 0
        : Math.max(bodyA.material.restitution, bodyB.material.restitution);
    const normalMagnitude = (-(1 + restitution) * velocityAlongNormal) / normalDenominator;
    const normalImpulse = normal.scale(normalMagnitude);
    bodyA.applyImpulse(normalImpulse.scale(-1), point);
    bodyB.applyImpulse(normalImpulse, point);

    const updatedVelocityAtA = bodyA.velocity.add(bodyA.angularVelocity.cross(leverA));
    const updatedVelocityAtB = bodyB.velocity.add(bodyB.angularVelocity.cross(leverB));
    const updatedRelativeVelocity = updatedVelocityAtB.subtract(updatedVelocityAtA);
    const tangentVelocity = updatedRelativeVelocity.subtract(
      normal.scale(updatedRelativeVelocity.dot(normal)),
    );
    const tangent = tangentVelocity.normalized();
    if (tangent.lengthSquared <= EPSILON) return;
    const tangentAngularA = bodyA
      .applyInverseInertiaWorld(leverA.cross(tangent))
      .cross(leverA)
      .dot(tangent);
    const tangentAngularB = bodyB
      .applyInverseInertiaWorld(leverB.cross(tangent))
      .cross(leverB)
      .dot(tangent);
    const tangentDenominator = inverseMassSum + tangentAngularA + tangentAngularB;
    if (tangentDenominator <= 0) return;
    const rawFriction = -updatedRelativeVelocity.dot(tangent) / tangentDenominator;
    const friction = Math.sqrt(bodyA.material.friction * bodyB.material.friction);
    const maxFriction = normalMagnitude * friction;
    const frictionMagnitude = Math.max(-maxFriction, Math.min(rawFriction, maxFriction));
    const frictionImpulse = tangent.scale(frictionMagnitude);
    bodyA.applyImpulse(frictionImpulse.scale(-1), point);
    bodyB.applyImpulse(frictionImpulse, point);
  }

  private correctPosition(contact: ContactManifold3D): void {
    const inverseMassSum = contact.bodyA.inverseMass + contact.bodyB.inverseMass;
    if (inverseMassSum === 0) return;
    const correctionMagnitude =
      (Math.max(contact.penetration - this.penetrationSlop, 0) * this.positionCorrectionPercent) /
      inverseMassSum;
    const correction = contact.normal.scale(correctionMagnitude);
    contact.bodyA.applyPositionCorrection(correction.scale(-contact.bodyA.inverseMass));
    contact.bodyB.applyPositionCorrection(correction.scale(contact.bodyB.inverseMass));
  }

  private contactKey(bodyA: Body3D, bodyB: Body3D): string {
    return bodyA.id < bodyB.id ? `${bodyA.id}:${bodyB.id}` : `${bodyB.id}:${bodyA.id}`;
  }

  private emitContact(contact: ContactManifold3D, phase: "begin" | "end"): void {
    const event: ContactEvent3D = {
      phase,
      bodyA: contact.bodyA,
      bodyB: contact.bodyB,
      normal: contact.normal,
      point: contact.point,
      penetration: contact.penetration,
      isSensor: contact.bodyA.sensor || contact.bodyB.sensor,
    };
    const listeners = phase === "begin" ? this.beginListeners : this.endListeners;
    for (const listener of listeners) listener(event);
  }
}
