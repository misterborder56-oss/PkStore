import { Vector2 } from "@pk-physics/math";
import {
  Body2D,
  DistanceJoint2D,
  FixedJoint2D,
  RevoluteJoint2D,
  World2D,
} from "@pk-physics/physics-2d";
import { CircleShape, PolygonShape } from "@pk-physics/physics-2d";

export interface CanvasRenderer2DOptions {
  scale?: number;
  origin?: Vector2;
  background?: string | null;
  lineWidth?: number;
  drawVelocity?: boolean;
  velocityScale?: number;
  drawAabbs?: boolean;
  drawCenters?: boolean;
  drawJoints?: boolean;
  colorForBody?: (body: Body2D) => string;
}

/** Draws the supported 2D rigid-body shapes. Simulation and Canvas remain separate. */
export class CanvasRenderer2D {
  public readonly scale: number;
  public readonly origin: Vector2 | undefined;
  public readonly background: string | null;
  public readonly lineWidth: number;
  public readonly drawVelocity: boolean;
  public readonly velocityScale: number;
  public readonly drawAabbs: boolean;
  public readonly drawCenters: boolean;
  public readonly drawJoints: boolean;
  private readonly colorForBody: (body: Body2D) => string;

  public constructor(
    private readonly context: CanvasRenderingContext2D,
    options: CanvasRenderer2DOptions = {},
  ) {
    this.scale = options.scale ?? 50;
    this.origin = options.origin;
    this.background = options.background ?? null;
    this.lineWidth = options.lineWidth ?? 1.5;
    this.drawVelocity = options.drawVelocity ?? false;
    this.velocityScale = options.velocityScale ?? 0.1;
    this.drawAabbs = options.drawAabbs ?? false;
    this.drawCenters = options.drawCenters ?? false;
    this.drawJoints = options.drawJoints ?? false;
    this.colorForBody = options.colorForBody ?? this.defaultColor;
    if (!Number.isFinite(this.scale) || this.scale <= 0) {
      throw new RangeError("Canvas scale must be finite and greater than zero.");
    }
    if (!Number.isFinite(this.lineWidth) || this.lineWidth <= 0) {
      throw new RangeError("Line width must be finite and greater than zero.");
    }
    if (!Number.isFinite(this.velocityScale) || this.velocityScale < 0) {
      throw new RangeError("Velocity vector scale must be finite and non-negative.");
    }
    if (this.origin && ![this.origin.x, this.origin.y].every(Number.isFinite)) {
      throw new RangeError("Canvas origin must contain finite coordinates.");
    }
  }

  public render(world: World2D): void {
    const context = this.context;
    const origin = this.origin ?? new Vector2(context.canvas.width / 2, context.canvas.height / 2);
    if (this.background === null) {
      context.clearRect(0, 0, context.canvas.width, context.canvas.height);
    } else {
      context.fillStyle = this.background;
      context.fillRect(0, 0, context.canvas.width, context.canvas.height);
    }

    for (const body of world.bodies) this.drawBody(body, origin);
    if (this.drawAabbs) {
      for (const body of world.bodies) this.drawAabb(body, origin);
    }
    if (this.drawCenters) {
      for (const body of world.bodies) this.drawCenter(body, origin);
    }
    if (this.drawJoints) {
      for (const constraint of world.constraintsSnapshot) {
        if (
          constraint instanceof DistanceJoint2D ||
          constraint instanceof FixedJoint2D ||
          constraint instanceof RevoluteJoint2D
        ) {
          this.drawJoint(constraint, origin);
        }
      }
    }
  }

  private drawAabb(body: Body2D, origin: Vector2): void {
    const bounds = body.shape.computeAabb(body.position, body.rotation);
    const min = this.toCanvas(bounds.min, origin);
    const max = this.toCanvas(bounds.max, origin);
    const context = this.context;
    context.save();
    context.beginPath();
    context.moveTo(min.x, min.y);
    context.lineTo(max.x, min.y);
    context.lineTo(max.x, max.y);
    context.lineTo(min.x, max.y);
    context.closePath();
    context.strokeStyle = "#e76f51";
    context.lineWidth = this.lineWidth;
    context.setLineDash([3, 3]);
    context.stroke();
    context.restore();
  }

  private drawCenter(body: Body2D, origin: Vector2): void {
    const center = this.toCanvas(body.position, origin);
    const context = this.context;
    context.save();
    context.beginPath();
    context.arc(center.x, center.y, 3, 0, Math.PI * 2);
    context.fillStyle = "#1d3557";
    context.fill();
    context.restore();
  }

  private drawJoint(
    joint: DistanceJoint2D | FixedJoint2D | RevoluteJoint2D,
    origin: Vector2,
  ): void {
    if (!joint.enabled) return;
    const anchorA = joint.bodyA.position.add(joint.localAnchorA.rotated(joint.bodyA.rotation));
    const anchorB = joint.bodyB.position.add(joint.localAnchorB.rotated(joint.bodyB.rotation));
    const pointA = this.toCanvas(anchorA, origin);
    const pointB = this.toCanvas(anchorB, origin);
    const context = this.context;
    context.save();
    context.beginPath();
    context.moveTo(pointA.x, pointA.y);
    context.lineTo(pointB.x, pointB.y);
    context.strokeStyle = "#8338ec";
    context.lineWidth = this.lineWidth;
    context.setLineDash([]);
    context.stroke();
    context.restore();
  }

  private toCanvas(point: Vector2, origin: Vector2): Vector2 {
    return new Vector2(origin.x + point.x * this.scale, origin.y - point.y * this.scale);
  }

  private drawBody(body: Body2D, origin: Vector2): void {
    const context = this.context;
    context.save();
    context.translate(
      origin.x + body.position.x * this.scale,
      origin.y - body.position.y * this.scale,
    );
    context.rotate(-body.rotation);
    context.beginPath();
    if (body.shape instanceof CircleShape) {
      context.arc(0, 0, body.shape.radius * this.scale, 0, Math.PI * 2);
    } else if (body.shape instanceof PolygonShape) {
      const first = body.shape.vertices[0];
      if (!first) throw new Error("Polygon has no vertices to render.");
      context.moveTo(first.x * this.scale, -first.y * this.scale);
      for (let index = 1; index < body.shape.vertices.length; index += 1) {
        const vertex = body.shape.vertices[index];
        if (vertex) context.lineTo(vertex.x * this.scale, -vertex.y * this.scale);
      }
      context.closePath();
    } else {
      context.restore();
      throw new TypeError("CanvasRenderer2D only supports CircleShape and PolygonShape.");
    }

    const color = this.colorForBody(body);
    context.fillStyle = color;
    context.strokeStyle = color;
    context.lineWidth = this.lineWidth;
    context.setLineDash(body.sensor ? [5, 4] : []);
    context.fill();
    context.stroke();
    context.setLineDash([]);

    if (this.drawVelocity) {
      context.beginPath();
      context.moveTo(0, 0);
      context.lineTo(
        body.velocity.x * this.scale * this.velocityScale,
        -body.velocity.y * this.scale * this.velocityScale,
      );
      context.strokeStyle = "#e63946";
      context.stroke();
    }
    context.restore();
  }

  private defaultColor(body: Body2D): string {
    if (body.sensor) return "#f4a261";
    if (body.type === "static") return "#6c757d";
    if (body.type === "kinematic") return "#2a9d8f";
    return "#457b9d";
  }
}
