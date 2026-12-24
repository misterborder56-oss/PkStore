import { Quaternion, Vector3 } from "@pk-physics/math";
import type { Body3D } from "./body.js";

export interface Constraint3D {
  readonly bodyA: Body3D;
  readonly bodyB: Body3D;
  enabled: boolean;
  solvePosition(): void;
  solveVelocity(deltaSeconds: number): void;
}

export interface DistanceJoint3DOptions {
  bodyA: Body3D;
  bodyB: Body3D;
  localAnchorA?: Vector3;
  localAnchorB?: Vector3;
  length?: number;
  stiffness?: number;
  damping?: number;
}

/** Distance constraint with compliant positional correction and axial damping. */
export class DistanceJoint3D implements Constraint3D {
  public readonly bodyA: Body3D;
  public readonly bodyB: Body3D;
  public readonly localAnchorA: Vector3;
  public readonly localAnchorB: Vector3;
  public readonly length: number;
  public readonly stiffness: number;
  public readonly damping: number;
  public enabled = true;

  public constructor(options: DistanceJoint3DOptions) {
    this.bodyA = options.bodyA;
    this.bodyB = options.bodyB;
    this.localAnchorA = options.localAnchorA ?? Vector3.zero;
    this.localAnchorB = options.localAnchorB ?? Vector3.zero;
    const anchorA = this.worldAnchor(this.bodyA, this.localAnchorA);
    const anchorB = this.worldAnchor(this.bodyB, this.localAnchorB);
    this.length = options.length ?? anchorA.distanceTo(anchorB);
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
    const inverseMassSum = this.bodyA.inverseMass + this.bodyB.inverseMass;
    if (distance <= 1e-9 || inverseMassSum <= 0) return;
    const correction = delta.scale(((distance - this.length) * this.stiffness) / distance);
    this.bodyA.applyPositionCorrection(correction.scale(this.bodyA.inverseMass / inverseMassSum));
    this.bodyB.applyPositionCorrection(correction.scale(-this.bodyB.inverseMass / inverseMassSum));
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
    const velocityA = this.bodyA.velocity.add(this.bodyA.angularVelocity.cross(leverA));
    const velocityB = this.bodyB.velocity.add(this.bodyB.angularVelocity.cross(leverB));
    const relativeSpeed = velocityB.subtract(velocityA).dot(normal);
    const angularA = this.bodyA
      .applyInverseInertiaWorld(leverA.cross(normal))
      .cross(leverA)
      .dot(normal);
    const angularB = this.bodyB
      .applyInverseInertiaWorld(leverB.cross(normal))
      .cross(leverB)
      .dot(normal);
    const effectiveMass = this.bodyA.inverseMass + this.bodyB.inverseMass + angularA + angularB;
    if (effectiveMass <= 0) return;
    const impulse = normal.scale((-relativeSpeed * this.damping * deltaSeconds) / effectiveMass);
    this.bodyA.applyImpulse(impulse.scale(-1), anchorA);
    this.bodyB.applyImpulse(impulse, anchorB);
  }

  private worldAnchor(body: Body3D, localAnchor: Vector3): Vector3 {
    return body.position.add(body.orientation.rotate(localAnchor));
  }
}

export interface FixedJoint3DOptions {
  bodyA: Body3D;
  bodyB: Body3D;
  localAnchorA?: Vector3;
  localAnchorB?: Vector3;
  referenceOrientation?: Quaternion;
  stiffness?: number;
  damping?: number;
}

/** Holds two local anchors together and preserves the bodies' relative orientation. */
export class FixedJoint3D implements Constraint3D {
  public readonly bodyA: Body3D;
  public readonly bodyB: Body3D;
  public readonly localAnchorA: Vector3;
  public readonly localAnchorB: Vector3;
  public readonly referenceOrientation: Quaternion;
  public readonly stiffness: number;
  public readonly damping: number;
  public enabled = true;

