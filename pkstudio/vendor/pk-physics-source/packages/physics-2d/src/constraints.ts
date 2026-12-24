import { Vector2 } from "@pk-physics/math";
import type { Body2D } from "./body.js";

export interface Constraint2D {
  readonly bodyA: Body2D;
  readonly bodyB: Body2D;
  enabled: boolean;
  solvePosition(): void;
  solveVelocity(deltaSeconds: number): void;
}

export interface DistanceJoint2DOptions {
  bodyA: Body2D;
  bodyB: Body2D;
  localAnchorA?: Vector2;
  localAnchorB?: Vector2;
  length?: number;
  stiffness?: number;
  damping?: number;
}

/** Keeps two local anchors at a target distance using a position-based constraint. */
export class DistanceJoint2D implements Constraint2D {
  public readonly bodyA: Body2D;
  public readonly bodyB: Body2D;
  public readonly localAnchorA: Vector2;
  public readonly localAnchorB: Vector2;
  public readonly length: number;
  public readonly stiffness: number;
  public readonly damping: number;
  public enabled = true;

  public constructor(options: DistanceJoint2DOptions) {
    this.bodyA = options.bodyA;
    this.bodyB = options.bodyB;
    this.localAnchorA = options.localAnchorA ?? Vector2.zero;
    this.localAnchorB = options.localAnchorB ?? Vector2.zero;
    const anchorA = this.worldAnchor(this.bodyA, this.localAnchorA);
    const anchorB = this.worldAnchor(this.bodyB, this.localAnchorB);
    this.length = options.length ?? anchorB.distanceTo(anchorA);
    this.stiffness = options.stiffness ?? 0.9;
    this.damping = options.damping ?? 0;

    if (!Number.isFinite(this.length) || this.length < 0) {
      throw new RangeError("Distance joint length must be finite and non-negative.");
    }
    if (!Number.isFinite(this.stiffness) || this.stiffness < 0 || this.stiffness > 1) {
      throw new RangeError("Distance joint stiffness must be between zero and one.");
    }
    if (!Number.isFinite(this.damping) || this.damping < 0) {
      throw new RangeError("Distance joint damping must be finite and non-negative.");
    }
  }

  public solvePosition(): void {
    if (!this.enabled) return;
    const anchorA = this.worldAnchor(this.bodyA, this.localAnchorA);
    const anchorB = this.worldAnchor(this.bodyB, this.localAnchorB);
    const delta = anchorB.subtract(anchorA);
    const distance = delta.length;
    if (distance <= 1e-9) return;
    const normal = delta.scale(1 / distance);
    const leverA = anchorA.subtract(this.bodyA.position);
    const leverB = anchorB.subtract(this.bodyB.position);
    const crossA = leverA.cross(normal);
    const crossB = leverB.cross(normal);
    const effectiveMass =
      this.bodyA.inverseMass +
      this.bodyB.inverseMass +
      crossA * crossA * this.bodyA.inverseInertia +
      crossB * crossB * this.bodyB.inverseInertia;
    if (effectiveMass <= 0) return;

    const lambda = (-(distance - this.length) * this.stiffness) / effectiveMass;
    this.bodyA.applyPositionCorrection(
      normal.scale(-lambda * this.bodyA.inverseMass),
      -crossA * lambda * this.bodyA.inverseInertia,
    );
    this.bodyB.applyPositionCorrection(
      normal.scale(lambda * this.bodyB.inverseMass),
      crossB * lambda * this.bodyB.inverseInertia,
    );
  }

