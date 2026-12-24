import assert from "node:assert/strict";
import { test } from "node:test";

import { Aabb2, Vector2 } from "@pk-physics/math";
import {
  Body2D,
  BoxShape,
  CircleShape,
  DistanceJoint2D,
  FixedJoint2D,
  Material2D,
  RevoluteJoint2D,
  World2D,
} from "../dist/index.js";

test("world integrates gravity and resolves a circle against a box floor", () => {
  const world = new World2D({ gravity: new Vector2(0, -9.81), fixedDeltaSeconds: 1 / 120 });
  world.addBody(
    new Body2D({
      type: "static",
      shape: new BoxShape(new Vector2(5, 0.5)),
      position: new Vector2(0, -0.5),
    }),
  );
  const ball = world.addBody(
    new Body2D({ shape: new CircleShape(0.5), position: new Vector2(0, 2) }),
  );

  for (let frame = 0; frame < 240; frame += 1) world.update(1 / 120);

  assert.ok(ball.position.y > 0.46 && ball.position.y < 0.56);
  assert.ok(Math.abs(ball.velocity.y) < 0.1);
});

test("sensor contacts emit begin and end events without applying impulses", () => {
  const world = new World2D({ gravity: Vector2.zero, fixedDeltaSeconds: 0.1 });
  const sensor = world.addBody(
    new Body2D({
      type: "static",
      shape: new BoxShape(new Vector2(1, 1)),
      sensor: true,
    }),
  );
  const mover = world.addBody(
    new Body2D({
      shape: new CircleShape(0.25),
      position: new Vector2(-2, 0),
      velocity: new Vector2(10, 0),
    }),
  );
  const events = [];
  world.onBeginContact((event) => events.push(`${event.phase}:${event.isSensor}`));
  world.onEndContact((event) => events.push(`${event.phase}:${event.isSensor}`));

  world.update(0.1);
  assert.equal(world.contactCount, 1);
  world.update(0.2);
  world.update(0.1);

  assert.deepEqual(events, ["begin:true", "end:true"]);
  assert.ok(mover.position.x > 0);
  assert.equal(sensor.sensor, true);
});

test("queries return exact point, AABB, circle, and nearest ray hits", () => {
  const world = new World2D({ gravity: Vector2.zero });
  const box = world.addBody(
    new Body2D({
      type: "static",
      shape: new BoxShape(new Vector2(1, 1)),
      position: new Vector2(3, 0),
      rotation: Math.PI / 4,
    }),
  );

  assert.deepEqual(world.queryPoint(new Vector2(3, 0)), [box]);
  assert.deepEqual(world.queryAabb(new Aabb2(new Vector2(2, -1), new Vector2(4, 1))), [box]);
  assert.deepEqual(world.queryCircle(new Vector2(3, 0), 0.1), [box]);
  const hit = world.raycast({
    origin: Vector2.zero,
    direction: new Vector2(1, 0),
    maxDistance: 10,
  });
  assert.equal(hit?.body, box);
  assert.ok(hit);
  assert.ok(Math.abs(hit.point.x - (3 - Math.SQRT2)) < 1e-9);
});

test("collision masks and grouped bodies control narrow-phase pairs", () => {
  const world = new World2D({ gravity: Vector2.zero });
  const bodyA = world.addBody(
    new Body2D({
      shape: new CircleShape(1),
      collisionFilter: { categoryBits: 1, maskBits: 1, groupIndex: -1 },
    }),
  );
  const bodyB = world.addBody(
    new Body2D({
      shape: new CircleShape(1),
      collisionFilter: { categoryBits: 1, maskBits: 1, groupIndex: -1 },
    }),
  );
  world.stepOnce();
  assert.equal(world.contactCount, 0);

  assert.equal(bodyA.inverseMass > 0, true);
  assert.equal(bodyB.inverseMass > 0, true);
});

