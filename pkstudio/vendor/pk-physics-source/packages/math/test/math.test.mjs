import assert from "node:assert/strict";
import { test } from "node:test";

import { Aabb2, Aabb3, Matrix3, Matrix4, Quaternion, Vector2, Vector3 } from "../dist/index.js";

test("Vector2 normalizes and rotates without mutating the source", () => {
  const vector = new Vector2(3, 4);
  assert.equal(vector.normalized().length, 1);
  assert.ok(vector.rotated(Math.PI / 2).equals(new Vector2(-4, 3), 1e-9));
  assert.deepEqual(vector.toArray(), [3, 4]);
});

test("Vector3 cross product is perpendicular to both inputs", () => {
  const cross = Vector3.unitX.cross(Vector3.unitY);
  assert.ok(cross.equals(Vector3.unitZ));
  assert.equal(cross.dot(Vector3.unitX), 0);
  assert.equal(cross.dot(Vector3.unitY), 0);
});

test("quaternion rotates a vector around an axis", () => {
  const rotation = Quaternion.fromAxisAngle(Vector3.unitZ, Math.PI / 2);
  assert.ok(rotation.rotate(Vector3.unitX).equals(Vector3.unitY, 1e-9));
});

test("AABB overlap and containment include touching boundaries", () => {
  const first = Aabb2.fromCenterHalfExtents(Vector2.zero, new Vector2(1, 1));
  const touching = Aabb2.fromCenterHalfExtents(new Vector2(2, 0), new Vector2(1, 1));
  assert.equal(first.overlaps(touching), true);
  assert.equal(first.contains(Vector2.zero), true);

  const box3 = Aabb3.fromCenterHalfExtents(Vector3.zero, Vector3.one);
  assert.equal(box3.contains(new Vector3(1, 1, 1)), true);
});

test("Matrix3 composes 2D translation, rotation, and scale and inverts the result", () => {
  const matrix = Matrix3.translation2D(new Vector2(2, 3))
    .multiply(Matrix3.rotation2D(Math.PI / 2))
    .multiply(Matrix3.scale2D(new Vector2(2, 1)));
  const transformed = matrix.transformPoint(new Vector2(1, 0));
  assert.ok(transformed.equals(new Vector2(2, 5), 1e-9));
  assert.ok(matrix.inverse().transformPoint(transformed).equals(new Vector2(1, 0), 1e-9));
  assert.throws(() => Matrix3.scale2D(new Vector2(0, 1)).inverse(), RangeError);
});

test("Matrix4 transforms 3D points and directions and inverts a TRS transform", () => {
  const matrix = Matrix4.fromTRS(
    new Vector3(2, 3, 4),
    Quaternion.fromAxisAngle(Vector3.unitY, Math.PI / 2),
    new Vector3(2, 1, 1),
  );
  const transformed = matrix.transformPoint(Vector3.unitX);
  assert.ok(transformed.equals(new Vector3(2, 3, 2), 1e-9));
  assert.ok(matrix.transformDirection(Vector3.unitX).equals(new Vector3(0, 0, -2), 1e-9));
  assert.ok(matrix.inverse().transformPoint(transformed).equals(Vector3.unitX, 1e-9));
  assert.throws(() => Matrix4.scale(new Vector3(0, 1, 1)).inverse(), RangeError);
});
