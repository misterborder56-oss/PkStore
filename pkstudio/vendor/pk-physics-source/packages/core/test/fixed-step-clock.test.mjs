import assert from "node:assert/strict";
import { test } from "node:test";

import { FixedStepClock } from "../dist/index.js";

test("fixed-step clock runs whole updates and preserves a fractional remainder", () => {
  const clock = new FixedStepClock({ fixedDeltaSeconds: 0.1 });
  const updates = [];
  const result = clock.advance(0.25, (delta) => updates.push(delta));

  assert.equal(result.steps, 2);
  assert.ok(Math.abs(result.interpolationAlpha - 0.5) < 1e-9);
  assert.equal(clock.elapsedSimulationSeconds, 0.2);
  assert.deepEqual(updates, [0.1, 0.1]);
});

test("fixed-step clock caps catch-up work and reports discarded lag", () => {
  const clock = new FixedStepClock({
    fixedDeltaSeconds: 0.1,
    maxSubSteps: 2,
    maxFrameDeltaSeconds: 1,
  });
  const result = clock.advance(0.55, () => {});

  assert.equal(result.steps, 2);
  assert.ok(Math.abs(result.droppedTimeSeconds - 0.3) < 1e-9);
  assert.ok(result.interpolationAlpha < 1);
});

test("paused clock does not advance; manual step still works", () => {
  const clock = new FixedStepClock({ fixedDeltaSeconds: 0.02 });
  clock.pause();
  assert.equal(clock.advance(1, () => {}).steps, 0);
  clock.stepOnce(() => {});
  assert.equal(clock.elapsedSimulationSeconds, 0.02);
  clock.resume();
  assert.equal(clock.advance(0.02, () => {}).steps, 1);
});
