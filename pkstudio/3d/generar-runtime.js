// Regenera runtime3d.js tras cambiar scene-core.js o runtime-fuente.js:  node 3d/generar-runtime.js
const fs = require("fs"), path = require("path"), leer = (f) => fs.readFileSync(path.join(__dirname, f), "utf8");
fs.writeFileSync(path.join(__dirname, "runtime3d.js"), "// GENERADO por generar-runtime.js\nwindow.RUNTIME3D = " + JSON.stringify(leer("scene-core.js") + "\n" + leer("runtime-fuente.js") + "\nRUNTIME();") + ";\n");
