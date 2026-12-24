import { Vector2 } from "@pk-physics/math";
import {
  Body2D,
  BoxShape,
  CircleShape,
  DistanceJoint2D,
  FixedJoint2D,
  Material2D,
  PolygonShape,
  RevoluteJoint2D,
  World2D,
} from "@pk-physics/physics-2d";
import type { BodyType2D, World2DOptions } from "@pk-physics/physics-2d";

export type Tuple2 = [number, number];

export interface Scene2DMaterial {
  density: number;
  friction: number;
  restitution: number;
  linearDamping: number;
  angularDamping: number;
}

export type Scene2DShape =
  | { kind: "circle"; radius: number }
  | { kind: "box"; halfExtents: Tuple2 }
  | { kind: "polygon"; vertices: Tuple2[] };

export interface Scene2DBody {
  type: BodyType2D;
  shape: Scene2DShape;
  position: Tuple2;
  rotation: number;
  velocity: Tuple2;
  angularVelocity: number;
  mass?: number;
  inertia?: number;
  material: Scene2DMaterial;
  sensor: boolean;
  gravityScale: number;
  bullet: boolean;
  collisionFilter: { categoryBits: number; maskBits: number; groupIndex: number };
}

export type Scene2DJoint =
  | {
      kind: "distance";
      bodyA: number;
      bodyB: number;
      localAnchorA: Tuple2;
      localAnchorB: Tuple2;
      length: number;
      stiffness: number;
      damping: number;
      enabled: boolean;
    }
  | {
      kind: "fixed";
      bodyA: number;
      bodyB: number;
      localAnchorA: Tuple2;
      localAnchorB: Tuple2;
      referenceAngle: number;
      stiffness: number;
      damping: number;
      enabled: boolean;
    }
  | {
      kind: "revolute";
      bodyA: number;
      bodyB: number;
      localAnchorA: Tuple2;
      localAnchorB: Tuple2;
      referenceAngle: number;
      stiffness: number;
      motorSpeed: number;
      maxMotorTorque: number;
      lowerAngle?: number;
      upperAngle?: number;
      enabled: boolean;
    };

export interface Scene2DDocument {
  format: "pk-physics-scene";
  version: 1;
  dimension: "2d";
  world: {
    gravity: Tuple2;
    fixedDeltaSeconds: number;
    maxSubSteps: number;
    maxFrameDeltaSeconds: number;
    solverIterations: number;
    positionCorrectionPercent: number;
    penetrationSlop: number;
    spatialCellSize: number;
    maxCcdSubSteps: number;
  };
  bodies: Scene2DBody[];
  joints: Scene2DJoint[];
}

export function serializeWorld2D(world: World2D): Scene2DDocument {
  const bodies = world.bodies.map(serializeBody);
  const bodyIndices = new Map(world.bodies.map((body, index) => [body.id, index]));
  const joints: Scene2DJoint[] = world.constraintsSnapshot.map((constraint) => {
    const bodyA = bodyIndices.get(constraint.bodyA.id);
    const bodyB = bodyIndices.get(constraint.bodyB.id);
    if (bodyA === undefined || bodyB === undefined) {
      throw new Error("Cannot serialize a joint whose bodies are absent from the world.");
    }
    if (constraint instanceof DistanceJoint2D) {
      return {
        kind: "distance",
        bodyA,
        bodyB,
        localAnchorA: tuple2(constraint.localAnchorA),
        localAnchorB: tuple2(constraint.localAnchorB),
        length: constraint.length,
        stiffness: constraint.stiffness,
        damping: constraint.damping,
        enabled: constraint.enabled,
      };
    }
    if (constraint instanceof FixedJoint2D) {
      return {
        kind: "fixed",
        bodyA,
        bodyB,
        localAnchorA: tuple2(constraint.localAnchorA),
        localAnchorB: tuple2(constraint.localAnchorB),
        referenceAngle: constraint.referenceAngle,
        stiffness: constraint.stiffness,
        damping: constraint.damping,
        enabled: constraint.enabled,
      };
    }
    if (constraint instanceof RevoluteJoint2D) {
      return {
        kind: "revolute",
        bodyA,
        bodyB,
        localAnchorA: tuple2(constraint.localAnchorA),
        localAnchorB: tuple2(constraint.localAnchorB),
        referenceAngle: constraint.referenceAngle,
        stiffness: constraint.stiffness,
        motorSpeed: constraint.motorSpeed,
        maxMotorTorque: constraint.maxMotorTorque,
        ...(constraint.lowerAngle !== undefined ? { lowerAngle: constraint.lowerAngle } : {}),
        ...(constraint.upperAngle !== undefined ? { upperAngle: constraint.upperAngle } : {}),
        enabled: constraint.enabled,
      };
    }
    throw new TypeError("The scene contains an unsupported 2D joint type.");
  });

  return {
    format: "pk-physics-scene",
    version: 1,
    dimension: "2d",
    world: {
      gravity: tuple2(world.gravity),
      fixedDeltaSeconds: world.clock.fixedDeltaSeconds,
      maxSubSteps: world.clock.maxSubSteps,
      maxFrameDeltaSeconds: world.clock.maxFrameDeltaSeconds,
      solverIterations: world.solverIterations,
      positionCorrectionPercent: world.positionCorrectionPercent,
      penetrationSlop: world.penetrationSlop,
      spatialCellSize: world.spatialCellSize,
      maxCcdSubSteps: world.maxCcdSubSteps,
    },
    bodies,
    joints,
  };
}

