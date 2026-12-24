import assert from "node:assert/strict";
import { test } from "node:test";

import { Vector2, Vector3 } from "@pk-physics/math";
import { FluidSolver2D, FluidSolver3D } from "../dist/index.js";

test("2D SPH estimates density, advances particles and samples buoyancy", () => {
  const fluid = new FluidSolver2D({
    smoothingRadius: 2,
    restDensity: 1,
    gasConstant: 0,
    viscosity: 0,
    particleMass: 1,
    gravity: new Vector2(0, -10),
  });
  const particle = fluid.emit({ position: Vector2.zero });
  assert.ok(particle);
  fluid.step(0.01);

  assert.ok(particle.density > 0);
  assert.ok(particle.position.y < 0);
  assert.ok(fluid.forceOnBody(Vector2.zero, Vector2.zero, 1).y > 0);
});

test("3D SPH estimates density and returns buoyancy opposite gravity", () => {
  const fluid = new FluidSolver3D({
    smoothingRadius: 2,
    restDensity: 1,
    gasConstant: 0,
    viscosity: 0,
    particleMass: 1,
    gravity: new Vector3(0, -10, 0),
  });
  const particle = fluid.emit({ position: Vector3.zero });
  assert.ok(particle);
  fluid.step(0.01);

  assert.ok(particle.density > 0);
  assert.ok(particle.position.y < 0);
  assert.ok(fluid.forceOnBody(Vector3.zero, Vector3.zero, 1).y > 0);
});

test("2D and 3D SPH particles resolve one-sided plane boundaries", () => {
  const fluid2D = new FluidSolver2D({
    restDensity: 1e9,
    gasConstant: 0,
    viscosity: 0,
    gravity: Vector2.zero,
  });
  const particle2D = fluid2D.emit({
    position: new Vector2(0, 0.1),
    velocity: new Vector2(1, -2),
  });
  assert.ok(particle2D);
  const boundary2D = fluid2D.addBoundaryPlane({
    point: Vector2.zero,
    normal: new Vector2(0, 1),
    restitution: 0.5,
    friction: 0.2,
  });
  fluid2D.step(0.1);
  assert.ok(particle2D.position.y >= 0);
  assert.ok(Math.abs(particle2D.velocity.y - 1) < 1e-9);
  assert.ok(particle2D.velocity.x < 1);
  assert.equal(fluid2D.removeBoundaryPlane(boundary2D), true);
  assert.equal(fluid2D.removeBoundaryPlane(boundary2D), false);

  const fluid3D = new FluidSolver3D({
    restDensity: 1e9,
    gasConstant: 0,
    viscosity: 0,
    gravity: Vector3.zero,
  });
  const particle3D = fluid3D.emit({
    position: new Vector3(0, 0.1, 0),
    velocity: new Vector3(1, -2, 0.5),
  });
  assert.ok(particle3D);
  fluid3D.addBoundaryPlane({ point: Vector3.zero, normal: Vector3.unitY, restitution: 0.5 });
  fluid3D.step(0.1);
  assert.ok(particle3D.position.y >= 0);
  assert.ok(Math.abs(particle3D.velocity.y - 1) < 1e-9);
});

test("fluid solver rejects invalid timesteps and enforces capacity", () => {
  const fluid = new FluidSolver2D({ maxParticles: 1 });
  assert.ok(fluid.emit({ position: Vector2.zero }));
  assert.equal(fluid.emit({ position: Vector2.zero }), null);
  assert.throws(() => fluid.step(0), RangeError);
});

test("neighbor grid excludes distant particles from density and sampling", () => {
  const fluid2D = new FluidSolver2D({
    smoothingRadius: 1,
    restDensity: 1,
    gasConstant: 0,
    viscosity: 0,
    gravity: Vector2.zero,
  });
  fluid2D.emit({ position: Vector2.zero });
  fluid2D.emit({ position: new Vector2(0.4, 0) });
  const distant2D = fluid2D.emit({ position: new Vector2(4, 0) });
  assert.ok(distant2D);
  fluid2D.step(0.001);
  assert.ok(fluid2D.particles[0].density > distant2D.density);
  assert.ok(fluid2D.sample(Vector2.zero).density > fluid2D.sample(new Vector2(4, 0)).density);

  const fluid3D = new FluidSolver3D({
    smoothingRadius: 1,
    restDensity: 1,
    gasConstant: 0,
    viscosity: 0,
    gravity: Vector3.zero,
  });
  fluid3D.emit({ position: Vector3.zero });
  fluid3D.emit({ position: new Vector3(0.4, 0, 0) });
  const distant3D = fluid3D.emit({ position: new Vector3(4, 0, 0) });
  assert.ok(distant3D);
  fluid3D.step(0.001);
  assert.ok(fluid3D.particles[0].density > distant3D.density);
  assert.ok(fluid3D.sample(Vector3.zero).density > fluid3D.sample(new Vector3(4, 0, 0)).density);
});
