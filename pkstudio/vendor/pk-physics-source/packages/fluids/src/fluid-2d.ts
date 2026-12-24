import { Vector2 } from "@pk-physics/math";

export interface FluidParticle2DOptions {
  position: Vector2;
  velocity?: Vector2;
}

export class FluidParticle2D {
  public density = 0;
  public pressure = 0;

  public constructor(
    public position: Vector2,
    public velocity: Vector2,
  ) {}
}

export interface FluidSolver2DOptions {
  smoothingRadius?: number;
  restDensity?: number;
  gasConstant?: number;
  viscosity?: number;
  particleMass?: number;
  gravity?: Vector2;
  maxParticles?: number;
}

export interface FluidSample2D {
  density: number;
  velocity: Vector2;
}

export interface FluidParticleState2D {
  position: [number, number];
  velocity: [number, number];
  density: number;
  pressure: number;
}

export interface FluidSolverState2D {
  schemaVersion: 1;
  particles: FluidParticleState2D[];
}

export interface FluidPlaneBoundary2DOptions {
  point: Vector2;
  normal: Vector2;
  restitution?: number;
  friction?: number;
}

/** Infinite one-sided plane that confines fluid particles to the normal-facing half-space. */
export class FluidPlaneBoundary2D {
  public readonly normal: Vector2;
  public readonly restitution: number;
  public readonly friction: number;

  public constructor(
    public readonly point: Vector2,
    normal: Vector2,
    options: Pick<FluidPlaneBoundary2DOptions, "restitution" | "friction"> = {},
  ) {
    if (![point.x, point.y, normal.x, normal.y].every(Number.isFinite)) {
      throw new RangeError("Fluid boundary point and normal must be finite.");
    }
    if (!Number.isFinite(normal.lengthSquared) || normal.lengthSquared <= 1e-12) {
      throw new RangeError("Fluid boundary normal must be non-zero and finite.");
    }
    this.normal = normal.normalized();
    this.restitution = options.restitution ?? 0;
    this.friction = options.friction ?? 0;
    if (!Number.isFinite(this.restitution) || this.restitution < 0 || this.restitution > 1) {
      throw new RangeError("Fluid boundary restitution must be between zero and one.");
    }
    if (!Number.isFinite(this.friction) || this.friction < 0) {
      throw new RangeError("Fluid boundary friction must be finite and non-negative.");
    }
  }

  public resolve(particle: FluidParticle2D): void {
    const signedDistance = particle.position.subtract(this.point).dot(this.normal);
    if (signedDistance < 0) {
      particle.position = particle.position.add(this.normal.scale(-signedDistance));
    }
    const normalSpeed = particle.velocity.dot(this.normal);
    if (normalSpeed >= 0) return;
    const tangentVelocity = particle.velocity.subtract(this.normal.scale(normalSpeed));
    const frictionLoss = this.friction * (1 + this.restitution) * -normalSpeed;
    const tangentSpeed = tangentVelocity.length;
    const frictionFactor = tangentSpeed > 1e-12 ? Math.min(1, frictionLoss / tangentSpeed) : 0;
    particle.velocity = tangentVelocity
      .scale(1 - frictionFactor)
      .add(this.normal.scale(-this.restitution * normalSpeed));
  }
}

/** Weakly-compressible SPH solver using Poly6, Spiky-gradient and viscosity kernels. */
export class FluidSolver2D {
  public readonly smoothingRadius: number;
  public readonly restDensity: number;
  public readonly gasConstant: number;
  public readonly viscosity: number;
  public readonly particleMass: number;
  public readonly gravity: Vector2;
  public readonly maxParticles: number;
  private readonly particleList: FluidParticle2D[] = [];
  private readonly boundaryList: FluidPlaneBoundary2D[] = [];
  private readonly spatialIndex = new Map<string, number[]>();
  private spatialIndexDirty = true;

  public constructor(options: FluidSolver2DOptions = {}) {
    this.smoothingRadius = options.smoothingRadius ?? 1;
    this.restDensity = options.restDensity ?? 1000;
    this.gasConstant = options.gasConstant ?? 2;
    this.viscosity = options.viscosity ?? 0.1;
    this.particleMass = options.particleMass ?? 1;
    this.gravity = options.gravity ?? new Vector2(0, -9.81);
    this.maxParticles = options.maxParticles ?? 2000;
    if (!Number.isFinite(this.smoothingRadius) || this.smoothingRadius <= 0) {
      throw new RangeError("Smoothing radius must be finite and greater than zero.");
    }
    if (!Number.isFinite(this.restDensity) || this.restDensity <= 0) {
      throw new RangeError("Rest density must be finite and greater than zero.");
    }
    if (!Number.isFinite(this.gasConstant) || this.gasConstant < 0) {
      throw new RangeError("Gas constant must be finite and non-negative.");
    }
    if (!Number.isFinite(this.viscosity) || this.viscosity < 0) {
      throw new RangeError("Viscosity must be finite and non-negative.");
    }
    if (!Number.isFinite(this.particleMass) || this.particleMass <= 0) {
      throw new RangeError("Particle mass must be finite and greater than zero.");
    }
    if (![this.gravity.x, this.gravity.y].every(Number.isFinite)) {
      throw new RangeError("Fluid gravity must contain finite components.");
    }
    if (!Number.isInteger(this.maxParticles) || this.maxParticles < 1) {
      throw new RangeError("maxParticles must be a positive integer.");
    }
  }

