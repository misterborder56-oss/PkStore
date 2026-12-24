import { EPSILON, Vector2 } from "@pk-physics/math";
import type { Body2D } from "./body.js";
import { CircleShape, PolygonShape } from "./shapes.js";

export interface Ray2D {
  origin: Vector2;
  direction: Vector2;
  maxDistance?: number;
}

export interface RayHit2D {
  body: Body2D;
  point: Vector2;
  normal: Vector2;
  distance: number;
}

function closestPointOnSegment(point: Vector2, start: Vector2, end: Vector2): Vector2 {
  const segment = end.subtract(start);
  const lengthSquared = segment.lengthSquared;
  if (lengthSquared <= EPSILON) return start;
  const amount = Math.max(0, Math.min(1, point.subtract(start).dot(segment) / lengthSquared));
  return start.add(segment.scale(amount));
}

export function overlapsCircle(body: Body2D, center: Vector2, radius: number): boolean {
  if (body.shape.kind === "circle") {
    const circle = body.shape as CircleShape;
    const totalRadius = circle.radius + radius;
    return body.position.subtract(center).lengthSquared <= totalRadius * totalRadius;
  }

  const polygon = body.shape as PolygonShape;
  const vertices = polygon.worldVertices(body.position, body.rotation);
  if (polygon.containsPoint(center, body.position, body.rotation)) return true;
  for (let index = 0; index < vertices.length; index += 1) {
    const start = vertices[index];
    const end = vertices[(index + 1) % vertices.length];
    if (!start || !end) continue;
    if (
      closestPointOnSegment(center, start, end).subtract(center).lengthSquared <=
      radius * radius
    ) {
      return true;
    }
  }
  return false;
}

export function raycastBody(body: Body2D, ray: Required<Ray2D>): RayHit2D | null {
  const direction = ray.direction.normalized();
  if (direction.lengthSquared <= EPSILON) throw new RangeError("Ray direction must not be zero.");
  if (body.shape.kind === "circle") return raycastCircle(body, ray, direction);
  return raycastPolygon(body, ray, direction);
}

function raycastCircle(body: Body2D, ray: Required<Ray2D>, direction: Vector2): RayHit2D | null {
  const circle = body.shape as CircleShape;
  const offset = ray.origin.subtract(body.position);
  const linear = offset.dot(direction);
  const constant = offset.lengthSquared - circle.radius * circle.radius;
  const discriminant = linear * linear - constant;
  if (discriminant < 0) return null;

  const root = Math.sqrt(discriminant);
  let distance = -linear - root;
  if (distance < 0) distance = -linear + root;
  if (distance < 0 || distance > ray.maxDistance) return null;

  const point = ray.origin.add(direction.scale(distance));
  return {
    body,
    point,
    normal: point.subtract(body.position).normalized(),
    distance,
  };
}

function raycastPolygon(body: Body2D, ray: Required<Ray2D>, direction: Vector2): RayHit2D | null {
  const polygon = body.shape as PolygonShape;
  const vertices = polygon.worldVertices(body.position, body.rotation);
  let nearestHit: RayHit2D | null = null;

  for (let index = 0; index < vertices.length; index += 1) {
    const start = vertices[index];
    const end = vertices[(index + 1) % vertices.length];
    if (!start || !end) continue;
    const edge = end.subtract(start);
    const denominator = direction.cross(edge);
    if (Math.abs(denominator) <= EPSILON) continue;

    const offset = start.subtract(ray.origin);
    const distance = offset.cross(edge) / denominator;
    const edgeAmount = offset.cross(direction) / denominator;
    if (distance < 0 || distance > ray.maxDistance || edgeAmount < 0 || edgeAmount > 1) continue;
    if (nearestHit && nearestHit.distance <= distance) continue;

    const point = ray.origin.add(direction.scale(distance));
    let normal = edge.perpendicular().scale(-1).normalized();
    if (normal.dot(direction) > 0) normal = normal.scale(-1);
    nearestHit = { body, point, normal, distance };
  }

  return nearestHit;
}