  public solveVelocity(deltaSeconds: number): void {
    if (!this.enabled || this.damping === 0 || deltaSeconds <= 0) return;
    const anchorA = this.worldAnchor(this.bodyA, this.localAnchorA);
    const anchorB = this.worldAnchor(this.bodyB, this.localAnchorB);
    const delta = anchorB.subtract(anchorA);
    const distance = delta.length;
    if (distance <= 1e-9) return;
    const normal = delta.scale(1 / distance);
    const leverA = anchorA.subtract(this.bodyA.position);
    const leverB = anchorB.subtract(this.bodyB.position);
    const velocityA = this.bodyA.velocity.add(
      new Vector2(-this.bodyA.angularVelocity * leverA.y, this.bodyA.angularVelocity * leverA.x),
    );
    const velocityB = this.bodyB.velocity.add(
      new Vector2(-this.bodyB.angularVelocity * leverB.y, this.bodyB.angularVelocity * leverB.x),
    );
    const relativeSpeed = velocityB.subtract(velocityA).dot(normal);
    const effectiveMass =
      this.bodyA.inverseMass +
      this.bodyB.inverseMass +
      leverA.cross(normal) ** 2 * this.bodyA.inverseInertia +
      leverB.cross(normal) ** 2 * this.bodyB.inverseInertia;
    if (effectiveMass <= 0) return;
    const dampingImpulse = (-relativeSpeed * this.damping * deltaSeconds) / effectiveMass;
    const impulse = normal.scale(dampingImpulse);
    this.bodyA.applyImpulse(impulse.scale(-1), anchorA);
    this.bodyB.applyImpulse(impulse, anchorB);
  }

  private worldAnchor(body: Body2D, localAnchor: Vector2): Vector2 {
    return body.position.add(localAnchor.rotated(body.rotation));
  }
}

export interface FixedJoint2DOptions {
  bodyA: Body2D;
  bodyB: Body2D;
  localAnchorA?: Vector2;
  localAnchorB?: Vector2;
  referenceAngle?: number;
  stiffness?: number;
  damping?: number;
}

/** Holds two local anchors together and preserves the bodies' relative angle. */
export class FixedJoint2D implements Constraint2D {
  public readonly bodyA: Body2D;
  public readonly bodyB: Body2D;
  public readonly localAnchorA: Vector2;
  public readonly localAnchorB: Vector2;
  public readonly referenceAngle: number;
  public readonly stiffness: number;
  public readonly damping: number;
  public enabled = true;

  public constructor(options: FixedJoint2DOptions) {
    this.bodyA = options.bodyA;
    this.bodyB = options.bodyB;
    this.localAnchorA = options.localAnchorA ?? Vector2.zero;
    this.localAnchorB = options.localAnchorB ?? Vector2.zero;
    this.referenceAngle = options.referenceAngle ?? this.bodyB.rotation - this.bodyA.rotation;
    this.stiffness = options.stiffness ?? 0.9;
    this.damping = options.damping ?? 0;
    if (!Number.isFinite(this.referenceAngle)) {
      throw new RangeError("Fixed-joint reference angle must be finite.");
    }
    if (!Number.isFinite(this.stiffness) || this.stiffness < 0 || this.stiffness > 1) {
      throw new RangeError("Fixed-joint stiffness must be between zero and one.");
    }
    if (!Number.isFinite(this.damping) || this.damping < 0) {
      throw new RangeError("Fixed-joint damping must be finite and non-negative.");
    }
  }

  public solvePosition(): void {
    if (!this.enabled) return;
    const anchorA = this.worldAnchor(this.bodyA, this.localAnchorA);
    const anchorB = this.worldAnchor(this.bodyB, this.localAnchorB);
    const leverA = anchorA.subtract(this.bodyA.position);
    const leverB = anchorB.subtract(this.bodyB.position);
    const error = anchorB.subtract(anchorA);
    const inverseMassSum = this.bodyA.inverseMass + this.bodyB.inverseMass;

    for (const axis of [new Vector2(1, 0), new Vector2(0, 1)]) {
      const crossA = leverA.cross(axis);
      const crossB = leverB.cross(axis);
      const effectiveMass =
        inverseMassSum +
        crossA * crossA * this.bodyA.inverseInertia +
        crossB * crossB * this.bodyB.inverseInertia;
      if (effectiveMass <= 0) continue;
      const lambda = (-error.dot(axis) * this.stiffness) / effectiveMass;
      const impulse = axis.scale(lambda);
      this.bodyA.applyPositionCorrection(
        impulse.scale(-this.bodyA.inverseMass),
        -crossA * lambda * this.bodyA.inverseInertia,
      );
      this.bodyB.applyPositionCorrection(
        impulse.scale(this.bodyB.inverseMass),
        crossB * lambda * this.bodyB.inverseInertia,
      );
    }

    const angleError = wrapAngle(this.bodyB.rotation - this.bodyA.rotation - this.referenceAngle);
    const inverseInertiaSum = this.bodyA.inverseInertia + this.bodyB.inverseInertia;
    if (inverseInertiaSum > 0) {
      const correction = (angleError * this.stiffness) / inverseInertiaSum;
      this.bodyA.applyPositionCorrection(Vector2.zero, correction * this.bodyA.inverseInertia);
      this.bodyB.applyPositionCorrection(Vector2.zero, -correction * this.bodyB.inverseInertia);
    }
  }