  public constructor(options: FixedJoint3DOptions) {
    this.bodyA = options.bodyA;
    this.bodyB = options.bodyB;
    this.localAnchorA = options.localAnchorA ?? Vector3.zero;
    this.localAnchorB = options.localAnchorB ?? Vector3.zero;
    this.referenceOrientation =
      options.referenceOrientation ??
      this.bodyA.orientation.conjugate().multiply(this.bodyB.orientation).normalized();
    this.stiffness = options.stiffness ?? 0.9;
    this.damping = options.damping ?? 0;
    if (
      ![
        this.referenceOrientation.x,
        this.referenceOrientation.y,
        this.referenceOrientation.z,
        this.referenceOrientation.w,
      ].every(Number.isFinite) ||
      !Number.isFinite(this.referenceOrientation.lengthSquared) ||
      this.referenceOrientation.lengthSquared <= 1e-12
    ) {
      throw new RangeError(
        "Fixed-joint reference orientation must be a finite non-zero quaternion.",
      );
    }
    if (!Number.isFinite(this.stiffness) || this.stiffness < 0 || this.stiffness > 1) {
      throw new RangeError("Fixed-joint stiffness must be between zero and one.");
    }
    if (!Number.isFinite(this.damping) || this.damping < 0) {
      throw new RangeError("Fixed-joint damping must be finite and non-negative.");
    }
    this.referenceOrientation = this.referenceOrientation.normalized();
  }

  public solvePosition(): void {
    if (!this.enabled) return;
    for (const axis of [Vector3.unitX, Vector3.unitY, Vector3.unitZ]) {
      const anchorA = this.worldAnchor(this.bodyA, this.localAnchorA);
      const anchorB = this.worldAnchor(this.bodyB, this.localAnchorB);
      const leverA = anchorA.subtract(this.bodyA.position);
      const leverB = anchorB.subtract(this.bodyB.position);
      const crossA = leverA.cross(axis);
      const crossB = leverB.cross(axis);
      const angularA = this.bodyA.applyInverseInertiaWorld(crossA).cross(leverA).dot(axis);
      const angularB = this.bodyB.applyInverseInertiaWorld(crossB).cross(leverB).dot(axis);
      const effectiveMass = this.bodyA.inverseMass + this.bodyB.inverseMass + angularA + angularB;
      if (effectiveMass <= 0) continue;
      const lambda = (-anchorB.subtract(anchorA).dot(axis) * this.stiffness) / effectiveMass;
      const impulse = axis.scale(lambda);
      this.bodyA.applyPositionCorrection(impulse.scale(-this.bodyA.inverseMass));
      this.bodyA.applyOrientationCorrection(
        this.bodyA.applyInverseInertiaWorld(leverA.cross(impulse).scale(-1)),
      );
      this.bodyB.applyPositionCorrection(impulse.scale(this.bodyB.inverseMass));
      this.bodyB.applyOrientationCorrection(
        this.bodyB.applyInverseInertiaWorld(leverB.cross(impulse)),
      );
    }

    const orientationError = this.orientationError();
    const axis = orientationError.normalized();
    if (axis.lengthSquared <= 1e-12) return;
    const inverseA = this.bodyA.applyInverseInertiaWorld(axis);
    const inverseB = this.bodyB.applyInverseInertiaWorld(axis);
    const effectiveMass = axis.dot(inverseA.add(inverseB));
    if (effectiveMass <= 1e-12) return;
    const correction = orientationError.length * this.stiffness;
    const impulse = axis.scale(correction / effectiveMass);
    this.bodyA.applyOrientationCorrection(this.bodyA.applyInverseInertiaWorld(impulse));
    this.bodyB.applyOrientationCorrection(this.bodyB.applyInverseInertiaWorld(impulse.scale(-1)));
  }

