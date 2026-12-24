import { Vector3 } from "@pk-physics/math";

export interface SoftNode3DOptions {
  position: Vector3;
  velocity?: Vector3;
  mass?: number;
  radius?: number;
}

export interface SoftSpring3DOptions {
  nodeA: number;
  nodeB: number;
  restLength?: number;
  stiffness?: number;
  damping?: number;
}

export interface SoftBody3DOptions {
  nodes: SoftNode3DOptions[];
  springs?: SoftSpring3DOptions[];
  stiffness?: number;
  damping?: number;
  linearDamping?: number;
  maxStepSeconds?: number;
  maxSubSteps?: number;
  gravity?: Vector3;
}

export interface SoftNodeState3D {
  position: [number, number, number];
  previousPosition: [number, number, number];
  velocity: [number, number, number];
}

export interface SoftBodyState3D {
  schemaVersion: 1;
  nodes: SoftNodeState3D[];
}

export class SoftNode3D {
  public readonly mass: number;
  public readonly radius: number;
  public position: Vector3;
  public velocity: Vector3;
  public previousPosition: Vector3;
  public force = Vector3.zero;
  private pendingForce = Vector3.zero;

  public constructor(options: SoftNode3DOptions) {
    this.mass = options.mass ?? 1;
    this.radius = options.radius ?? 0.05;
    if (!Number.isFinite(this.mass) || this.mass <= 0) {
      throw new RangeError("Soft node mass must be finite and greater than zero.");
    }
    if (!Number.isFinite(this.radius) || this.radius <= 0) {
      throw new RangeError("Soft node radius must be finite and greater than zero.");
    }
    this.position = options.position;
    this.velocity = options.velocity ?? Vector3.zero;
    if (![...this.position.toArray(), ...this.velocity.toArray()].every(Number.isFinite)) {
      throw new RangeError("Soft node position and velocity must be finite.");
    }
    this.previousPosition = this.position;
  }

  public applyForce(force: Vector3): void {
    this.pendingForce = this.pendingForce.add(force);
  }

  public consumePendingForce(): Vector3 {
    const force = this.pendingForce;
    this.pendingForce = Vector3.zero;
    return force;
  }
}

export class SoftSpring3D {
  public readonly restLength: number;
  public readonly stiffness: number;
  public readonly damping: number;

  public constructor(
    public readonly nodeA: SoftNode3D,
    public readonly nodeB: SoftNode3D,
    options: Omit<SoftSpring3DOptions, "nodeA" | "nodeB"> = {},
  ) {
    this.restLength = options.restLength ?? nodeB.position.distanceTo(nodeA.position);
    this.stiffness = options.stiffness ?? 100;
    this.damping = options.damping ?? 1;
    if (!Number.isFinite(this.restLength) || this.restLength <= 0) {
      throw new RangeError("Soft spring rest length must be finite and greater than zero.");
    }
    if (!Number.isFinite(this.stiffness) || this.stiffness < 0) {
      throw new RangeError("Soft spring stiffness must be finite and non-negative.");
    }
    if (!Number.isFinite(this.damping) || this.damping < 0) {
      throw new RangeError("Soft spring damping must be finite and non-negative.");
    }
  }

  public applyForces(): void {
    const delta = this.nodeB.position.subtract(this.nodeA.position);
    const distance = delta.length;
    if (distance <= 1e-9) return;
    const direction = delta.scale(1 / distance);
    const relativeSpeed = this.nodeB.velocity.subtract(this.nodeA.velocity).dot(direction);
    const magnitude = this.stiffness * (distance - this.restLength) + this.damping * relativeSpeed;
    const force = direction.scale(magnitude);
    this.nodeA.force = this.nodeA.force.add(force);
    this.nodeB.force = this.nodeB.force.subtract(force);
  }
}

/** Spring-mass soft body; use SoftBodyCollider3D for discrete rigid-world contacts. */
export class SoftBody3D {
  public readonly nodes: SoftNode3D[];
  public readonly springs: SoftSpring3D[];
  public readonly gravity: Vector3;
  public readonly linearDamping: number;
  public readonly maxStepSeconds: number;
  public readonly maxSubSteps: number;

