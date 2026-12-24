import { Quaternion, Vector3 } from "@pk-physics/math";
import { Material3D } from "./material.js";
import type { Shape3D } from "./shapes.js";

export type BodyType3D = "static" | "kinematic" | "dynamic";

export interface Body3DOptions {
  shape: Shape3D;
  type?: BodyType3D;
  position?: Vector3;
  orientation?: Quaternion;
  velocity?: Vector3;
  angularVelocity?: Vector3;
  mass?: number;
  material?: Material3D;
  sensor?: boolean;
  gravityScale?: number;
  bullet?: boolean;
  collisionFilter?: { categoryBits?: number; maskBits?: number; groupIndex?: number };
}

let nextBodyId = 1;

export class Body3D {
  public readonly id = nextBodyId++;
  public readonly type: BodyType3D;
  public readonly shape: Shape3D;
  public readonly material: Material3D;
  public readonly sensor: boolean;
  public readonly gravityScale: number;
  public readonly bullet: boolean;
  public readonly categoryBits: number;
  public readonly maskBits: number;
  public readonly groupIndex: number;
  public readonly mass: number;

  public position: Vector3;
  public orientation: Quaternion;
  public velocity: Vector3;
  public angularVelocity: Vector3;
  public previousPosition: Vector3;
  public previousOrientation: Quaternion;

  private readonly inverseMassValue: number;
  private readonly inverseInertiaLocal: Vector3;
  private force = Vector3.zero;
  private torque = Vector3.zero;

