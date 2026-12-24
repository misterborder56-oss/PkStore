import { execFileSync } from "node:child_process";
import { rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const source = path.join(root, "pkstudio", "vendor", "pk-physics-source");
const output = path.join(root, "pkstudio", "vendor", "pk-physics.min.js");
const temporaryEntry = path.join(source, ".pkstore-bundle-entry.ts");
const entry = `
export { Quaternion, Vector2, Vector3 } from "@pk-physics/math";
export { Body2D, BoxShape as BoxShape2D, CircleShape, Material2D, ParticleSystem2D, PolygonShape, World2D } from "@pk-physics/physics-2d";
export { Body3D, BoxShape as BoxShape3D, Material3D, ParticleSystem3D, SphereShape, World3D } from "@pk-physics/physics-3d";
export { CanvasRenderer2D } from "@pk-physics/canvas2d";
`;

try {
  const npm = process.platform === "win32" ? "npm.cmd" : "npm";
  execFileSync(npm, ["ci"], { cwd: source, stdio: "inherit", shell: process.platform === "win32" });
  execFileSync(npm, ["run", "build"], { cwd: source, stdio: "inherit", shell: process.platform === "win32" });
  await writeFile(temporaryEntry, entry, "utf8");
  await build({
    entryPoints: [temporaryEntry],
    bundle: true,
    format: "iife",
    globalName: "PkPhysics",
    minify: true,
    legalComments: "none",
    target: ["es2019"],
    outfile: output,
  });
  console.log(`PK Physics v0.1.0 (${(await stat(output)).size} bytes) → ${path.relative(root, output)}`);
} finally {
  await rm(temporaryEntry, { force: true });
}
