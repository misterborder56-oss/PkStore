import { EPSILON, Quaternion, Vector3 } from "@pk-physics/math";
import type { Body3D } from "./body.js";
import { BoxShape, SphereShape } from "./shapes.js";

export interface ContactManifold3D {
  bodyA: Body3D;
  bodyB: Body3D;
  /** Unit normal pointing from bodyA toward bodyB. */
  normal: Vector3;
  penetration: number;
  point: Vector3;
}

function supportRadius(box: BoxShape, orientation: Quaternion, axis: Vector3): number {
  const [axisX, axisY, axisZ] = box.getLocalAxes(orientation);
  return (
    box.halfExtents.x * Math.abs(axis.dot(axisX)) +
    box.halfExtents.y * Math.abs(axis.dot(axisY)) +
    box.halfExtents.z * Math.abs(axis.dot(axisZ))
  );
}

function collideSphereSphere(bodyA: Body3D, bodyB: Body3D): ContactManifold3D | null {
  const sphereA = bodyA.shape as SphereShape;
  const sphereB = bodyB.shape as SphereShape;
  const between = bodyB.position.subtract(bodyA.position);
  const radii = sphereA.radius + sphereB.radius;
  const distanceSquared = between.lengthSquared;
  if (distanceSquared > radii * radii) return null;

  const distance = Math.sqrt(distanceSquared);
  const normal = distance <= EPSILON ? Vector3.unitX : between.scale(1 / distance);
  const pointA = bodyA.position.add(normal.scale(sphereA.radius));
  const pointB = bodyB.position.subtract(normal.scale(sphereB.radius));
  return { bodyA, bodyB, normal, penetration: radii - distance, point: pointA.lerp(pointB, 0.5) };
}

function collideSphereBox(sphereBody: Body3D, boxBody: Body3D): ContactManifold3D | null {
  const sphere = sphereBody.shape as SphereShape;
  const box = boxBody.shape as BoxShape;
  const inverseOrientation = boxBody.orientation.conjugate();
  const localCenter = inverseOrientation.rotate(sphereBody.position.subtract(boxBody.position));
  const half = box.halfExtents;
  const closest = new Vector3(
    Math.max(-half.x, Math.min(half.x, localCenter.x)),
    Math.max(-half.y, Math.min(half.y, localCenter.y)),
    Math.max(-half.z, Math.min(half.z, localCenter.z)),
  );
  const localDelta = closest.subtract(localCenter);
  const distanceSquared = localDelta.lengthSquared;
  if (distanceSquared > sphere.radius * sphere.radius) return null;

  let localNormal: Vector3;
  let penetration: number;
  let localContact: Vector3;
  if (distanceSquared > EPSILON * EPSILON) {
    const distance = Math.sqrt(distanceSquared);
    localNormal = localDelta.scale(1 / distance);
    penetration = sphere.radius - distance;
    localContact = closest;
  } else {
    const faceGaps = [
      { gap: half.x - Math.abs(localCenter.x), axis: Vector3.unitX, coordinate: localCenter.x },
      { gap: half.y - Math.abs(localCenter.y), axis: Vector3.unitY, coordinate: localCenter.y },
      { gap: half.z - Math.abs(localCenter.z), axis: Vector3.unitZ, coordinate: localCenter.z },
    ];
    faceGaps.sort((first, second) => first.gap - second.gap);
    const face = faceGaps[0];
    if (!face) return null;
    const outwardSign = face.coordinate >= 0 ? 1 : -1;
    const outward = face.axis.scale(outwardSign);
    localNormal = outward.scale(-1);
    penetration = sphere.radius + face.gap;
    localContact = localCenter.add(outward.scale(face.gap));
  }

  const normal = boxBody.orientation.rotate(localNormal).normalized();
  const boxContact = boxBody.orientation.rotate(localContact).add(boxBody.position);
  const sphereContact = sphereBody.position.add(normal.scale(sphere.radius));
  return {
    bodyA: sphereBody,
    bodyB: boxBody,
    normal,
    penetration,
    point: sphereContact.lerp(boxContact, 0.5),
  };
}

function collideBoxBox(bodyA: Body3D, bodyB: Body3D): ContactManifold3D | null {
  const boxA = bodyA.shape as BoxShape;
  const boxB = bodyB.shape as BoxShape;
  const axesA = boxA.getLocalAxes(bodyA.orientation);
  const axesB = boxB.getLocalAxes(bodyB.orientation);
  const candidateAxes: Vector3[] = [...axesA, ...axesB];
  for (const axisA of axesA) {
    for (const axisB of axesB) candidateAxes.push(axisA.cross(axisB));
  }

  let minimumOverlap = Number.POSITIVE_INFINITY;
  let minimumAxis = Vector3.zero;
  const centersDirection = bodyB.position.subtract(bodyA.position);
  for (const candidate of candidateAxes) {
    const axis = candidate.normalized();
    if (axis.lengthSquared <= EPSILON) continue;
    const radiusA = supportRadius(boxA, bodyA.orientation, axis);
    const radiusB = supportRadius(boxB, bodyB.orientation, axis);
    const centerDistance = Math.abs(centersDirection.dot(axis));
    const overlap = radiusA + radiusB - centerDistance;
    if (overlap < -EPSILON) return null;
    if (overlap < minimumOverlap) {
      minimumOverlap = Math.max(0, overlap);
      minimumAxis = centersDirection.dot(axis) < 0 ? axis.scale(-1) : axis;
    }
  }

  return {
    bodyA,
    bodyB,
    normal: minimumAxis,
    penetration: minimumOverlap,
    point: boxA
      .support(minimumAxis, bodyA.position, bodyA.orientation)
      .lerp(boxB.support(minimumAxis.scale(-1), bodyB.position, bodyB.orientation), 0.5),
  };
}

export function collideBodies(bodyA: Body3D, bodyB: Body3D): ContactManifold3D | null {
  if (
    !bodyA.shape
      .computeAabb(bodyA.position, bodyA.orientation)
      .overlaps(bodyB.shape.computeAabb(bodyB.position, bodyB.orientation))
  ) {
    return null;
  }

  if (bodyA.shape.kind === "sphere" && bodyB.shape.kind === "sphere") {
    return collideSphereSphere(bodyA, bodyB);
  }
  if (bodyA.shape.kind === "box" && bodyB.shape.kind === "box") {
    return collideBoxBox(bodyA, bodyB);
  }
  if (bodyA.shape.kind === "sphere" && bodyB.shape.kind === "box") {
    return collideSphereBox(bodyA, bodyB);
  }

  const reversed = collideSphereBox(bodyB, bodyA);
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

export function collisionFilterAllows(bodyA: Body3D, bodyB: Body3D): boolean {
  if (bodyA.groupIndex !== 0 && bodyA.groupIndex === bodyB.groupIndex) {
    return bodyA.groupIndex > 0;
  }
  return (bodyA.maskBits & bodyB.categoryBits) !== 0 && (bodyB.maskBits & bodyA.categoryBits) !== 0;
}
