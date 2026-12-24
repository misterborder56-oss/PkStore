import assert from "node:assert/strict";
import { test } from "node:test";

import { Vector2, Vector3 } from "@pk-physics/math";
import { Body2D, BoxShape as BoxShape2D, World2D } from "@pk-physics/physics-2d";
import { Body3D, BoxShape as BoxShape3D, World3D } from "@pk-physics/physics-3d";
import { SoftBody2D, SoftBody3D, SoftBodyCollider2D, SoftBodyCollider3D } from "../dist/index.js";

test("2D soft-body node spheres resolve against a rigid floor", () => {
  const world = new World2D({ gravity: Vector2.zero });
  world.addBody(
    new Body2D({
      type: "static",
      shape: new BoxShape2D(new Vector2(5, 0.5)),
      position: new Vector2(0, -0.5),
    }),
  );
  const softBody = new SoftBody2D({
    gravity: Vector2.zero,
    nodes: [{ position: new Vector2(0, 0.1), radius: 0.2 }, { position: new Vector2(4, 4) }],
    springs: [],
  });
  const collider = new SoftBodyCollider2D(softBody, world);

  let contacts = 0;
  for (let iteration = 0; iteration < 5; iteration += 1) contacts += collider.resolve();
  assert.ok(contacts > 0);
  assert.ok(softBody.nodes[0].position.y >= 0.198);
  assert.ok(softBody.nodes[0].position.y < 0.2);
});

test("3D soft-body node spheres resolve against a rigid floor", () => {
  const world = new World3D({ gravity: Vector3.zero });
  world.addBody(
    new Body3D({
      type: "static",
      shape: new BoxShape3D(new Vector3(5, 0.5, 5)),
      position: new Vector3(0, -0.5, 0),
    }),
  );
  const softBody = new SoftBody3D({
    gravity: Vector3.zero,
    nodes: [{ position: new Vector3(0, 0.1, 0), radius: 0.2 }, { position: new Vector3(4, 4, 4) }],
    springs: [],
  });
  const collider = new SoftBodyCollider3D(softBody, world);

  let contacts = 0;
  for (let iteration = 0; iteration < 5; iteration += 1) contacts += collider.resolve();
  assert.ok(contacts > 0);
  assert.ok(softBody.nodes[0].position.y >= 0.198);
  assert.ok(softBody.nodes[0].position.y < 0.2);
});
