// SceneCore: modelo de datos de la escena (versión 2). No depende de three.js salvo `geometria(THREE, forma)`.
// Lo usan el editor 3D y el runtime del juego: así ambos construyen la escena con el mismo código.
(function (raiz, fabrica) { if (typeof module === "object" && module.exports) module.exports = fabrica(); else raiz.SceneCore = fabrica(); })(typeof self !== "undefined" ? self : this, function () {
"use strict";
const VERSION = 5;   // v5: configuración de físicas 2D/3D.
const NOMBRES = { box: "Cubo", sphere: "Esfera", cylinder: "Cilindro", cone: "Cono", pyramid: "Pirámide", prism: "Prisma", torus: "Toroide", knot: "Nudo", octa: "Octaedro", dodeca: "Dodecaedro", icosa: "Icosaedro", plane: "Plano" };
const FORMAS = Object.keys(NOMBRES);
// Ranuras de textura: nombre en la escena → propiedad de MeshStandardMaterial. Convenciones de canal de three.js: rugosidad = G, metalicidad = B, AO = R.
const SLOTS = { color: "map", normal: "normalMap", rugosidad: "roughnessMap", metal: "metalnessMap", ao: "aoMap" };
const NOMBRE_SLOT = { color: "Color", normal: "Normal", rugosidad: "Rugosidad", metal: "Metalicidad", ao: "Oclusión ambiental" };
const FORMATOS_IMG = ["image/png", "image/jpeg", "image/webp"];
const AJUSTES = { fondo: "#1a2233", luz: 1, sombras: true, cuadricula: true };
const esNum = (v) => typeof v === "number" && isFinite(v);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const vec = (a, d) => (Array.isArray(a) && a.length === 3 && a.every(esNum) ? a.slice() : d.slice());
const hex = (c, d) => (typeof c === "string" && /^#[0-9a-f]{6}$/i.test(c) ? c : d);
let contador = 0;
const nuevoId = () => "o" + Date.now().toString(36) + (++contador).toString(36) + Math.floor(Math.random() * 46656).toString(36);

function geometria(T, f) {
  switch (f) {
    case "box": return new T.BoxGeometry(1, 1, 1); case "sphere": return new T.SphereGeometry(.6, 32, 20);
    case "cylinder": return new T.CylinderGeometry(.5, .5, 1, 32); case "cone": return new T.ConeGeometry(.6, 1.2, 32);
    case "pyramid": return new T.ConeGeometry(.8, 1.2, 4).rotateY(Math.PI / 4); case "prism": return new T.CylinderGeometry(.6, .6, 1, 6);
    case "torus": return new T.TorusGeometry(.5, .2, 16, 40); case "knot": return new T.TorusKnotGeometry(.45, .15, 80, 12);
    case "octa": return new T.OctahedronGeometry(.7); case "dodeca": return new T.DodecahedronGeometry(.65);
    case "icosa": return new T.IcosahedronGeometry(.65); case "plane": return new T.PlaneGeometry(1.5, 1.5);
  }
  throw new Error("Forma desconocida: " + f);
}

function nombreUnico(objs, base, ignorar) {
  const usados = new Set(objs.filter((o) => o.id !== ignorar).map((o) => o.n)); base = String(base || "Objeto").slice(0, 60);
  if (!usados.has(base)) return base;
  let i = 2; while (usados.has(base + " " + i)) i++; return base + " " + i;
}
function normalizar(d, avisos) {
  d = d && typeof d === "object" ? d : {}; const grupo = d.tipo === "grupo", modelo = d.tipo === "modelo"; let t = d.t;
  if (!grupo && !modelo && !FORMAS.includes(t)) { avisos.push("«" + (d.n || "?") + "»: forma desconocida «" + t + "»; se usó un cubo"); t = "box"; }
  const o = { id: typeof d.id === "string" && d.id ? d.id : null, parent: typeof d.parent === "string" && d.parent ? d.parent : null, tipo: grupo ? "grupo" : modelo ? "modelo" : "malla",
    n: String(d.n != null && d.n !== "" ? d.n : grupo ? "Grupo" : modelo ? "Modelo" : NOMBRES[t]).slice(0, 60), p: vec(d.p, [0, 0, 0]), r: vec(d.r, [0, 0, 0]), s: vec(d.s, [1, 1, 1]), v: d.v !== false, b: !!d.b };
  if (modelo) { o.a = typeof d.a === "string" ? d.a.slice(0, 120) : ""; if (!o.a) avisos.push("«" + o.n + "»: el modelo no indica su archivo"); }
  if (!grupo && !modelo) Object.assign(o, { t, c: hex(d.c, "#4f46e5"), w: !!d.w, m: clamp(esNum(d.m) ? d.m : .1, 0, 1), ro: clamp(esNum(d.ro) ? d.ro : .5, 0, 1), o: clamp(esNum(d.o) ? d.o : 1, .05, 1), e: hex(d.e, "#000000"), ei: clamp(esNum(d.ei) ? d.ei : 1, 0, 5), mat: typeof d.mat === "string" && d.mat ? d.mat : null });
  o.fisica = normalizarFisicaBody(d.fisica);
  return o;
}
function normalizarFisicaBody(f) {
  if (!f || typeof f !== "object" || !["static", "kinematic", "dynamic"].includes(f.tipo)) return null;
  return { tipo: f.tipo, forma: f.forma === "sphere" ? "sphere" : "box", masa: clamp(esNum(f.masa) ? f.masa : 1, .05, 1000), friccion: clamp(esNum(f.friccion) ? f.friccion : .6, 0, 2), restitucion: clamp(esNum(f.restitucion) ? f.restitucion : .1, 0, 1), sensor: !!f.sensor };
}
const par = (a, d, lo, hi) => (Array.isArray(a) && a.length === 2 && a.every(esNum) ? a.map((x) => clamp(x, lo, hi)) : d.slice());
function normalizarMapa(m) { if (!m || typeof m !== "object" || typeof m.a !== "string" || !m.a) return null; return { a: m.a.slice(0, 120), r: par(m.r, [1, 1], .01, 100), d: par(m.d, [0, 0], -100, 100), g: clamp(esNum(m.g) ? m.g : 0, -360, 360) }; }
function normalizarMaterial(d, avisos) {
  d = d && typeof d === "object" ? d : {}; const mapas = {}, src = d.mapas && typeof d.mapas === "object" ? d.mapas : {}, nombre = String(d.n != null && d.n !== "" ? d.n : "Material").slice(0, 60);
  Object.keys(SLOTS).forEach((k) => { if (src[k] === undefined || src[k] === null) return; const n = normalizarMapa(src[k]); if (n) mapas[k] = n; else avisos.push("Material «" + nombre + "»: el mapa «" + k + "» no es válido y se quitó"); });
  return { id: typeof d.id === "string" && d.id ? d.id : null, n: nombre, c: hex(d.c, "#4f46e5"), w: !!d.w, m: clamp(esNum(d.m) ? d.m : .1, 0, 1), ro: clamp(esNum(d.ro) ? d.ro : .5, 0, 1), o: clamp(esNum(d.o) ? d.o : 1, .05, 1), e: hex(d.e, "#000000"), ei: clamp(esNum(d.ei) ? d.ei : 1, 0, 5), mapas };
}
function profundidad(mapa, o) { let n = 0, x = o; while (x && x.parent && mapa.has(x.parent) && n < 1000) { x = mapa.get(x.parent); n++; } return n; }
const ordenar = (objs) => { const m = new Map(objs.map((o) => [o.id, o])); return objs.map((o, i) => [profundidad(m, o), i, o]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map((x) => x[2]); };

// Acepta escenas v1 ({objetos sin id}) y v2. Nunca lanza: repara y devuelve avisos.
function migrar(esc) {
  const avisos = [], origen = esc && typeof esc === "object" ? esc : {};
  const lista = Array.isArray(origen.objetos) ? origen.objetos : (Array.isArray(esc) ? esc : []);
  const objs = lista.map((d) => normalizar(d, avisos)), vistos = new Set();
  // Las escenas v1 no tienen IDs: se asignan de forma determinista (v1-0, v1-1…) para que cargarlas dos veces dé el mismo resultado.
  objs.forEach((o, i) => { if (!o.id) { const c = "v1-" + i; o.id = vistos.has(c) ? nuevoId() : c; } else if (vistos.has(o.id)) { avisos.push("ID repetido en «" + o.n + "»; se generó uno nuevo"); o.id = nuevoId(); } vistos.add(o.id); });
  const mapa = new Map(objs.map((o) => [o.id, o]));
  objs.forEach((o) => { if (o.parent && (o.parent === o.id || !mapa.has(o.parent) || mapa.get(o.parent).tipo !== "grupo")) { avisos.push("«" + o.n + "»: padre no válido; pasó a la raíz"); o.parent = null; } });
  objs.forEach((o) => { const vis = new Set([o.id]); let x = o; while (x.parent) { if (vis.has(x.parent)) { avisos.push("«" + o.n + "»: había un ciclo de padres; pasó a la raíz"); o.parent = null; break; } vis.add(x.parent); x = mapa.get(x.parent); } });
  const ord = ordenar(objs), res = [];
  ord.forEach((o) => { const n = nombreUnico(res, o.n); if (n !== o.n) { avisos.push("Nombre repetido «" + o.n + "» → «" + n + "»"); o.n = n; } res.push(o); });
  const mats = (Array.isArray(origen.materiales) ? origen.materiales : []).map((d) => normalizarMaterial(d, avisos)), idsMat = new Set();
  mats.forEach((m, i) => { if (!m.id || idsMat.has(m.id)) { if (m.id) avisos.push("ID de material repetido en «" + m.n + "»; se generó uno nuevo"); m.id = nuevoId(); } idsMat.add(m.id); const n = nombreUnico(mats.slice(0, i), m.n); if (n !== m.n) { avisos.push("Nombre de material repetido «" + m.n + "» → «" + n + "»"); m.n = n; } });
  res.forEach((o) => { if (o.tipo === "malla" && o.mat && !idsMat.has(o.mat)) { avisos.push("«" + o.n + "»: usa un material que no existe; se usó su color propio"); o.mat = null; } });
  const a = origen.escena && typeof origen.escena === "object" ? origen.escena : {};
  const f = a.fisica && typeof a.fisica === "object" ? a.fisica : {};
  const gravedad = Array.isArray(f.gravedad) && f.gravedad.length === 3 && f.gravedad.every(esNum) ? f.gravedad.map((x) => clamp(x, -50, 50)) : [0, -9.81, 0];
  const escena = { fondo: hex(a.fondo, AJUSTES.fondo), luz: clamp(esNum(a.luz) ? a.luz : 1, .2, 2), sombras: a.sombras !== false, cuadricula: a.cuadricula !== false, fisica: { activa: !!f.activa, gravedad } };
  return { escena: { version: VERSION, objetos: res, materiales: mats, escena }, avisos, migrada: origen.version !== VERSION || avisos.length > 0 };
}
function validar(esc) {
  const e = []; if (!esc || esc.version !== VERSION || !Array.isArray(esc.objetos)) return { ok: false, errores: ["No es una escena v2"] };
  const ids = new Set(), mapa = new Map(esc.objetos.map((o) => [o.id, o]));
  esc.objetos.forEach((o) => {
    if (!o.id) e.push("Objeto sin id"); else if (ids.has(o.id)) e.push("ID repetido: " + o.id); ids.add(o.id);
    if (o.parent && !mapa.has(o.parent)) e.push("Padre inexistente en «" + o.n + "»");
    if (o.tipo === "modelo" && !o.a) e.push("Modelo sin archivo: «" + o.n + "»");
    if (o.tipo === "malla" && !FORMAS.includes(o.t)) e.push("Forma desconocida en «" + o.n + "»");
  });
  const mats = Array.isArray(esc.materiales) ? esc.materiales : [], idsM = new Set();
  mats.forEach((m) => { if (!m.id || idsM.has(m.id)) e.push("Material con ID ausente o repetido: " + m.n); idsM.add(m.id); Object.keys(m.mapas || {}).forEach((k) => { if (!SLOTS[k]) e.push("Ranura de textura desconocida «" + k + "» en «" + m.n + "»"); }); });
  esc.objetos.forEach((o) => { if (o.tipo === "malla" && o.mat && !idsM.has(o.mat)) e.push("«" + o.n + "» usa un material inexistente"); });
  esc.objetos.forEach((o) => { const vis = new Set([o.id]); let x = o; while (x && x.parent && mapa.has(x.parent)) { if (vis.has(x.parent)) { e.push("Ciclo en «" + o.n + "»"); break; } vis.add(x.parent); x = mapa.get(x.parent); } });
  return { ok: !e.length, errores: e };
}
const hijos = (objs, id) => objs.filter((o) => o.parent === id);
function descendientes(objs, id) { const r = [], pila = [id]; while (pila.length) { const k = pila.pop(); hijos(objs, k).forEach((h) => { r.push(h.id); pila.push(h.id); }); } return r; }
function puedeReparentar(objs, id, padre) {
  if (padre === null || padre === undefined) return true; const p = objs.find((o) => o.id === padre);
  return !!p && p.tipo === "grupo" && padre !== id && !descendientes(objs, id).includes(padre);
}
// Copia un objeto y todo su subárbol con IDs nuevos y nombres únicos.
function duplicarSubarbol(objs, id, desplazar) {
  const ids = [id, ...descendientes(objs, id)], copia = new Map(), nuevos = [], acumulado = objs.slice();
  ids.forEach((k) => { const o = objs.find((x) => x.id === k); const c = JSON.parse(JSON.stringify(o)); copia.set(k, c.id = nuevoId());
    c.n = nombreUnico(acumulado, o.n + " copia"); if (k === id && desplazar) { c.p[0] += .6; c.p[2] += .6; } nuevos.push(c); acumulado.push(c); });
  nuevos.forEach((c) => { if (c.parent && copia.has(c.parent)) c.parent = copia.get(c.parent); });
  return nuevos;
}
function construirMaterial(T, d) { return new T.MeshStandardMaterial({ color: d.c, wireframe: d.w, metalness: d.m, roughness: d.ro, opacity: d.o, transparent: d.o < 1, side: T.DoubleSide, emissive: d.e || "#000000", emissiveIntensity: esNum(d.ei) ? d.ei : 1 }); }
const claveMapa = (s) => JSON.stringify([s.a, s.r, s.d, s.g]);
function aplicarParametros(T, tex, s) { tex.wrapS = tex.wrapT = T.RepeatWrapping; tex.repeat.set(s.r[0], s.r[1]); tex.offset.set(s.d[0], s.d[1]); tex.center.set(.5, .5); tex.rotation = s.g * Math.PI / 180; return tex; }
// Devuelve la textura al instante y le pone la imagen cuando termina de decodificarse (así se puede compartir antes de que cargue).
function crearTextura(T, s, url, alError, alCargar) {
  const tex = new T.Texture(); aplicarParametros(T, tex, s); const img = new Image();
  img.onload = () => { tex.image = img; tex.needsUpdate = true; alCargar && alCargar(img); }; img.onerror = () => { tex.userData.error = true; alError && alError(); }; img.src = url; return tex;
}
const prepararAO = (geo) => { if (geo && geo.attributes && geo.attributes.uv && !geo.attributes.uv2) geo.setAttribute("uv2", geo.attributes.uv); };   // three r128 exige uv2 para aoMap
const usosDeRecurso = (esc, nombre) => [...((esc && esc.materiales) || []).flatMap((m) => Object.keys(m.mapas || {}).filter((k) => m.mapas[k] && m.mapas[k].a === nombre).map((k) => ({ id: m.id, material: m.n, ranura: k }))), ...((esc && esc.objetos) || []).filter((o) => o.tipo === "modelo" && o.a === nombre).map((o) => ({ id: o.id, material: o.n, ranura: "modelo" }))];
function renombrarRecurso(esc, viejo, nuevo) { let n = 0; ((esc && esc.objetos) || []).forEach((o) => { if (o.tipo === "modelo" && o.a === viejo) { o.a = nuevo; n++; } }); ((esc && esc.materiales) || []).forEach((m) => Object.keys(m.mapas || {}).forEach((k) => { if (m.mapas[k] && m.mapas[k].a === viejo) { m.mapas[k].a = nuevo; n++; } })); return n; }
// Caché con conteo de uso: una textura compartida solo se libera cuando ya no la usa nadie.
class RefCache {
  constructor(destruir) { this.m = new Map(); this.destruir = destruir; }
  obtener(clave, fabrica) { let e = this.m.get(clave); if (!e) { e = { v: fabrica(), n: 0 }; this.m.set(clave, e); } e.n++; return e.v; }
  soltar(clave) { const e = this.m.get(clave); if (!e) return false; if (--e.n <= 0) { this.m.delete(clave); this.destruir(e.v); } return true; }
  usos(clave) { const e = this.m.get(clave); return e ? e.n : 0; } get tamano() { return this.m.size; }
  vaciar() { for (const e of this.m.values()) this.destruir(e.v); this.m.clear(); }
}
const norm = (s) => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const buscar = (objs, texto) => { const q = norm(texto).trim(); return q ? objs.filter((o) => norm(o.n).includes(q)).map((o) => o.id) : objs.map((o) => o.id); };
return { VERSION, FORMAS, NOMBRES, AJUSTES, SLOTS, NOMBRE_SLOT, FORMATOS_IMG, nuevoId, geometria, normalizarFisicaBody, normalizarMapa, construirMaterial, claveMapa, aplicarParametros, crearTextura, prepararAO, usosDeRecurso, renombrarRecurso, RefCache, migrar, validar, ordenar, hijos, descendientes, puedeReparentar, nombreUnico, duplicarSubarbol, buscar };
});
