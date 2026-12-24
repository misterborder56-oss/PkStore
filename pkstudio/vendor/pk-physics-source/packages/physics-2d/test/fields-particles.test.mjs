import assert from "node:assert/strict";
import { test } from "node:test";

import { Vector2 } from "@pk-physics/math";
import {
  Body2D,
  CircleShape,
  ParticleSystem2D,
  RadialForceField2D,
  RadialGravityField2D,
  UniformForceField2D,
  VortexForceField2D,
  World2D,
} from "../dist/index.js";

test("uniform and radial force fields apply through the world and can be removed", () => {
  const world = new World2D({ gravity: Vector2.zero, fixedDeltaSeconds: 0.5 });
  const body = world.addBody(new Body2D({ shape: new CircleShape(0.5), mass: 1 }));
  const removeUniform = world.addForceField(new UniformForceField2D(new Vector2(2, 0)));
  world.stepOnce();
  assert.ok(Math.abs(body.velocity.x - 1) < 0.01);
  removeUniform();

  body.velocity = Vector2.zero;
  world.addForceField(
    new RadialForceField2D({
      center: Vector2.zero,
      strength: 4,
      radius: 3,
      minimumDistance: 0.1,
    }),
  );
  body.position = new Vector2(2, 0);
  world.stepOnce();
  assert.ok(body.velocity.x < 0);
});

test("radial fields have a finite radius and vortex forces are tangential", () => {
  const outside = new Body2D({ shape: new CircleShape(0.5), position: new Vector2(4, 0) });
  const radial = new RadialForceField2D({
    center: Vector2.zero,
    strength: 100,
    radius: 2,
    falloff: "constant",
  });
  assert.deepEqual(radial.forceOn(outside), Vector2.zero);

  const nearby = new Body2D({ shape: new CircleShape(0.5), position: new Vector2(1, 0) });
  const vortex = new VortexForceField2D(Vector2.zero, 2);
  assert.ok(Math.abs(vortex.forceOn(nearby).x) < 1e-9);
  assert.ok(vortex.forceOn(nearby).y > 0);
});

test("radial gravity applies the same acceleration to bodies of different masses", () => {
  const light = new Body2D({
    shape: new CircleShape(0.5),
    position: new Vector2(1, 0),
    mass: 1,
  });
  const heavy = new Body2D({
    shape: new CircleShape(0.5),
    position: new Vector2(1, 0),
    mass: 2,
  });
  const field = new RadialGravityField2D({
    center: Vector2.zero,
    strength: 4,
    radius: 3,
    falloff: "constant",
  });

  assert.ok(
    field
      .forceOn(light)
      .scale(light.inverseMass)
      .equals(field.forceOn(heavy).scale(heavy.inverseMass)),
  );
});

test("2D particles integrate gravity, expire, and obey the capacity limit", () => {
  const particles = new ParticleSystem2D({ gravity: new Vector2(0, -10), maxParticles: 1 });
  const particle = particles.emit({ position: Vector2.zero, lifetimeSeconds: 0.15 });
  assert.ok(particle);
  assert.equal(particles.emit({ position: Vector2.zero, lifetimeSeconds: 1 }), null);

  particles.update(0.1);
  assert.ok(Math.abs(particle.position.y + 0.1) < 1e-9);
  assert.equal(particles.count, 1);
  particles.update(0.1);
  assert.equal(particles.count, 0);
});
