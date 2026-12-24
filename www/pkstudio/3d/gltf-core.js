// GLTFCore: validación y análisis de archivos GLB/glTF 2.0 SIN three.js (se prueba en Node con archivos reales).
// Comprueba el contenedor, los límites de buffers y accesores, las dependencias externas y las extensiones, y da errores entendibles.
// No sustituye al GLTFLoader: decide si merece la pena intentar cargar el archivo y explica por qué no.
(function (raiz, fabrica) { if (typeof module === "object" && module.exports) module.exports = fabrica(); else raiz.GLTFCore = fabrica(); })(typeof self !== "undefined" ? self : this, function () {
"use strict";
const MAGIC = 0x46546C67, TIPO_JSON = 0x4E4F534A, TIPO_BIN = 0x004E4942, LIMITE_BYTES = 50 * 1024 * 1024, TRIANGULOS_PESADO = 1000000;
const NO_SOPORTADAS = { KHR_draco_mesh_compression: "compresión Draco (haría falta DRACOLoader)", KHR_texture_basisu: "texturas KTX2/Basis (haría falta KTX2Loader)", EXT_meshopt_compression: "compresión Meshopt (haría falta MeshoptDecoder)" };
const CONOCIDAS = ["KHR_lights_punctual", "KHR_materials_pbrSpecularGlossiness", "KHR_materials_unlit", "KHR_materials_clearcoat", "KHR_materials_transmission", "KHR_texture_transform", "KHR_mesh_quantization"];
const COMPONENTES = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT2: 4, MAT3: 9, MAT4: 16 }, BYTES = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };
const bytesDe = (d) => (d instanceof Uint8Array ? d : d instanceof ArrayBuffer ? new Uint8Array(d) : typeof d === "string" ? new TextEncoder().encode(d) : new Uint8Array(0));

// Nombre de archivo seguro a partir de una URI de recurso. Solo se admiten nombres planos del proyecto: nada de rutas, «..» ni direcciones web.
function nombreDeUri(uri) {
  if (typeof uri !== "string" || !uri) return { ok: false, motivo: "URI vacía" };
  if (/^data:/i.test(uri)) return { ok: true, embebido: true };
  if (/^[a-z][a-z0-9+.-]*:/i.test(uri) || uri.startsWith("//")) return { ok: false, motivo: "dirección remota o con esquema no permitida" };
  let u; try { u = decodeURIComponent(uri); } catch (_) { return { ok: false, motivo: "URI mal codificada" }; }
  if (u.includes("\\") || u.startsWith("/") || u.split("/").includes("..") || u.includes("\0")) return { ok: false, motivo: "ruta no permitida (usa el nombre del archivo, sin carpetas)" };
  return { ok: true, nombre: u.split("/").pop() };
}
const nombreSeguro = (n) => { n = String(n || "modelo").replace(/[^\w.-]/g, "_").replace(/^\.+/, "").slice(0, 80); return n || "modelo"; };

function leerGLB(u8, e, av) {
  if (u8.length < 12) { e.push("El archivo es demasiado corto para ser un GLB."); return null; }
  const v = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  if (v.getUint32(0, true) !== MAGIC) { e.push("No es un archivo GLB: la cabecera «glTF» no coincide. ¿Es un .gltf con otra extensión o un archivo dañado?"); return null; }
  if (v.getUint32(4, true) !== 2) { e.push("Solo se admite GLB versión 2 (este es la versión " + v.getUint32(4, true) + ")."); return null; }
  const decl = v.getUint32(8, true);
  if (decl > u8.length) { e.push("El archivo está truncado: declara " + decl + " bytes y solo tiene " + u8.length + ". Vuelve a descargarlo o a exportarlo."); return null; }
  if (decl < u8.length) av.push("Hay " + (u8.length - decl) + " bytes sobrantes al final del GLB; se ignoran.");
  let off = 12, json = null, bin = null;
  while (off + 8 <= decl) {
    const len = v.getUint32(off, true), tipo = v.getUint32(off + 4, true), ini = off + 8;
    if (ini + len > decl) { e.push("Un fragmento interno del GLB se sale del archivo (truncado o corrupto)."); return null; }
    if (len % 4) av.push("Un fragmento del GLB no está alineado a 4 bytes (algunos exportadores lo hacen; se intentará cargar).");
    if (off === 12 && tipo !== TIPO_JSON) { e.push("El primer fragmento de un GLB debe ser el JSON; este archivo no lo cumple."); return null; }
    if (tipo === TIPO_JSON && !json) json = u8.subarray(ini, ini + len); else if (tipo === TIPO_BIN && !bin) bin = u8.subarray(ini, ini + len);
    off = ini + len;
  }
  if (!json) { e.push("El GLB no contiene el fragmento JSON."); return null; }
  return { json, bin };
}