  public solveVelocity(deltaSeconds: number): void {
    if (!this.enabled || this.damping === 0 || deltaSeconds <= 0) return;
    const anchorA = this.worldAnchor(this.bodyA, this.localAnchorA);
    const anchorB = this.worldAnchor(this.bodyB, this.localAnchorB);
    const leverA = anchorA.subtract(this.bodyA.position);
    const leverB = anchorB.subtract(this.bodyB.position);
    const velocityA = this.bodyA.velocity.add(
      new Vector2(-this.bodyA.angularVelocity * leverA.y, this.bodyA.angularVelocity * leverA.x),
    );
    const velocityB = this.bodyB.velocity.add(
      new Vector2(-this.bodyB.angularVelocity * leverB.y, this.bodyB.angularVelocity * leverB.x),
    );
    const relativeVelocity = velocityB.subtract(velocityA);
    const scaledDamping = this.damping * deltaSeconds;
    const dampingFactor = Number.isFinite(scaledDamping) ? scaledDamping / (1 + scaledDamping) : 1;
    const inverseMassSum = this.bodyA.inverseMass + this.bodyB.inverseMass;

    for (const axis of [new Vector2(1, 0), new Vector2(0, 1)]) {
      const crossA = leverA.cross(axis);
      const crossB = leverB.cross(axis);
      const effectiveMass =
        inverseMassSum +
        crossA * crossA * this.bodyA.inverseInertia +
        crossB * crossB * this.bodyB.inverseInertia;
      if (effectiveMass <= 0) continue;
      const magnitude = (-relativeVelocity.dot(axis) * dampingFactor) / effectiveMass;
      const impulse = axis.scale(magnitude);
      this.bodyA.applyImpulse(impulse.scale(-1), anchorA);
      this.bodyB.applyImpulse(impulse, anchorB);
    }

    const inverseInertiaSum = this.bodyA.inverseInertia + this.bodyB.inverseInertia;
    if (inverseInertiaSum > 0) {
      const relativeSpeed = this.bodyB.angularVelocity - this.bodyA.angularVelocity;
      const magnitude = (relativeSpeed * dampingFactor) / inverseInertiaSum;
      this.bodyA.applyAngularImpulse(magnitude);
      this.bodyB.applyAngularImpulse(-magnitude);
    }
  }

  private worldAnchor(body: Body2D, localAnchor: Vector2): Vector2 {
    return body.position.add(localAnchor.rotated(body.rotation));
  }
}

function wrapAngle(angle: number): number {
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}

export interface RevoluteJoint2DOptions {
  bodyA: Body2D;
  bodyB: Body2D;
  localAnchorA?: Vector2;
  localAnchorB?: Vector2;
  referenceAngle?: number;
  stiffness?: number;
  motorSpeed?: number;
  maxMotorTorque?: number;
  lowerAngle?: number;
  upperAngle?: number;
}

/** Pivot joint with optional motor and relative-angle limits. */
export class RevoluteJoint2D implements Constraint2D {
  public readonly bodyA: Body2D;
  public readonly bodyB: Body2D;
  public readonly localAnchorA: Vector2;
  public readonly localAnchorB: Vector2;
  public readonly referenceAngle: number;
  public readonly stiffness: number;
  public readonly motorSpeed: number;
  public readonly maxMotorTorque: number;
  public readonly lowerAngle: number | undefined;
  public readonly upperAngle: number | undefined;
  public enabled = true;

