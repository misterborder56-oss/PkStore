import { EPSILON, Vector2 } from "@pk-physics/math";
import type { Body2D } from "./body.js";
import { CircleShape, PolygonShape } from "./shapes.js";

export interface ContactManifold2D {
  bodyA: Body2D;
  bodyB: Body2D;
  /** Unit normal pointing from bodyA toward bodyB. */
  normal: Vector2;
  penetration: number;
  point: Vector2;
}

function project(vertices: readonly Vector2[], axis: Vector2): readonly [number, number] {
  let minimum = Number.POSITIVE_INFINITY;
  let maximum = Number.NEGATIVE_INFINITY;
  for (const vertex of vertices) {
    const projection = vertex.dot(axis);
    minimum = Math.min(minimum, projection);
    maximum = Math.max(maximum, projection);
  }
  return [minimum, maximum];
}

function polygonAxes(vertices: readonly Vector2[]): Vector2[] {
  const axes: Vector2[] = [];
  for (let index = 0; index < vertices.length; index += 1) {
    const current = vertices[index];
    const next = vertices[(index + 1) % vertices.length];
    if (!current || !next) continue;
    const axis = next.subtract(current).perpendicular().normalized();
    if (axis.lengthSquared > EPSILON) axes.push(axis);
  }
  return axes;
}

function average(points: readonly Vector2[]): Vector2 {
  if (points.length === 0) return Vector2.zero;
  return points.reduce((sum, point) => sum.add(point), Vector2.zero).scale(1 / points.length);
}

function polygonCenter(vertices: readonly Vector2[]): Vector2 {
  return average(vertices);
}

function pointInPolygon(point: Vector2, vertices: readonly Vector2[]): boolean {
  for (let index = 0; index < vertices.length; index += 1) {
    const current = vertices[index];
    const next = vertices[(index + 1) % vertices.length];
    if (!current || !next) continue;
    if (next.subtract(current).cross(point.subtract(current)) < -EPSILON) return false;
  }
  return true;
}

function support(vertices: readonly Vector2[], direction: Vector2): Vector2 {
  let best = vertices[0] ?? Vector2.zero;
  let bestProjection = best.dot(direction);
  for (const vertex of vertices.slice(1)) {
    const projection = vertex.dot(direction);
    if (projection > bestProjection) {
      best = vertex;
      bestProjection = projection;
    }
  }
  return best;
}

function closestPointOnSegment(point: Vector2, start: Vector2, end: Vector2): Vector2 {
  const segment = end.subtract(start);
  const lengthSquared = segment.lengthSquared;
  if (lengthSquared <= EPSILON) return start;
  const amount = Math.max(0, Math.min(1, point.subtract(start).dot(segment) / lengthSquared));
  return start.add(segment.scale(amount));
}

function collideCircleCircle(bodyA: Body2D, bodyB: Body2D): ContactManifold2D | null {
  const shapeA = bodyA.shape as CircleShape;
  const shapeB = bodyB.shape as CircleShape;
  const between = bodyB.position.subtract(bodyA.position);
  const distanceSquared = between.lengthSquared;
  const radii = shapeA.radius + shapeB.radius;
  if (distanceSquared > radii * radii) return null;

  const distance = Math.sqrt(distanceSquared);
  const normal = distance <= EPSILON ? new Vector2(1, 0) : between.scale(1 / distance);
  const pointA = bodyA.position.add(normal.scale(shapeA.radius));
  const pointB = bodyB.position.subtract(normal.scale(shapeB.radius));
  return {
    bodyA,
    bodyB,
    normal,
    penetration: radii - distance,
    point: pointA.lerp(pointB, 0.5),
  };
}

function collidePolygonPolygon(bodyA: Body2D, bodyB: Body2D): ContactManifold2D | null {
  const shapeA = bodyA.shape as PolygonShape;
  const shapeB = bodyB.shape as PolygonShape;
  const verticesA = shapeA.worldVertices(bodyA.position, bodyA.rotation);
  const verticesB = shapeB.worldVertices(bodyB.position, bodyB.rotation);
  const axes = [...polygonAxes(verticesA), ...polygonAxes(verticesB)];
  let minimumOverlap = Number.POSITIVE_INFINITY;
  let minimumAxis = Vector2.zero;

  for (const rawAxis of axes) {
    const [minimumA, maximumA] = project(verticesA, rawAxis);
    const [minimumB, maximumB] = project(verticesB, rawAxis);
    const overlap = Math.min(maximumA, maximumB) - Math.max(minimumA, minimumB);
    if (overlap < -EPSILON) return null;
    if (overlap < minimumOverlap) {
      minimumOverlap = Math.max(0, overlap);
      minimumAxis = rawAxis;
    }
  }

  const centersDirection = polygonCenter(verticesB).subtract(polygonCenter(verticesA));
  if (centersDirection.dot(minimumAxis) < 0) minimumAxis = minimumAxis.scale(-1);

  const contactCandidates = [
    ...verticesA.filter((vertex) => pointInPolygon(vertex, verticesB)),
    ...verticesB.filter((vertex) => pointInPolygon(vertex, verticesA)),
  ];
  const point =
    contactCandidates.length > 0
      ? average(contactCandidates)
      : support(verticesA, minimumAxis).lerp(support(verticesB, minimumAxis.scale(-1)), 0.5);

  return { bodyA, bodyB, normal: minimumAxis, penetration: minimumOverlap, point };
}

