import assert from "node:assert/strict";
import { test } from "node:test";

import { Vector3 } from "@pk-physics/math";
import {
  Body3D,
  ParticleSystem3D,
  RadialForceField3D,
  RadialGravityField3D,
  UniformForceField3D,
  VortexForceField3D,
  SphereShape,
  World3D,
} from "../dist/index.js";

test("uniform and radial force fields apply through the 3D world", () => {
  const world = new World3D({ gravity: Vector3.zero, fixedDeltaSeconds: 0.5 });
  const body = world.addBody(new Body3D({ shape: new SphereShape(0.5), mass: 1 }));
  const removeUniform = world.addForceField(new UniformForceField3D(new Vector3(2, 0, 0)));
  world.stepOnce();
  assert.ok(Math.abs(body.velocity.x - 1) < 0.01);
  removeUniform();

  body.velocity = Vector3.zero;
  body.position = new Vector3(2, 0, 0);
  world.addForceField(
    new RadialForceField3D({
      center: Vector3.zero,
      strength: 4,
      radius: 3,
      minimumDistance: 0.1,
    }),
  );
  world.stepOnce();
  assert.ok(body.velocity.x < 0);
});

test("3D vortex direction follows its axis and radial fields stop at their radius", () => {
  const body = new Body3D({
    shape: new SphereShape(0.5),
    position: new Vector3(1, 0, 0),
  });
  const vortex = new VortexForceField3D(Vector3.zero, Vector3.unitZ, 2);
  assert.ok(Math.abs(vortex.forceOn(body).x) < 1e-9);
  assert.ok(vortex.forceOn(body).y > 0);

  body.position = new Vector3(4, 0, 0);
  const radial = new RadialForceField3D({
    center: Vector3.zero,
    strength: 100,
    radius: 2,
    falloff: "linear",
  });
  assert.deepEqual(radial.forceOn(body), Vector3.zero);
});

test("3D radial gravity applies the same acceleration to different masses", () => {
  const light = new Body3D({
    shape: new SphereShape(0.5),
    position: new Vector3(1, 0, 0),
    mass: 1,
  });
  const heavy = new Body3D({
    shape: new SphereShape(0.5),
    position: new Vector3(1, 0, 0),
    mass: 2,
  });
  const field = new RadialGravityField3D({
    center: Vector3.zero,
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

test("3D particles integrate gravity, expire, and obey the capacity limit", () => {
  const particles = new ParticleSystem3D({ gravity: new Vector3(0, -10, 0), maxParticles: 1 });
  const particle = particles.emit({ position: Vector3.zero, lifetimeSeconds: 0.15 });
  assert.ok(particle);
  assert.equal(particles.emit({ position: Vector3.zero, lifetimeSeconds: 1 }), null);

  particles.update(0.1);
  assert.ok(Math.abs(particle.position.y + 0.1) < 1e-9);
  assert.equal(particles.count, 1);
  particles.update(0.1);
  assert.equal(particles.count, 0);
});