  public solveVelocity(deltaSeconds: number): void {
    if (!this.enabled || this.damping === 0 || deltaSeconds <= 0) return;
    const scaledDamping = this.damping * deltaSeconds;
    const dampingFactor = Number.isFinite(scaledDamping) ? scaledDamping / (1 + scaledDamping) : 1;
    for (const axis of [Vector3.unitX, Vector3.unitY, Vector3.unitZ]) {
      const anchorA = this.worldAnchor(this.bodyA, this.localAnchorA);
      const anchorB = this.worldAnchor(this.bodyB, this.localAnchorB);
      const leverA = anchorA.subtract(this.bodyA.position);
      const leverB = anchorB.subtract(this.bodyB.position);
      const velocityA = this.bodyA.velocity.add(this.bodyA.angularVelocity.cross(leverA));
      const velocityB = this.bodyB.velocity.add(this.bodyB.angularVelocity.cross(leverB));
      const crossA = leverA.cross(axis);
      const crossB = leverB.cross(axis);
      const angularA = this.bodyA.applyInverseInertiaWorld(crossA).cross(leverA).dot(axis);
      const angularB = this.bodyB.applyInverseInertiaWorld(crossB).cross(leverB).dot(axis);
      const effectiveMass = this.bodyA.inverseMass + this.bodyB.inverseMass + angularA + angularB;
      if (effectiveMass <= 1e-12) continue;
      const magnitude = (-velocityB.subtract(velocityA).dot(axis) * dampingFactor) / effectiveMass;
      const impulse = axis.scale(magnitude);
      this.bodyA.applyImpulse(impulse.scale(-1), anchorA);
      this.bodyB.applyImpulse(impulse, anchorB);
    }

    for (const axis of [Vector3.unitX, Vector3.unitY, Vector3.unitZ]) {
      const inverseA = this.bodyA.applyInverseInertiaWorld(axis);
      const inverseB = this.bodyB.applyInverseInertiaWorld(axis);
      const effectiveMass = axis.dot(inverseA.add(inverseB));
      if (effectiveMass <= 1e-12) continue;
      const relativeSpeed = this.bodyB.angularVelocity
        .subtract(this.bodyA.angularVelocity)
        .dot(axis);
      const magnitude = (-relativeSpeed * dampingFactor) / effectiveMass;
      const impulse = axis.scale(magnitude);
      this.bodyA.applyAngularImpulse(impulse.scale(-1));
      this.bodyB.applyAngularImpulse(impulse);
    }
  }

  private worldAnchor(body: Body3D, localAnchor: Vector3): Vector3 {
    return body.position.add(body.orientation.rotate(localAnchor));
  }

  private orientationError(): Vector3 {
    const target = this.bodyA.orientation.multiply(this.referenceOrientation).normalized();
    let error = target.conjugate().multiply(this.bodyB.orientation).normalized();
    if (error.w < 0) {
      error = new Quaternion(-error.x, -error.y, -error.z, -error.w);
    }
    const sineHalfAngle = Math.sqrt(error.x * error.x + error.y * error.y + error.z * error.z);
    if (sineHalfAngle <= 1e-12) return Vector3.zero;
    const angle = 2 * Math.atan2(sineHalfAngle, Math.max(-1, Math.min(1, error.w)));
    const localAxis = new Vector3(error.x, error.y, error.z).scale(1 / sineHalfAngle);
    return target.rotate(localAxis.scale(angle));
  }
}

export interface RevoluteJoint3DOptions {
  bodyA: Body3D;
  bodyB: Body3D;
  localAnchorA?: Vector3;
  localAnchorB?: Vector3;
  localAxisA?: Vector3;
  localAxisB?: Vector3;
  referenceOrientation?: Quaternion;
  stiffness?: number;
  motorSpeed?: number;
  maxMotorTorque?: number;
  lowerAngle?: number;
  upperAngle?: number;
}

/** Hinge constraint with an optional angular motor and relative-angle limits. */
export class RevoluteJoint3D implements Constraint3D {
  public readonly bodyA: Body3D;
  public readonly bodyB: Body3D;
  public readonly localAnchorA: Vector3;
  public readonly localAnchorB: Vector3;
  public readonly localAxisA: Vector3;
  public readonly localAxisB: Vector3;
  public readonly referenceOrientation: Quaternion;
  public readonly stiffness: number;
  public readonly motorSpeed: number;
  public readonly maxMotorTorque: number;
  public readonly lowerAngle: number | undefined;
  public readonly upperAngle: number | undefined;
  public enabled = true;

