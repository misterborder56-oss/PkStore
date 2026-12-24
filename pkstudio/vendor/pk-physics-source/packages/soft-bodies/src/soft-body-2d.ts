import { Vector2 } from "@pk-physics/math";

export interface SoftNode2DOptions {
  position: Vector2;
  velocity?: Vector2;
  mass?: number;
  radius?: number;
}

export interface SoftSpring2DOptions {
  nodeA: number;
  nodeB: number;
  restLength?: number;
  stiffness?: number;
  damping?: number;
}

export interface SoftBody2DOptions {
  nodes: SoftNode2DOptions[];
  springs?: SoftSpring2DOptions[];
  closedLoop?: boolean;
  stiffness?: number;
  damping?: number;
  linearDamping?: number;
  maxStepSeconds?: number;
  maxSubSteps?: number;
  gravity?: Vector2;
}

export interface SoftNodeState2D {
  position: [number, number];
  previousPosition: [number, number];
  velocity: [number, number];
}

export interface SoftBodyState2D {
  schemaVersion: 1;
  nodes: SoftNodeState2D[];
}

export class SoftNode2D {
  public readonly mass: number;
  public readonly radius: number;
  public position: Vector2;
  public velocity: Vector2;
  public previousPosition: Vector2;
  public force = Vector2.zero;
  private pendingForce = Vector2.zero;

  public constructor(options: SoftNode2DOptions) {
    this.mass = options.mass ?? 1;
    this.radius = options.radius ?? 0.05;
    if (!Number.isFinite(this.mass) || this.mass <= 0) {
      throw new RangeError("Soft node mass must be finite and greater than zero.");
    }
    if (!Number.isFinite(this.radius) || this.radius <= 0) {
      throw new RangeError("Soft node radius must be finite and greater than zero.");
    }
    this.position = options.position;
    this.velocity = options.velocity ?? Vector2.zero;
    if (
      ![this.position.x, this.position.y, this.velocity.x, this.velocity.y].every(Number.isFinite)
    ) {
      throw new RangeError("Soft node position and velocity must be finite.");
    }
    this.previousPosition = this.position;
  }

  public applyForce(force: Vector2): void {
    this.pendingForce = this.pendingForce.add(force);
  }

  public consumePendingForce(): Vector2 {
    const force = this.pendingForce;
    this.pendingForce = Vector2.zero;
    return force;
  }
}

export class SoftSpring2D {
  public readonly restLength: number;
  public readonly stiffness: number;
  public readonly damping: number;

  public constructor(
    public readonly nodeA: SoftNode2D,
    public readonly nodeB: SoftNode2D,
    options: Omit<SoftSpring2DOptions, "nodeA" | "nodeB"> = {},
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

/** Spring-mass soft body; use SoftBodyCollider2D for discrete rigid-world contacts. */
export class SoftBody2D {
  public readonly nodes: SoftNode2D[];
  public readonly springs: SoftSpring2D[];
  public readonly gravity: Vector2;
  public readonly linearDamping: number;
  public readonly maxStepSeconds: number;
  public readonly maxSubSteps: number;

  public constructor(options: SoftBody2DOptions) {
    if (options.nodes.length < 2) throw new RangeError("A soft body needs at least two nodes.");
    this.nodes = options.nodes.map((node) => new SoftNode2D(node));
    this.gravity = options.gravity ?? new Vector2(0, -9.81);
    this.linearDamping = options.linearDamping ?? 0;
    this.maxStepSeconds = options.maxStepSeconds ?? 1 / 120;
    this.maxSubSteps = options.maxSubSteps ?? 16;
    if (![this.gravity.x, this.gravity.y].every(Number.isFinite)) {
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
    const springOptions = options.springs ?? this.defaultSprings(options.closedLoop ?? true);
    this.springs = springOptions.map((spring) => {
      const nodeA = this.nodes[spring.nodeA];
      const nodeB = this.nodes[spring.nodeB];
      if (!nodeA || !nodeB || spring.nodeA === spring.nodeB) {
        throw new RangeError("Each soft spring must connect two distinct existing nodes.");
      }
      const springOptions: Omit<SoftSpring2DOptions, "nodeA" | "nodeB"> = {
        stiffness: spring.stiffness ?? defaultSpring.stiffness,
        damping: spring.damping ?? defaultSpring.damping,
        ...(spring.restLength !== undefined ? { restLength: spring.restLength } : {}),
      };
      return new SoftSpring2D(nodeA, nodeB, springOptions);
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
        node.force = this.gravity.scale(node.mass).add(pendingForces[index] ?? Vector2.zero);
      }
      for (const spring of this.springs) spring.applyForces();
      for (const node of this.nodes) {
        node.velocity = node.velocity.add(node.force.scale(step / node.mass)).scale(damping);
        node.position = node.position.add(node.velocity.scale(step));
      }
    }
    for (const node of this.nodes) node.force = Vector2.zero;
  }

  public captureState(): SoftBodyState2D {
    return {
      schemaVersion: 1,
      nodes: this.nodes.map((node) => ({
        position: [node.position.x, node.position.y],
        previousPosition: [node.previousPosition.x, node.previousPosition.y],
        velocity: [node.velocity.x, node.velocity.y],
      })),
    };
  }

  public restoreState(value: unknown): void {
    if (!isRecord(value) || value["schemaVersion"] !== 1 || !Array.isArray(value["nodes"])) {
      throw new TypeError("Unsupported or malformed 2D soft-body state.");
    }
    if (value["nodes"].length !== this.nodes.length) {
      throw new RangeError("Soft-body state node count does not match this body.");
    }
    const states = value["nodes"].map((nodeValue) => {
      if (!isRecord(nodeValue)) throw new TypeError("Soft node state must be an object.");
      return {
        position: readTuple2(nodeValue["position"], "node position"),
        previousPosition: readTuple2(nodeValue["previousPosition"], "previous node position"),
        velocity: readTuple2(nodeValue["velocity"], "node velocity"),
      };
    });
    for (let index = 0; index < this.nodes.length; index += 1) {
      const node = this.nodes[index];
      const state = states[index];
      if (!node || !state) throw new Error("Validated soft node disappeared during restoration.");
      node.position = new Vector2(...state.position);
      node.previousPosition = new Vector2(...state.previousPosition);
      node.velocity = new Vector2(...state.velocity);
      node.force = Vector2.zero;
      node.consumePendingForce();
    }
  }

  private defaultSprings(closedLoop: boolean): SoftSpring2DOptions[] {
    const springs: SoftSpring2DOptions[] = [];
    for (let index = 0; index < this.nodes.length - 1; index += 1) {
      springs.push({ nodeA: index, nodeB: index + 1 });
    }
    if (closedLoop && this.nodes.length > 2) {
      springs.push({ nodeA: this.nodes.length - 1, nodeB: 0 });
    }
    return springs;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readTuple2(value: unknown, label: string): [number, number] {
  if (!Array.isArray(value) || value.length !== 2) {
    throw new TypeError(`${label} must be a 2-number tuple.`);
  }
  if (typeof value[0] !== "number" || !Number.isFinite(value[0])) {
    throw new RangeError(`${label}[0] must be finite.`);
  }
  if (typeof value[1] !== "number" || !Number.isFinite(value[1])) {
    throw new RangeError(`${label}[1] must be finite.`);
  }
  return [value[0], value[1]];
}