function inspeccionar(datos, nombre, opciones) {
  const e = [], av = [], dependencias = [], u8 = bytesDe(datos), lim = (opciones && opciones.limiteBytes) || LIMITE_BYTES;
  const base = { ok: false, tipo: null, nombre: nombre || "", errores: e, avisos: av, dependencias, info: { bytes: u8.length }, extensiones: { usadas: [], requeridas: [] } };
  if (!u8.length) { e.push("El archivo está vacío."); return base; }
  if (u8.length > lim) { e.push("El archivo pesa " + (u8.length / 1048576).toFixed(1) + " MB y el límite es " + (lim / 1048576) + " MB."); return base; }
  const esGLB = u8.length >= 4 && new DataView(u8.buffer, u8.byteOffset, 4).getUint32(0, true) === MAGIC || /\.glb$/i.test(nombre || "");
  let jsonBytes = u8, bin = null; base.tipo = esGLB ? "glb" : "gltf";
  if (esGLB) { const g = leerGLB(u8, e, av); if (!g) return base; jsonBytes = g.json; bin = g.bin; }
  let j; try { j = JSON.parse(new TextDecoder("utf-8").decode(jsonBytes)); } catch (x) { e.push("El JSON del modelo no es válido: " + x.message + (esGLB ? "" : ". ¿Es realmente un .gltf?")); return base; }
  if (!j || typeof j !== "object" || Array.isArray(j)) { e.push("El contenido no es un documento glTF."); return base; }
  const ver = j.asset && j.asset.version; if (typeof ver !== "string" || !/^2\./.test(ver)) e.push("Solo se admite glTF 2.0 (este archivo declara " + (ver ? "«" + ver + "»" : "ninguna versión") + ").");
  if (j.asset && j.asset.minVersion && parseFloat(j.asset.minVersion) > 2) e.push("El archivo exige glTF " + j.asset.minVersion + " o superior.");
  const arr = (k) => (Array.isArray(j[k]) ? j[k] : []); base.extensiones = { usadas: arr("extensionsUsed"), requeridas: arr("extensionsRequired") };
  base.extensiones.requeridas.forEach((x) => { if (NO_SOPORTADAS[x]) e.push("Requiere la extensión " + x + ": " + NO_SOPORTADAS[x] + ", que Pk Studio no incluye. Exporta el modelo sin comprimir."); else if (!CONOCIDAS.includes(x)) av.push("Requiere la extensión " + x + ", que podría no estar soportada: si no carga, exporta el modelo sin ella."); });
  base.extensiones.usadas.filter((x) => NO_SOPORTADAS[x] && !base.extensiones.requeridas.includes(x)).forEach((x) => av.push("Usa " + x + " (opcional): " + NO_SOPORTADAS[x] + "; se ignorará."));
  const buffers = arr("buffers"), vistas = arr("bufferViews"), acc = arr("accessors"), imgs = arr("images"), mallas = arr("meshes");
  buffers.forEach((b, i) => {
    if (!b || !(b.byteLength > 0)) { e.push("El buffer " + i + " no declara un tamaño válido."); return; }
    if (b.uri === undefined) { if (!esGLB || i !== 0) e.push("El buffer " + i + " no tiene «uri» y no es el fragmento binario del GLB."); else if (!bin) e.push("El GLB necesita su fragmento binario (BIN) y no lo tiene."); else if (bin.length < b.byteLength) e.push("El fragmento binario del GLB es más pequeño de lo que declara el buffer 0 (" + bin.length + " < " + b.byteLength + "): archivo truncado."); return; }
    const n = nombreDeUri(b.uri); if (!n.ok) e.push("Buffer " + i + ": " + n.motivo + " («" + String(b.uri).slice(0, 60) + "»)."); else if (!n.embebido) dependencias.push({ uri: b.uri, nombre: n.nombre, tipo: "buffer" });
  });
  vistas.forEach((w, i) => { const b = buffers[w && w.buffer]; if (!b) { e.push("El bufferView " + i + " apunta a un buffer que no existe."); return; } if ((w.byteOffset || 0) + w.byteLength > b.byteLength) e.push("El bufferView " + i + " se sale de su buffer (corrupto)."); });
  acc.forEach((a, i) => {
    if (a.bufferView === undefined) return; const w = vistas[a.bufferView]; if (!w) { e.push("El accessor " + i + " apunta a un bufferView que no existe."); return; }
    const c = COMPONENTES[a.type], b = BYTES[a.componentType]; if (!c || !b) { e.push("El accessor " + i + " tiene un tipo de dato desconocido."); return; }
    const el = c * b, paso = w.byteStride || el, necesario = (a.byteOffset || 0) + (a.count > 0 ? (a.count - 1) * paso + el : 0);
    if (necesario > w.byteLength) e.push("El accessor " + i + " necesita " + necesario + " bytes pero su bufferView solo tiene " + w.byteLength + " (datos corruptos).");
  });
  imgs.forEach((im, i) => {
    if (im.uri !== undefined) { const n = nombreDeUri(im.uri); if (!n.ok) e.push("Imagen " + i + ": " + n.motivo + " («" + String(im.uri).slice(0, 60) + "»)."); else if (!n.embebido) dependencias.push({ uri: im.uri, nombre: n.nombre, tipo: "imagen" }); }
    else if (im.bufferView === undefined || !vistas[im.bufferView]) e.push("La imagen " + i + " no tiene ni «uri» ni un bufferView válido.");
  });
  let tri = 0, prim = 0;
  mallas.forEach((m, mi) => (m.primitives || []).forEach((p) => {
    prim++; const modo = p.mode === undefined ? 4 : p.mode, pos = p.attributes && p.attributes.POSITION;
    if (pos === undefined && !(p.extensions && p.extensions.KHR_draco_mesh_compression)) { e.push("La malla " + mi + " tiene una primitiva sin posiciones (POSITION)."); return; }
    const n = p.indices !== undefined ? (acc[p.indices] || {}).count : (acc[pos] || {}).count; if (n > 0 && modo === 4) tri += Math.floor(n / 3); else if (n > 2 && (modo === 5 || modo === 6)) tri += n - 2;
  }));
  const nodos = arr("nodes"); nodos.forEach((n, i) => (n.children || []).forEach((c) => { if (!nodos[c]) e.push("El nodo " + i + " tiene un hijo (" + c + ") que no existe."); }));
  const visto = new Map(), ciclo = (i) => { if (visto.get(i) === 1) return true; if (visto.get(i) === 2) return false; visto.set(i, 1); for (const c of (nodos[i] && nodos[i].children) || []) if (nodos[c] && ciclo(c)) return true; visto.set(i, 2); return false; };
  if (nodos.some((_, i) => ciclo(i))) e.push("La jerarquía de nodos tiene un ciclo (archivo inválido).");
  arr("animations").forEach((an, i) => (an.channels || []).forEach((c) => { const s = (an.samplers || [])[c.sampler]; if (!s) e.push("La animación " + i + " usa un sampler que no existe."); else if (!acc[s.input] || !acc[s.output]) e.push("La animación " + i + " apunta a datos de animación que no existen."); }));
  if (!mallas.length) av.push("El archivo no contiene mallas: no se verá nada en la escena.");
  if (tri > TRIANGULOS_PESADO) av.push("Tiene unos " + tri.toLocaleString("es") + " triángulos: puede ir lento, sobre todo en móviles.");
  base.info = { bytes: u8.length, version: ver || null, generador: (j.asset && j.asset.generator) || null, nodos: nodos.length, escenas: arr("scenes").length, mallas: mallas.length, primitivas: prim, triangulos: tri, materiales: arr("materials").length, texturas: arr("textures").length, imagenes: imgs.length, animaciones: arr("animations").map((a, i) => a.name || "Animación " + (i + 1)) };
  base.ok = e.length === 0; return base;
}
const faltantes = (deps, disponibles) => { const d = disponibles instanceof Set ? disponibles : new Set(disponibles); return [...new Set(deps.filter((x) => x.nombre && !d.has(x.nombre)).map((x) => x.nombre))]; };
function construirGLB(json, bin) {
  const rel = (u8, b) => { const n = (4 - (u8.length % 4)) % 4, o = new Uint8Array(u8.length + n); o.set(u8); o.fill(b, u8.length); return o; };
  const j = rel(new TextEncoder().encode(JSON.stringify(json)), 0x20), b = bin ? rel(bin, 0) : null, total = 12 + 8 + j.length + (b ? 8 + b.length : 0), out = new Uint8Array(total), v = new DataView(out.buffer);
  v.setUint32(0, MAGIC, true); v.setUint32(4, 2, true); v.setUint32(8, total, true); v.setUint32(12, j.length, true); v.setUint32(16, TIPO_JSON, true); out.set(j, 20);
  if (b) { const o = 20 + j.length; v.setUint32(o, b.length, true); v.setUint32(o + 4, TIPO_BIN, true); out.set(b, o + 8); } return out;
}
async function sha256Hex(datos) { const h = await globalThis.crypto.subtle.digest("SHA-256", bytesDe(datos)); return [...new Uint8Array(h)].map((x) => x.toString(16).padStart(2, "0")).join(""); }
return { LIMITE_BYTES, NO_SOPORTADAS, nombreDeUri, nombreSeguro, inspeccionar, faltantes, construirGLB, sha256Hex };
});
