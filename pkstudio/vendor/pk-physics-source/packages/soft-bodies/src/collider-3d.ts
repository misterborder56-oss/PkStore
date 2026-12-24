import { Vector3 } from "@pk-physics/math";
import {
  Body3D,
  Material3D,
  SphereShape,
  World3D,
  collideBodies,
  collisionFilterAllows,
} from "@pk-physics/physics-3d";
import { SoftBody3D } from "./soft-body-3d.js";

export interface SoftBodyCollider3DOptions {
  restitution?: number;
  friction?: number;
  positionCorrectionPercent?: number;
  penetrationSlop?: number;
}

/** Resolves soft-body node spheres against a rigid world after each soft-body step. */
export class SoftBodyCollider3D {
  private readonly proxies: Body3D[];
  private readonly material: Material3D;
  private readonly positionCorrectionPercent: number;
  private readonly penetrationSlop: number;

  public constructor(
    private readonly body: SoftBody3D,
    private readonly world: World3D,
    options: SoftBodyCollider3DOptions = {},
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
    this.material = new Material3D({ restitution, friction, linearDamping: 0, angularDamping: 0 });
    this.proxies = body.nodes.map(
      (node) =>
        new Body3D({
          shape: new SphereShape(node.radius),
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
      for (const rigidBody of this.world.querySphere(proxy.position, node.radius)) {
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
    proxy: Body3D,
    rigidBody: Body3D,
    normal: Vector3,
    penetration: number,
  ): void {
    const inverseMassSum = proxy.inverseMass + rigidBody.inverseMass;
    if (inverseMassSum <= 0) return;
    const magnitude =
      (Math.max(penetration - this.penetrationSlop, 0) * this.positionCorrectionPercent) /
      inverseMassSum;
    const correction = normal.scale(magnitude);
    proxy.applyPositionCorrection(correction.scale(-proxy.inverseMass));
    rigidBody.applyPositionCorrection(correction.scale(rigidBody.inverseMass));
  }

  private solveVelocity(proxy: Body3D, rigidBody: Body3D, normal: Vector3, point: Vector3): void {
    const inverseMassSum = proxy.inverseMass + rigidBody.inverseMass;
    if (inverseMassSum <= 0) return;
    const lever = point.subtract(rigidBody.position);
    const rigidVelocity = rigidBody.velocity.add(rigidBody.angularVelocity.cross(lever));
    const relativeVelocity = rigidVelocity.subtract(proxy.velocity);
    const normalSpeed = relativeVelocity.dot(normal);
    if (normalSpeed >= 0) return;
    const angularMass = rigidBody
      .applyInverseInertiaWorld(lever.cross(normal))
      .cross(lever)
      .dot(normal);
    const restitution = Math.max(this.material.restitution, rigidBody.material.restitution);
    const normalMagnitude = (-(1 + restitution) * normalSpeed) / (inverseMassSum + angularMass);
    const normalImpulse = normal.scale(normalMagnitude);
    proxy.applyImpulse(normalImpulse.scale(-1));
    rigidBody.applyImpulse(normalImpulse, point);

    const updatedRigidVelocity = rigidBody.velocity.add(rigidBody.angularVelocity.cross(lever));
    const updatedRelative = updatedRigidVelocity.subtract(proxy.velocity);
    const tangentVelocity = updatedRelative.subtract(normal.scale(updatedRelative.dot(normal)));
    const tangent = tangentVelocity.normalized();
    if (tangent.lengthSquared === 0) return;
    const tangentMass = rigidBody
      .applyInverseInertiaWorld(lever.cross(tangent))
      .cross(lever)
      .dot(tangent);
    const denominator = inverseMassSum + tangentMass;
    if (denominator <= 0) return;
    const rawFriction = -updatedRelative.dot(tangent) / denominator;
    const friction = Math.sqrt(this.material.friction * rigidBody.material.friction);
    const maxFriction = normalMagnitude * friction;
    const impulseMagnitude = Math.max(-maxFriction, Math.min(rawFriction, maxFriction));
    const impulse = tangent.scale(impulseMagnitude);
    proxy.applyImpulse(impulse.scale(-1));
    rigidBody.applyImpulse(impulse, point);
  }
}
