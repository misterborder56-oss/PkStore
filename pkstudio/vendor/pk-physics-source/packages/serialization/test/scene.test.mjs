import assert from "node:assert/strict";
import { test } from "node:test";

import { Quaternion, Vector2, Vector3 } from "@pk-physics/math";
import {
  Body2D,
  BoxShape as BoxShape2D,
  CircleShape,
  DistanceJoint2D,
  FixedJoint2D,
  Material2D,
  RevoluteJoint2D,
  World2D,
} from "@pk-physics/physics-2d";
import {
  Body3D,
  BoxShape as BoxShape3D,
  DistanceJoint3D,
  FixedJoint3D,
  RevoluteJoint3D,
  SphereShape,
  World3D,
} from "@pk-physics/physics-3d";
import { loadWorld2D, loadWorld3D, saveWorld2D, saveWorld3D } from "../dist/index.js";

test("2D JSON scene round-trip preserves bodies, materials, solver settings, and joints", () => {
  const world = new World2D({
    gravity: new Vector2(0, -4),
    fixedDeltaSeconds: 1 / 90,
    solverIterations: 12,
    spatialCellSize: 3,
  });
  const anchor = world.addBody(
    new Body2D({ type: "static", shape: new BoxShape2D(new Vector2(1, 0.25)) }),
  );
  const mover = world.addBody(
    new Body2D({
      shape: new CircleShape(0.4),
      position: new Vector2(2, 0),
      velocity: new Vector2(0, 1),
      rotation: 0.3,
      angularVelocity: 0.5,
      mass: 2,
      inertia: 5,
      material: new Material2D({ density: 2, friction: 0.6, restitution: 0.2 }),
      sensor: true,
      gravityScale: 0.5,
      bullet: true,
      collisionFilter: { categoryBits: 2, maskBits: 7, groupIndex: -1 },
    }),
  );
  world.addConstraint(
    new DistanceJoint2D({ bodyA: anchor, bodyB: mover, length: 1.5, stiffness: 0.7, damping: 0.2 }),
  );
  world.addConstraint(
    new RevoluteJoint2D({
      bodyA: anchor,
      bodyB: mover,
      referenceAngle: -0.25,
      motorSpeed: 1.2,
      maxMotorTorque: 5,
      lowerAngle: -0.8,
      upperAngle: 0.9,
    }),
  );
  world.addConstraint(
    new FixedJoint2D({
      bodyA: anchor,
      bodyB: mover,
      referenceAngle: 0.3,
      localAnchorA: new Vector2(0.1, 0.2),
      localAnchorB: new Vector2(-0.1, -0.2),
      stiffness: 0.6,
      damping: 0.4,
    }),
  );

  const loaded = loadWorld2D(saveWorld2D(world));

  assert.equal(loaded.bodies.length, 2);
  assert.equal(loaded.constraintCount, 3);
  assert.equal(loaded.clock.fixedDeltaSeconds, 1 / 90);
  assert.equal(loaded.solverIterations, 12);
  assert.equal(loaded.spatialCellSize, 3);
  const loadedMover = loaded.bodies[1];
  assert.ok(loadedMover);
  assert.ok(loadedMover.shape instanceof CircleShape);
  assert.equal(loadedMover.mass, 2);
  assert.equal(loadedMover.inertia, 5);
  assert.equal(loadedMover.material.friction, 0.6);
  assert.equal(loadedMover.sensor, true);
  assert.equal(loadedMover.groupIndex, -1);
  const revolute = loaded.constraintsSnapshot.find((joint) => joint instanceof RevoluteJoint2D);
  assert.ok(revolute);
  assert.equal(revolute.referenceAngle, -0.25);
  const fixed = loaded.constraintsSnapshot.find((joint) => joint instanceof FixedJoint2D);
  assert.ok(fixed);
  assert.equal(fixed.referenceAngle, 0.3);
  assert.equal(fixed.stiffness, 0.6);
  assert.equal(fixed.damping, 0.4);
});