function collideCirclePolygon(circleBody: Body2D, polygonBody: Body2D): ContactManifold2D | null {
  const circle = circleBody.shape as CircleShape;
  const polygon = polygonBody.shape as PolygonShape;
  const vertices = polygon.worldVertices(polygonBody.position, polygonBody.rotation);
  const axes = polygonAxes(vertices);
  let closestVertex = vertices[0] ?? polygonBody.position;
  let closestDistanceSquared = circleBody.position.subtract(closestVertex).lengthSquared;
  for (const vertex of vertices.slice(1)) {
    const distanceSquared = circleBody.position.subtract(vertex).lengthSquared;
    if (distanceSquared < closestDistanceSquared) {
      closestVertex = vertex;
      closestDistanceSquared = distanceSquared;
    }
  }
  const vertexAxis = closestVertex.subtract(circleBody.position).normalized();
  if (vertexAxis.lengthSquared > EPSILON) axes.push(vertexAxis);

  let minimumOverlap = Number.POSITIVE_INFINITY;
  let minimumAxis = Vector2.zero;
  for (const rawAxis of axes) {
    const centerProjection = circleBody.position.dot(rawAxis);
    const [minimumPolygon, maximumPolygon] = project(vertices, rawAxis);
    const minimumCircle = centerProjection - circle.radius;
    const maximumCircle = centerProjection + circle.radius;
    const overlap =
      Math.min(maximumCircle, maximumPolygon) - Math.max(minimumCircle, minimumPolygon);
    if (overlap < -EPSILON) return null;
    if (overlap < minimumOverlap) {
      minimumOverlap = Math.max(0, overlap);
      minimumAxis = rawAxis;
    }
  }

  const circleInside = pointInPolygon(circleBody.position, vertices);
  const direction = polygonCenter(vertices).subtract(circleBody.position);
  if (
    direction.dot(minimumAxis) < 0 ||
    (circleInside && Math.abs(direction.dot(minimumAxis)) <= EPSILON)
  ) {
    minimumAxis = minimumAxis.scale(-1);
  }

  let closestPoint = vertices[0] ?? polygonBody.position;
  let boundaryDistanceSquared = Number.POSITIVE_INFINITY;
  for (let index = 0; index < vertices.length; index += 1) {
    const start = vertices[index];
    const end = vertices[(index + 1) % vertices.length];
    if (!start || !end) continue;
    const candidate = closestPointOnSegment(circleBody.position, start, end);
    const distanceSquared = circleBody.position.subtract(candidate).lengthSquared;
    if (distanceSquared < boundaryDistanceSquared) {
      closestPoint = candidate;
      boundaryDistanceSquared = distanceSquared;
    }
  }
  const circleSurface = circleBody.position.add(minimumAxis.scale(circle.radius));
  return {
    bodyA: circleBody,
    bodyB: polygonBody,
    normal: minimumAxis,
    penetration: minimumOverlap,
    point: circleSurface.lerp(closestPoint, 0.5),
  };
}

/** Returns a narrow-phase contact with its normal oriented from A to B. */
export function collideBodies(bodyA: Body2D, bodyB: Body2D): ContactManifold2D | null {
  if (
    !bodyA.shape
      .computeAabb(bodyA.position, bodyA.rotation)
      .overlaps(bodyB.shape.computeAabb(bodyB.position, bodyB.rotation))
  ) {
    return null;
  }

  if (bodyA.shape.kind === "circle" && bodyB.shape.kind === "circle") {
    return collideCircleCircle(bodyA, bodyB);
  }
  if (bodyA.shape.kind === "polygon" && bodyB.shape.kind === "polygon") {
    return collidePolygonPolygon(bodyA, bodyB);
  }
  if (bodyA.shape.kind === "circle" && bodyB.shape.kind === "polygon") {
    return collideCirclePolygon(bodyA, bodyB);
  }

  const reversed = collideCirclePolygon(bodyB, bodyA);
  return reversed
    ? {
        bodyA,
        bodyB,
        normal: reversed.normal.scale(-1),
        penetration: reversed.penetration,
        point: reversed.point,
      }
    : null;
}

export function collisionFilterAllows(bodyA: Body2D, bodyB: Body2D): boolean {
  if (bodyA.groupIndex !== 0 && bodyA.groupIndex === bodyB.groupIndex) {
    return bodyA.groupIndex > 0;
  }
  return (bodyA.maskBits & bodyB.categoryBits) !== 0 && (bodyB.maskBits & bodyA.categoryBits) !== 0;
}
