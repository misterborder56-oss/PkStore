/* global console */

import { Vector2 } from "@pk-physics/math";
import { Body2D, CircleShape, UniformForceField2D, World2D } from "@pk-physics/physics-2d";
import { FluidSolver2D } from "@pk-physics/fluids";
import { SoftBody2D } from "@pk-physics/soft-bodies";

const world = new World2D({ gravity: Vector2.zero, fixedDeltaSeconds: 1 / 60 });
const ball = world.addBody(new Body2D({ shape: new CircleShape(0.5), mass: 1 }));
world.addForceField(new UniformForceField2D(new Vector2(1, 0)));
for (let frame = 0; frame < 60; frame += 1) world.update(1 / 60);
console.log("Cuerpo rígido 2D:", ball.position);

const fluid = new FluidSolver2D({ smoothingRadius: 2, gravity: Vector2.zero });
fluid.emit({ position: Vector2.zero });
fluid.emit({ position: new Vector2(0.25, 0) });
fluid.step(1 / 120);
console.log("Densidad SPH en 2D:", fluid.particles[0]?.density);

const softBody = new SoftBody2D({
  gravity: Vector2.zero,
  nodes: [{ position: Vector2.zero }, { position: new Vector2(1.5, 0) }],
  springs: [{ nodeA: 0, nodeB: 1, restLength: 1 }],
});
softBody.step(1 / 60);
console.log(
  "Distancia del cuerpo blando:",
  softBody.nodes[0]?.position.distanceTo(softBody.nodes[1]?.position ?? Vector2.zero),
);
