// Puente entre el editor 3D (este marco) y Estudio Web (la página que lo contiene).
(() => {
"use strict";
const $ = (s) => document.querySelector(s), enviar = (m) => parent.postMessage(Object.assign({ canal: "estudio3d" }, m), "*");
const decir = (t) => { $("#out").textContent = t + "\n" + $("#out").textContent.slice(0, 600); };
let recursos = {}, visor = false, tm = null, vivo = false;
const aBlob = (d) => { const [cab, b64] = d.split(","), bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new Blob([u], { type: cab.slice(5).split(";")[0] }); };
const hallar = (n) => (recursos[n] ? { nombre: n, tipo: recursos[n].type, blob: recursos[n] } : null);
const proveedor = { hallar, lista: () => Object.keys(recursos).filter((n) => /^image\//.test(recursos[n].type)).sort().map(hallar), modelos: () => Object.keys(recursos).filter((n) => /\.glb$/i.test(n)).sort() };
const RUTAS = ["../vendor/three.min.js", "../vendor/OrbitControls.js", "../vendor/TransformControls.js", "../vendor/GLTFLoader.js", "../vendor/GLTFExporter.js"];
const listo = (async () => { for (const local of RUTAS) await new Promise((ok, fail) => { const s = document.createElement("script"); s.src = local; s.onload = ok; s.onerror = () => fail(new Error("No se pudo cargar el recurso local " + local)); document.head.append(s); }); })();
function capturar() { clearTimeout(tm); tm = setTimeout(() => { const c = Editor3D.captura(); if (c) enviar({ t: "foto", img: c.img, camara: c.camara }); }, 700); }
function bajar(blob, nombre) { enviar({ t: "descargar", blob, nombre }); }
async function iniciar(d) {
  try { await listo; } catch (e) { $("#esc").textContent = "No se pudo cargar el motor 3D local: " + e.message; return; }
  if (!Editor3D.disponible()) { $("#esc").textContent = "No se pudo cargar el motor 3D local."; return; }
  for (const [n, url] of Object.entries(d.recursos || {})) recursos[n] = aBlob(url);
  visor = Dispositivo.decidir(Dispositivo.leer(window), "auto").modo === "visor";
  document.body.dataset.modo = visor ? "visor" : "editor"; $("#avisoVisor").hidden = !visor; $("#importar").hidden = $("#undo").hidden = $("#redo").hidden = visor;
  $("#esc").style.display = "flex";
  const ok = Editor3D.montar($("#esc"), $("#insp"), $("#lobj"), visor ? null : (escena) => { enviar({ t: "cambio", escena }); capturar(); }, (a) => a.forEach(decir),
    { modo: visor ? "visor" : "editor", calidad: Dispositivo.calidadAuto(Dispositivo.leer(window)), assets: proveedor, descargar: bajar });
  if (!ok) return;
  Editor3D.cargar(d.escena); Editor3D.mostrar(true); vivo = true; capturar();
}
addEventListener("message", (e) => { if (e.source !== parent || !e.data || e.data.canal !== "estudio3d") return; if (e.data.t === "iniciar") iniciar(e.data); });
$("#cerrar").onclick = () => { if (vivo) { const c = Editor3D.captura(); if (c) enviar({ t: "foto", img: c.img, camara: c.camara }); } enviar({ t: "cerrar" }); };
$("#undo").onclick = () => vivo && Editor3D.deshacer(); $("#redo").onclick = () => vivo && Editor3D.rehacer();
$("#fa").onchange = async (e) => {
  const fs = [...e.target.files]; e.target.value = "";
  for (const f of fs) {
    const nombre = GLTFCore.nombreSeguro(f.name), esModelo = /\.glb$/i.test(nombre);
    if (f.size > 8e6) { decir("«" + nombre + "» pesa más de 8 MB: no se importó."); continue; }
    if (esModelo) { const r = GLTFCore.inspeccionar(await f.arrayBuffer(), nombre); if (!r.ok || r.dependencias.length) { decir("No se importó «" + nombre + "»: " + (r.errores[0] || "usa archivos externos; exporta un .glb completo.")); continue; } }
    else if (!/^image\/(png|jpeg|webp)$/.test(f.type)) { decir("«" + nombre + "»: formato no admitido."); continue; }
    const tipo = esModelo ? "model/gltf-binary" : f.type, datos = await new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(new Blob([f], { type: tipo })); });
    recursos[nombre] = new Blob([f], { type: tipo }); enviar({ t: "recurso", nombre, datos }); if (vivo) Editor3D.refrescarRecursos(); decir("Importado: " + nombre + (esModelo ? " (añádelo desde la barra «Modelos»)" : ""));
  }
};
enviar({ t: "listo" });
})();
