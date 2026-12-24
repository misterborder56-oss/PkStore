import { Quaternion, Vector3 } from "@pk-physics/math";
import {
  Body3D,
  BoxShape,
  DistanceJoint3D,
  FixedJoint3D,
  Material3D,
  SphereShape,
  RevoluteJoint3D,
  World3D,
} from "@pk-physics/physics-3d";
import type { BodyType3D, World3DOptions } from "@pk-physics/physics-3d";

export type Tuple3 = [number, number, number];

export interface Scene3DMaterial {
  density: number;
  friction: number;
  restitution: number;
  linearDamping: number;
  angularDamping: number;
}

export type Scene3DShape =
  { kind: "sphere"; radius: number } | { kind: "box"; halfExtents: Tuple3 };

export interface Scene3DBody {
  type: BodyType3D;
  shape: Scene3DShape;
  position: Tuple3;
  orientation: [number, number, number, number];
  velocity: Tuple3;
  angularVelocity: Tuple3;
  mass?: number;
  material: Scene3DMaterial;
  sensor: boolean;
  gravityScale: number;
  bullet: boolean;
  collisionFilter: { categoryBits: number; maskBits: number; groupIndex: number };
}

export type Scene3DJoint =
  | {
      kind: "distance";
      bodyA: number;
      bodyB: number;
      localAnchorA: Tuple3;
      localAnchorB: Tuple3;
      length: number;
      stiffness: number;
      damping: number;
      enabled: boolean;
    }
  | {
      kind: "fixed";
      bodyA: number;
      bodyB: number;
      localAnchorA: Tuple3;
      localAnchorB: Tuple3;
      referenceOrientation: [number, number, number, number];
      stiffness: number;
      damping: number;
      enabled: boolean;
    }
  | {
      kind: "revolute";
      bodyA: number;
      bodyB: number;
      localAnchorA: Tuple3;
      localAnchorB: Tuple3;
      localAxisA: Tuple3;
      localAxisB: Tuple3;
      referenceOrientation: [number, number, number, number];
      stiffness: number;
      motorSpeed: number;
      maxMotorTorque: number;
      lowerAngle?: number;
      upperAngle?: number;
      enabled: boolean;
    };

export interface Scene3DDocument {
  format: "pk-physics-scene";
  version: 1;
  dimension: "3d";
  world: {
    gravity: Tuple3;
    fixedDeltaSeconds: number;
    maxSubSteps: number;
    maxFrameDeltaSeconds: number;
    solverIterations: number;
    positionCorrectionPercent: number;
    penetrationSlop: number;
    spatialCellSize: number;
    maxCcdSubSteps: number;
  };
  bodies: Scene3DBody[];
  joints: Scene3DJoint[];
}