  public constructor(options: RevoluteJoint3DOptions) {
    this.bodyA = options.bodyA;
    this.bodyB = options.bodyB;
    this.localAnchorA = options.localAnchorA ?? Vector3.zero;
    this.localAnchorB = options.localAnchorB ?? Vector3.zero;
    this.localAxisA = (options.localAxisA ?? Vector3.unitY).normalized();
    this.localAxisB = (options.localAxisB ?? Vector3.unitY).normalized();
    this.referenceOrientation =
      options.referenceOrientation ??
      this.bodyA.orientation.conjugate().multiply(this.bodyB.orientation).normalized();
    this.stiffness = options.stiffness ?? 0.9;
    this.motorSpeed = options.motorSpeed ?? 0;
    this.maxMotorTorque = options.maxMotorTorque ?? 0;
    this.lowerAngle = options.lowerAngle;
    this.upperAngle = options.upperAngle;
    if (
      !this.localAxisA.toArray().every(Number.isFinite) ||
      !this.localAxisB.toArray().every(Number.isFinite) ||
      !Number.isFinite(this.localAxisA.lengthSquared) ||
      !Number.isFinite(this.localAxisB.lengthSquared) ||
      this.localAxisA.lengthSquared <= 1e-12 ||
      this.localAxisB.lengthSquared <= 1e-12
    ) {
      throw new RangeError("Revolute-joint axes must be non-zero finite vectors.");
    }
    if (
      ![
        this.referenceOrientation.x,
        this.referenceOrientation.y,
        this.referenceOrientation.z,
        this.referenceOrientation.w,
      ].every(Number.isFinite) ||
      !Number.isFinite(this.referenceOrientation.lengthSquared) ||
      this.referenceOrientation.lengthSquared <= 1e-12
    ) {
      throw new RangeError(
        "Revolute-joint reference orientation must be a finite non-zero quaternion.",
      );
    }
    if (!Number.isFinite(this.stiffness) || this.stiffness < 0 || this.stiffness > 1) {
      throw new RangeError("Revolute-joint stiffness must be between zero and one.");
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
    this.referenceOrientation = this.referenceOrientation.normalized();
  }

  public get angle(): number {
    const relative = this.bodyA.orientation
      .conjugate()
      .multiply(this.bodyB.orientation)
      .normalized();
    let twist = this.referenceOrientation.conjugate().multiply(relative).normalized();
    if (twist.w < 0) twist = new Quaternion(-twist.x, -twist.y, -twist.z, -twist.w);
    const projection =
      twist.x * this.localAxisA.x + twist.y * this.localAxisA.y + twist.z * this.localAxisA.z;
    return wrapAngle(2 * Math.atan2(projection, twist.w));
  }

  public solvePosition(): void {
    if (!this.enabled) return;
    this.solveAnchorPosition();
    this.solveAxisAlignment();
    const angle = this.angle;
    const angleError =
      this.lowerAngle !== undefined && angle < this.lowerAngle
        ? angle - this.lowerAngle
        : this.upperAngle !== undefined && angle > this.upperAngle
          ? angle - this.upperAngle
          : 0;
    if (angleError !== 0) {
      this.correctRelativeAngle(angleError, this.bodyA.orientation.rotate(this.localAxisA));
    }
  }

  public solveVelocity(deltaSeconds: number): void {
    if (!this.enabled || this.maxMotorTorque === 0 || deltaSeconds <= 0) return;
    const axis = this.bodyA.orientation.rotate(this.localAxisA).normalized();
    const inverseA = this.bodyA.applyInverseInertiaWorld(axis);
    const inverseB = this.bodyB.applyInverseInertiaWorld(axis);
    const effectiveMass = axis.dot(inverseA.add(inverseB));
    if (effectiveMass <= 1e-12) return;
    const angle = this.angle;
    let targetSpeed = this.motorSpeed;
    if (this.lowerAngle !== undefined && angle <= this.lowerAngle && targetSpeed < 0) {
      targetSpeed = 0;
    }
    if (this.upperAngle !== undefined && angle >= this.upperAngle && targetSpeed > 0) {
      targetSpeed = 0;
    }
    const relativeSpeed = this.bodyB.angularVelocity.subtract(this.bodyA.angularVelocity).dot(axis);
    const rawImpulse = (targetSpeed - relativeSpeed) / effectiveMass;
    const maximumImpulse = this.maxMotorTorque * deltaSeconds;
    const magnitude = Math.max(-maximumImpulse, Math.min(rawImpulse, maximumImpulse));
    const impulse = axis.scale(magnitude);
    this.bodyA.applyAngularImpulse(impulse.scale(-1));
    this.bodyB.applyAngularImpulse(impulse);
  }

  private solveAnchorPosition(): void {
    for (const axis of [Vector3.unitX, Vector3.unitY, Vector3.unitZ]) {
      const anchorA = this.worldAnchor(this.bodyA, this.localAnchorA);
      const anchorB = this.worldAnchor(this.bodyB, this.localAnchorB);
      const leverA = anchorA.subtract(this.bodyA.position);
      const leverB = anchorB.subtract(this.bodyB.position);
      const crossA = leverA.cross(axis);
      const crossB = leverB.cross(axis);
      const angularA = this.bodyA.applyInverseInertiaWorld(crossA).cross(leverA).dot(axis);
      const angularB = this.bodyB.applyInverseInertiaWorld(crossB).cross(leverB).dot(axis);
      const effectiveMass = this.bodyA.inverseMass + this.bodyB.inverseMass + angularA + angularB;
      if (effectiveMass <= 1e-12) continue;
      const magnitude = (-anchorB.subtract(anchorA).dot(axis) * this.stiffness) / effectiveMass;
      const impulse = axis.scale(magnitude);
      this.bodyA.applyPositionCorrection(impulse.scale(-this.bodyA.inverseMass));
      this.bodyA.applyOrientationCorrection(
        this.bodyA.applyInverseInertiaWorld(leverA.cross(impulse).scale(-1)),
      );
      this.bodyB.applyPositionCorrection(impulse.scale(this.bodyB.inverseMass));
      this.bodyB.applyOrientationCorrection(
        this.bodyB.applyInverseInertiaWorld(leverB.cross(impulse)),
      );
    }
  }

  private solveAxisAlignment(): void {
    const axisA = this.bodyA.orientation.rotate(this.localAxisA).normalized();
    const axisB = this.bodyB.orientation.rotate(this.localAxisB).normalized();
    const cross = axisA.cross(axisB);
    const sine = cross.length;
    const cosine = Math.max(-1, Math.min(1, axisA.dot(axisB)));
    if (sine <= 1e-12 && cosine >= 0) return;
    let correctionAxis: Vector3;
    let correctionAngle: number;
    if (sine <= 1e-12) {
      correctionAxis =
        Math.abs(axisA.x) < 0.8
          ? axisA.cross(Vector3.unitX).normalized()
          : axisA.cross(Vector3.unitY).normalized();
      correctionAngle = Math.PI;
    } else {
      correctionAxis = cross.scale(1 / sine);
      correctionAngle = Math.atan2(sine, cosine);
    }
    this.correctRelativeAngle(correctionAngle, correctionAxis);
  }

  private correctRelativeAngle(error: number, axis: Vector3): void {
    const normalizedAxis = axis.normalized();
    const inverseA = this.bodyA.applyInverseInertiaWorld(normalizedAxis);
    const inverseB = this.bodyB.applyInverseInertiaWorld(normalizedAxis);
    const effectiveMass = normalizedAxis.dot(inverseA.add(inverseB));
    if (effectiveMass <= 1e-12) return;
    const impulse = normalizedAxis.scale((error * this.stiffness) / effectiveMass);
    this.bodyA.applyOrientationCorrection(this.bodyA.applyInverseInertiaWorld(impulse));
    this.bodyB.applyOrientationCorrection(this.bodyB.applyInverseInertiaWorld(impulse.scale(-1)));
  }

  private worldAnchor(body: Body3D, localAnchor: Vector3): Vector3 {
    return body.position.add(body.orientation.rotate(localAnchor));
  }
}

function wrapAngle(angle: number): number {
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}
