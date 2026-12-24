import { Vector3 } from "@pk-physics/math";
import { FluidSolver3D } from "@pk-physics/fluids";
import type { FluidSolverState3D } from "@pk-physics/fluids";
import { SoftBody3D } from "@pk-physics/soft-bodies";
import type { SoftBodyState3D } from "@pk-physics/soft-bodies";

export interface Fluid3DDocument {
  format: "pk-physics-fluid";
  version: 1;
  dimension: "3d";
  options: {
    smoothingRadius: number;
    restDensity: number;
    gasConstant: number;
    viscosity: number;
    particleMass: number;
    gravity: [number, number, number];
    maxParticles: number;
    boundaries: {
      point: [number, number, number];
      normal: [number, number, number];
      restitution: number;
      friction: number;
    }[];
  };
  state: FluidSolverState3D;
}

export interface SoftBody3DDocument {
  format: "pk-physics-soft-body";
  version: 1;
  dimension: "3d";
  options: {
    gravity: [number, number, number];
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
  state: SoftBodyState3D;
}

export function serializeFluid3D(solver: FluidSolver3D): Fluid3DDocument {
  return {
    format: "pk-physics-fluid",
    version: 1,
    dimension: "3d",
    options: {
      smoothingRadius: solver.smoothingRadius,
      restDensity: solver.restDensity,
      gasConstant: solver.gasConstant,
      viscosity: solver.viscosity,
      particleMass: solver.particleMass,
      gravity: solver.gravity.toArray(),
      maxParticles: solver.maxParticles,
      boundaries: solver.boundaries.map((boundary) => ({
        point: boundary.point.toArray() as [number, number, number],
        normal: boundary.normal.toArray() as [number, number, number],
        restitution: boundary.restitution,
        friction: boundary.friction,
      })),
    },
    state: solver.captureState(),
  };
}

export function saveFluid3D(solver: FluidSolver3D): string {
  return JSON.stringify(serializeFluid3D(solver));
}

export function deserializeFluid3D(value: unknown): FluidSolver3D {
  const document = readDocument(value, "pk-physics-fluid", "3d", "3D fluid");
  const options = asRecord(document["options"], "3D fluid options");
  const solver = new FluidSolver3D({
    smoothingRadius: positive(options["smoothingRadius"], "smoothingRadius"),
    restDensity: positive(options["restDensity"], "restDensity"),
    gasConstant: nonNegative(options["gasConstant"], "gasConstant"),
    viscosity: nonNegative(options["viscosity"], "viscosity"),
    particleMass: positive(options["particleMass"], "particleMass"),
    gravity: new Vector3(...readTuple3(options["gravity"], "gravity")),
    maxParticles: positiveInteger(options["maxParticles"], "maxParticles"),
  });
  const boundaries = options["boundaries"] ?? [];
  if (!Array.isArray(boundaries)) throw new TypeError("3D fluid boundaries must be an array.");
  for (const boundaryValue of boundaries) {
    const boundary = asRecord(boundaryValue, "3D fluid boundary");
    solver.addBoundaryPlane({
      point: new Vector3(...readTuple3(boundary["point"], "boundary point")),
      normal: new Vector3(...readTuple3(boundary["normal"], "boundary normal")),
      restitution: bounded(boundary["restitution"], 0, 1, "boundary restitution"),
      friction: nonNegative(boundary["friction"], "boundary friction"),
    });
  }
  solver.restoreState(document["state"] as FluidSolverState3D);
  return solver;
}

export function loadFluid3D(json: string): FluidSolver3D {
  return deserializeJson(json, "3D fluid", deserializeFluid3D);
}

export function serializeSoftBody3D(body: SoftBody3D): SoftBody3DDocument {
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
    dimension: "3d",
    options: {
      gravity: body.gravity.toArray(),
      linearDamping: body.linearDamping,
      maxStepSeconds: body.maxStepSeconds,
      maxSubSteps: body.maxSubSteps,
      nodes: body.nodes.map((node) => ({ mass: node.mass, radius: node.radius })),
      springs,
    },
    state: body.captureState(),
  };
}

export function saveSoftBody3D(body: SoftBody3D): string {
  return JSON.stringify(serializeSoftBody3D(body));
}

export function deserializeSoftBody3D(value: unknown): SoftBody3D {
  const document = readDocument(value, "pk-physics-soft-body", "3d", "3D soft body");
  const options = asRecord(document["options"], "3D soft-body options");
  if (!Array.isArray(options["nodes"]) || !Array.isArray(options["springs"])) {
    throw new TypeError("3D soft-body options must contain node and spring arrays.");
  }
  const state = document["state"] as SoftBodyState3D;
  if (!state || !Array.isArray(state.nodes) || state.nodes.length !== options["nodes"].length) {
    throw new RangeError("3D soft-body state must match its node configuration.");
  }
  const nodes = options["nodes"].map((nodeValue, index) => {
    const node = asRecord(nodeValue, "3D soft-body node configuration");
    const nodeState = state.nodes[index];
    if (!nodeState) throw new RangeError("3D soft-body state is missing a node.");
    return {
      position: new Vector3(...readTuple3(nodeState.position, "node position")),
      velocity: new Vector3(...readTuple3(nodeState.velocity, "node velocity")),
      mass: positive(node["mass"], "node mass"),
      radius: positive(node["radius"], "node radius"),
    };
  });
  const springs = options["springs"].map((springValue) => {
    const spring = asRecord(springValue, "3D soft-body spring configuration");
    return {
      nodeA: positiveOrZeroInteger(spring["nodeA"], "spring nodeA"),
      nodeB: positiveOrZeroInteger(spring["nodeB"], "spring nodeB"),
      restLength: positive(spring["restLength"], "spring restLength"),
      stiffness: nonNegative(spring["stiffness"], "spring stiffness"),
      damping: nonNegative(spring["damping"], "spring damping"),
    };
  });
  const body = new SoftBody3D({
    nodes,
    springs,
    gravity: new Vector3(...readTuple3(options["gravity"], "gravity")),
    linearDamping: nonNegative(options["linearDamping"], "linearDamping"),
    maxStepSeconds: positive(options["maxStepSeconds"], "maxStepSeconds"),
    maxSubSteps: positiveInteger(options["maxSubSteps"], "maxSubSteps"),
  });
  body.restoreState(state);
  return body;
}

export function loadSoftBody3D(json: string): SoftBody3D {
  return deserializeJson(json, "3D soft body", deserializeSoftBody3D);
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

function readTuple3(value: unknown, label: string): [number, number, number] {
  if (!Array.isArray(value) || value.length !== 3) {
    throw new TypeError(`${label} must be a 3-number tuple.`);
  }
  return [
    finite(value[0], `${label}[0]`),
    finite(value[1], `${label}[1]`),
    finite(value[2], `${label}[2]`),
  ];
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
