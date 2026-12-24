import { Aabb2 } from "@pk-physics/math";
import type { Body2D } from "./body.js";

export type BodyPair2D = readonly [Body2D, Body2D];

/** Uniform spatial hash broad phase with an oversized-body fallback. */
export class SpatialHash2D {
  private readonly cells = new Map<string, Body2D[]>();

  public constructor(
    public readonly cellSize = 2,
    public readonly maxCellsPerBody = 4096,
  ) {
    if (!Number.isFinite(cellSize) || cellSize <= 0) {
      throw new RangeError("Spatial hash cell size must be greater than zero.");
    }
    if (!Number.isInteger(maxCellsPerBody) || maxCellsPerBody < 1) {
      throw new RangeError("maxCellsPerBody must be a positive integer.");
    }
  }

  public candidatePairs(bodies: readonly Body2D[]): BodyPair2D[] {
    this.cells.clear();
    const oversized: Body2D[] = [];
    const pairs = new Map<string, BodyPair2D>();

    for (const body of bodies) {
      const bounds = body.shape.computeAabb(body.position, body.rotation);
      const range = this.cellRange(bounds);
      const cellCount = (range.maxX - range.minX + 1) * (range.maxY - range.minY + 1);
      const coordinates = [range.minX, range.minY, range.maxX, range.maxY];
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
          const key = `${x},${y}`;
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

  private cellRange(bounds: Aabb2): { minX: number; minY: number; maxX: number; maxY: number } {
    return {
      minX: Math.floor(bounds.min.x / this.cellSize),
      minY: Math.floor(bounds.min.y / this.cellSize),
      maxX: Math.floor(bounds.max.x / this.cellSize),
      maxY: Math.floor(bounds.max.y / this.cellSize),
    };
  }

  private addPair(pairs: Map<string, BodyPair2D>, first: Body2D, second: Body2D): void {
    const [bodyA, bodyB] = first.id < second.id ? [first, second] : [second, first];
    const key = `${bodyA.id}:${bodyB.id}`;
    if (!pairs.has(key)) pairs.set(key, [bodyA, bodyB]);
  }
}