export function serializeWorld3D(world: World3D): Scene3DDocument {
  const bodies = world.bodies.map(serializeBody);
  const bodyIndices = new Map(world.bodies.map((body, index) => [body.id, index]));
  const joints = world.constraintsSnapshot.map((constraint): Scene3DJoint => {
    if (
      !(constraint instanceof DistanceJoint3D) &&
      !(constraint instanceof FixedJoint3D) &&
      !(constraint instanceof RevoluteJoint3D)
    ) {
      throw new TypeError("The scene contains an unsupported 3D joint type.");
    }
    const bodyA = bodyIndices.get(constraint.bodyA.id);
    const bodyB = bodyIndices.get(constraint.bodyB.id);
    if (bodyA === undefined || bodyB === undefined) {
      throw new Error("Cannot serialize a joint whose bodies are absent from the world.");
    }
    if (constraint instanceof DistanceJoint3D) {
      return {
        kind: "distance",
        bodyA,
        bodyB,
        localAnchorA: tuple3(constraint.localAnchorA),
        localAnchorB: tuple3(constraint.localAnchorB),
        length: constraint.length,
        stiffness: constraint.stiffness,
        damping: constraint.damping,
        enabled: constraint.enabled,
      };
    }
    if (constraint instanceof FixedJoint3D) {
      return {
        kind: "fixed",
        bodyA,
        bodyB,
        localAnchorA: tuple3(constraint.localAnchorA),
        localAnchorB: tuple3(constraint.localAnchorB),
        referenceOrientation: [
          constraint.referenceOrientation.x,
          constraint.referenceOrientation.y,
          constraint.referenceOrientation.z,
          constraint.referenceOrientation.w,
        ],
        stiffness: constraint.stiffness,
        damping: constraint.damping,
        enabled: constraint.enabled,
      };
    }
    return {
      kind: "revolute",
      bodyA,
      bodyB,
      localAnchorA: tuple3(constraint.localAnchorA),
      localAnchorB: tuple3(constraint.localAnchorB),
      localAxisA: tuple3(constraint.localAxisA),
      localAxisB: tuple3(constraint.localAxisB),
      referenceOrientation: [
        constraint.referenceOrientation.x,
        constraint.referenceOrientation.y,
        constraint.referenceOrientation.z,
        constraint.referenceOrientation.w,
      ],
      stiffness: constraint.stiffness,
      motorSpeed: constraint.motorSpeed,
      maxMotorTorque: constraint.maxMotorTorque,
      ...(constraint.lowerAngle !== undefined ? { lowerAngle: constraint.lowerAngle } : {}),
      ...(constraint.upperAngle !== undefined ? { upperAngle: constraint.upperAngle } : {}),
      enabled: constraint.enabled,
    };
  });

  return {
    format: "pk-physics-scene",
    version: 1,
    dimension: "3d",
    world: {
      gravity: tuple3(world.gravity),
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

export function saveWorld3D(world: World3D): string {
  return JSON.stringify(serializeWorld3D(world));
}

export function deserializeWorld3D(value: unknown): World3D {
  const document = asRecord(value, "3D scene");
  if (
    document["format"] !== "pk-physics-scene" ||
    document["version"] !== 1 ||
    document["dimension"] !== "3d"
  ) {
    throw new TypeError("Unsupported 3D scene format or version.");
  }
  const worldData = asRecord(document["world"], "3D world settings");
  const options: World3DOptions = {
    gravity: new Vector3(...readTuple3(worldData["gravity"], "gravity")),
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
    throw new TypeError("3D scene must contain body and joint arrays.");
  }

  const world = new World3D(options);
  const bodies = document["bodies"].map((bodyData) => world.addBody(deserializeBody(bodyData)));
  for (const jointValue of document["joints"]) {
    const data = asRecord(jointValue, "3D joint");
    const bodyA = bodyAt(bodies, data["bodyA"]);
    const bodyB = bodyAt(bodies, data["bodyB"]);
    const localAnchorA = new Vector3(...readTuple3(data["localAnchorA"], "localAnchorA"));
    const localAnchorB = new Vector3(...readTuple3(data["localAnchorB"], "localAnchorB"));
    let joint: DistanceJoint3D | FixedJoint3D | RevoluteJoint3D;
    if (data["kind"] === "distance") {
      joint = new DistanceJoint3D({
        bodyA,
        bodyB,
        localAnchorA,
        localAnchorB,
        length: nonNegative(data["length"], "joint length"),
        stiffness: bounded(data["stiffness"], 0, 1, "joint stiffness"),
        damping: nonNegative(data["damping"], "joint damping"),
      });
    } else if (data["kind"] === "fixed") {
      const orientation = readTuple4(data["referenceOrientation"], "referenceOrientation");
      joint = new FixedJoint3D({
        bodyA,
        bodyB,
        localAnchorA,
        localAnchorB,
        referenceOrientation: new Quaternion(...orientation),
        stiffness: bounded(data["stiffness"], 0, 1, "joint stiffness"),
        damping: nonNegative(data["damping"], "joint damping"),
      });
    } else if (data["kind"] === "revolute") {
      const orientation = readTuple4(data["referenceOrientation"], "referenceOrientation");
      joint = new RevoluteJoint3D({
        bodyA,
        bodyB,
        localAnchorA,
        localAnchorB,
        localAxisA: new Vector3(...readTuple3(data["localAxisA"], "localAxisA")),
        localAxisB: new Vector3(...readTuple3(data["localAxisB"], "localAxisB")),
        referenceOrientation: new Quaternion(...orientation),
        stiffness: bounded(data["stiffness"], 0, 1, "joint stiffness"),
        motorSpeed: finite(data["motorSpeed"], "motorSpeed"),
        maxMotorTorque: nonNegative(data["maxMotorTorque"], "maxMotorTorque"),
        ...(data["lowerAngle"] !== undefined
          ? { lowerAngle: finite(data["lowerAngle"], "lowerAngle") }
          : {}),
        ...(data["upperAngle"] !== undefined
          ? { upperAngle: finite(data["upperAngle"], "upperAngle") }
          : {}),
      });
    } else {
      throw new TypeError("Unsupported 3D joint kind.");
    }
    joint.enabled = boolean(data["enabled"], "joint enabled");
    world.addConstraint(joint);
  }
  return world;
}

export function loadWorld3D(json: string): World3D {
  let value: unknown;
  try {
    value = JSON.parse(json);
  } catch (error) {
    throw new SyntaxError(
      `Invalid 3D scene JSON: ${error instanceof Error ? error.message : String(error)}`,
      { cause: error },
    );
  }
  return deserializeWorld3D(value);
}

function serializeBody(body: Body3D): Scene3DBody {
  let shape: Scene3DShape;
  if (body.shape instanceof SphereShape) {
    shape = { kind: "sphere", radius: body.shape.radius };
  } else if (body.shape instanceof BoxShape) {
    shape = { kind: "box", halfExtents: tuple3(body.shape.halfExtents) };
  } else {
    throw new TypeError("Cannot serialize an unsupported 3D shape.");
  }
  const dynamicOptions = body.type === "dynamic" ? { mass: body.mass } : {};
  return {
    type: body.type,
    shape,
    position: tuple3(body.position),
    orientation: [body.orientation.x, body.orientation.y, body.orientation.z, body.orientation.w],
    velocity: tuple3(body.velocity),
    angularVelocity: tuple3(body.angularVelocity),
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

function deserializeBody(value: unknown): Body3D {
  const data = asRecord(value, "3D body");
  const shapeData = asRecord(data["shape"], "3D shape");
  let shape: SphereShape | BoxShape;
  if (shapeData["kind"] === "sphere") {
    shape = new SphereShape(positive(shapeData["radius"], "sphere radius"));
  } else if (shapeData["kind"] === "box") {
    shape = new BoxShape(new Vector3(...readTuple3(shapeData["halfExtents"], "halfExtents")));
  } else {
    throw new TypeError("Unsupported 3D shape kind.");
  }
  const type = data["type"];
  if (type !== "static" && type !== "kinematic" && type !== "dynamic") {
    throw new TypeError("Invalid 3D body type.");
  }
  const materialData = asRecord(data["material"], "3D material");
  const filterData = asRecord(data["collisionFilter"], "3D collision filter");
  const mass = type === "dynamic" ? positive(data["mass"], "body mass") : undefined;
  return new Body3D({
    type,
    shape,
    position: new Vector3(...readTuple3(data["position"], "position")),
    orientation: new Quaternion(...readTuple4(data["orientation"], "orientation")),
    velocity: new Vector3(...readTuple3(data["velocity"], "velocity")),
    angularVelocity: new Vector3(...readTuple3(data["angularVelocity"], "angularVelocity")),
    ...(mass !== undefined ? { mass } : {}),
    material: new Material3D({
      density: positive(materialData["density"], "material density"),
      friction: nonNegative(materialData["friction"], "material friction"),
      restitution: bounded(materialData["restitution"], 0, 1, "material restitution"),
      linearDamping: nonNegative(materialData["linearDamping"], "linear damping"),
      angularDamping: nonNegative(materialData["angularDamping"], "angular damping"),
    }),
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

function bodyAt(bodies: Body3D[], index: unknown): Body3D {
  if (!Number.isInteger(index) || (index as number) < 0 || !bodies[index as number]) {
    throw new RangeError("3D joint references an unknown body index.");
  }
  return bodies[index as number]!;
}

function tuple3(vector: Vector3): Tuple3 {
  return [vector.x, vector.y, vector.z];
}

function readTuple3(value: unknown, label: string): Tuple3 {
  if (!Array.isArray(value) || value.length !== 3)
    throw new TypeError(`${label} must be a 3-number tuple.`);
  return [
    finite(value[0], `${label}[0]`),
    finite(value[1], `${label}[1]`),
    finite(value[2], `${label}[2]`),
  ];
}

function readTuple4(value: unknown, label: string): [number, number, number, number] {
  if (!Array.isArray(value) || value.length !== 4)
    throw new TypeError(`${label} must be a 4-number tuple.`);
  return [
    finite(value[0], `${label}[0]`),
    finite(value[1], `${label}[1]`),
    finite(value[2], `${label}[2]`),
    finite(value[3], `${label}[3]`),
  ];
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
