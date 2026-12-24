import type { World3D, WorldState3D } from "@pk-physics/physics-3d";

/** Bounded in-memory history of transforms and velocities for one 3D world. */
export class WorldHistory3D {
  private readonly frames: WorldState3D[] = [];

  public constructor(
    private readonly world: World3D,
    public readonly capacity = 120,
  ) {
    if (!Number.isInteger(capacity) || capacity < 1) {
      throw new RangeError("History capacity must be a positive integer.");
    }
  }

  public get length(): number {
    return this.frames.length;
  }

  /** Captures the current body transforms and velocities, dropping the oldest frame if full. */
  public record(): void {
    if (this.frames.length === this.capacity) this.frames.shift();
    this.frames.push(cloneState(this.world.captureState()));
  }

  /** Restores one stored frame into the world this history was created for. */
  public restore(index = this.frames.length - 1): void {
    this.world.restoreState(this.frame(index));
  }

  /** Returns a detached copy of a frame, where index zero is the oldest retained frame. */
  public frame(index: number): WorldState3D {
    if (!Number.isInteger(index) || index < 0 || index >= this.frames.length) {
      throw new RangeError("History frame index is out of range.");
    }
    const state = this.frames[index];
    if (!state) throw new Error("History frame disappeared during access.");
    return cloneState(state);
  }

  public clear(): void {
    this.frames.length = 0;
  }
}

function cloneState(state: WorldState3D): WorldState3D {
  return {
    schemaVersion: state.schemaVersion,
    bodies: state.bodies.map((body) => ({
      bodyId: body.bodyId,
      position: [...body.position],
      orientation: [...body.orientation],
      velocity: [...body.velocity],
      angularVelocity: [...body.angularVelocity],
    })),
  };
}