  public get particles(): readonly FluidParticle2D[] {
    return this.particleList;
  }

  public get boundaries(): readonly FluidPlaneBoundary2D[] {
    return this.boundaryList;
  }

  public addBoundaryPlane(options: FluidPlaneBoundary2DOptions): FluidPlaneBoundary2D {
    const boundary = new FluidPlaneBoundary2D(options.point, options.normal, options);
    this.boundaryList.push(boundary);
    return boundary;
  }

  public removeBoundaryPlane(boundary: FluidPlaneBoundary2D): boolean {
    const index = this.boundaryList.indexOf(boundary);
    if (index < 0) return false;
    this.boundaryList.splice(index, 1);
    return true;
  }

  public emit(options: FluidParticle2DOptions): FluidParticle2D | null {
    if (this.particleList.length >= this.maxParticles) return null;
    const velocity = options.velocity ?? Vector2.zero;
    if (![options.position.x, options.position.y, velocity.x, velocity.y].every(Number.isFinite)) {
      throw new RangeError("Fluid particle position and velocity must be finite.");
    }
    const particle = new FluidParticle2D(options.position, velocity);
    this.particleList.push(particle);
    this.spatialIndexDirty = true;
    return particle;
  }

  public clear(): void {
    this.particleList.length = 0;
    this.spatialIndex.clear();
    this.spatialIndexDirty = false;
  }

  public captureState(): FluidSolverState2D {
    return {
      schemaVersion: 1,
      particles: this.particleList.map((particle) => ({
        position: [particle.position.x, particle.position.y],
        velocity: [particle.velocity.x, particle.velocity.y],
        density: particle.density,
        pressure: particle.pressure,
      })),
    };
  }

  public restoreState(value: unknown): void {
    if (!isRecord(value) || value["schemaVersion"] !== 1 || !Array.isArray(value["particles"])) {
      throw new TypeError("Unsupported or malformed 2D fluid state.");
    }
    if (value["particles"].length > this.maxParticles) {
      throw new RangeError("Fluid state exceeds this solver's particle capacity.");
    }
    const particles = value["particles"].map((particleValue) => {
      if (!isRecord(particleValue)) throw new TypeError("Fluid particle state must be an object.");
      const position = readTuple2(particleValue["position"], "particle position");
      const velocity = readTuple2(particleValue["velocity"], "particle velocity");
      const density = nonNegative(particleValue["density"], "particle density");
      const pressure = nonNegative(particleValue["pressure"], "particle pressure");
      if (
        !Number.isSafeInteger(Math.floor(position[0] / this.smoothingRadius)) ||
        !Number.isSafeInteger(Math.floor(position[1] / this.smoothingRadius))
      ) {
        throw new RangeError("Fluid particle position is outside the safe spatial-index range.");
      }
      const particle = new FluidParticle2D(
        new Vector2(position[0], position[1]),
        new Vector2(velocity[0], velocity[1]),
      );
      particle.density = density;
      particle.pressure = pressure;
      return particle;
    });
    this.particleList.splice(0, this.particleList.length, ...particles);
    this.spatialIndexDirty = true;
  }

