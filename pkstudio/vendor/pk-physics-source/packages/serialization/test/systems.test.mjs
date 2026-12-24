import assert from "node:assert/strict";
import { test } from "node:test";

import { Vector2, Vector3 } from "@pk-physics/math";
import { FluidSolver2D, FluidSolver3D } from "@pk-physics/fluids";
import { SoftBody2D, SoftBody3D } from "@pk-physics/soft-bodies";
import {
  loadFluid2D,
  loadFluid3D,
  loadSoftBody2D,
  loadSoftBody3D,
  saveFluid2D,
  saveFluid3D,
  saveSoftBody2D,
  saveSoftBody3D,
} from "../dist/index.js";

test("2D fluid JSON round-trip preserves solver settings and particle state", () => {
  const solver = new FluidSolver2D({
    smoothingRadius: 1.5,
    restDensity: 800,
    gasConstant: 3,
    viscosity: 0.25,
    particleMass: 0.4,
    gravity: new Vector2(0, -4),
    maxParticles: 24,
  });
  solver.addBoundaryPlane({
    point: new Vector2(0, -1),
    normal: new Vector2(0, 1),
    restitution: 0.35,
    friction: 0.2,
  });
  const particle = solver.emit({
    position: new Vector2(0.25, 0.5),
    velocity: new Vector2(1, -2),
  });
  assert.ok(particle);
  particle.density = 12;
  particle.pressure = 6;

  const restored = loadFluid2D(saveFluid2D(solver));

  assert.equal(restored.smoothingRadius, 1.5);
  assert.equal(restored.restDensity, 800);
  assert.equal(restored.maxParticles, 24);
  assert.equal(restored.boundaries.length, 1);
  assert.ok(restored.boundaries[0]?.point.equals(new Vector2(0, -1)));
  assert.equal(restored.boundaries[0]?.restitution, 0.35);
  assert.equal(restored.boundaries[0]?.friction, 0.2);
  assert.equal(restored.particles.length, 1);
  assert.ok(restored.particles[0]?.position.equals(new Vector2(0.25, 0.5)));
  assert.ok(restored.particles[0]?.velocity.equals(new Vector2(1, -2)));
  assert.equal(restored.particles[0]?.density, 12);
  assert.equal(restored.particles[0]?.pressure, 6);
});

test("3D fluid JSON round-trip preserves solver settings and particle state", () => {
  const solver = new FluidSolver3D({
    smoothingRadius: 2,
    restDensity: 500,
    gasConstant: 1.5,
    viscosity: 0.3,
    particleMass: 0.8,
    gravity: new Vector3(0, -2, 1),
    maxParticles: 32,
  });
  solver.addBoundaryPlane({
    point: new Vector3(1, 2, 3),
    normal: Vector3.unitY,
    restitution: 0.4,
    friction: 0.3,
  });
  const particle = solver.emit({
    position: new Vector3(0.25, 0.5, -0.5),
    velocity: new Vector3(1, -2, 3),
  });
  assert.ok(particle);
  particle.density = 15;
  particle.pressure = 7;

  const restored = loadFluid3D(saveFluid3D(solver));

  assert.equal(restored.smoothingRadius, 2);
  assert.equal(restored.restDensity, 500);
  assert.equal(restored.maxParticles, 32);
  assert.equal(restored.boundaries.length, 1);
  assert.ok(restored.boundaries[0]?.point.equals(new Vector3(1, 2, 3)));
  assert.equal(restored.boundaries[0]?.restitution, 0.4);
  assert.equal(restored.boundaries[0]?.friction, 0.3);
  assert.equal(restored.particles.length, 1);
  assert.ok(restored.particles[0]?.position.equals(new Vector3(0.25, 0.5, -0.5)));
  assert.ok(restored.particles[0]?.velocity.equals(new Vector3(1, -2, 3)));
  assert.equal(restored.particles[0]?.density, 15);
  assert.equal(restored.particles[0]?.pressure, 7);
});

test("2D soft-body JSON round-trip preserves nodes, spring parameters, and solver settings", () => {
  const body = new SoftBody2D({
    nodes: [
      { position: new Vector2(0, 1), velocity: new Vector2(0.5, 0), mass: 2, radius: 0.2 },
      { position: new Vector2(1, 1), mass: 3, radius: 0.3 },
    ],
    springs: [{ nodeA: 0, nodeB: 1, restLength: 1, stiffness: 50, damping: 0.4 }],
    gravity: new Vector2(0, -3),
    linearDamping: 0.05,
    maxStepSeconds: 1 / 240,
    maxSubSteps: 8,
  });
  body.step(1 / 120);

  const restored = loadSoftBody2D(saveSoftBody2D(body));
  const restoredNode = restored.nodes[0];
  const originalNode = body.nodes[0];
  assert.ok(restoredNode && originalNode);

  assert.equal(restored.nodes[0]?.mass, 2);
  assert.equal(restored.nodes[1]?.radius, 0.3);
  assert.equal(restored.springs[0]?.restLength, 1);
  assert.equal(restored.springs[0]?.stiffness, 50);
  assert.equal(restored.springs[0]?.damping, 0.4);
  assert.equal(restored.maxSubSteps, 8);
  assert.ok(restoredNode.position.equals(originalNode.position));
  assert.ok(restoredNode.previousPosition.equals(originalNode.previousPosition));
  assert.ok(restoredNode.velocity.equals(originalNode.velocity));
});

test("3D soft-body JSON round-trip preserves nodes, spring parameters, and solver settings", () => {
  const body = new SoftBody3D({
    nodes: [
      { position: new Vector3(0, 1, 0), velocity: new Vector3(0, 0.5, 0), mass: 2, radius: 0.2 },
      { position: new Vector3(1, 1, 0), mass: 3, radius: 0.3 },
    ],
    springs: [{ nodeA: 0, nodeB: 1, restLength: 1, stiffness: 70, damping: 0.6 }],
    gravity: new Vector3(0, -3, 1),
    linearDamping: 0.08,
    maxStepSeconds: 1 / 240,
    maxSubSteps: 10,
  });
  body.step(1 / 120);

  const restored = loadSoftBody3D(saveSoftBody3D(body));
  const restoredNode = restored.nodes[0];
  const originalNode = body.nodes[0];
  assert.ok(restoredNode && originalNode);

  assert.equal(restored.nodes[0]?.mass, 2);
  assert.equal(restored.nodes[1]?.radius, 0.3);
  assert.equal(restored.springs[0]?.restLength, 1);
  assert.equal(restored.springs[0]?.stiffness, 70);
  assert.equal(restored.springs[0]?.damping, 0.6);
  assert.equal(restored.maxSubSteps, 10);
  assert.ok(restoredNode.position.equals(originalNode.position));
  assert.ok(restoredNode.previousPosition.equals(originalNode.previousPosition));
  assert.ok(restoredNode.velocity.equals(originalNode.velocity));
});
