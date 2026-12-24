export const EPSILON = 1e-9;

export class Vector2 {
  public constructor(
    public readonly x = 0,
    public readonly y = 0,
  ) {}

  public static readonly zero = new Vector2(0, 0);
  public static readonly one = new Vector2(1, 1);

  public static fromAngle(radians: number): Vector2 {
    return new Vector2(Math.cos(radians), Math.sin(radians));
  }

  public get lengthSquared(): number {
    return this.x * this.x + this.y * this.y;
  }

  public get length(): number {
    return Math.sqrt(this.lengthSquared);
  }

  public get angle(): number {
    return Math.atan2(this.y, this.x);
  }

  public add(other: Vector2): Vector2 {
    return new Vector2(this.x + other.x, this.y + other.y);
  }

  public subtract(other: Vector2): Vector2 {
    return new Vector2(this.x - other.x, this.y - other.y);
  }

  public scale(factor: number): Vector2 {
    return new Vector2(this.x * factor, this.y * factor);
  }

  public divide(divisor: number): Vector2 {
    if (Math.abs(divisor) <= EPSILON) throw new RangeError("Cannot divide a vector by zero.");
    return this.scale(1 / divisor);
  }

  public dot(other: Vector2): number {
    return this.x * other.x + this.y * other.y;
  }

  public cross(other: Vector2): number {
    return this.x * other.y - this.y * other.x;
  }

  public perpendicular(): Vector2 {
    return new Vector2(-this.y, this.x);
  }

  public normalized(): Vector2 {
    const magnitude = this.length;
    return magnitude <= EPSILON ? Vector2.zero : this.scale(1 / magnitude);
  }

  public withLength(length: number): Vector2 {
    return this.normalized().scale(length);
  }

  public rotated(radians: number): Vector2 {
    const cosine = Math.cos(radians);
    const sine = Math.sin(radians);
    return new Vector2(this.x * cosine - this.y * sine, this.x * sine + this.y * cosine);
  }

  public distanceTo(other: Vector2): number {
    return this.subtract(other).length;
  }

  public lerp(other: Vector2, amount: number): Vector2 {
    return this.add(other.subtract(this).scale(amount));
  }

  public equals(other: Vector2, tolerance = EPSILON): boolean {
    return Math.abs(this.x - other.x) <= tolerance && Math.abs(this.y - other.y) <= tolerance;
  }

  public toArray(): [number, number] {
    return [this.x, this.y];
  }
}
