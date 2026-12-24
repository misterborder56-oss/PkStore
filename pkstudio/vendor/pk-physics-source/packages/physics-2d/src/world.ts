import { FixedStepClock } from "@pk-physics/core";
import type { AdvanceResult } from "@pk-physics/core";
import { Aabb2, Vector2 } from "@pk-physics/math";
import { Body2D } from "./body.js";
import { collideBodies, collisionFilterAllows } from "./collision.js";
import type { ContactManifold2D } from "./collision.js";
import type { Constraint2D } from "./constraints.js";
import type { ForceField2D } from "./fields.js";
import { overlapsCircle, raycastBody } from "./queries.js";
import type { Ray2D, RayHit2D } from "./queries.js";
import { SpatialHash2D } from "./spatial-hash.js";

export interface World2DOptions {
  gravity?: Vector2;
  fixedDeltaSeconds?: number;
  maxSubSteps?: number;
  maxFrameDeltaSeconds?: number;
  solverIterations?: number;
  positionCorrectionPercent?: number;
  penetrationSlop?: number;
  spatialCellSize?: number;
  maxCcdSubSteps?: number;
}

export interface ContactEvent2D {
  phase: "begin" | "end";
  bodyA: Body2D;
  bodyB: Body2D;
  normal: Vector2;
  point: Vector2;
  penetration: number;
  isSensor: boolean;
}

export type ContactListener2D = (event: ContactEvent2D) => void;
export type ForceGenerator2D = (
  body: Body2D,
  world: World2D,
  deltaSeconds: number,
) => Vector2 | void;
export type BodyPredicate2D = (body: Body2D) => boolean;

export interface BodyState2D {
  bodyId: number;
  position: [number, number];
  rotation: number;
  velocity: [number, number];
  angularVelocity: number;
}

/** Body transforms and velocities for restoring state in the same world instance. */
export interface WorldState2D {
  schemaVersion: 1;
  bodies: BodyState2D[];
}

export class World2D {
  public readonly clock: FixedStepClock;
  public gravity: Vector2;
  public readonly solverIterations: number;
  public readonly positionCorrectionPercent: number;
  public readonly penetrationSlop: number;
  public readonly maxCcdSubSteps: number;
  public readonly spatialCellSize: number;

  private readonly bodyList: Body2D[] = [];
  private readonly constraints = new Set<Constraint2D>();
  private readonly forceGenerators = new Set<ForceGenerator2D>();
  private readonly beginListeners = new Set<ContactListener2D>();
  private readonly endListeners = new Set<ContactListener2D>();
  private readonly broadPhase: SpatialHash2D;
  private currentContacts = new Map<string, ContactManifold2D>();

  public constructor(options: World2DOptions = {}) {
    this.gravity = options.gravity ?? new Vector2(0, -9.81);
    this.clock = new FixedStepClock(options);
    this.solverIterations = options.solverIterations ?? 8;
    this.positionCorrectionPercent = options.positionCorrectionPercent ?? 0.8;
    this.penetrationSlop = options.penetrationSlop ?? 0.005;
    this.maxCcdSubSteps = options.maxCcdSubSteps ?? 8;
    this.spatialCellSize = options.spatialCellSize ?? 2;
    this.broadPhase = new SpatialHash2D(this.spatialCellSize);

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

  public get bodies(): readonly Body2D[] {
    return this.bodyList;
  }

  public get contactCount(): number {
    return this.currentContacts.size;
  }

  public get constraintCount(): number {
    return this.constraints.size;
  }

  public get constraintsSnapshot(): readonly Constraint2D[] {
    return [...this.constraints];
  }

  public captureState(): WorldState2D {
    return {
      schemaVersion: 1,
      bodies: this.bodyList.map((body) => ({
        bodyId: body.id,
        position: [body.position.x, body.position.y],
        rotation: body.rotation,
        velocity: [body.velocity.x, body.velocity.y],
        angularVelocity: body.angularVelocity,
      })),
    };
  }

  public restoreState(state: WorldState2D): void {
    if (state.schemaVersion !== 1 || !Array.isArray(state.bodies)) {
      throw new TypeError("Unsupported or malformed 2D world state.");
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
        !Number.isFinite(bodyState.rotation) ||
        !Number.isFinite(bodyState.angularVelocity) ||
        bodyState.position.length !== 2 ||
        bodyState.velocity.length !== 2 ||
        ![...bodyState.position, ...bodyState.velocity].every(Number.isFinite)
      ) {
        throw new TypeError("World state contains an invalid or unknown 2D body state.");
      }
      seen.add(bodyState.bodyId);
    }

    for (const bodyState of state.bodies) {
      const body = bodiesById.get(bodyState.bodyId);
      if (!body) throw new Error("Validated body disappeared during state restoration.");
      body.position = new Vector2(bodyState.position[0], bodyState.position[1]);
      body.rotation = bodyState.rotation;
      body.velocity = new Vector2(bodyState.velocity[0], bodyState.velocity[1]);
      body.angularVelocity = bodyState.angularVelocity;
      body.rememberPreviousTransform();
      body.clearForces();
    }
    const endedContacts = [...this.currentContacts.values()];
    this.currentContacts.clear();
    for (const contact of endedContacts) this.emitContact(contact, "end");
  }

