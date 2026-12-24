import assert from "node:assert/strict";
import { test } from "node:test";

import { Vector2 } from "@pk-physics/math";
import { Body2D, BoxShape, CircleShape, DistanceJoint2D, World2D } from "@pk-physics/physics-2d";
import { CanvasRenderer2D } from "../dist/index.js";

test("Canvas renderer draws circles and polygons without advancing the world", () => {
  const calls = { arcs: 0, fills: 0, strokes: 0, clears: 0 };
  const context = {
    canvas: { width: 640, height: 480 },
    clearRect: () => (calls.clears += 1),
    fillRect: () => {},
    save: () => {},
    restore: () => {},
    translate: () => {},
    rotate: () => {},
    beginPath: () => {},
    arc: () => (calls.arcs += 1),
    moveTo: () => {},
    lineTo: () => {},
    closePath: () => {},
    fill: () => (calls.fills += 1),
    stroke: () => (calls.strokes += 1),
    setLineDash: () => {},
  };
  const world = new World2D({ gravity: Vector2.zero });
  const ball = world.addBody(new Body2D({ shape: new CircleShape(0.5) }));
  const floor = world.addBody(
    new Body2D({ type: "static", shape: new BoxShape(new Vector2(1, 1)) }),
  );
  world.addConstraint(new DistanceJoint2D({ bodyA: ball, bodyB: floor }));

  new CanvasRenderer2D(context, {
    drawVelocity: true,
    drawAabbs: true,
    drawCenters: true,
    drawJoints: true,
  }).render(world);

  assert.equal(calls.arcs, 3);
  assert.equal(calls.fills, 4);
  assert.equal(calls.strokes, 7);
  assert.equal(calls.clears, 1);
  assert.equal(world.clock.elapsedSimulationSeconds, 0);
});
