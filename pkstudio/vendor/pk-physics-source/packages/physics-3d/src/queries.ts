import { EPSILON, Quaternion, Vector3 } from "@pk-physics/math";
import type { Body3D } from "./body.js";
import { BoxShape, SphereShape } from "./shapes.js";

export interface Ray3D {
  origin: Vector3;
  direction: Vector3;
  maxDistance?: number;
}

export interface RayHit3D {
  body: Body3D;
  point: Vector3;
  normal: Vector3;
  distance: number;
}

export function overlapsSphere(body: Body3D, center: Vector3, radius: number): boolean {
  if (body.shape.kind === "sphere") {
    const sphere = body.shape as SphereShape;
    const totalRadius = sphere.radius + radius;
    return body.position.subtract(center).lengthSquared <= totalRadius * totalRadius;
  }
  const box = body.shape as BoxShape;
  const localCenter = body.orientation.conjugate().rotate(center.subtract(body.position));
  const half = box.halfExtents;
  const closest = new Vector3(
    Math.max(-half.x, Math.min(half.x, localCenter.x)),
    Math.max(-half.y, Math.min(half.y, localCenter.y)),
    Math.max(-half.z, Math.min(half.z, localCenter.z)),
  );
  return closest.subtract(localCenter).lengthSquared <= radius * radius;
}

export function raycastBody(body: Body3D, ray: Required<Ray3D>): RayHit3D | null {
  const direction = ray.direction.normalized();
  if (direction.lengthSquared <= EPSILON) throw new RangeError("Ray direction must not be zero.");
  if (body.shape.kind === "sphere") return raycastSphere(body, ray, direction);
  return raycastBox(body, ray, direction);
}

function raycastSphere(body: Body3D, ray: Required<Ray3D>, direction: Vector3): RayHit3D | null {
  const sphere = body.shape as SphereShape;
  const offset = ray.origin.subtract(body.position);
  const linear = offset.dot(direction);
  const constant = offset.lengthSquared - sphere.radius * sphere.radius;
  const discriminant = linear * linear - constant;
  if (discriminant < 0) return null;

  const root = Math.sqrt(discriminant);
  let distance = -linear - root;
  if (distance < 0) distance = -linear + root;
  if (distance < 0 || distance > ray.maxDistance) return null;
  const point = ray.origin.add(direction.scale(distance));
  return { body, point, normal: point.subtract(body.position).normalized(), distance };
}

function raycastBox(body: Body3D, ray: Required<Ray3D>, direction: Vector3): RayHit3D | null {
  const box = body.shape as BoxShape;
  const inverseOrientation: Quaternion = body.orientation.conjugate();
  const localOrigin = inverseOrientation.rotate(ray.origin.subtract(body.position));
  const localDirection = inverseOrientation.rotate(direction);
  const half = box.halfExtents;
  const originComponents = localOrigin.toArray();
  const directionComponents = localDirection.toArray();
  const halfComponents = half.toArray();
  let nearDistance = Number.NEGATIVE_INFINITY;
  let farDistance = Number.POSITIVE_INFINITY;
  let nearNormal = Vector3.zero;
  let farNormal = Vector3.zero;

  for (let axis = 0; axis < 3; axis += 1) {
    const origin = originComponents[axis];
    const component = directionComponents[axis];
    const extent = halfComponents[axis];
    if (origin === undefined || component === undefined || extent === undefined) continue;
    if (Math.abs(component) <= EPSILON) {
      if (origin < -extent || origin > extent) return null;
      continue;
    }

    let first = (-extent - origin) / component;
    let second = (extent - origin) / component;
    let firstNormal = axisVector(axis, -1);
    let secondNormal = axisVector(axis, 1);
    if (first > second) {
      [first, second] = [second, first];
      [firstNormal, secondNormal] = [secondNormal, firstNormal];
    }
    if (first > nearDistance) {
      nearDistance = first;
      nearNormal = firstNormal;
    }
    if (second < farDistance) {
      farDistance = second;
      farNormal = secondNormal;
    }
    if (nearDistance > farDistance) return null;
  }

  const fromInside = nearDistance < 0;
  const distance = fromInside ? farDistance : nearDistance;
  if (distance < 0 || distance > ray.maxDistance) return null;
  const localNormal = fromInside ? farNormal : nearNormal;
  const point = ray.origin.add(direction.scale(distance));
  return {
    body,
    point,
    normal: body.orientation.rotate(localNormal).normalized(),
    distance,
  };
}

function axisVector(axis: number, direction: -1 | 1): Vector3 {
  if (axis === 0) return new Vector3(direction, 0, 0);
  if (axis === 1) return new Vector3(0, direction, 0);
  return new Vector3(0, 0, direction);
}
