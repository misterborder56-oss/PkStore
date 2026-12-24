import { EPSILON } from "./vector2.js";
import { Vector3 } from "./vector3.js";

/** Unit quaternion used for 3D orientation. */
export class Quaternion {
  public constructor(
    public readonly x = 0,
    public readonly y = 0,
    public readonly z = 0,
    public readonly w = 1,
  ) {}

  public static readonly identity = new Quaternion();

  public static fromAxisAngle(axis: Vector3, radians: number): Quaternion {
    const unitAxis = axis.normalized();
    if (unitAxis.lengthSquared <= EPSILON) return Quaternion.identity;
    const halfAngle = radians / 2;
    const sine = Math.sin(halfAngle);
    return new Quaternion(
      unitAxis.x * sine,
      unitAxis.y * sine,
      unitAxis.z * sine,
      Math.cos(halfAngle),
    ).normalized();
  }

  public get lengthSquared(): number {
    return this.x * this.x + this.y * this.y + this.z * this.z + this.w * this.w;
  }

  public normalized(): Quaternion {
    const magnitude = Math.sqrt(this.lengthSquared);
    if (magnitude <= EPSILON) return Quaternion.identity;
    return new Quaternion(
      this.x / magnitude,
      this.y / magnitude,
      this.z / magnitude,
      this.w / magnitude,
    );
  }

  public conjugate(): Quaternion {
    return new Quaternion(-this.x, -this.y, -this.z, this.w);
  }

  public multiply(other: Quaternion): Quaternion {
    return new Quaternion(
      this.w * other.x + this.x * other.w + this.y * other.z - this.z * other.y,
      this.w * other.y - this.x * other.z + this.y * other.w + this.z * other.x,
      this.w * other.z + this.x * other.y - this.y * other.x + this.z * other.w,
      this.w * other.w - this.x * other.x - this.y * other.y - this.z * other.z,
    );
  }

  public rotate(vector: Vector3): Vector3 {
    const unit = this.normalized();
    const vectorQuaternion = new Quaternion(vector.x, vector.y, vector.z, 0);
    const rotated = unit.multiply(vectorQuaternion).multiply(unit.conjugate());
    return new Vector3(rotated.x, rotated.y, rotated.z);
  }

  public integrateAngularVelocity(angularVelocity: Vector3, deltaSeconds: number): Quaternion {
    const derivative = new Quaternion(
      angularVelocity.x,
      angularVelocity.y,
      angularVelocity.z,
      0,
    ).multiply(this);
    return new Quaternion(
      this.x + 0.5 * derivative.x * deltaSeconds,
      this.y + 0.5 * derivative.y * deltaSeconds,
      this.z + 0.5 * derivative.z * deltaSeconds,
      this.w + 0.5 * derivative.w * deltaSeconds,
    ).normalized();
  }

  public equals(other: Quaternion, tolerance = EPSILON): boolean {
    const direct =
      Math.abs(this.x - other.x) <= tolerance &&
      Math.abs(this.y - other.y) <= tolerance &&
      Math.abs(this.z - other.z) <= tolerance &&
      Math.abs(this.w - other.w) <= tolerance;
    const sameRotation =
      Math.abs(this.x + other.x) <= tolerance &&
      Math.abs(this.y + other.y) <= tolerance &&
      Math.abs(this.z + other.z) <= tolerance &&
      Math.abs(this.w + other.w) <= tolerance;
    return direct || sameRotation;
  }
}
