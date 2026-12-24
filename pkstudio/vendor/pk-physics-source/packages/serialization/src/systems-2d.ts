import { Vector2 } from "@pk-physics/math";
import { FluidSolver2D } from "@pk-physics/fluids";
import type { FluidSolverState2D } from "@pk-physics/fluids";
import { SoftBody2D } from "@pk-physics/soft-bodies";
import type { SoftBodyState2D } from "@pk-physics/soft-bodies";

export interface Fluid2DDocument {
  format: "pk-physics-fluid";
  version: 1;
  dimension: "2d";
  options: {
    smoothingRadius: number;
    restDensity: number;
    gasConstant: number;
    viscosity: number;
    particleMass: number;
    gravity: [number, number];
    maxParticles: number;
    boundaries: {
      point: [number, number];
      normal: [number, number];
      restitution: number;
      friction: number;
    }[];
  };
  state: FluidSolverState2D;
}

export interface SoftBody2DDocument {
  format: "pk-physics-soft-body";
  version: 1;
  dimension: "2d";
  options: {
    gravity: [number, number];
    linearDamping: number;
    maxStepSeconds: number;
    maxSubSteps: number;
    nodes: { mass: number; radius: number }[];
    springs: {
      nodeA: number;
      nodeB: number;
      restLength: number;
      stiffness: number;
      damping: number;
    }[];
  };
  state: SoftBodyState2D;
}

export function serializeFluid2D(solver: FluidSolver2D): Fluid2DDocument {
  return {
    format: "pk-physics-fluid",
    version: 1,
    dimension: "2d",
    options: {
      smoothingRadius: solver.smoothingRadius,
      restDensity: solver.restDensity,
      gasConstant: solver.gasConstant,
      viscosity: solver.viscosity,
      particleMass: solver.particleMass,
      gravity: [solver.gravity.x, solver.gravity.y],
      maxParticles: solver.maxParticles,
      boundaries: solver.boundaries.map((boundary) => ({
        point: [boundary.point.x, boundary.point.y],
        normal: [boundary.normal.x, boundary.normal.y],
        restitution: boundary.restitution,
        friction: boundary.friction,
      })),
    },
    state: solver.captureState(),
  };
}

export function saveFluid2D(solver: FluidSolver2D): string {
  return JSON.stringify(serializeFluid2D(solver));
}

export function deserializeFluid2D(value: unknown): FluidSolver2D {
  const document = readDocument(value, "pk-physics-fluid", "2d", "2D fluid");
  const options = asRecord(document["options"], "2D fluid options");
  const solver = new FluidSolver2D({
    smoothingRadius: positive(options["smoothingRadius"], "smoothingRadius"),
    restDensity: positive(options["restDensity"], "restDensity"),
    gasConstant: nonNegative(options["gasConstant"], "gasConstant"),
    viscosity: nonNegative(options["viscosity"], "viscosity"),
    particleMass: positive(options["particleMass"], "particleMass"),
    gravity: new Vector2(...readTuple2(options["gravity"], "gravity")),
    maxParticles: positiveInteger(options["maxParticles"], "maxParticles"),
  });
  const boundaries = options["boundaries"] ?? [];
  if (!Array.isArray(boundaries)) throw new TypeError("2D fluid boundaries must be an array.");
  for (const boundaryValue of boundaries) {
    const boundary = asRecord(boundaryValue, "2D fluid boundary");
    solver.addBoundaryPlane({
      point: new Vector2(...readTuple2(boundary["point"], "boundary point")),
      normal: new Vector2(...readTuple2(boundary["normal"], "boundary normal")),
      restitution: bounded(boundary["restitution"], 0, 1, "boundary restitution"),
      friction: nonNegative(boundary["friction"], "boundary friction"),
    });
  }
  solver.restoreState(document["state"] as FluidSolverState2D);
  return solver;
}

export function loadFluid2D(json: string): FluidSolver2D {
  return deserializeJson(json, "2D fluid", deserializeFluid2D);
}

export function serializeSoftBody2D(body: SoftBody2D): SoftBody2DDocument {
  const nodeIndices = new Map(body.nodes.map((node, index) => [node, index]));
  const springs = body.springs.map((spring) => {
    const nodeA = nodeIndices.get(spring.nodeA);
    const nodeB = nodeIndices.get(spring.nodeB);
    if (nodeA === undefined || nodeB === undefined) {
      throw new Error("Cannot serialize a spring whose node is absent from its soft body.");
    }
    return {
      nodeA,
      nodeB,
      restLength: spring.restLength,
      stiffness: spring.stiffness,
      damping: spring.damping,
    };
  });
  return {
    format: "pk-physics-soft-body",
    version: 1,
    dimension: "2d",
    options: {
      gravity: [body.gravity.x, body.gravity.y],
      linearDamping: body.linearDamping,
      maxStepSeconds: body.maxStepSeconds,
      maxSubSteps: body.maxSubSteps,
      nodes: body.nodes.map((node) => ({ mass: node.mass, radius: node.radius })),
      springs,
    },
    state: body.captureState(),
  };
}