  public step(deltaSeconds: number): void {
    if (!Number.isFinite(deltaSeconds) || deltaSeconds <= 0) {
      throw new RangeError("Fluid timestep must be finite and greater than zero.");
    }
    const count = this.particleList.length;
    if (count === 0) return;
    this.rebuildSpatialIndex();
    const h = this.smoothingRadius;
    const hSquared = h * h;
    const poly6Scale = 4 / (Math.PI * h ** 8);
    const gradientScale = -30 / (Math.PI * h ** 5);
    const viscosityScale = 40 / (Math.PI * h ** 5);

    for (let i = 0; i < count; i += 1) {
      const particle = this.particleList[i];
      if (!particle) continue;
      let density = 0;
      for (const neighborIndex of this.neighborIndices(particle.position)) {
        const neighbor = this.particleList[neighborIndex];
        if (!neighbor) continue;
        const distanceSquared = particle.position.subtract(neighbor.position).lengthSquared;
        if (distanceSquared < hSquared) {
          density += this.particleMass * poly6Scale * (hSquared - distanceSquared) ** 3;
        }
      }
      particle.density = Math.max(density, Number.EPSILON);
      particle.pressure = this.gasConstant * Math.max(particle.density - this.restDensity, 0);
    }

    const accelerations = new Array<Vector2>(count);
    for (let i = 0; i < count; i += 1) {
      const particle = this.particleList[i];
      if (!particle) continue;
      let acceleration = this.gravity;
      for (const neighborIndex of this.neighborIndices(particle.position)) {
        const neighbor = this.particleList[neighborIndex];
        if (!neighbor) continue;
        if (neighbor === particle) continue;
        const delta = particle.position.subtract(neighbor.position);
        const distance = delta.length;
        if (distance <= 1e-9 || distance >= h) continue;

        const gradient = delta.scale((gradientScale * (h - distance) ** 2) / distance);
        const pressureTerm =
          particle.pressure / (particle.density * particle.density) +
          neighbor.pressure / (neighbor.density * neighbor.density);
        const pressureAcceleration = gradient.scale(-this.particleMass * pressureTerm);
        const viscosityLaplacian = viscosityScale * (h - distance);
        const viscosityAcceleration = neighbor.velocity
          .subtract(particle.velocity)
          .scale((this.viscosity * this.particleMass * viscosityLaplacian) / neighbor.density);
        acceleration = acceleration.add(pressureAcceleration).add(viscosityAcceleration);
      }
      accelerations[i] = acceleration;
    }

    for (let i = 0; i < count; i += 1) {
      const particle = this.particleList[i];
      const acceleration = accelerations[i];
      if (!particle || !acceleration) continue;
      particle.velocity = particle.velocity.add(acceleration.scale(deltaSeconds));
      particle.position = particle.position.add(particle.velocity.scale(deltaSeconds));
      for (const boundary of this.boundaryList) boundary.resolve(particle);
    }
    this.spatialIndexDirty = true;
  }

  public sample(point: Vector2): FluidSample2D {
    let density = 0;
    let velocitySum = Vector2.zero;
    const hSquared = this.smoothingRadius ** 2;
    const poly6Scale = 4 / (Math.PI * this.smoothingRadius ** 8);
    for (const particleIndex of this.neighborIndices(point)) {
      const particle = this.particleList[particleIndex];
      if (!particle) continue;
      const distanceSquared = point.subtract(particle.position).lengthSquared;
      if (distanceSquared >= hSquared) continue;
      const weight = poly6Scale * (hSquared - distanceSquared) ** 3;
      density += this.particleMass * weight;
      velocitySum = velocitySum.add(particle.velocity.scale(weight));
    }
    const velocity =
      density > Number.EPSILON
        ? velocitySum.scale(1 / (density / this.particleMass))
        : Vector2.zero;
    return { density, velocity };
  }

  private neighborIndices(point: Vector2): number[] {
    if (this.spatialIndexDirty) this.rebuildSpatialIndex();
    const cellX = Math.floor(point.x / this.smoothingRadius);
    const cellY = Math.floor(point.y / this.smoothingRadius);
    if (!Number.isSafeInteger(cellX) || !Number.isSafeInteger(cellY)) {
      throw new RangeError("Fluid particle position is outside the safe spatial-index range.");
    }
    const result: number[] = [];
    for (let x = cellX - 1; x <= cellX + 1; x += 1) {
      for (let y = cellY - 1; y <= cellY + 1; y += 1) {
        const bucket = this.spatialIndex.get(`${x},${y}`);
        if (bucket) result.push(...bucket);
      }
    }
    return result;
  }

  private rebuildSpatialIndex(): void {
    this.spatialIndex.clear();
    for (let index = 0; index < this.particleList.length; index += 1) {
      const particle = this.particleList[index];
      if (!particle) continue;
      const cellX = Math.floor(particle.position.x / this.smoothingRadius);
      const cellY = Math.floor(particle.position.y / this.smoothingRadius);
      if (!Number.isSafeInteger(cellX) || !Number.isSafeInteger(cellY)) {
        throw new RangeError("Fluid particle position is outside the safe spatial-index range.");
      }
      const key = `${cellX},${cellY}`;
      const bucket = this.spatialIndex.get(key);
      if (bucket) bucket.push(index);
      else this.spatialIndex.set(key, [index]);
    }
    this.spatialIndexDirty = false;
  }

  /** Returns approximate buoyancy and drag for a body-center sample. */
  public forceOnBody(
    position: Vector2,
    velocity: Vector2,
    displacedArea: number,
    dragCoefficient = 1,
  ): Vector2 {
    if (!Number.isFinite(displacedArea) || displacedArea <= 0) {
      throw new RangeError("Displaced area must be finite and greater than zero.");
    }
    if (!Number.isFinite(dragCoefficient) || dragCoefficient < 0) {
      throw new RangeError("Drag coefficient must be finite and non-negative.");
    }
    const sample = this.sample(position);
    const immersion = Math.max(0, Math.min(1, sample.density / this.restDensity));
    const buoyancy = this.gravity.scale(-this.restDensity * displacedArea * immersion);
    const drag = sample.velocity.subtract(velocity).scale(dragCoefficient * immersion);
    return buoyancy.add(drag);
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

function nonNegative(value: unknown, label: string): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    throw new RangeError(`${label} must be finite and non-negative.`);
  }
  return value;
}