  public constructor(options: SoftBody3DOptions) {
    if (options.nodes.length < 2) throw new RangeError("A soft body needs at least two nodes.");
    this.nodes = options.nodes.map((node) => new SoftNode3D(node));
    this.gravity = options.gravity ?? new Vector3(0, -9.81, 0);
    this.linearDamping = options.linearDamping ?? 0;
    this.maxStepSeconds = options.maxStepSeconds ?? 1 / 120;
    this.maxSubSteps = options.maxSubSteps ?? 16;
    if (![this.gravity.x, this.gravity.y, this.gravity.z].every(Number.isFinite)) {
      throw new RangeError("Soft body gravity must contain finite components.");
    }
    if (!Number.isFinite(this.linearDamping) || this.linearDamping < 0) {
      throw new RangeError("Soft body damping must be finite and non-negative.");
    }
    if (!Number.isFinite(this.maxStepSeconds) || this.maxStepSeconds <= 0) {
      throw new RangeError("Maximum soft body step must be finite and greater than zero.");
    }
    if (!Number.isInteger(this.maxSubSteps) || this.maxSubSteps < 1) {
      throw new RangeError("Maximum soft body substeps must be a positive integer.");
    }

    const defaultSpring = {
      stiffness: options.stiffness ?? 100,
      damping: options.damping ?? 1,
    };
    const springOptions = options.springs ?? this.defaultSprings();
    this.springs = springOptions.map((spring) => {
      const nodeA = this.nodes[spring.nodeA];
      const nodeB = this.nodes[spring.nodeB];
      if (!nodeA || !nodeB || spring.nodeA === spring.nodeB) {
        throw new RangeError("Each soft spring must connect two distinct existing nodes.");
      }
      const springOptions: Omit<SoftSpring3DOptions, "nodeA" | "nodeB"> = {
        stiffness: spring.stiffness ?? defaultSpring.stiffness,
        damping: spring.damping ?? defaultSpring.damping,
        ...(spring.restLength !== undefined ? { restLength: spring.restLength } : {}),
      };
      return new SoftSpring3D(nodeA, nodeB, springOptions);
    });
  }

  public step(deltaSeconds: number): void {
    if (!Number.isFinite(deltaSeconds) || deltaSeconds < 0) {
      throw new RangeError("Soft body timestep must be finite and non-negative.");
    }
    if (deltaSeconds === 0) return;
    const subSteps = Math.ceil(deltaSeconds / this.maxStepSeconds);
    if (subSteps > this.maxSubSteps) {
      throw new RangeError("Soft body timestep exceeds the configured substep limit.");
    }
    const step = deltaSeconds / subSteps;
    const damping = Math.exp(-this.linearDamping * step);
    const pendingForces = this.nodes.map((node) => node.consumePendingForce());
    for (let subStep = 0; subStep < subSteps; subStep += 1) {
      for (let index = 0; index < this.nodes.length; index += 1) {
        const node = this.nodes[index];
        if (!node) continue;
        if (subStep === 0) node.previousPosition = node.position;
        node.force = this.gravity.scale(node.mass).add(pendingForces[index] ?? Vector3.zero);
      }
      for (const spring of this.springs) spring.applyForces();
      for (const node of this.nodes) {
        node.velocity = node.velocity.add(node.force.scale(step / node.mass)).scale(damping);
        node.position = node.position.add(node.velocity.scale(step));
      }
    }
    for (const node of this.nodes) node.force = Vector3.zero;
  }

  public captureState(): SoftBodyState3D {
    return {
      schemaVersion: 1,
      nodes: this.nodes.map((node) => ({
        position: node.position.toArray() as [number, number, number],
        previousPosition: node.previousPosition.toArray() as [number, number, number],
        velocity: node.velocity.toArray() as [number, number, number],
      })),
    };
  }

  public restoreState(value: unknown): void {
    if (!isRecord(value) || value["schemaVersion"] !== 1 || !Array.isArray(value["nodes"])) {
      throw new TypeError("Unsupported or malformed 3D soft-body state.");
    }
    if (value["nodes"].length !== this.nodes.length) {
      throw new RangeError("Soft-body state node count does not match this body.");
    }
    const states = value["nodes"].map((nodeValue) => {
      if (!isRecord(nodeValue)) throw new TypeError("Soft node state must be an object.");
      return {
        position: readTuple3(nodeValue["position"], "node position"),
        previousPosition: readTuple3(nodeValue["previousPosition"], "previous node position"),
        velocity: readTuple3(nodeValue["velocity"], "node velocity"),
      };
    });
    for (let index = 0; index < this.nodes.length; index += 1) {
      const node = this.nodes[index];
      const state = states[index];
      if (!node || !state) throw new Error("Validated soft node disappeared during restoration.");
      node.position = new Vector3(...state.position);
      node.previousPosition = new Vector3(...state.previousPosition);
      node.velocity = new Vector3(...state.velocity);
      node.force = Vector3.zero;
      node.consumePendingForce();
    }
  }

  private defaultSprings(): SoftSpring3DOptions[] {
    const springs: SoftSpring3DOptions[] = [];
    for (let index = 0; index < this.nodes.length - 1; index += 1) {
      springs.push({ nodeA: index, nodeB: index + 1 });
    }
    return springs;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readTuple3(value: unknown, label: string): [number, number, number] {
  if (!Array.isArray(value) || value.length !== 3) {
    throw new TypeError(`${label} must be a 3-number tuple.`);
  }
  if (typeof value[0] !== "number" || !Number.isFinite(value[0])) {
    throw new RangeError(`${label}[0] must be finite.`);
  }
  if (typeof value[1] !== "number" || !Number.isFinite(value[1])) {
    throw new RangeError(`${label}[1] must be finite.`);
  }
  if (typeof value[2] !== "number" || !Number.isFinite(value[2])) {
    throw new RangeError(`${label}[2] must be finite.`);
  }
  return [value[0], value[1], value[2]];
}