export function saveWorld2D(world: World2D): string {
  return JSON.stringify(serializeWorld2D(world));
}

export function deserializeWorld2D(value: unknown): World2D {
  const document = asRecord(value, "2D scene");
  if (
    document["format"] !== "pk-physics-scene" ||
    document["version"] !== 1 ||
    document["dimension"] !== "2d"
  ) {
    throw new TypeError("Unsupported 2D scene format or version.");
  }
  const worldData = asRecord(document["world"], "2D world settings");
  const options: World2DOptions = {
    gravity: new Vector2(...readTuple2(worldData["gravity"], "gravity")),
    fixedDeltaSeconds: positive(worldData["fixedDeltaSeconds"], "fixedDeltaSeconds"),
    maxSubSteps: positiveInteger(worldData["maxSubSteps"], "maxSubSteps"),
    maxFrameDeltaSeconds: positive(worldData["maxFrameDeltaSeconds"], "maxFrameDeltaSeconds"),
    solverIterations: positiveInteger(worldData["solverIterations"], "solverIterations"),
    positionCorrectionPercent: bounded(
      worldData["positionCorrectionPercent"],
      0,
      1,
      "positionCorrectionPercent",
    ),
    penetrationSlop: nonNegative(worldData["penetrationSlop"], "penetrationSlop"),
    spatialCellSize: positive(worldData["spatialCellSize"], "spatialCellSize"),
    maxCcdSubSteps: positiveInteger(worldData["maxCcdSubSteps"], "maxCcdSubSteps"),
  };
  if (!Array.isArray(document["bodies"]) || !Array.isArray(document["joints"])) {
    throw new TypeError("2D scene must contain body and joint arrays.");
  }

  const world = new World2D(options);
  const bodies = document["bodies"].map((bodyData) => world.addBody(deserializeBody(bodyData)));
  for (const jointValue of document["joints"]) {
    const jointData = asRecord(jointValue, "2D joint");
    const bodyA = bodyAt(bodies, jointData["bodyA"]);
    const bodyB = bodyAt(bodies, jointData["bodyB"]);
    const localAnchorA = new Vector2(...readTuple2(jointData["localAnchorA"], "localAnchorA"));
    const localAnchorB = new Vector2(...readTuple2(jointData["localAnchorB"], "localAnchorB"));
    let joint: DistanceJoint2D | FixedJoint2D | RevoluteJoint2D;
    if (jointData["kind"] === "distance") {
      joint = new DistanceJoint2D({
        bodyA,
        bodyB,
        localAnchorA,
        localAnchorB,
        length: nonNegative(jointData["length"], "joint length"),
        stiffness: bounded(jointData["stiffness"], 0, 1, "joint stiffness"),
        damping: nonNegative(jointData["damping"], "joint damping"),
      });
    } else if (jointData["kind"] === "fixed") {
      joint = new FixedJoint2D({
        bodyA,
        bodyB,
        localAnchorA,
        localAnchorB,
        referenceAngle: finite(jointData["referenceAngle"], "referenceAngle"),
        stiffness: bounded(jointData["stiffness"], 0, 1, "joint stiffness"),
        damping: nonNegative(jointData["damping"], "joint damping"),
      });
    } else if (jointData["kind"] === "revolute") {
      joint = new RevoluteJoint2D({
        bodyA,
        bodyB,
        localAnchorA,
        localAnchorB,
        referenceAngle: finite(jointData["referenceAngle"], "referenceAngle"),
        stiffness: bounded(jointData["stiffness"], 0, 1, "joint stiffness"),
        motorSpeed: finite(jointData["motorSpeed"], "motorSpeed"),
        maxMotorTorque: nonNegative(jointData["maxMotorTorque"], "maxMotorTorque"),
        ...(jointData["lowerAngle"] !== undefined
          ? { lowerAngle: finite(jointData["lowerAngle"], "lowerAngle") }
          : {}),
        ...(jointData["upperAngle"] !== undefined
          ? { upperAngle: finite(jointData["upperAngle"], "upperAngle") }
          : {}),
      });
    } else {
      throw new TypeError("Unsupported 2D joint kind.");
    }
    joint.enabled = boolean(jointData["enabled"], "joint enabled");
    world.addConstraint(joint);
  }
  return world;
}

