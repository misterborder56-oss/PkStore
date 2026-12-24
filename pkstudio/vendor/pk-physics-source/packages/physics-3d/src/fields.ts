import { EPSILON, Vector3 } from "@pk-physics/math";
import type { Body3D } from "./body.js";

export interface ForceField3D {
  forceOn(body: Body3D): Vector3;
}

export type ForceFieldFalloff3D = "constant" | "inverse-square" | "linear";
export type BodyFilter3D = (body: Body3D) => boolean;

export class UniformForceField3D implements ForceField3D {
  public constructor(
    public readonly force: Vector3,
    private readonly filter: BodyFilter3D = () => true,
  ) {
    if (![force.x, force.y, force.z].every(Number.isFinite)) {
      throw new RangeError("Uniform force must contain finite components.");
    }
  }

  public forceOn(body: Body3D): Vector3 {
    return this.filter(body) ? this.force : Vector3.zero;
  }
}

export interface RadialForceField3DOptions {
  center: Vector3;
  strength: number;
  falloff?: ForceFieldFalloff3D;
  radius?: number;
  minimumDistance?: number;
  maximumForce?: number;
  repelling?: boolean;
  filter?: BodyFilter3D;
}

export class RadialForceField3D implements ForceField3D {
  public readonly falloff: ForceFieldFalloff3D;
  public readonly radius: number;
  public readonly minimumDistance: number;
  public readonly maximumForce: number;

  public constructor(private readonly options: RadialForceField3DOptions) {
    this.falloff = options.falloff ?? "inverse-square";
    this.radius = options.radius ?? 10;
    this.minimumDistance = options.minimumDistance ?? 0.1;
    this.maximumForce = options.maximumForce ?? Number.POSITIVE_INFINITY;
    if (![options.center.x, options.center.y, options.center.z].every(Number.isFinite)) {
      throw new RangeError("Radial field center must contain finite components.");
    }
    if (!Number.isFinite(options.strength) || options.strength < 0) {
      throw new RangeError("Radial field strength must be finite and non-negative.");
    }
    if (!(["constant", "inverse-square", "linear"] as string[]).includes(this.falloff)) {
      throw new RangeError("Unsupported radial field falloff.");
    }
    if (!Number.isFinite(this.radius) || this.radius <= 0) {
      throw new RangeError("Radial field radius must be finite and greater than zero.");
    }
    if (!Number.isFinite(this.minimumDistance) || this.minimumDistance <= 0) {
      throw new RangeError("Minimum distance must be finite and greater than zero.");
    }
    if (this.maximumForce <= 0 || Number.isNaN(this.maximumForce)) {
      throw new RangeError("Maximum force must be greater than zero.");
    }
  }

  public forceOn(body: Body3D): Vector3 {
    if (this.options.filter && !this.options.filter(body)) return Vector3.zero;
    const offset = body.position.subtract(this.options.center);
    const distance = offset.length;
    if (distance <= EPSILON || distance >= this.radius) return Vector3.zero;
    let magnitude = this.options.strength;
    if (this.falloff === "inverse-square") {
      magnitude /= Math.max(distance * distance, this.minimumDistance * this.minimumDistance);
    } else if (this.falloff === "linear") {
      magnitude *= Math.max(0, 1 - distance / this.radius);
    }
    magnitude = Math.min(magnitude, this.maximumForce);
    const sign = this.options.repelling ? 1 : -1;
    return offset.scale((sign * magnitude) / distance);
  }
}

/** Radial acceleration field whose resulting force scales with body mass. */
export class RadialGravityField3D implements ForceField3D {
  private readonly accelerationField: RadialForceField3D;

  public constructor(options: RadialForceField3DOptions) {
    this.accelerationField = new RadialForceField3D(options);
  }

  public forceOn(body: Body3D): Vector3 {
    if (!body.isDynamic) return Vector3.zero;
    return this.accelerationField.forceOn(body).scale(1 / body.inverseMass);
  }
}

export class VortexForceField3D implements ForceField3D {
  private readonly normalizedAxis: Vector3;

  public constructor(
    public readonly center: Vector3,
    axis: Vector3,
    public readonly strength: number,
    public readonly minimumDistance = 0.1,
    private readonly filter: BodyFilter3D = () => true,
  ) {
    if (axis.lengthSquared <= EPSILON || !Number.isFinite(axis.lengthSquared)) {
      throw new RangeError("Vortex axis must be finite and non-zero.");
    }
    if (![center.x, center.y, center.z].every(Number.isFinite)) {
      throw new RangeError("Vortex center must contain finite components.");
    }
    if (!Number.isFinite(strength) || strength < 0) {
      throw new RangeError("Vortex strength must be finite and non-negative.");
    }
    if (!Number.isFinite(minimumDistance) || minimumDistance <= 0) {
      throw new RangeError("Minimum distance must be finite and greater than zero.");
    }
    this.normalizedAxis = axis.normalized();
  }

  public forceOn(body: Body3D): Vector3 {
    if (!this.filter(body)) return Vector3.zero;
    const offset = body.position.subtract(this.center);
    const radial = offset.subtract(this.normalizedAxis.scale(offset.dot(this.normalizedAxis)));
    const distance = radial.length;
    if (distance <= EPSILON) return Vector3.zero;
    return this.normalizedAxis
      .cross(radial)
      .normalized()
      .scale(this.strength / Math.max(distance, this.minimumDistance));
  }
}
