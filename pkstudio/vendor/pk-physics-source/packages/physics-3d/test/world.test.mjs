import assert from "node:assert/strict";
import { test } from "node:test";

import { Aabb3, Quaternion, Vector3 } from "@pk-physics/math";
import {
  Body3D,
  BoxShape,
  DistanceJoint3D,
  FixedJoint3D,
  Material3D,
  RevoluteJoint3D,
  SphereShape,
  World3D,
} from "../dist/index.js";

test("world integrates gravity and resolves a sphere against a box floor", () => {
  const world = new World3D({ gravity: new Vector3(0, -9.81, 0), fixedDeltaSeconds: 1 / 120 });
  world.addBody(
    new Body3D({
      type: "static",
      shape: new BoxShape(new Vector3(5, 0.5, 5)),
      position: new Vector3(0, -0.5, 0),
    }),
  );
  const ball = world.addBody(
    new Body3D({ shape: new SphereShape(0.5), position: new Vector3(0, 2, 0) }),
  );

  for (let frame = 0; frame < 240; frame += 1) world.update(1 / 120);

  assert.ok(ball.position.y > 0.46 && ball.position.y < 0.56);
  assert.ok(Math.abs(ball.velocity.y) < 0.1);
});

test("oriented boxes produce a tight AABB and exact point queries", () => {
  const world = new World3D({ gravity: Vector3.zero });
  const box = world.addBody(
    new Body3D({
      type: "static",
      shape: new BoxShape(new Vector3(1, 0.5, 0.5)),
      position: new Vector3(2, 0, 0),
      orientation: Quaternion.fromAxisAngle(Vector3.unitY, Math.PI / 4),
    }),
  );

  assert.deepEqual(world.queryPoint(new Vector3(2, 0, 0)), [box]);
  assert.deepEqual(world.queryAabb(new Aabb3(new Vector3(1, -1, -1), new Vector3(3, 1, 1))), [box]);
  assert.deepEqual(world.querySphere(new Vector3(2, 0, 0), 0.1), [box]);
});

test("box-box SAT separates overlapping oriented rigid bodies", () => {
  const world = new World3D({ gravity: Vector3.zero, fixedDeltaSeconds: 0.1 });
  world.addBody(
    new Body3D({ type: "static", shape: new BoxShape(Vector3.one), position: Vector3.zero }),
  );
  const mover = world.addBody(
    new Body3D({ shape: new BoxShape(Vector3.one), position: new Vector3(1.5, 0, 0) }),
  );

  world.stepOnce();
  assert.equal(world.contactCount, 1);
  assert.ok(mover.position.x > 1.8);
});

test("raycast returns the nearest sphere hit with a surface normal", () => {
  const world = new World3D({ gravity: Vector3.zero });
  const sphere = world.addBody(
    new Body3D({ type: "static", shape: new SphereShape(1), position: new Vector3(3, 0, 0) }),
  );
  world.addBody(
    new Body3D({ type: "static", shape: new SphereShape(0.5), position: new Vector3(5, 0, 0) }),
  );

  const hit = world.raycast({ origin: Vector3.zero, direction: Vector3.unitX, maxDistance: 10 });
  assert.equal(hit?.body, sphere);
  assert.ok(hit);
  assert.ok(Math.abs(hit.point.x - 2) < 1e-9);
  assert.ok(hit.normal.equals(new Vector3(-1, 0, 0)));
});

test("off-center impulse changes angular velocity", () => {
  const body = new Body3D({
    shape: new BoxShape(Vector3.one),
    position: Vector3.zero,
  });
  body.applyImpulse(Vector3.unitX, Vector3.unitY);
  assert.ok(body.angularVelocity.length > 0);
});

test("bullet substeps reduce tunneling through a thin 3D wall", () => {
  const world = new World3D({
    gravity: Vector3.zero,
    fixedDeltaSeconds: 0.1,
    maxCcdSubSteps: 64,
  });
  world.addBody(new Body3D({ type: "static", shape: new BoxShape(new Vector3(0.05, 2, 2)) }));
  const bullet = world.addBody(
    new Body3D({
      shape: new SphereShape(0.1),
      position: new Vector3(-1, 0, 0),
      velocity: new Vector3(30, 0, 0),
      bullet: true,
    }),
  );

  world.stepOnce();
  assert.ok(bullet.position.x < 0);
});

test("sensor pair emits a contact without changing body velocity", () => {
  const world = new World3D({ gravity: Vector3.zero, fixedDeltaSeconds: 0.1 });
  world.addBody(
    new Body3D({
      type: "static",
      shape: new BoxShape(Vector3.one),
      sensor: true,
    }),
  );
  const sphere = world.addBody(
    new Body3D({
      shape: new SphereShape(0.25),
      position: new Vector3(-2, 0, 0),
      velocity: new Vector3(10, 0, 0),
      material: new Material3D({ linearDamping: 0 }),
    }),
  );
  let sensorEvent = false;
  world.onBeginContact((event) => {
    sensorEvent = event.isSensor;
  });

  world.update(0.1);
  assert.equal(sensorEvent, true);
  assert.equal(sphere.velocity.x, 10);
});