test("3D JSON scene round-trip preserves oriented bodies and supported joints", () => {
  const world = new World3D({
    gravity: new Vector3(0, -7, 0),
    fixedDeltaSeconds: 1 / 120,
    maxCcdSubSteps: 24,
  });
  const anchor = world.addBody(
    new Body3D({ type: "static", shape: new SphereShape(0.3), position: Vector3.zero }),
  );
  const mover = world.addBody(
    new Body3D({
      shape: new BoxShape3D(new Vector3(0.5, 0.75, 1)),
      position: new Vector3(2, 1, 0),
      orientation: Quaternion.fromAxisAngle(Vector3.unitY, 0.7),
      velocity: new Vector3(1, 2, 3),
      angularVelocity: new Vector3(0.2, 0.4, 0.6),
      mass: 4,
      collisionFilter: { categoryBits: 4, maskBits: 10, groupIndex: 3 },
    }),
  );
  world.addConstraint(
    new DistanceJoint3D({
      bodyA: anchor,
      bodyB: mover,
      localAnchorA: new Vector3(0.1, 0.2, 0.3),
      localAnchorB: new Vector3(-0.1, 0, 0.2),
      length: 1.25,
      stiffness: 0.8,
      damping: 0.15,
    }),
  );
  const referenceOrientation = Quaternion.fromAxisAngle(Vector3.unitZ, 0.35);
  world.addConstraint(
    new FixedJoint3D({
      bodyA: anchor,
      bodyB: mover,
      localAnchorA: new Vector3(0.2, 0, 0),
      localAnchorB: new Vector3(-0.1, 0.1, 0),
      referenceOrientation,
      stiffness: 0.7,
      damping: 0.25,
    }),
  );
  world.addConstraint(
    new RevoluteJoint3D({
      bodyA: anchor,
      bodyB: mover,
      localAnchorA: new Vector3(0, 0.2, 0),
      localAnchorB: new Vector3(0, -0.2, 0),
      localAxisA: Vector3.unitY,
      localAxisB: Vector3.unitY,
      referenceOrientation: Quaternion.identity,
      motorSpeed: 1.5,
      maxMotorTorque: 6,
      lowerAngle: -0.5,
      upperAngle: 0.9,
    }),
  );

  const loaded = loadWorld3D(saveWorld3D(world));

  assert.equal(loaded.bodies.length, 2);
  assert.equal(loaded.constraintCount, 3);
  assert.equal(loaded.clock.fixedDeltaSeconds, 1 / 120);
  assert.equal(loaded.maxCcdSubSteps, 24);
  const loadedMover = loaded.bodies[1];
  assert.ok(loadedMover);
  assert.ok(loadedMover.shape instanceof BoxShape3D);
  assert.equal(loadedMover.mass, 4);
  assert.ok(loadedMover.orientation.equals(mover.orientation));
  assert.ok(loadedMover.velocity.equals(new Vector3(1, 2, 3)));
  assert.equal(loadedMover.categoryBits, 4);
  const fixed = loaded.constraintsSnapshot.find((joint) => joint instanceof FixedJoint3D);
  assert.ok(fixed);
  assert.ok(fixed.referenceOrientation.equals(referenceOrientation));
  assert.equal(fixed.stiffness, 0.7);
  assert.equal(fixed.damping, 0.25);
  const revolute = loaded.constraintsSnapshot.find((joint) => joint instanceof RevoluteJoint3D);
  assert.ok(revolute);
  assert.ok(revolute.localAxisA.equals(Vector3.unitY));
  assert.equal(revolute.motorSpeed, 1.5);
  assert.equal(revolute.maxMotorTorque, 6);
  assert.equal(revolute.lowerAngle, -0.5);
  assert.equal(revolute.upperAngle, 0.9);
});

test("scene loader rejects malformed JSON and unsupported scene versions", () => {
  assert.throws(() => loadWorld2D("{"), SyntaxError);
  assert.throws(
    () => loadWorld3D(JSON.stringify({ format: "pk-physics-scene", version: 2, dimension: "3d" })),
    TypeError,
  );
});