export function loadWorld2D(json: string): World2D {
  let value: unknown;
  try {
    value = JSON.parse(json);
  } catch (error) {
    throw new SyntaxError(
      `Invalid 2D scene JSON: ${error instanceof Error ? error.message : String(error)}`,
      { cause: error },
    );
  }
  return deserializeWorld2D(value);
}

function serializeBody(body: Body2D): Scene2DBody {
  let shape: Scene2DShape;
  if (body.shape instanceof CircleShape) {
    shape = { kind: "circle", radius: body.shape.radius };
  } else if (body.shape instanceof BoxShape) {
    shape = { kind: "box", halfExtents: tuple2(body.shape.halfExtents) };
  } else if (body.shape instanceof PolygonShape) {
    shape = { kind: "polygon", vertices: body.shape.vertices.map(tuple2) };
  } else {
    throw new TypeError("Cannot serialize an unsupported 2D shape.");
  }
  const dynamicOptions = body.type === "dynamic" ? { mass: body.mass, inertia: body.inertia } : {};
  return {
    type: body.type,
    shape,
    position: tuple2(body.position),
    rotation: body.rotation,
    velocity: tuple2(body.velocity),
    angularVelocity: body.angularVelocity,
    ...dynamicOptions,
    material: {
      density: body.material.density,
      friction: body.material.friction,
      restitution: body.material.restitution,
      linearDamping: body.material.linearDamping,
      angularDamping: body.material.angularDamping,
    },
    sensor: body.sensor,
    gravityScale: body.gravityScale,
    bullet: body.bullet,
    collisionFilter: {
      categoryBits: body.categoryBits,
      maskBits: body.maskBits,
      groupIndex: body.groupIndex,
    },
  };
}

