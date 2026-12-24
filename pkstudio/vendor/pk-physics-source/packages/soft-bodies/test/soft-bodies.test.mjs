import assert from "node:assert/strict";
import { test } from "node:test";

import { Vector2, Vector3 } from "@pk-physics/math";
import { SoftBody2D, SoftBody3D } from "../dist/index.js";

test("2D spring-mass body pulls stretched nodes toward its rest length", () => {
  const body = new SoftBody2D({
    gravity: Vector2.zero,
    stiffness: 10,
    damping: 0,
    nodes: [{ position: Vector2.zero }, { position: new Vector2(2, 0) }],
    springs: [{ nodeA: 0, nodeB: 1, restLength: 1 }],
  });
  body.step(0.01);
  assert.ok(body.nodes[0].position.x > 0);
  assert.ok(body.nodes[1].position.x < 2);
});

test("3D spring-mass body pulls stretched nodes together", () => {
  const body = new SoftBody3D({
    gravity: Vector3.zero,
    stiffness: 10,
    damping: 0,
    nodes: [{ position: Vector3.zero }, { position: new Vector3(2, 0, 0) }],
    springs: [{ nodeA: 0, nodeB: 1, restLength: 1 }],
  });
  body.step(0.01);
  assert.ok(body.nodes[0].position.x > 0);
  assert.ok(body.nodes[1].position.x < 2);
});