export function saveSoftBody2D(body: SoftBody2D): string {
  return JSON.stringify(serializeSoftBody2D(body));
}

export function deserializeSoftBody2D(value: unknown): SoftBody2D {
  const document = readDocument(value, "pk-physics-soft-body", "2d", "2D soft body");
  const options = asRecord(document["options"], "2D soft-body options");
  if (!Array.isArray(options["nodes"]) || !Array.isArray(options["springs"])) {
    throw new TypeError("2D soft-body options must contain node and spring arrays.");
  }
  const state = document["state"] as SoftBodyState2D;
  if (!state || !Array.isArray(state.nodes) || state.nodes.length !== options["nodes"].length) {
    throw new RangeError("2D soft-body state must match its node configuration.");
  }
  const nodes = options["nodes"].map((nodeValue, index) => {
    const node = asRecord(nodeValue, "2D soft-body node configuration");
    const nodeState = state.nodes[index];
    if (!nodeState) throw new RangeError("2D soft-body state is missing a node.");
    return {
      position: new Vector2(...readTuple2(nodeState.position, "node position")),
      velocity: new Vector2(...readTuple2(nodeState.velocity, "node velocity")),
      mass: positive(node["mass"], "node mass"),
      radius: positive(node["radius"], "node radius"),
    };
  });
  const springs = options["springs"].map((springValue) => {
    const spring = asRecord(springValue, "2D soft-body spring configuration");
    return {
      nodeA: positiveOrZeroInteger(spring["nodeA"], "spring nodeA"),
      nodeB: positiveOrZeroInteger(spring["nodeB"], "spring nodeB"),
      restLength: positive(spring["restLength"], "spring restLength"),
      stiffness: nonNegative(spring["stiffness"], "spring stiffness"),
      damping: nonNegative(spring["damping"], "spring damping"),
    };
  });
  const body = new SoftBody2D({
    nodes,
    springs,
    gravity: new Vector2(...readTuple2(options["gravity"], "gravity")),
    linearDamping: nonNegative(options["linearDamping"], "linearDamping"),
    maxStepSeconds: positive(options["maxStepSeconds"], "maxStepSeconds"),
    maxSubSteps: positiveInteger(options["maxSubSteps"], "maxSubSteps"),
  });
  body.restoreState(state);
  return body;
}

export function loadSoftBody2D(json: string): SoftBody2D {
  return deserializeJson(json, "2D soft body", deserializeSoftBody2D);
}

function readDocument(
  value: unknown,
  format: string,
  dimension: string,
  label: string,
): Record<string, unknown> {
  const document = asRecord(value, label);
  if (
    document["format"] !== format ||
    document["version"] !== 1 ||
    document["dimension"] !== dimension
  ) {
    throw new TypeError(`Unsupported ${label} format or version.`);
  }
  return document;
}

function deserializeJson<T>(json: string, label: string, deserialize: (value: unknown) => T): T {
  let value: unknown;
  try {
    value = JSON.parse(json);
  } catch (error) {
    throw new SyntaxError(
      `Invalid ${label} JSON: ${error instanceof Error ? error.message : String(error)}`,
      { cause: error },
    );
  }
  return deserialize(value);
}

function asRecord(value: unknown, label: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new TypeError(`${label} must be an object.`);
  }
  return value as Record<string, unknown>;
}

function readTuple2(value: unknown, label: string): [number, number] {
  if (!Array.isArray(value) || value.length !== 2) {
    throw new TypeError(`${label} must be a 2-number tuple.`);
  }
  return [finite(value[0], `${label}[0]`), finite(value[1], `${label}[1]`)];
}

function finite(value: unknown, label: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new RangeError(`${label} must be finite.`);
  }
  return value;
}

function positive(value: unknown, label: string): number {
  const number = finite(value, label);
  if (number <= 0) throw new RangeError(`${label} must be greater than zero.`);
  return number;
}

function nonNegative(value: unknown, label: string): number {
  const number = finite(value, label);
  if (number < 0) throw new RangeError(`${label} must be non-negative.`);
  return number;
}

function bounded(value: unknown, min: number, max: number, label: string): number {
  const number = finite(value, label);
  if (number < min || number > max) {
    throw new RangeError(`${label} must be between ${min} and ${max}.`);
  }
  return number;
}

function positiveInteger(value: unknown, label: string): number {
  const number = finite(value, label);
  if (!Number.isInteger(number) || number < 1) {
    throw new RangeError(`${label} must be a positive integer.`);
  }
  return number;
}

function positiveOrZeroInteger(value: unknown, label: string): number {
  const number = finite(value, label);
  if (!Number.isInteger(number) || number < 0) {
    throw new RangeError(`${label} must be a non-negative integer.`);
  }
  return number;
}
