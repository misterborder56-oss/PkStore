import { cp, mkdir, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const www = path.join(root, "www");
const files = [
  "index.html",
  "styles.css",
  "app.js",
  "ice-code.js",
  "config.js",
  "sw.js",
  "manifest.webmanifest"
];

await mkdir(www, { recursive: true });
for (const file of files) await cp(path.join(root, file), path.join(www, file));
await rm(path.join(www, "assets"), { recursive: true, force: true });
await cp(path.join(root, "assets"), path.join(www, "assets"), { recursive: true });

console.log(`Copiados ${files.length} archivos y los iconos de IceGloo a www/.`);