  public addBody(body: Body2D): Body2D {
    if (this.bodyList.includes(body)) throw new Error(`Body ${body.id} is already in this world.`);
    this.bodyList.push(body);
    return body;
  }

  public removeBody(body: Body2D): boolean {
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

  public addForceGenerator(generator: ForceGenerator2D): () => void {
    this.forceGenerators.add(generator);
    return () => this.forceGenerators.delete(generator);
  }

  public addForceField(field: ForceField2D): () => void {
    return this.addForceGenerator((body) => field.forceOn(body));
  }

  public addConstraint(constraint: Constraint2D): Constraint2D {
    if (!this.bodyList.includes(constraint.bodyA) || !this.bodyList.includes(constraint.bodyB)) {
      throw new Error("Both constraint bodies must belong to this world.");
    }
    this.constraints.add(constraint);
    return constraint;
  }

  public removeConstraint(constraint: Constraint2D): boolean {
    return this.constraints.delete(constraint);
  }

  public onBeginContact(listener: ContactListener2D): () => void {
    this.beginListeners.add(listener);
    return () => this.beginListeners.delete(listener);
  }

  public onEndContact(listener: ContactListener2D): () => void {
    this.endListeners.add(listener);
    return () => this.endListeners.delete(listener);
  }

  public queryAabb(bounds: Aabb2, predicate: BodyPredicate2D = () => true): Body2D[] {
    return this.bodyList.filter(
      (body) =>
        predicate(body) && body.shape.computeAabb(body.position, body.rotation).overlaps(bounds),
    );
  }

  public queryPoint(point: Vector2, predicate: BodyPredicate2D = () => true): Body2D[] {
    return this.bodyList.filter(
      (body) => predicate(body) && body.shape.containsPoint(point, body.position, body.rotation),
    );
  }

  public queryCircle(
    center: Vector2,
    radius: number,
    predicate: BodyPredicate2D = () => true,
  ): Body2D[] {
    if (!Number.isFinite(radius) || radius < 0) {
      throw new RangeError("Query radius must be finite and non-negative.");
    }
    const bounds = Aabb2.fromCenterHalfExtents(center, new Vector2(radius, radius));
    return this.bodyList.filter(
      (body) =>
        predicate(body) &&
        body.shape.computeAabb(body.position, body.rotation).overlaps(bounds) &&
        overlapsCircle(body, center, radius),
    );
  }

  public raycast(ray: Ray2D, predicate: BodyPredicate2D = () => true): RayHit2D | null {
    const maxDistance = ray.maxDistance ?? Number.POSITIVE_INFINITY;
    if (Number.isNaN(maxDistance) || maxDistance < 0) {
      throw new RangeError("Ray maxDistance must be non-negative.");
    }
    if (ray.direction.lengthSquared === 0) throw new RangeError("Ray direction must not be zero.");
    const normalizedRay = { ...ray, direction: ray.direction.normalized(), maxDistance };
    let nearestHit: RayHit2D | null = null;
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
    const detectedContacts = new Map<string, ContactManifold2D>();
    const pairs = this.broadPhase.candidatePairs(this.bodyList);
    for (const [bodyA, bodyB] of pairs) {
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

  private solveVelocity(contact: ContactManifold2D): void {
    const { bodyA, bodyB, normal, point } = contact;
    const inverseMassSum = bodyA.inverseMass + bodyB.inverseMass;
    if (inverseMassSum === 0) return;

    const leverA = point.subtract(bodyA.position);
    const leverB = point.subtract(bodyB.position);
    const velocityAtA = bodyA.velocity.add(
      new Vector2(-bodyA.angularVelocity * leverA.y, bodyA.angularVelocity * leverA.x),
    );
    const velocityAtB = bodyB.velocity.add(
      new Vector2(-bodyB.angularVelocity * leverB.y, bodyB.angularVelocity * leverB.x),
    );
    const relativeVelocity = velocityAtB.subtract(velocityAtA);
    const velocityAlongNormal = relativeVelocity.dot(normal);
    if (velocityAlongNormal > 0) return;

    const leverCrossNormalA = leverA.cross(normal);
    const leverCrossNormalB = leverB.cross(normal);
    const normalDenominator =
      inverseMassSum +
      leverCrossNormalA * leverCrossNormalA * bodyA.inverseInertia +
      leverCrossNormalB * leverCrossNormalB * bodyB.inverseInertia;
    if (normalDenominator <= 0) return;

    const restitution =
      Math.abs(velocityAlongNormal) < 0.5
        ? 0
        : Math.max(bodyA.material.restitution, bodyB.material.restitution);
    const normalMagnitude = (-(1 + restitution) * velocityAlongNormal) / normalDenominator;
    const normalImpulse = normal.scale(normalMagnitude);
    bodyA.applyImpulse(normalImpulse.scale(-1), point);
    bodyB.applyImpulse(normalImpulse, point);

    const velocityAfterNormalAtA = bodyA.velocity.add(
      new Vector2(-bodyA.angularVelocity * leverA.y, bodyA.angularVelocity * leverA.x),
    );
    const velocityAfterNormalAtB = bodyB.velocity.add(
      new Vector2(-bodyB.angularVelocity * leverB.y, bodyB.angularVelocity * leverB.x),
    );
    const relativeVelocityAfterNormal = velocityAfterNormalAtB.subtract(velocityAfterNormalAtA);
    const tangentVelocity = relativeVelocityAfterNormal.subtract(
      normal.scale(relativeVelocityAfterNormal.dot(normal)),
    );
    const tangent = tangentVelocity.normalized();
    if (tangent.lengthSquared <= 0) return;

    const leverCrossTangentA = leverA.cross(tangent);
    const leverCrossTangentB = leverB.cross(tangent);
    const tangentDenominator =
      inverseMassSum +
      leverCrossTangentA * leverCrossTangentA * bodyA.inverseInertia +
      leverCrossTangentB * leverCrossTangentB * bodyB.inverseInertia;
    if (tangentDenominator <= 0) return;

    const frictionMagnitude = -relativeVelocityAfterNormal.dot(tangent) / tangentDenominator;
    const friction = Math.sqrt(bodyA.material.friction * bodyB.material.friction);
    const maximumFriction = normalMagnitude * friction;
    const clampedFriction = Math.max(
      -maximumFriction,
      Math.min(frictionMagnitude, maximumFriction),
    );
    const frictionImpulse = tangent.scale(clampedFriction);
    bodyA.applyImpulse(frictionImpulse.scale(-1), point);
    bodyB.applyImpulse(frictionImpulse, point);
  }

  private correctPosition(contact: ContactManifold2D): void {
    const { bodyA, bodyB, normal, penetration } = contact;
    const inverseMassSum = bodyA.inverseMass + bodyB.inverseMass;
    if (inverseMassSum === 0) return;
    const correctionMagnitude =
      (Math.max(penetration - this.penetrationSlop, 0) * this.positionCorrectionPercent) /
      inverseMassSum;
    const correction = normal.scale(correctionMagnitude);
    bodyA.applyPositionCorrection(correction.scale(-bodyA.inverseMass), 0);
    bodyB.applyPositionCorrection(correction.scale(bodyB.inverseMass), 0);
  }

  private contactKey(bodyA: Body2D, bodyB: Body2D): string {
    return bodyA.id < bodyB.id ? `${bodyA.id}:${bodyB.id}` : `${bodyB.id}:${bodyA.id}`;
  }

  private emitContact(contact: ContactManifold2D, phase: "begin" | "end"): void {
    const event: ContactEvent2D = {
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
