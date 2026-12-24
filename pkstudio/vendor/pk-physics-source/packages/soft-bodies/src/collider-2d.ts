import { Vector2 } from "@pk-physics/math";
import {
  Body2D,
  CircleShape,
  Material2D,
  World2D,
  collideBodies,
  collisionFilterAllows,
} from "@pk-physics/physics-2d";
import { SoftBody2D } from "./soft-body-2d.js";

export interface SoftBodyCollider2DOptions {
  restitution?: number;
  friction?: number;
  positionCorrectionPercent?: number;
  penetrationSlop?: number;
}

/** Resolves soft-body node circles against a rigid world after each soft-body step. */
export class SoftBodyCollider2D {
  private readonly proxies: Body2D[];
  private readonly material: Material2D;
  private readonly positionCorrectionPercent: number;
  private readonly penetrationSlop: number;

  public constructor(
    private readonly body: SoftBody2D,
    private readonly world: World2D,
    options: SoftBodyCollider2DOptions = {},
  ) {
    const restitution = options.restitution ?? 0;
    const friction = options.friction ?? 0.3;
    this.positionCorrectionPercent = options.positionCorrectionPercent ?? 0.8;
    this.penetrationSlop = options.penetrationSlop ?? 0.001;
    if (!Number.isFinite(restitution) || restitution < 0 || restitution > 1) {
      throw new RangeError("Soft-body restitution must be between zero and one.");
    }
    if (!Number.isFinite(friction) || friction < 0) {
      throw new RangeError("Soft-body friction must be finite and non-negative.");
    }
    if (
      !Number.isFinite(this.positionCorrectionPercent) ||
      this.positionCorrectionPercent < 0 ||
      this.positionCorrectionPercent > 1
    ) {
      throw new RangeError("Position correction percent must be between zero and one.");
    }
    if (!Number.isFinite(this.penetrationSlop) || this.penetrationSlop < 0) {
      throw new RangeError("Penetration slop must be finite and non-negative.");
    }
    this.material = new Material2D({ restitution, friction, linearDamping: 0, angularDamping: 0 });
    this.proxies = body.nodes.map(
      (node) =>
        new Body2D({
          shape: new CircleShape(node.radius),
          position: node.position,
          velocity: node.velocity,
          mass: node.mass,
          material: this.material,
        }),
    );
  }

  public resolve(): number {
    let contactCount = 0;
    for (let index = 0; index < this.body.nodes.length; index += 1) {
      const node = this.body.nodes[index];
      const proxy = this.proxies[index];
      if (!node || !proxy) continue;
      proxy.position = node.position;
      proxy.velocity = node.velocity;
      for (const rigidBody of this.world.queryCircle(proxy.position, node.radius)) {
        if (rigidBody.sensor || !collisionFilterAllows(proxy, rigidBody)) continue;
        const contact = collideBodies(proxy, rigidBody);
        if (!contact) continue;
        contactCount += 1;
        this.correctPosition(proxy, rigidBody, contact.normal, contact.penetration);
        this.solveVelocity(proxy, rigidBody, contact.normal, contact.point);
      }
      node.position = proxy.position;
      node.velocity = proxy.velocity;
    }
    return contactCount;
  }

  private correctPosition(
    proxy: Body2D,
    rigidBody: Body2D,
    normal: Vector2,
    penetration: number,
  ): void {
    const inverseMassSum = proxy.inverseMass + rigidBody.inverseMass;
    if (inverseMassSum <= 0) return;
    const magnitude =
      (Math.max(penetration - this.penetrationSlop, 0) * this.positionCorrectionPercent) /
      inverseMassSum;
    const correction = normal.scale(magnitude);
    proxy.applyPositionCorrection(correction.scale(-proxy.inverseMass), 0);
    rigidBody.applyPositionCorrection(correction.scale(rigidBody.inverseMass), 0);
  }

  private solveVelocity(proxy: Body2D, rigidBody: Body2D, normal: Vector2, point: Vector2): void {
    const inverseMassSum = proxy.inverseMass + rigidBody.inverseMass;
    if (inverseMassSum <= 0) return;
    const lever = point.subtract(rigidBody.position);
    const rigidVelocity = rigidBody.velocity.add(
      new Vector2(-rigidBody.angularVelocity * lever.y, rigidBody.angularVelocity * lever.x),
    );
    const relativeVelocity = rigidVelocity.subtract(proxy.velocity);
    const normalSpeed = relativeVelocity.dot(normal);
    if (normalSpeed >= 0) return;
    const angularMass = lever.cross(normal) ** 2 * rigidBody.inverseInertia;
    const restitution = Math.max(this.material.restitution, rigidBody.material.restitution);
    const normalMagnitude = (-(1 + restitution) * normalSpeed) / (inverseMassSum + angularMass);
    const normalImpulse = normal.scale(normalMagnitude);
    proxy.applyImpulse(normalImpulse.scale(-1));
    rigidBody.applyImpulse(normalImpulse, point);

    const updatedRigidVelocity = rigidBody.velocity.add(
      new Vector2(-rigidBody.angularVelocity * lever.y, rigidBody.angularVelocity * lever.x),
    );
    const updatedRelative = updatedRigidVelocity.subtract(proxy.velocity);
    const tangentVelocity = updatedRelative.subtract(normal.scale(updatedRelative.dot(normal)));
    const tangent = tangentVelocity.normalized();
    if (tangent.lengthSquared === 0) return;
    const tangentMass = inverseMassSum + lever.cross(tangent) ** 2 * rigidBody.inverseInertia;
    if (tangentMass <= 0) return;
    const rawFriction = -updatedRelative.dot(tangent) / tangentMass;
    const friction = Math.sqrt(this.material.friction * rigidBody.material.friction);
    const magnitude = Math.max(
      -normalMagnitude * friction,
      Math.min(rawFriction, normalMagnitude * friction),
    );
    const impulse = tangent.scale(magnitude);
    proxy.applyImpulse(impulse.scale(-1));
    rigidBody.applyImpulse(impulse, point);
  }
}
