import { Vector3 } from "./vector3.js";

export class Aabb3 {
  public constructor(
    public readonly min: Vector3,
    public readonly max: Vector3,
  ) {
    if (min.x > max.x || min.y > max.y || min.z > max.z)
      throw new RangeError("AABB minimum must not exceed maximum.");
  }

  public static fromCenterHalfExtents(center: Vector3, halfExtents: Vector3): Aabb3 {
    const absoluteExtents = new Vector3(
      Math.abs(halfExtents.x),
      Math.abs(halfExtents.y),
      Math.abs(halfExtents.z),
    );
    return new Aabb3(center.subtract(absoluteExtents), center.add(absoluteExtents));
  }

  public get center(): Vector3 {
    return this.min.add(this.max).scale(0.5);
  }

  public get halfExtents(): Vector3 {
    return this.max.subtract(this.min).scale(0.5);
  }

  public overlaps(other: Aabb3): boolean {
    return (
      this.min.x <= other.max.x &&
      this.max.x >= other.min.x &&
      this.min.y <= other.max.y &&
      this.max.y >= other.min.y &&
      this.min.z <= other.max.z &&
      this.max.z >= other.min.z
    );
  }

  public contains(point: Vector3): boolean {
    return (
      point.x >= this.min.x &&
      point.x <= this.max.x &&
      point.y >= this.min.y &&
      point.y <= this.max.y &&
      point.z >= this.min.z &&
      point.z <= this.max.z
    );
  }

  public union(other: Aabb3): Aabb3 {
    return new Aabb3(
      new Vector3(
        Math.min(this.min.x, other.min.x),
        Math.min(this.min.y, other.min.y),
        Math.min(this.min.z, other.min.z),
      ),
      new Vector3(
        Math.max(this.max.x, other.max.x),
        Math.max(this.max.y, other.max.y),
        Math.max(this.max.z, other.max.z),
      ),
    );
  }
}