  public constructor(options: Body3DOptions) {
    this.shape = options.shape;
    this.type = options.type ?? "dynamic";
    this.material = options.material ?? new Material3D();
    this.position = options.position ?? Vector3.zero;
    this.orientation = options.orientation?.normalized() ?? Quaternion.identity;
    this.velocity = options.velocity ?? Vector3.zero;
    this.angularVelocity = options.angularVelocity ?? Vector3.zero;
    this.previousPosition = this.position;
    this.previousOrientation = this.orientation;
    this.sensor = options.sensor ?? false;
    this.gravityScale = options.gravityScale ?? 1;
    this.bullet = options.bullet ?? false;
    this.categoryBits = options.collisionFilter?.categoryBits ?? 0x0001;
    this.maskBits = options.collisionFilter?.maskBits ?? 0xffffffff;
    this.groupIndex = options.collisionFilter?.groupIndex ?? 0;

    if (
      ![this.gravityScale, ...this.position.toArray(), ...this.velocity.toArray()].every(
        Number.isFinite,
      )
    ) {
      throw new RangeError("Body position, velocity, and gravity scale must be finite.");
    }
    if (
      ![
        ...this.angularVelocity.toArray(),
        this.orientation.x,
        this.orientation.y,
        this.orientation.z,
        this.orientation.w,
      ].every(Number.isFinite)
    ) {
      throw new RangeError("Body orientation and angular velocity must be finite.");
    }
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
      const mass = options.mass ?? this.shape.volume * this.material.density;
      if (!Number.isFinite(mass) || mass <= 0) {
        throw new RangeError("Dynamic body mass must be finite and greater than zero.");
      }
      this.inverseMassValue = 1 / mass;
      this.mass = mass;
      this.inverseInertiaLocal = new Vector3(
        this.shape.inertiaPerMass.x > 0 ? 1 / (this.shape.inertiaPerMass.x * mass) : 0,
        this.shape.inertiaPerMass.y > 0 ? 1 / (this.shape.inertiaPerMass.y * mass) : 0,
        this.shape.inertiaPerMass.z > 0 ? 1 / (this.shape.inertiaPerMass.z * mass) : 0,
      );
    } else {
      this.inverseMassValue = 0;
      this.mass = 0;
      this.inverseInertiaLocal = Vector3.zero;
    }
  }

  public get inverseMass(): number {
    return this.inverseMassValue;
  }

  public get isDynamic(): boolean {
    return this.type === "dynamic";
  }

  public get isMoving(): boolean {
    return this.type !== "static";
  }

  public applyForce(force: Vector3, point?: Vector3): void {
    if (!this.isDynamic) return;
    this.force = this.force.add(force);
    if (point) this.torque = this.torque.add(point.subtract(this.position).cross(force));
  }

  public applyImpulse(impulse: Vector3, point?: Vector3): void {
    if (!this.isDynamic) return;
    this.velocity = this.velocity.add(impulse.scale(this.inverseMassValue));
    if (point) {
      const angularImpulse = point.subtract(this.position).cross(impulse);
      this.angularVelocity = this.angularVelocity.add(
        this.applyInverseInertiaWorld(angularImpulse),
      );
    }
  }

  public applyAngularImpulse(impulse: Vector3): void {
    if (this.isDynamic) {
      this.angularVelocity = this.angularVelocity.add(this.applyInverseInertiaWorld(impulse));
    }
  }

  public applyInverseInertiaWorld(torque: Vector3): Vector3 {
    if (!this.isDynamic) return Vector3.zero;
    const localTorque = this.orientation.conjugate().rotate(torque);
    const localResponse = new Vector3(
      localTorque.x * this.inverseInertiaLocal.x,
      localTorque.y * this.inverseInertiaLocal.y,
      localTorque.z * this.inverseInertiaLocal.z,
    );
    return this.orientation.rotate(localResponse);
  }

  public integrateVelocity(gravity: Vector3, deltaSeconds: number): void {
    if (!this.isDynamic) return;
    const acceleration = gravity
      .scale(this.gravityScale)
      .add(this.force.scale(this.inverseMassValue));
    this.velocity = this.velocity.add(acceleration.scale(deltaSeconds));
    this.velocity = this.velocity.scale(Math.exp(-this.material.linearDamping * deltaSeconds));
    const angularAcceleration = this.applyInverseInertiaWorld(this.torque);
    this.angularVelocity = this.angularVelocity.add(angularAcceleration.scale(deltaSeconds));
    this.angularVelocity = this.angularVelocity.scale(
      Math.exp(-this.material.angularDamping * deltaSeconds),
    );
  }

  public integratePosition(deltaSeconds: number): void {
    if (this.type === "static") return;
    this.position = this.position.add(this.velocity.scale(deltaSeconds));
    this.orientation = this.orientation.integrateAngularVelocity(
      this.angularVelocity,
      deltaSeconds,
    );
  }

  public rememberPreviousTransform(): void {
    this.previousPosition = this.position;
    this.previousOrientation = this.orientation;
  }

  public clearForces(): void {
    this.force = Vector3.zero;
    this.torque = Vector3.zero;
  }

  public applyPositionCorrection(translation: Vector3): void {
    if (this.isDynamic) this.position = this.position.add(translation);
  }

  public applyOrientationCorrection(rotationVector: Vector3): void {
    if (!this.isDynamic) return;
    const angle = rotationVector.length;
    if (angle <= 1e-12) return;
    const delta = Quaternion.fromAxisAngle(rotationVector.scale(1 / angle), angle);
    this.orientation = delta.multiply(this.orientation).normalized();
  }

  public interpolatedPosition(alpha: number): Vector3 {
    return this.previousPosition.lerp(this.position, alpha);
  }

  public interpolatedOrientation(alpha: number): Quaternion {
    const amount = Math.max(0, Math.min(1, alpha));
    const start = this.previousOrientation;
    const end = this.orientation;
    const dot = start.x * end.x + start.y * end.y + start.z * end.z + start.w * end.w;
    const direction = dot < 0 ? -1 : 1;
    const result = new Quaternion(
      start.x + (end.x * direction - start.x) * amount,
      start.y + (end.y * direction - start.y) * amount,
      start.z + (end.z * direction - start.z) * amount,
      start.w + (end.w * direction - start.w) * amount,
    );
    return result.normalized();
  }
}