function deserializeBody(value: unknown): Body2D {
  const data = asRecord(value, "2D body");
  const shapeData = asRecord(data["shape"], "2D shape");
  let shape: CircleShape | BoxShape | PolygonShape;
  if (shapeData["kind"] === "circle") {
    shape = new CircleShape(positive(shapeData["radius"], "circle radius"));
  } else if (shapeData["kind"] === "box") {
    shape = new BoxShape(new Vector2(...readTuple2(shapeData["halfExtents"], "halfExtents")));
  } else if (shapeData["kind"] === "polygon") {
    if (!Array.isArray(shapeData["vertices"]))
      throw new TypeError("Polygon vertices must be an array.");
    shape = new PolygonShape(
      shapeData["vertices"].map((point) => new Vector2(...readTuple2(point, "vertex"))),
    );
  } else {
    throw new TypeError("Unsupported 2D shape kind.");
  }
  const type = data["type"];
  if (type !== "static" && type !== "kinematic" && type !== "dynamic") {
    throw new TypeError("Invalid 2D body type.");
  }
  const materialData = asRecord(data["material"], "2D material");
  const filterData = asRecord(data["collisionFilter"], "2D collision filter");
  const material = new Material2D({
    density: positive(materialData["density"], "material density"),
    friction: nonNegative(materialData["friction"], "material friction"),
    restitution: bounded(materialData["restitution"], 0, 1, "material restitution"),
    linearDamping: nonNegative(materialData["linearDamping"], "linear damping"),
    angularDamping: nonNegative(materialData["angularDamping"], "angular damping"),
  });
  const mass = type === "dynamic" ? positive(data["mass"], "body mass") : undefined;
  const inertia = type === "dynamic" ? positive(data["inertia"], "body inertia") : undefined;
  return new Body2D({
    type,
    shape,
    position: new Vector2(...readTuple2(data["position"], "position")),
    rotation: finite(data["rotation"], "rotation"),
    velocity: new Vector2(...readTuple2(data["velocity"], "velocity")),
    angularVelocity: finite(data["angularVelocity"], "angularVelocity"),
    ...(mass !== undefined ? { mass } : {}),
    ...(inertia !== undefined ? { inertia } : {}),
    material,
    sensor: boolean(data["sensor"], "sensor"),
    gravityScale: finite(data["gravityScale"], "gravityScale"),
    bullet: boolean(data["bullet"], "bullet"),
    collisionFilter: {
      categoryBits: unsigned32(filterData["categoryBits"], "categoryBits"),
      maskBits: unsigned32(filterData["maskBits"], "maskBits"),
      groupIndex: finiteInteger(filterData["groupIndex"], "groupIndex"),
    },
  });
}

function bodyAt(bodies: Body2D[], index: unknown): Body2D {
  if (!Number.isInteger(index) || (index as number) < 0 || !bodies[index as number]) {
    throw new RangeError("2D joint references an unknown body index.");
  }
  return bodies[index as number]!;
}

function tuple2(vector: Vector2): Tuple2 {
  return [vector.x, vector.y];
}

function readTuple2(value: unknown, label: string): Tuple2 {
  if (!Array.isArray(value) || value.length !== 2)
    throw new TypeError(`${label} must be a 2-number tuple.`);
  return [finite(value[0], `${label}[0]`), finite(value[1], `${label}[1]`)];
}

function asRecord(value: unknown, label: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new TypeError(`${label} must be an object.`);
  }
  return value as Record<string, unknown>;
}

function finite(value: unknown, label: string): number {
  if (typeof value !== "number" || !Number.isFinite(value))
    throw new RangeError(`${label} must be finite.`);
  return value;
}

function positive(value: unknown, label: string): number {
  const number = finite(value, label);
  if (number <= 0) throw new RangeError(`${label} must be greater than zero.`);
  return number;
}

function nonNegative(value: unknown, label: string): number {
  const number = finite(value, label);
  if (number < 0) throw new RangeError(`${label} must be non-negative.`);
  return number;
}

function bounded(value: unknown, min: number, max: number, label: string): number {
  const number = finite(value, label);
  if (number < min || number > max)
    throw new RangeError(`${label} must be between ${min} and ${max}.`);
  return number;
}

function finiteInteger(value: unknown, label: string): number {
  const number = finite(value, label);
  if (!Number.isInteger(number)) throw new RangeError(`${label} must be an integer.`);
  return number;
}

function unsigned32(value: unknown, label: string): number {
  const number = finiteInteger(value, label);
  if (number < 0 || number > 0xffffffff)
    throw new RangeError(`${label} must be an unsigned 32-bit integer.`);
  return number;
}

function positiveInteger(value: unknown, label: string): number {
  const number = finiteInteger(value, label);
  if (number < 1) throw new RangeError(`${label} must be a positive integer.`);
  return number;
}

function boolean(value: unknown, label: string): boolean {
  if (typeof value !== "boolean") throw new TypeError(`${label} must be a boolean.`);
  return value;
}
