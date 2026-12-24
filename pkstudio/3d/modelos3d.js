// Modelos GLB/glTF sobre three.js r128 (GLTFLoader y GLTFExporter, copiados a vendor/ por «npm install»).
// Solo se leen recursos del proyecto: cualquier otra ruta se sustituye por un recurso vacío.
(() => {
"use strict";
const nombreDe = (u) => { try { return decodeURIComponent(u).split("/").pop(); } catch (_) { return String(u).split("/").pop(); } };
const puedeCargar = () => typeof THREE !== "undefined" && !!THREE.GLTFLoader;
const puedeExportar = () => typeof THREE !== "undefined" && !!THREE.GLTFExporter;
async function cargar(asset, recursos) {
  if (!puedeCargar()) throw new Error("falta GLTFLoader: ejecuta «npm install» o conéctate a internet");
  const buf = await asset.blob.arrayBuffer(), info = GLTFCore.inspeccionar(buf, asset.nombre);
  if (!info.ok) throw new Error(info.errores[0]);
  const urls = [], manager = new THREE.LoadingManager();
  manager.setURLModifier((u) => { if (/^(data|blob):/i.test(u)) return u; const r = recursos && recursos.hallar(nombreDe(u)); if (!r) return "data:,"; const url = URL.createObjectURL(r.blob); urls.push(url); return url; });
  try {
    const g = await new Promise((ok, no) => new THREE.GLTFLoader(manager).parse(info.tipo === "glb" ? buf : new TextDecoder().decode(buf), "", ok, (e) => no(e instanceof Error ? e : new Error(String((e && e.message) || e)))));
    return { grupo: g.scene, clips: g.animations || [], info };
  } finally { setTimeout(() => urls.forEach((u) => URL.revokeObjectURL(u)), 5000); }
}
function liberar(obj) {
  const mats = new Set(), texs = new Set();
  obj.traverse((o) => { if (o.geometry) o.geometry.dispose(); [].concat(o.material || []).forEach((m) => mats.add(m)); if (o.skeleton && o.skeleton.dispose) o.skeleton.dispose(); });
  mats.forEach((m) => { Object.keys(m).forEach((k) => { if (m[k] && m[k].isTexture) texs.add(m[k]); }); m.dispose(); }); texs.forEach((t) => t.dispose());
}
function exportar(raices, clips) {
  if (!puedeExportar()) return Promise.reject(new Error("falta GLTFExporter: ejecuta «npm install»"));
  return new Promise((ok, no) => { try { new THREE.GLTFExporter().parse(raices, (r) => ok(new Blob([r instanceof ArrayBuffer ? r : JSON.stringify(r)], { type: "model/gltf-binary" })), { binary: true, onlyVisible: true, animations: clips || [] }); } catch (e) { no(e); } });
}
// Vista previa giratoria antes de importar. Devuelve { destruir } y libera todo al cerrarse.
async function vistaPrevia(cont, asset, recursos) {
  const r = await cargar(asset, recursos), R = new THREE.WebGLRenderer({ antialias: true }), w = cont.clientWidth || 300, hh = cont.clientHeight || 220;
  R.setSize(w, hh); cont.replaceChildren(R.domElement);
  const S = new THREE.Scene(); S.background = new THREE.Color(0x1a2233); S.add(new THREE.HemisphereLight(0xffffff, 0x444455, 1.2)); const giro = new THREE.Group(); giro.add(r.grupo); S.add(giro);
  const c = new THREE.Box3().setFromObject(r.grupo), med = [0, 1, 2].map((k) => { const n = "xyz"[k]; return [(c.min[n] + c.max[n]) / 2, c.max[n] - c.min[n]]; }), centro = med.map((m) => (isFinite(m[0]) ? m[0] : 0)), tam = Math.max(.001, ...med.map((m) => (isFinite(m[1]) ? m[1] : 1)));
  r.grupo.position.set(-centro[0], -centro[1], -centro[2]); const cam = new THREE.PerspectiveCamera(45, w / hh, tam / 100, tam * 100); cam.position.set(tam, tam * .8, tam * 1.6); cam.lookAt(new THREE.Vector3(0, 0, 0));
  let raf = requestAnimationFrame(function paso() { raf = requestAnimationFrame(paso); giro.rotation.y += .01; R.render(S, cam); });
  return { destruir() { cancelAnimationFrame(raf); liberar(r.grupo); R.dispose(); if (R.forceContextLoss) R.forceContextLoss(); R.domElement.remove(); } };
}
window.Modelos3D = { puedeCargar, puedeExportar, cargar, liberar, exportar, vistaPrevia };
})();
