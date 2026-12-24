import assert from "node:assert/strict";
import { test } from "node:test";

import { Vector2, Vector3 } from "@pk-physics/math";
import { Body2D, CircleShape, World2D } from "@pk-physics/physics-2d";
import { Body3D, SphereShape, World3D } from "@pk-physics/physics-3d";
import { WorldHistory2D, WorldHistory3D } from "../dist/index.js";

test("2D history restores frames, returns copies, and evicts the oldest frame", () => {
  const world = new World2D({ gravity: Vector2.zero });
  const body = world.addBody(new Body2D({ shape: new CircleShape(0.5) }));
  const history = new WorldHistory2D(world, 2);

  history.record();
  body.position = new Vector2(1, 0);
  history.record();
  body.position = new Vector2(2, 0);
  history.record();

  assert.equal(history.length, 2);
  const frame = history.frame(0);
  assert.deepEqual(frame.bodies[0]?.position, [1, 0]);
  if (frame.bodies[0]) frame.bodies[0].position[0] = 99;
  assert.deepEqual(history.frame(0).bodies[0]?.position, [1, 0]);

  history.restore(0);
  assert.equal(body.position.x, 1);
  history.restore();
  assert.equal(body.position.x, 2);
  history.clear();
  assert.equal(history.length, 0);
  assert.throws(() => history.restore(), RangeError);
});

test("3D history restores position and orientation and validates its capacity", () => {
  const world = new World3D({ gravity: Vector3.zero });
  const body = world.addBody(new Body3D({ shape: new SphereShape(0.5) }));
  assert.throws(() => new WorldHistory3D(world, 0), RangeError);
  const history = new WorldHistory3D(world, 1);

  history.record();
  body.position = new Vector3(3, 4, 5);
  history.record();
  assert.equal(history.length, 1);
  history.restore();

  assert.deepEqual(body.position.toArray(), [3, 4, 5]);
  assert.deepEqual(history.frame(0).bodies[0]?.orientation, [0, 0, 0, 1]);
  assert.throws(() => history.frame(-1), RangeError);
});
