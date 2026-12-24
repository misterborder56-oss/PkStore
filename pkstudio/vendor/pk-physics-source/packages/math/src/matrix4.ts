import { Quaternion } from "./quaternion.js";
import { Vector3 } from "./vector3.js";

export type Matrix4Elements = readonly [
  number,
  number,
  number,
  number,
  number,
  number,
  number,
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

/** Row-major 4×4 matrix that transforms 3D column vectors and homogeneous points. */
export class Matrix4 {
  public readonly elements: Matrix4Elements;

  public constructor(elements: readonly number[]) {
    if (elements.length !== 16 || !elements.every(Number.isFinite)) {
      throw new RangeError("Matrix4 requires exactly sixteen finite elements.");
    }
    this.elements = [...elements] as unknown as Matrix4Elements;
  }

  public static readonly identity = new Matrix4([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);

  public static translation(offset: Vector3): Matrix4 {
    return new Matrix4([1, 0, 0, offset.x, 0, 1, 0, offset.y, 0, 0, 1, offset.z, 0, 0, 0, 1]);
  }

  public static scale(scale: Vector3): Matrix4 {
    return new Matrix4([scale.x, 0, 0, 0, 0, scale.y, 0, 0, 0, 0, scale.z, 0, 0, 0, 0, 1]);
  }

  public static fromQuaternion(orientation: Quaternion): Matrix4 {
    const q = orientation.normalized();
    const xx = q.x * q.x;
    const yy = q.y * q.y;
    const zz = q.z * q.z;
    const xy = q.x * q.y;
    const xz = q.x * q.z;
    const yz = q.y * q.z;
    const wx = q.w * q.x;
    const wy = q.w * q.y;
    const wz = q.w * q.z;
    return new Matrix4([
      1 - 2 * (yy + zz),
      2 * (xy - wz),
      2 * (xz + wy),
      0,
      2 * (xy + wz),
      1 - 2 * (xx + zz),
      2 * (yz - wx),
      0,
      2 * (xz - wy),
      2 * (yz + wx),
      1 - 2 * (xx + yy),
      0,
      0,
      0,
      0,
      1,
    ]);
  }

  public static fromTRS(position: Vector3, orientation: Quaternion, scale: Vector3): Matrix4 {
    return Matrix4.translation(position)
      .multiply(Matrix4.fromQuaternion(orientation))
      .multiply(Matrix4.scale(scale));
  }

  public multiply(other: Matrix4): Matrix4 {
    const result = new Array<number>(16).fill(0);
    for (let row = 0; row < 4; row += 1) {
      for (let column = 0; column < 4; column += 1) {
        for (let inner = 0; inner < 4; inner += 1) {
          result[row * 4 + column]! +=
            this.elements[row * 4 + inner]! * other.elements[inner * 4 + column]!;
        }
      }
    }
    return new Matrix4(result);
  }

  public transformPoint(point: Vector3): Vector3 {
    const m = this.elements;
    const x = m[0] * point.x + m[1] * point.y + m[2] * point.z + m[3];
    const y = m[4] * point.x + m[5] * point.y + m[6] * point.z + m[7];
    const z = m[8] * point.x + m[9] * point.y + m[10] * point.z + m[11];
    const w = m[12] * point.x + m[13] * point.y + m[14] * point.z + m[15];
    if (Math.abs(w) <= 1e-12) throw new RangeError("Matrix4 maps the point to infinity.");
    return new Vector3(x / w, y / w, z / w);
  }

  public transformDirection(direction: Vector3): Vector3 {
    const m = this.elements;
    return new Vector3(
      m[0] * direction.x + m[1] * direction.y + m[2] * direction.z,
      m[4] * direction.x + m[5] * direction.y + m[6] * direction.z,
      m[8] * direction.x + m[9] * direction.y + m[10] * direction.z,
    );
  }

  public transpose(): Matrix4 {
    const m = this.elements;
    return new Matrix4([
      m[0],
      m[4],
      m[8],
      m[12],
      m[1],
      m[5],
      m[9],
      m[13],
      m[2],
      m[6],
      m[10],
      m[14],
      m[3],
      m[7],
      m[11],
      m[15],
    ]);
  }

  public inverse(): Matrix4 {
    const rows = Array.from({ length: 4 }, (_, row) => [
      ...this.elements.slice(row * 4, row * 4 + 4),
      ...Array.from({ length: 4 }, (_, column) => (row === column ? 1 : 0)),
    ]);

    for (let column = 0; column < 4; column += 1) {
      let pivotRow = column;
      for (let row = column + 1; row < 4; row += 1) {
        if (Math.abs(rows[row]![column]!) > Math.abs(rows[pivotRow]![column]!)) {
          pivotRow = row;
        }
      }
      const pivot = rows[pivotRow]![column]!;
      if (Math.abs(pivot) <= 1e-12) throw new RangeError("Matrix4 is singular.");
      [rows[column], rows[pivotRow]] = [rows[pivotRow]!, rows[column]!];
      const normalizedPivot = rows[column]![column]!;
      for (let index = 0; index < 8; index += 1) {
        rows[column]![index] = rows[column]![index]! / normalizedPivot;
      }
      for (let row = 0; row < 4; row += 1) {
        if (row === column) continue;
        const factor = rows[row]![column]!;
        for (let index = 0; index < 8; index += 1) {
          rows[row]![index] = rows[row]![index]! - factor * rows[column]![index]!;
        }
      }
    }
    return new Matrix4(rows.flatMap((row) => row.slice(4)));
  }
}
