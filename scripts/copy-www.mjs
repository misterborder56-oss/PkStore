import { cp, mkdir, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const www = path.join(root, "www");
const files = [
  "index.html",
  "style.css",
  "app.js",
  "datos.js",
  "nucleo.js",
  "iconos.js",
  "jugar.html",
  "jugar.js",
  "sw.js",
  "manifest.json",
  "icon-192.webp",
  "icon-512.png",
  "icon1.png",
  "icon2.png",
];

await mkdir(www, { recursive: true });
for (const file of files) await cp(path.join(root, file), path.join(www, file));

const sourceOnly = path.join(root, "pkstudio", "vendor", "pk-physics-source");
await rm(path.join(www, "pkstudio"), { recursive: true, force: true });
await cp(path.join(root, "pkstudio"), path.join(www, "pkstudio"), {
  recursive: true,
  filter: source => source !== sourceOnly && !source.includes(`${path.sep}node_modules${path.sep}`),
});

console.log(`Copiados ${files.length} archivos de PkStore y PK Studio a www/.`);
