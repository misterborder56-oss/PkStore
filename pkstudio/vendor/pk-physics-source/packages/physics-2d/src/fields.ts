import { EPSILON, Vector2 } from "@pk-physics/math";
import type { Body2D } from "./body.js";

export interface ForceField2D {
  forceOn(body: Body2D): Vector2;
}

export type ForceFieldFalloff2D = "constant" | "inverse-square" | "linear";
export type BodyFilter2D = (body: Body2D) => boolean;

export class UniformForceField2D implements ForceField2D {
  public constructor(
    public readonly force: Vector2,
    private readonly filter: BodyFilter2D = () => true,
  ) {
    if (![force.x, force.y].every(Number.isFinite)) {
      throw new RangeError("Uniform force must contain finite components.");
    }
  }

  public forceOn(body: Body2D): Vector2 {
    return this.filter(body) ? this.force : Vector2.zero;
  }
}

export interface RadialForceField2DOptions {
  center: Vector2;
  strength: number;
  falloff?: ForceFieldFalloff2D;
  radius?: number;
  minimumDistance?: number;
  maximumForce?: number;
  repelling?: boolean;
  filter?: BodyFilter2D;
}

export class RadialForceField2D implements ForceField2D {
  public readonly falloff: ForceFieldFalloff2D;
  public readonly radius: number;
  public readonly minimumDistance: number;
  public readonly maximumForce: number;

  public constructor(private readonly options: RadialForceField2DOptions) {
    this.falloff = options.falloff ?? "inverse-square";
    this.radius = options.radius ?? 10;
    this.minimumDistance = options.minimumDistance ?? 0.1;
    this.maximumForce = options.maximumForce ?? Number.POSITIVE_INFINITY;
    if (![options.center.x, options.center.y].every(Number.isFinite)) {
      throw new RangeError("Radial field center must contain finite components.");
    }
    if (!(["constant", "inverse-square", "linear"] as string[]).includes(this.falloff)) {
      throw new RangeError("Unsupported radial field falloff.");
    }
    if (!Number.isFinite(options.strength) || options.strength < 0) {
      throw new RangeError("Radial field strength must be finite and non-negative.");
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

  public forceOn(body: Body2D): Vector2 {
    if (this.options.filter && !this.options.filter(body)) return Vector2.zero;
    const offset = body.position.subtract(this.options.center);
    const distance = offset.length;
    if (distance <= EPSILON || distance >= this.radius) return Vector2.zero;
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
export class RadialGravityField2D implements ForceField2D {
  private readonly accelerationField: RadialForceField2D;

  public constructor(options: RadialForceField2DOptions) {
    this.accelerationField = new RadialForceField2D(options);
  }

  public forceOn(body: Body2D): Vector2 {
    if (!body.isDynamic) return Vector2.zero;
    return this.accelerationField.forceOn(body).scale(1 / body.inverseMass);
  }
}

export class VortexForceField2D implements ForceField2D {
  public constructor(
    public readonly center: Vector2,
    public readonly strength: number,
    public readonly minimumDistance = 0.1,
    private readonly filter: BodyFilter2D = () => true,
  ) {
    if (![center.x, center.y].every(Number.isFinite)) {
      throw new RangeError("Vortex center must contain finite components.");
    }
    if (!Number.isFinite(strength) || strength < 0) {
      throw new RangeError("Vortex strength must be finite and non-negative.");
    }
    if (!Number.isFinite(minimumDistance) || minimumDistance <= 0) {
      throw new RangeError("Minimum distance must be finite and greater than zero.");
    }
  }

  public forceOn(body: Body2D): Vector2 {
    if (!this.filter(body)) return Vector2.zero;
    const radial = body.position.subtract(this.center);
    const distance = radial.length;
    if (distance <= EPSILON) return Vector2.zero;
    const magnitude = this.strength / Math.max(distance, this.minimumDistance);
    return radial.perpendicular().normalized().scale(magnitude);
  }
}