test("bullet substeps reduce tunneling through a thin wall", () => {
  const world = new World2D({
    gravity: Vector2.zero,
    fixedDeltaSeconds: 0.1,
    maxCcdSubSteps: 64,
  });
  world.addBody(
    new Body2D({
      type: "static",
      shape: new BoxShape(new Vector2(0.05, 2)),
    }),
  );
  const bullet = world.addBody(
    new Body2D({
      shape: new CircleShape(0.1),
      position: new Vector2(-1, 0),
      velocity: new Vector2(30, 0),
      bullet: true,
      material: new Material2D({ restitution: 0 }),
    }),
  );

  world.stepOnce();
  assert.ok(bullet.position.x < 0);
});

test("distance joint keeps two bodies at its requested length", () => {
  const world = new World2D({ gravity: Vector2.zero, fixedDeltaSeconds: 0.01 });
  const anchor = world.addBody(
    new Body2D({ type: "static", shape: new CircleShape(0.1), position: Vector2.zero }),
  );
  const mover = world.addBody(
    new Body2D({ shape: new CircleShape(0.1), position: new Vector2(2, 0) }),
  );
  world.addConstraint(
    new DistanceJoint2D({ bodyA: anchor, bodyB: mover, length: 1, stiffness: 1 }),
  );

  for (let frame = 0; frame < 10; frame += 1) world.update(0.01);

  assert.ok(Math.abs(anchor.position.distanceTo(mover.position) - 1) < 0.02);
});

test("fixed joint preserves the anchor offset and relative angle", () => {
  const anchor = new Body2D({
    type: "static",
    shape: new BoxShape(new Vector2(0.5, 0.5)),
  });
  const body = new Body2D({
    shape: new BoxShape(new Vector2(0.5, 0.5)),
    position: new Vector2(2, 0),
    rotation: 0.8,
  });
  const joint = new FixedJoint2D({
    bodyA: anchor,
    bodyB: body,
    localAnchorA: new Vector2(0.2, 0),
    localAnchorB: new Vector2(0, 0.3),
    referenceAngle: 0,
    stiffness: 1,
  });

  for (let iteration = 0; iteration < 12; iteration += 1) joint.solvePosition();

  const anchorA = anchor.position.add(joint.localAnchorA.rotated(anchor.rotation));
  const anchorB = body.position.add(joint.localAnchorB.rotated(body.rotation));
  assert.ok(anchorA.distanceTo(anchorB) < 0.01);
  assert.ok(Math.abs(body.rotation - anchor.rotation) < 1e-6);
});

test("revolute joint motor turns a body and respects its angular limit", () => {
  const world = new World2D({ gravity: Vector2.zero, fixedDeltaSeconds: 0.01 });
  const base = world.addBody(
    new Body2D({
      type: "static",
      shape: new BoxShape(new Vector2(0.5, 0.5)),
      collisionFilter: { maskBits: 0 },
    }),
  );
  const arm = world.addBody(
    new Body2D({
      shape: new BoxShape(new Vector2(1, 0.2)),
      position: new Vector2(1.5, 0),
    }),
  );
  world.addConstraint(
    new RevoluteJoint2D({
      bodyA: base,
      bodyB: arm,
      localAnchorA: new Vector2(0.5, 0),
      localAnchorB: new Vector2(-1, 0),
      motorSpeed: 5,
      maxMotorTorque: 10,
      lowerAngle: -0.2,
      upperAngle: 0.2,
    }),
  );

  for (let frame = 0; frame < 100; frame += 1) world.update(0.01);

  assert.ok(arm.rotation > 0.05);
  assert.ok(arm.rotation <= 0.21);
});

test("world state can be JSON-saved and restored in the same world", () => {
  const world = new World2D({ gravity: Vector2.zero });
  const body = world.addBody(
    new Body2D({
      shape: new CircleShape(0.5),
      position: new Vector2(1, 2),
      velocity: new Vector2(3, 4),
      rotation: 0.25,
    }),
  );
  const saved = JSON.parse(JSON.stringify(world.captureState()));
  body.position = new Vector2(100, 200);
  body.velocity = Vector2.zero;
  body.rotation = 2;

  world.restoreState(saved);

  assert.ok(body.position.equals(new Vector2(1, 2)));
  assert.ok(body.velocity.equals(new Vector2(3, 4)));
  assert.equal(body.rotation, 0.25);
  assert.ok(body.previousPosition.equals(body.position));
});