  public constructor(options: RevoluteJoint2DOptions) {
    this.bodyA = options.bodyA;
    this.bodyB = options.bodyB;
    this.localAnchorA = options.localAnchorA ?? Vector2.zero;
    this.localAnchorB = options.localAnchorB ?? Vector2.zero;
    this.referenceAngle = options.referenceAngle ?? this.bodyB.rotation - this.bodyA.rotation;
    this.stiffness = options.stiffness ?? 0.9;
    this.motorSpeed = options.motorSpeed ?? 0;
    this.maxMotorTorque = options.maxMotorTorque ?? 0;
    this.lowerAngle = options.lowerAngle;
    this.upperAngle = options.upperAngle;

    if (!Number.isFinite(this.stiffness) || this.stiffness < 0 || this.stiffness > 1) {
      throw new RangeError("Revolute joint stiffness must be between zero and one.");
    }
    if (
      !Number.isFinite(this.motorSpeed) ||
      !Number.isFinite(this.maxMotorTorque) ||
      this.maxMotorTorque < 0
    ) {
      throw new RangeError("Revolute motor settings must be finite and torque non-negative.");
    }
    if (this.lowerAngle !== undefined && !Number.isFinite(this.lowerAngle)) {
      throw new RangeError("lowerAngle must be finite.");
    }
    if (this.upperAngle !== undefined && !Number.isFinite(this.upperAngle)) {
      throw new RangeError("upperAngle must be finite.");
    }
    if (
      this.lowerAngle !== undefined &&
      this.upperAngle !== undefined &&
      this.lowerAngle > this.upperAngle
    ) {
      throw new RangeError("lowerAngle cannot exceed upperAngle.");
    }
  }

  public solvePosition(): void {
    if (!this.enabled) return;
    const anchorA = this.bodyA.position.add(this.localAnchorA.rotated(this.bodyA.rotation));
    const anchorB = this.bodyB.position.add(this.localAnchorB.rotated(this.bodyB.rotation));
    const inverseMassSum = this.bodyA.inverseMass + this.bodyB.inverseMass;
    if (inverseMassSum > 0) {
      const correction = anchorB.subtract(anchorA).scale(this.stiffness / inverseMassSum);
      this.bodyA.applyPositionCorrection(correction.scale(this.bodyA.inverseMass), 0);
      this.bodyB.applyPositionCorrection(correction.scale(-this.bodyB.inverseMass), 0);
    }

    const relativeAngle = this.bodyB.rotation - this.bodyA.rotation - this.referenceAngle;
    const angleError =
      this.lowerAngle !== undefined && relativeAngle < this.lowerAngle
        ? relativeAngle - this.lowerAngle
        : this.upperAngle !== undefined && relativeAngle > this.upperAngle
          ? relativeAngle - this.upperAngle
          : 0;
    const inverseInertiaSum = this.bodyA.inverseInertia + this.bodyB.inverseInertia;
    if (angleError !== 0 && inverseInertiaSum > 0) {
      const lambda = (-angleError * this.stiffness) / inverseInertiaSum;
      this.bodyA.applyPositionCorrection(Vector2.zero, -lambda * this.bodyA.inverseInertia);
      this.bodyB.applyPositionCorrection(Vector2.zero, lambda * this.bodyB.inverseInertia);
    }
  }

  public solveVelocity(deltaSeconds: number): void {
    if (!this.enabled || this.maxMotorTorque === 0 || deltaSeconds <= 0) return;
    const inverseInertiaSum = this.bodyA.inverseInertia + this.bodyB.inverseInertia;
    if (inverseInertiaSum === 0) return;
    const relativeSpeed = this.bodyB.angularVelocity - this.bodyA.angularVelocity;
    const rawImpulse = (this.motorSpeed - relativeSpeed) / inverseInertiaSum;
    const maximumImpulse = this.maxMotorTorque * deltaSeconds;
    const impulse = Math.max(-maximumImpulse, Math.min(rawImpulse, maximumImpulse));
    this.bodyA.applyAngularImpulse(-impulse);
    this.bodyB.applyAngularImpulse(impulse);
  }
}
