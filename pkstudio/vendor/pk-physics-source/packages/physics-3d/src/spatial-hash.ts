import { Aabb3 } from "@pk-physics/math";
import type { Body3D } from "./body.js";

export type BodyPair3D = readonly [Body3D, Body3D];

/** Uniform 3D spatial hash; bodies spanning too many cells use a safe all-body fallback. */
export class SpatialHash3D {
  private readonly cells = new Map<string, Body3D[]>();

  public constructor(
    public readonly cellSize = 4,
    public readonly maxCellsPerBody = 2048,
  ) {
    if (!Number.isFinite(cellSize) || cellSize <= 0) {
      throw new RangeError("Spatial hash cell size must be greater than zero.");
    }
    if (!Number.isInteger(maxCellsPerBody) || maxCellsPerBody < 1) {
      throw new RangeError("maxCellsPerBody must be a positive integer.");
    }
  }

  public candidatePairs(bodies: readonly Body3D[]): BodyPair3D[] {
    this.cells.clear();
    const oversized: Body3D[] = [];
    const pairs = new Map<string, BodyPair3D>();

    for (const body of bodies) {
      const bounds = body.shape.computeAabb(body.position, body.orientation);
      const range = this.cellRange(bounds);
      const cellCount =
        (range.maxX - range.minX + 1) *
        (range.maxY - range.minY + 1) *
        (range.maxZ - range.minZ + 1);
      const coordinates = [range.minX, range.minY, range.minZ, range.maxX, range.maxY, range.maxZ];
      if (
        coordinates.some((coordinate) => !Number.isSafeInteger(coordinate)) ||
        !Number.isFinite(cellCount) ||
        cellCount > this.maxCellsPerBody
      ) {
        oversized.push(body);
        continue;
      }

      for (let x = range.minX; x <= range.maxX; x += 1) {
        for (let y = range.minY; y <= range.maxY; y += 1) {
          for (let z = range.minZ; z <= range.maxZ; z += 1) {
            const key = `${x},${y},${z}`;
            const bucket = this.cells.get(key);
            if (bucket) {
              for (const other of bucket) this.addPair(pairs, body, other);
              bucket.push(body);
            } else {
              this.cells.set(key, [body]);
            }
          }
        }
      }
    }

    for (const body of oversized) {
      for (const other of bodies) {
        if (body !== other) this.addPair(pairs, body, other);
      }
    }
    return [...pairs.values()];
  }

  public clear(): void {
    this.cells.clear();
  }

  private cellRange(bounds: Aabb3): {
    minX: number;
    minY: number;
    minZ: number;
    maxX: number;
    maxY: number;
    maxZ: number;
  } {
    return {
      minX: Math.floor(bounds.min.x / this.cellSize),
      minY: Math.floor(bounds.min.y / this.cellSize),
      minZ: Math.floor(bounds.min.z / this.cellSize),
      maxX: Math.floor(bounds.max.x / this.cellSize),
      maxY: Math.floor(bounds.max.y / this.cellSize),
      maxZ: Math.floor(bounds.max.z / this.cellSize),
    };
  }

  private addPair(pairs: Map<string, BodyPair3D>, first: Body3D, second: Body3D): void {
    const [bodyA, bodyB] = first.id < second.id ? [first, second] : [second, first];
    const key = `${bodyA.id}:${bodyB.id}`;
    if (!pairs.has(key)) pairs.set(key, [bodyA, bodyB]);
  }
}
