import { Aabb2, EPSILON, Vector2 } from "@pk-physics/math";

export interface Shape2D {
  readonly kind: "circle" | "polygon";
  readonly area: number;
  /** Moment of inertia divided by mass, around the local origin. */
  readonly inertiaPerMass: number;
  readonly minFeatureSize: number;
  computeAabb(position: Vector2, rotation: number): Aabb2;
  containsPoint(point: Vector2, position: Vector2, rotation: number): boolean;
}

export class CircleShape implements Shape2D {
  public readonly kind = "circle" as const;
  public readonly area: number;
  public readonly inertiaPerMass: number;
  public readonly minFeatureSize: number;

  public constructor(public readonly radius: number) {
    if (!Number.isFinite(radius) || radius <= 0) {
      throw new RangeError("Circle radius must be a finite number greater than zero.");
    }
    this.area = Math.PI * radius * radius;
    this.inertiaPerMass = 0.5 * radius * radius;
    this.minFeatureSize = 2 * radius;
  }

  public computeAabb(position: Vector2): Aabb2 {
    return Aabb2.fromCenterHalfExtents(position, new Vector2(this.radius, this.radius));
  }

  public containsPoint(point: Vector2, position: Vector2): boolean {
    return point.subtract(position).lengthSquared <= this.radius * this.radius;
  }
}

export class PolygonShape implements Shape2D {
  public readonly kind = "polygon" as const;
  public readonly area: number;
  public readonly inertiaPerMass: number;
  public readonly minFeatureSize: number;
  public readonly vertices: readonly Vector2[];

  public constructor(vertices: readonly Vector2[]) {
    if (vertices.length < 3) throw new RangeError("A polygon needs at least three vertices.");

    const normalizedVertices = [...vertices];
    let signedAreaTwice = 0;
    for (let index = 0; index < normalizedVertices.length; index += 1) {
      const current = normalizedVertices[index];
      const next = normalizedVertices[(index + 1) % normalizedVertices.length];
      if (!current || !next) throw new Error("Polygon vertex indexing failed.");
      if (![current.x, current.y].every(Number.isFinite)) {
        throw new RangeError("Polygon vertices must contain finite coordinates.");
      }
      signedAreaTwice += current.cross(next);
    }
    if (Math.abs(signedAreaTwice) <= EPSILON)
      throw new RangeError("Polygon area must be greater than zero.");
    if (signedAreaTwice < 0) normalizedVertices.reverse();
    this.vertices = normalizedVertices;
    this.area = Math.abs(signedAreaTwice) * 0.5;

    let crossSum = 0;
    let inertiaNumerator = 0;
    const edgeLengths: number[] = [];
    let turnDirection = 0;
    for (let index = 0; index < this.vertices.length; index += 1) {
      const current = this.vertices[index];
      const next = this.vertices[(index + 1) % this.vertices.length];
      const afterNext = this.vertices[(index + 2) % this.vertices.length];
      if (!current || !next || !afterNext) throw new Error("Polygon vertex indexing failed.");
      const edge = next.subtract(current);
      const nextEdge = afterNext.subtract(next);
      const cross = current.cross(next);
      const turn = edge.cross(nextEdge);
      if (Math.abs(turn) > EPSILON) {
        const direction = Math.sign(turn);
        if (turnDirection !== 0 && direction !== turnDirection) {
          throw new RangeError("Polygon vertices must describe a convex shape in perimeter order.");
        }
        turnDirection = direction;
      }
      crossSum += cross;
      inertiaNumerator += cross * (current.dot(current) + current.dot(next) + next.dot(next));
      edgeLengths.push(edge.length);
    }

    if (turnDirection < 0)
      throw new RangeError("Polygon vertices could not be normalized to counter-clockwise order.");
    this.inertiaPerMass = inertiaNumerator / (6 * crossSum);
    this.minFeatureSize = Math.min(...edgeLengths);
  }

  public worldVertices(position: Vector2, rotation: number): Vector2[] {
    return this.vertices.map((vertex) => vertex.rotated(rotation).add(position));
  }

  public computeAabb(position: Vector2, rotation: number): Aabb2 {
    const worldVertices = this.worldVertices(position, rotation);
    let minX = Number.POSITIVE_INFINITY;
    let minY = Number.POSITIVE_INFINITY;
    let maxX = Number.NEGATIVE_INFINITY;
    let maxY = Number.NEGATIVE_INFINITY;
    for (const vertex of worldVertices) {
      minX = Math.min(minX, vertex.x);
      minY = Math.min(minY, vertex.y);
      maxX = Math.max(maxX, vertex.x);
      maxY = Math.max(maxY, vertex.y);
    }
    return new Aabb2(new Vector2(minX, minY), new Vector2(maxX, maxY));
  }

  public containsPoint(point: Vector2, position: Vector2, rotation: number): boolean {
    const localPoint = point.subtract(position).rotated(-rotation);
    for (let index = 0; index < this.vertices.length; index += 1) {
      const current = this.vertices[index];
      const next = this.vertices[(index + 1) % this.vertices.length];
      if (!current || !next) throw new Error("Polygon vertex indexing failed.");
      if (next.subtract(current).cross(localPoint.subtract(current)) < -EPSILON) return false;
    }
    return true;
  }
}

export class BoxShape extends PolygonShape {
  public readonly halfExtents: Vector2;

  public constructor(halfExtents: Vector2) {
    if (
      !Number.isFinite(halfExtents.x) ||
      !Number.isFinite(halfExtents.y) ||
      halfExtents.x <= 0 ||
      halfExtents.y <= 0
    ) {
      throw new RangeError("Box half-extents must be finite and greater than zero.");
    }
    super([
      new Vector2(-halfExtents.x, -halfExtents.y),
      new Vector2(halfExtents.x, -halfExtents.y),
      new Vector2(halfExtents.x, halfExtents.y),
      new Vector2(-halfExtents.x, halfExtents.y),
    ]);
    this.halfExtents = halfExtents;
  }
}
