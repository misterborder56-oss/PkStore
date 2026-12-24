import { EPSILON } from "./vector2.js";

export class Vector3 {
  public constructor(
    public readonly x = 0,
    public readonly y = 0,
    public readonly z = 0,
  ) {}

  public static readonly zero = new Vector3(0, 0, 0);
  public static readonly one = new Vector3(1, 1, 1);
  public static readonly unitX = new Vector3(1, 0, 0);
  public static readonly unitY = new Vector3(0, 1, 0);
  public static readonly unitZ = new Vector3(0, 0, 1);

  public get lengthSquared(): number {
    return this.x * this.x + this.y * this.y + this.z * this.z;
  }

  public get length(): number {
    return Math.sqrt(this.lengthSquared);
  }

  public add(other: Vector3): Vector3 {
    return new Vector3(this.x + other.x, this.y + other.y, this.z + other.z);
  }

  public subtract(other: Vector3): Vector3 {
    return new Vector3(this.x - other.x, this.y - other.y, this.z - other.z);
  }

  public scale(factor: number): Vector3 {
    return new Vector3(this.x * factor, this.y * factor, this.z * factor);
  }

  public divide(divisor: number): Vector3 {
    if (Math.abs(divisor) <= EPSILON) throw new RangeError("Cannot divide a vector by zero.");
    return this.scale(1 / divisor);
  }

  public dot(other: Vector3): number {
    return this.x * other.x + this.y * other.y + this.z * other.z;
  }

  public cross(other: Vector3): Vector3 {
    return new Vector3(
      this.y * other.z - this.z * other.y,
      this.z * other.x - this.x * other.z,
      this.x * other.y - this.y * other.x,
    );
  }

  public normalized(): Vector3 {
    const magnitude = this.length;
    return magnitude <= EPSILON ? Vector3.zero : this.scale(1 / magnitude);
  }

  public distanceTo(other: Vector3): number {
    return this.subtract(other).length;
  }

  public lerp(other: Vector3, amount: number): Vector3 {
    return this.add(other.subtract(this).scale(amount));
  }

  public equals(other: Vector3, tolerance = EPSILON): boolean {
    return (
      Math.abs(this.x - other.x) <= tolerance &&
      Math.abs(this.y - other.y) <= tolerance &&
      Math.abs(this.z - other.z) <= tolerance
    );
  }

  public toArray(): [number, number, number] {
    return [this.x, this.y, this.z];
  }
}
