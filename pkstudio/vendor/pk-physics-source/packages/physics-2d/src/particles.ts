import { Vector2 } from "@pk-physics/math";

export interface Particle2DOptions {
  position: Vector2;
  velocity?: Vector2;
  lifetimeSeconds: number;
  radius?: number;
  mass?: number;
}

export interface ParticleSystem2DOptions {
  gravity?: Vector2;
  linearDamping?: number;
  maxParticles?: number;
}

export class Particle2D {
  public ageSeconds = 0;
  public readonly radius: number;
  public readonly mass: number;

  public constructor(
    public readonly id: number,
    public position: Vector2,
    public velocity: Vector2,
    public readonly lifetimeSeconds: number,
    radius: number,
    mass: number,
  ) {
    this.radius = radius;
    this.mass = mass;
  }

  public get isAlive(): boolean {
    return this.ageSeconds < this.lifetimeSeconds;
  }
}

/** Lightweight particle integration independent from rigid-body collision solving. */
export class ParticleSystem2D {
  public readonly gravity: Vector2;
  public readonly linearDamping: number;
  public readonly maxParticles: number;
  private readonly particleList: Particle2D[] = [];
  private nextId = 1;

  public constructor(options: ParticleSystem2DOptions = {}) {
    this.gravity = options.gravity ?? new Vector2(0, -9.81);
    this.linearDamping = options.linearDamping ?? 0;
    this.maxParticles = options.maxParticles ?? 10000;
    if (![this.gravity.x, this.gravity.y].every(Number.isFinite)) {
      throw new RangeError("Particle gravity must contain finite components.");
    }
    if (!Number.isFinite(this.linearDamping) || this.linearDamping < 0) {
      throw new RangeError("Particle damping must be finite and non-negative.");
    }
    if (!Number.isInteger(this.maxParticles) || this.maxParticles < 1) {
      throw new RangeError("maxParticles must be a positive integer.");
    }
  }

  public get particles(): readonly Particle2D[] {
    return this.particleList;
  }

  public get count(): number {
    return this.particleList.length;
  }

  public emit(options: Particle2DOptions): Particle2D | null {
    if (this.particleList.length >= this.maxParticles) return null;
    const radius = options.radius ?? 0.05;
    const mass = options.mass ?? 1;
    const velocity = options.velocity ?? Vector2.zero;
    if (!Number.isFinite(options.lifetimeSeconds) || options.lifetimeSeconds <= 0) {
      throw new RangeError("Particle lifetime must be finite and greater than zero.");
    }
    if (!Number.isFinite(radius) || radius <= 0 || !Number.isFinite(mass) || mass <= 0) {
      throw new RangeError("Particle radius and mass must be finite and greater than zero.");
    }
    if (![options.position.x, options.position.y, velocity.x, velocity.y].every(Number.isFinite)) {
      throw new RangeError("Particle position and velocity must contain finite components.");
    }
    const particle = new Particle2D(
      this.nextId++,
      options.position,
      velocity,
      options.lifetimeSeconds,
      radius,
      mass,
    );
    this.particleList.push(particle);
    return particle;
  }

  public update(deltaSeconds: number): void {
    if (!Number.isFinite(deltaSeconds) || deltaSeconds < 0) {
      throw new RangeError("Particle delta must be finite and non-negative.");
    }
    if (deltaSeconds === 0) return;
    const damping = Math.exp(-this.linearDamping * deltaSeconds);
    for (const particle of this.particleList) {
      particle.velocity = particle.velocity.add(this.gravity.scale(deltaSeconds)).scale(damping);
      particle.position = particle.position.add(particle.velocity.scale(deltaSeconds));
      particle.ageSeconds += deltaSeconds;
    }
    for (let index = this.particleList.length - 1; index >= 0; index -= 1) {
      const particle = this.particleList[index];
      if (particle && !particle.isAlive) this.particleList.splice(index, 1);
    }
  }

  public clear(): void {
    this.particleList.length = 0;
  }
}
