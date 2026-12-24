import { Vector2 } from "./vector2.js";

export class Aabb2 {
  public constructor(
    public readonly min: Vector2,
    public readonly max: Vector2,
  ) {
    if (min.x > max.x || min.y > max.y)
      throw new RangeError("AABB minimum must not exceed maximum.");
  }

  public static fromCenterHalfExtents(center: Vector2, halfExtents: Vector2): Aabb2 {
    const absoluteExtents = new Vector2(Math.abs(halfExtents.x), Math.abs(halfExtents.y));
    return new Aabb2(center.subtract(absoluteExtents), center.add(absoluteExtents));
  }

  public get center(): Vector2 {
    return this.min.add(this.max).scale(0.5);
  }

  public get halfExtents(): Vector2 {
    return this.max.subtract(this.min).scale(0.5);
  }

  public overlaps(other: Aabb2): boolean {
    return (
      this.min.x <= other.max.x &&
      this.max.x >= other.min.x &&
      this.min.y <= other.max.y &&
      this.max.y >= other.min.y
    );
  }

  public contains(point: Vector2): boolean {
    return (
      point.x >= this.min.x &&
      point.x <= this.max.x &&
      point.y >= this.min.y &&
      point.y <= this.max.y
    );
  }

  public expanded(amount: number): Aabb2 {
    const margin = new Vector2(amount, amount);
    return new Aabb2(this.min.subtract(margin), this.max.add(margin));
  }

  public union(other: Aabb2): Aabb2 {
    return new Aabb2(
      new Vector2(Math.min(this.min.x, other.min.x), Math.min(this.min.y, other.min.y)),
      new Vector2(Math.max(this.max.x, other.max.x), Math.max(this.max.y, other.max.y)),
    );
  }
}
