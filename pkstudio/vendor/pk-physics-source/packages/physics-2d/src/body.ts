import { Vector2 } from "@pk-physics/math";
import { Material2D } from "./material.js";
import type { Shape2D } from "./shapes.js";

export type BodyType2D = "static" | "kinematic" | "dynamic";

export interface CollisionFilter2D {
  categoryBits?: number;
  maskBits?: number;
  groupIndex?: number;
}

export interface Body2DOptions {
  shape: Shape2D;
  type?: BodyType2D;
  position?: Vector2;
  rotation?: number;
  velocity?: Vector2;
  angularVelocity?: number;
  mass?: number;
  inertia?: number;
  material?: Material2D;
  sensor?: boolean;
  gravityScale?: number;
  bullet?: boolean;
  collisionFilter?: CollisionFilter2D;
}

let nextBodyId = 1;

export class Body2D {
  public readonly id = nextBodyId++;
  public readonly type: BodyType2D;
  public readonly shape: Shape2D;
  public readonly material: Material2D;
  public readonly sensor: boolean;
  public readonly gravityScale: number;
  public readonly bullet: boolean;
  public readonly categoryBits: number;
  public readonly maskBits: number;
  public readonly groupIndex: number;
  public readonly mass: number;
  public readonly inertia: number;

  public position: Vector2;
  public rotation: number;
  public velocity: Vector2;
  public angularVelocity: number;
  public previousPosition: Vector2;
  public previousRotation: number;

  private readonly inverseMassValue: number;
  private readonly inverseInertiaValue: number;
  private force = Vector2.zero;
  private torque = 0;

  public constructor(options: Body2DOptions) {
    this.shape = options.shape;
    this.type = options.type ?? "dynamic";
    this.material = options.material ?? new Material2D();
    this.position = options.position ?? Vector2.zero;
    this.rotation = options.rotation ?? 0;
    this.velocity = options.velocity ?? Vector2.zero;
    this.angularVelocity = options.angularVelocity ?? 0;
    this.previousPosition = this.position;
    this.previousRotation = this.rotation;
    this.sensor = options.sensor ?? false;
    this.gravityScale = options.gravityScale ?? 1;
    this.bullet = options.bullet ?? false;
    this.categoryBits = options.collisionFilter?.categoryBits ?? 0x0001;
    this.maskBits = options.collisionFilter?.maskBits ?? 0xffff;
    this.groupIndex = options.collisionFilter?.groupIndex ?? 0;

    if (!Number.isFinite(this.rotation) || !Number.isFinite(this.angularVelocity)) {
      throw new RangeError("Body rotation and angular velocity must be finite.");
    }
    if (!Number.isFinite(this.gravityScale)) throw new RangeError("Gravity scale must be finite.");
    if (
      !Number.isInteger(this.categoryBits) ||
      !Number.isInteger(this.maskBits) ||
      !Number.isInteger(this.groupIndex) ||
      this.categoryBits < 0 ||
      this.maskBits < 0 ||
      this.categoryBits > 0xffffffff ||
      this.maskBits > 0xffffffff
    ) {
      throw new RangeError("Collision filters must be non-negative 32-bit integers.");
    }

    if (this.type === "dynamic") {
      const mass = options.mass ?? this.shape.area * this.material.density;
      if (!Number.isFinite(mass) || mass <= 0) {
        throw new RangeError("Dynamic body mass must be finite and greater than zero.");
      }
      const inertia = options.inertia ?? mass * this.shape.inertiaPerMass;
      if (!Number.isFinite(inertia) || inertia <= 0) {
        throw new RangeError("Dynamic body inertia must be finite and greater than zero.");
      }
      this.inverseMassValue = 1 / mass;
      this.inverseInertiaValue = 1 / inertia;
      this.mass = mass;
      this.inertia = inertia;
    } else {
      if (options.mass !== undefined && (!Number.isFinite(options.mass) || options.mass <= 0)) {
        throw new RangeError("Optional body mass must be finite and greater than zero.");
      }
      this.inverseMassValue = 0;
      this.inverseInertiaValue = 0;
      this.mass = 0;
      this.inertia = 0;
    }
  }

  public get inverseMass(): number {
    return this.inverseMassValue;
  }

  public get inverseInertia(): number {
    return this.inverseInertiaValue;
  }

  public get isDynamic(): boolean {
    return this.type === "dynamic";
  }

  public get isMoving(): boolean {
    return this.type !== "static";
  }

  public applyForce(force: Vector2, point?: Vector2): void {
    if (!this.isDynamic) return;
    this.force = this.force.add(force);
    if (point) this.torque += point.subtract(this.position).cross(force);
  }

  public applyImpulse(impulse: Vector2, point?: Vector2): void {
    if (!this.isDynamic) return;
    this.velocity = this.velocity.add(impulse.scale(this.inverseMassValue));
    if (point) {
      this.angularVelocity +=
        point.subtract(this.position).cross(impulse) * this.inverseInertiaValue;
    }
  }

  public applyAngularImpulse(impulse: number): void {
    if (this.isDynamic) this.angularVelocity += impulse * this.inverseInertiaValue;
  }

  public integrateVelocity(gravity: Vector2, deltaSeconds: number): void {
    if (!this.isDynamic) return;
    const acceleration = gravity
      .scale(this.gravityScale)
      .add(this.force.scale(this.inverseMassValue));
    this.velocity = this.velocity.add(acceleration.scale(deltaSeconds));
    this.velocity = this.velocity.scale(Math.exp(-this.material.linearDamping * deltaSeconds));
    this.angularVelocity *= Math.exp(-this.material.angularDamping * deltaSeconds);
    this.angularVelocity += this.torque * this.inverseInertiaValue * deltaSeconds;
  }

  public integratePosition(deltaSeconds: number): void {
    if (this.type === "static") return;
    this.position = this.position.add(this.velocity.scale(deltaSeconds));
    this.rotation += this.angularVelocity * deltaSeconds;
  }

  public rememberPreviousTransform(): void {
    this.previousPosition = this.position;
    this.previousRotation = this.rotation;
  }

  public clearForces(): void {
    this.force = Vector2.zero;
    this.torque = 0;
  }

  public applyPositionCorrection(translation: Vector2, rotation: number): void {
    if (!this.isDynamic) return;
    this.position = this.position.add(translation);
    this.rotation += rotation;
  }

  public interpolatedPosition(alpha: number): Vector2 {
    return this.previousPosition.lerp(this.position, alpha);
  }

  public interpolatedRotation(alpha: number): number {
    return this.previousRotation + (this.rotation - this.previousRotation) * alpha;
  }
}
