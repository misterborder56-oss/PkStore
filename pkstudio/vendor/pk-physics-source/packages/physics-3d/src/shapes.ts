import { Aabb3, EPSILON, Quaternion, Vector3 } from "@pk-physics/math";

export interface Shape3D {
  readonly kind: "sphere" | "box";
  readonly volume: number;
  readonly inertiaPerMass: Vector3;
  readonly minFeatureSize: number;
  computeAabb(position: Vector3, orientation: Quaternion): Aabb3;
  containsPoint(point: Vector3, position: Vector3, orientation: Quaternion): boolean;
  support(direction: Vector3, position: Vector3, orientation: Quaternion): Vector3;
}

export class SphereShape implements Shape3D {
  public readonly kind = "sphere" as const;
  public readonly volume: number;
  public readonly inertiaPerMass: Vector3;
  public readonly minFeatureSize: number;

  public constructor(public readonly radius: number) {
    if (!Number.isFinite(radius) || radius <= 0) {
      throw new RangeError("Sphere radius must be finite and greater than zero.");
    }
    this.volume = (4 / 3) * Math.PI * radius ** 3;
    const inertia = 0.4 * radius * radius;
    this.inertiaPerMass = new Vector3(inertia, inertia, inertia);
    this.minFeatureSize = 2 * radius;
  }

  public computeAabb(position: Vector3): Aabb3 {
    return Aabb3.fromCenterHalfExtents(
      position,
      new Vector3(this.radius, this.radius, this.radius),
    );
  }

  public containsPoint(point: Vector3, position: Vector3): boolean {
    return point.subtract(position).lengthSquared <= this.radius * this.radius;
  }

  public support(direction: Vector3, position: Vector3): Vector3 {
    return position.add(direction.normalized().scale(this.radius));
  }
}

export class BoxShape implements Shape3D {
  public readonly kind = "box" as const;
  public readonly volume: number;
  public readonly inertiaPerMass: Vector3;
  public readonly minFeatureSize: number;

  public constructor(public readonly halfExtents: Vector3) {
    if (
      ![halfExtents.x, halfExtents.y, halfExtents.z].every(
        (component) => Number.isFinite(component) && component > 0,
      )
    ) {
      throw new RangeError("Box half-extents must be finite and greater than zero.");
    }
    this.volume = 8 * halfExtents.x * halfExtents.y * halfExtents.z;
    this.inertiaPerMass = new Vector3(
      (halfExtents.y ** 2 + halfExtents.z ** 2) / 3,
      (halfExtents.x ** 2 + halfExtents.z ** 2) / 3,
      (halfExtents.x ** 2 + halfExtents.y ** 2) / 3,
    );
    this.minFeatureSize = 2 * Math.min(halfExtents.x, halfExtents.y, halfExtents.z);
  }

  public getLocalAxes(orientation: Quaternion): readonly [Vector3, Vector3, Vector3] {
    return [
      orientation.rotate(Vector3.unitX),
      orientation.rotate(Vector3.unitY),
      orientation.rotate(Vector3.unitZ),
    ];
  }

  public computeAabb(position: Vector3, orientation: Quaternion): Aabb3 {
    const [axisX, axisY, axisZ] = this.getLocalAxes(orientation);
    const extents = new Vector3(
      Math.abs(axisX.x) * this.halfExtents.x +
        Math.abs(axisY.x) * this.halfExtents.y +
        Math.abs(axisZ.x) * this.halfExtents.z,
      Math.abs(axisX.y) * this.halfExtents.x +
        Math.abs(axisY.y) * this.halfExtents.y +
        Math.abs(axisZ.y) * this.halfExtents.z,
      Math.abs(axisX.z) * this.halfExtents.x +
        Math.abs(axisY.z) * this.halfExtents.y +
        Math.abs(axisZ.z) * this.halfExtents.z,
    );
    return Aabb3.fromCenterHalfExtents(position, extents);
  }

  public containsPoint(point: Vector3, position: Vector3, orientation: Quaternion): boolean {
    const localPoint = orientation.conjugate().rotate(point.subtract(position));
    return (
      Math.abs(localPoint.x) <= this.halfExtents.x + EPSILON &&
      Math.abs(localPoint.y) <= this.halfExtents.y + EPSILON &&
      Math.abs(localPoint.z) <= this.halfExtents.z + EPSILON
    );
  }

  public support(direction: Vector3, position: Vector3, orientation: Quaternion): Vector3 {
    const localDirection = orientation.conjugate().rotate(direction);
    const localPoint = new Vector3(
      localDirection.x >= 0 ? this.halfExtents.x : -this.halfExtents.x,
      localDirection.y >= 0 ? this.halfExtents.y : -this.halfExtents.y,
      localDirection.z >= 0 ? this.halfExtents.z : -this.halfExtents.z,
    );
    return orientation.rotate(localPoint).add(position);
  }
}
