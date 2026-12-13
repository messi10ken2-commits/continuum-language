import assert from "node:assert/strict";
import test from "node:test";
import { idleWorldStick, worldStickAt } from "./continuum-world-stick.mjs";
import { movementVector } from "./continuum-world-model.mjs";

test("small touch jitter stays still and an intentional pull scales walking speed", () => {
  assert.equal(worldStickAt(3, -3, 40, true), idleWorldStick);
  const half = worldStickAt(0, -40 * .57, 40);
  assert.equal(half.run, false);
  assert.ok(Math.abs(Math.hypot(half.x, half.z) - .5) < 1e-10);
  const fullWalk = movementVector({ x: 0, z: -1 }, 1.2, .1);
  const halfWalk = movementVector(half, 1.2, .1, half.run);
  assert.ok(Math.abs(Math.hypot(halfWalk.x, halfWalk.z) / Math.hypot(fullWalk.x, fullWalk.z) - .5) < 1e-10);
});

test("outer ring automatically runs and returning past the inner threshold walks again", () => {
  const travel = 40;
  assert.equal(worldStickAt(0, -travel * .75, travel).run, false);
  const sprint = worldStickAt(0, -travel * .9, travel);
  assert.equal(sprint.run, true);
  assert.equal(worldStickAt(0, -travel * .75, travel, sprint.run).run, true);
  assert.equal(worldStickAt(0, -travel * .62, travel, sprint.run).run, false);
  const fast = movementVector(sprint, 0, .1, sprint.run);
  const slow = movementVector(worldStickAt(0, -travel * .75, travel), 0, .1);
  assert.ok(Math.abs(fast.z) > Math.abs(slow.z) * 2);
});

test("diagonal and out-of-bounds drags clamp the thumb and maximum speed", () => {
  for (const travel of [18, 28, 34]) {
    const pull = worldStickAt(travel * 50, travel * 50, travel);
    assert.ok(Math.abs(Math.hypot(pull.dx, pull.dz) - travel) < 1e-10);
    assert.ok(Math.abs(Math.hypot(pull.x, pull.z) - 1) < 1e-10);
    assert.ok(pull.run);
  }
  assert.equal(worldStickAt(10, 10, 0), idleWorldStick);
  assert.equal(worldStickAt(NaN, 10, 30), idleWorldStick);
});