test("3D distance joint keeps connected body centers at the requested length", () => {
  const world = new World3D({ gravity: Vector3.zero, fixedDeltaSeconds: 0.01 });
  const anchor = world.addBody(
    new Body3D({ type: "static", shape: new SphereShape(0.1), position: Vector3.zero }),
  );
  const mover = world.addBody(
    new Body3D({ shape: new SphereShape(0.1), position: new Vector3(2, 0, 0) }),
  );
  world.addConstraint(new DistanceJoint3D({ bodyA: anchor, bodyB: mover, length: 1 }));

  world.stepOnce();
  assert.ok(Math.abs(anchor.position.distanceTo(mover.position) - 1) < 0.02);
});

test("3D fixed joint preserves offset anchors and relative orientation", () => {
  const anchor = new Body3D({ type: "static", shape: new SphereShape(0.5) });
  const body = new Body3D({
    shape: new BoxShape(new Vector3(0.5, 0.7, 0.9)),
    position: new Vector3(2, 0, 0),
    orientation: Quaternion.fromAxisAngle(Vector3.unitY, 0.8),
  });
  const joint = new FixedJoint3D({
    bodyA: anchor,
    bodyB: body,
    localAnchorA: new Vector3(0.2, 0, 0),
    localAnchorB: new Vector3(0, 0.3, 0),
    referenceOrientation: Quaternion.identity,
    stiffness: 1,
  });

  for (let iteration = 0; iteration < 20; iteration += 1) joint.solvePosition();

  const anchorA = anchor.position.add(anchor.orientation.rotate(joint.localAnchorA));
  const anchorB = body.position.add(body.orientation.rotate(joint.localAnchorB));
  assert.ok(anchorA.distanceTo(anchorB) < 0.015);
  assert.ok(body.orientation.equals(Quaternion.identity, 1e-4));
});

test("3D fixed-joint damping reduces relative linear and angular velocity", () => {
  const anchor = new Body3D({ type: "static", shape: new SphereShape(0.5) });
  const body = new Body3D({
    shape: new BoxShape(new Vector3(0.5, 0.7, 0.9)),
    velocity: new Vector3(2, 1, 0),
    angularVelocity: new Vector3(0, 3, 0),
  });
  const joint = new FixedJoint3D({ bodyA: anchor, bodyB: body, damping: 10 });

  joint.solveVelocity(0.1);

  assert.ok(body.velocity.x > 0 && body.velocity.x < 2);
  assert.ok(body.velocity.y > 0 && body.velocity.y < 1);
  assert.ok(body.angularVelocity.y > 0 && body.angularVelocity.y < 3);
});

test("3D revolute joint motor rotates the body and respects angular limits", () => {
  const world = new World3D({ gravity: Vector3.zero, fixedDeltaSeconds: 0.01 });
  const base = world.addBody(
    new Body3D({
      type: "static",
      shape: new BoxShape(new Vector3(0.5, 0.5, 0.5)),
      collisionFilter: { maskBits: 0 },
    }),
  );
  const arm = world.addBody(
    new Body3D({ shape: new BoxShape(new Vector3(1, 0.2, 0.2)), position: new Vector3(1.5, 0, 0) }),
  );
  const joint = new RevoluteJoint3D({
    bodyA: base,
    bodyB: arm,
    localAnchorA: new Vector3(0.5, 0, 0),
    localAnchorB: new Vector3(-1, 0, 0),
    localAxisA: Vector3.unitY,
    localAxisB: Vector3.unitY,
    motorSpeed: 3,
    maxMotorTorque: 20,
    lowerAngle: -0.2,
    upperAngle: 0.25,
  });
  world.addConstraint(joint);

  for (let frame = 0; frame < 120; frame += 1) world.update(0.01);

  assert.ok(joint.angle > 0.15);
  assert.ok(joint.angle <= 0.3);
});

test("3D world state restores position, velocity and orientation", () => {
  const world = new World3D({ gravity: Vector3.zero });
  const initialOrientation = Quaternion.fromAxisAngle(Vector3.unitY, 0.4);
  const body = world.addBody(
    new Body3D({
      shape: new SphereShape(0.5),
      position: new Vector3(1, 2, 3),
      velocity: new Vector3(4, 5, 6),
      orientation: initialOrientation,
    }),
  );
  const saved = JSON.parse(JSON.stringify(world.captureState()));
  body.position = Vector3.zero;
  body.velocity = Vector3.zero;
  body.orientation = Quaternion.identity;

  world.restoreState(saved);

  assert.ok(body.position.equals(new Vector3(1, 2, 3)));
  assert.ok(body.velocity.equals(new Vector3(4, 5, 6)));
  assert.ok(body.orientation.equals(initialOrientation));
  assert.ok(body.previousPosition.equals(body.position));
});
