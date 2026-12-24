export interface Material2DOptions {
  density?: number;
  friction?: number;
  restitution?: number;
  linearDamping?: number;
  angularDamping?: number;
}

/** Physical surface properties; friction and restitution are combined per contact. */
export class Material2D {
  public readonly density: number;
  public readonly friction: number;
  public readonly restitution: number;
  public readonly linearDamping: number;
  public readonly angularDamping: number;

  public constructor(options: Material2DOptions = {}) {
    this.density = options.density ?? 1;
    this.friction = options.friction ?? 0.3;
    this.restitution = options.restitution ?? 0;
    this.linearDamping = options.linearDamping ?? 0.01;
    this.angularDamping = options.angularDamping ?? 0.01;

    if (!Number.isFinite(this.density) || this.density <= 0) {
      throw new RangeError("Material density must be finite and greater than zero.");
    }
    if (!Number.isFinite(this.friction) || this.friction < 0) {
      throw new RangeError("Material friction must be finite and non-negative.");
    }
    if (!Number.isFinite(this.restitution) || this.restitution < 0 || this.restitution > 1) {
      throw new RangeError("Restitution must be between zero and one.");
    }
    if (!Number.isFinite(this.linearDamping) || this.linearDamping < 0) {
      throw new RangeError("Linear damping must be finite and non-negative.");
    }
    if (!Number.isFinite(this.angularDamping) || this.angularDamping < 0) {
      throw new RangeError("Angular damping must be finite and non-negative.");
    }
  }
}
