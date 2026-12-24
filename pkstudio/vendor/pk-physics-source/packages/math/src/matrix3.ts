import { Vector2 } from "./vector2.js";

export type Matrix3Elements = readonly [
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
];

/** Row-major 3×3 matrix that transforms column vectors, including 2D homogeneous points. */
export class Matrix3 {
  public readonly elements: Matrix3Elements;

  public constructor(elements: readonly number[]) {
    if (elements.length !== 9 || !elements.every(Number.isFinite)) {
      throw new RangeError("Matrix3 requires exactly nine finite elements.");
    }
    this.elements = [...elements] as unknown as Matrix3Elements;
  }

  public static readonly identity = new Matrix3([1, 0, 0, 0, 1, 0, 0, 0, 1]);

  public static translation2D(offset: Vector2): Matrix3 {
    return new Matrix3([1, 0, offset.x, 0, 1, offset.y, 0, 0, 1]);
  }

  public static rotation2D(radians: number): Matrix3 {
    if (!Number.isFinite(radians)) throw new RangeError("Rotation must be finite.");
    const cosine = Math.cos(radians);
    const sine = Math.sin(radians);
    return new Matrix3([cosine, -sine, 0, sine, cosine, 0, 0, 0, 1]);
  }

  public static scale2D(scale: Vector2): Matrix3 {
    return new Matrix3([scale.x, 0, 0, 0, scale.y, 0, 0, 0, 1]);
  }

  public multiply(other: Matrix3): Matrix3 {
    const result = new Array<number>(9).fill(0);
    for (let row = 0; row < 3; row += 1) {
      for (let column = 0; column < 3; column += 1) {
        for (let inner = 0; inner < 3; inner += 1) {
          result[row * 3 + column]! +=
            this.elements[row * 3 + inner]! * other.elements[inner * 3 + column]!;
        }
      }
    }
    return new Matrix3(result);
  }

  public transformPoint(point: Vector2): Vector2 {
    const [m0, m1, m2, m3, m4, m5, m6, m7, m8] = this.elements;
    const x = m0 * point.x + m1 * point.y + m2;
    const y = m3 * point.x + m4 * point.y + m5;
    const w = m6 * point.x + m7 * point.y + m8;
    if (Math.abs(w) <= 1e-12) throw new RangeError("Matrix3 maps the point to infinity.");
    return new Vector2(x / w, y / w);
  }

  public transformDirection(direction: Vector2): Vector2 {
    const [m0, m1, , m3, m4] = this.elements;
    return new Vector2(m0 * direction.x + m1 * direction.y, m3 * direction.x + m4 * direction.y);
  }

  public transpose(): Matrix3 {
    const m = this.elements;
    return new Matrix3([m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]]);
  }

  public determinant(): number {
    const [a, b, c, d, e, f, g, h, i] = this.elements;
    return a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g);
  }

  public inverse(): Matrix3 {
    const [a, b, c, d, e, f, g, h, i] = this.elements;
    const determinant = this.determinant();
    if (Math.abs(determinant) <= 1e-12) throw new RangeError("Matrix3 is singular.");
    const inverseDeterminant = 1 / determinant;
    return new Matrix3([
      (e * i - f * h) * inverseDeterminant,
      (c * h - b * i) * inverseDeterminant,
      (b * f - c * e) * inverseDeterminant,
      (f * g - d * i) * inverseDeterminant,
      (a * i - c * g) * inverseDeterminant,
      (c * d - a * f) * inverseDeterminant,
      (d * h - e * g) * inverseDeterminant,
      (b * g - a * h) * inverseDeterminant,
      (a * e - b * d) * inverseDeterminant,
    ]);
  }
}
