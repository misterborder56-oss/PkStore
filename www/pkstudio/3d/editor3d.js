// Editor 3D de Pk Studio. La escena (SceneCore v2) se guarda dentro del proyecto y el juego la carga al ejecutarse.
(() => {
"use strict";
const SC = window.SceneCore;
const h = (t, p = {}, ...k) => { const e = document.createElement(t); for (const x in p) x === "on" ? Object.entries(p.on).forEach(([a, f]) => e.addEventListener(a, f)) : /^(aria-|data-|role$)/.test(x) ? e.setAttribute(x, p[x]) : e[x] = p[x]; e.append(...k); return e; };
const PAL = ["#4f46e5", "#e11d48", "#059669", "#d97706", "#0891b2", "#9333ea"];
let pane, insp, listaEl, arbolEl, alCambiar, alAviso, R, S, Cm, orbit, tc, boxH, hemi, sun, ground, grid, vistaEl, ro, onKey;
let sel = null, selIds = [], objs = [], byId = new Map(), cnt = 0, undo = [], redo = [], visible = false, montado = false, snapOn = false, quieto = false, raf = 0, filtro = "";
const plegados = new Set();
let esc = { ...SC.AJUSTES };
let visor = false, cal = "media", prefCal = "auto", alCalidad = null, vistaGrid = null, omitidos = 0;
const LIMITE_VISOR = 1000;   // tope de objetos en el visor móvil (se avisa, no se recorta en silencio)
const CAL = { baja: { pr: 1, sombras: false, aa: false }, media: { pr: 1.5, sombras: true, aa: true }, alta: { pr: 2, sombras: true, aa: true } };
const VP = window.Vista3D;
// ---------- Materiales y texturas (biblioteca de la escena) ----------
let assets = null, matDefs = new Map(), matInst = new Map(), texClave = new Map(), imgPorAsset = new Map(), urlsVista = [];
const cacheTex = new SC.RefCache((tx) => tx.dispose());
let descargar = null; const clipsModelo = new Map();
function vaciarModelo(m) { m.userData.turno = (m.userData.turno || 0) + 1; m.children.slice().forEach((hj) => { m.remove(hj); Modelos3D.liberar(hj); }); clipsModelo.delete(m.userData.id); }
function cargarModelo(m) {
  vaciarModelo(m); const turno = m.userData.turno; m.userData.estado = "cargando"; const asset = assets && assets.hallar(m.userData.a);
  const fallo = (txt) => { if (m.userData.turno !== turno) return; m.userData.estado = "error"; const ph = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xff5577, wireframe: true })); ph.userData.provisional = true; m.add(ph); aviso("Modelo «" + m.name + "»: " + txt); if (sel === m) sync(); };
  if (!asset) return fallo("falta el recurso «" + m.userData.a + "». Impórtalo con el mismo nombre.");
  Modelos3D.cargar(asset, assets).then((r) => {
    if (m.userData.turno !== turno || byId.get(m.userData.id) !== m) return Modelos3D.liberar(r.grupo);   // se borró o recargó mientras cargaba
    r.grupo.traverse((o) => { o.castShadow = o.receiveShadow = true; }); m.add(r.grupo); m.userData.estado = "ok"; clipsModelo.set(m.userData.id, r.clips); r.info.avisos.forEach((a) => aviso("«" + asset.nombre + "»: " + a)); if (sel === m) sync(); engancharGizmo();
  }, (e) => fallo("no se pudo cargar: " + (e.message || e)));
}
const contarMallas = (m) => { let n = 0; m.traverse((o) => { if (o.geometry && !o.userData.provisional) n++; }); return n; };
function pintarModelos() { if (!C.selModelo) return; const l = assets && assets.modelos ? assets.modelos() : [], v = C.selModelo.value; C.selModelo.replaceChildren(...(l.length ? l.map((n) => h("option", { value: n, textContent: n })) : [h("option", { value: "", textContent: "(importa un .glb)" })])); if (l.includes(v)) C.selModelo.value = v; }
function agregarModelo(nombre) {
  if (visor) return false; if (!nombre) { aviso("Importa primero un .glb o .gltf con «+ Recurso»."); return false; }
  const [d] = SC.migrar({ objetos: [{ tipo: "modelo", a: nombre, n: nombreLibre(nombre.replace(/\.(glb|gltf)$/i, "")) }] }).escena.objetos; d.id = SC.nuevoId(); select(construir([d])); confirmar(); return d.id;
}
function exportarGLB(soloSeleccion) {
  if (visor) return Promise.resolve(false); const raices = soloSeleccion ? VP.raices(selIds, new Map(objs.map((o) => [o.userData.id, o.parent && o.parent.userData.id]))).map((i) => byId.get(i)) : objs.filter((o) => o.parent === S);
  if (!raices.length) { aviso(soloSeleccion ? "Selecciona algún objeto para exportarlo." : "La escena está vacía."); return Promise.resolve(false); }
  const ocultos = [], clips = []; raices.forEach((r) => r.traverse((o) => { if (o.userData.provisional && o.visible) { o.visible = false; ocultos.push(o); } if (clipsModelo.has(o.userData.id) && byId.get(o.userData.id) === o) clips.push(...clipsModelo.get(o.userData.id)); }));
  return Modelos3D.exportar(raices, clips).then((blob) => { descargar && descargar(blob, soloSeleccion ? "seleccion.glb" : "escena.glb"); return true; }, (e) => { aviso("No se pudo exportar: " + (e.message || e)); return false; }).finally(() => ocultos.forEach((o) => (o.visible = true)));
}
const aviso = (m) => alAviso && alAviso(Array.isArray(m) ? m : [m]);
function nuevaTextura(spec, asset) {
  const conocida = imgPorAsset.get(spec.a);   // misma imagen ya decodificada: se reutiliza sin volver a decodificar
  if (conocida) { const tx = new THREE.Texture(conocida); SC.aplicarParametros(THREE, tx, spec); tx.needsUpdate = true; return tx; }
  const url = URL.createObjectURL(asset.blob);
  return SC.crearTextura(THREE, spec, url, () => { URL.revokeObjectURL(url); aviso("No se pudo decodificar «" + spec.a + "»: el archivo no es una imagen válida."); },
    (img) => { URL.revokeObjectURL(url); imgPorAsset.set(spec.a, img); if (img.naturalWidth > 4096 || img.naturalHeight > 4096) aviso("«" + spec.a + "» mide " + img.naturalWidth + "×" + img.naturalHeight + ": puede no verse en móviles."); });
}
function quitarTextura(id, slot) { const k = texClave.get(id + ":" + slot); if (k) { cacheTex.soltar(k); texClave.delete(id + ":" + slot); } const mt = matInst.get(id); if (mt) { mt[SC.SLOTS[slot]] = null; mt.needsUpdate = true; } }
function aplicarMapa(id, slot, spec) {
  const def = matDefs.get(id), mt = matInst.get(id); if (!def || !mt) return false;
  quitarTextura(id, slot); def.mapas[slot] = spec;   // la referencia se conserva aunque el recurso falte o esté dañado
  const asset = assets && assets.hallar(spec.a);
  if (!asset) { aviso("Falta el recurso «" + spec.a + "» (material «" + def.n + "», mapa " + SC.NOMBRE_SLOT[slot].toLowerCase() + "). Impórtalo con el mismo nombre para recuperarlo."); return false; }
  if (!SC.FORMATOS_IMG.includes(asset.tipo)) { aviso("«" + spec.a + "» es " + asset.tipo + ": solo se admiten PNG, JPEG y WebP."); return false; }
  const clave = SC.claveMapa(spec); texClave.set(id + ":" + slot, clave);
  mt[SC.SLOTS[slot]] = cacheTex.obtener(clave, () => nuevaTextura(spec, asset)); mt.needsUpdate = true;
  if (slot === "ao") objs.forEach((o) => { if (o.material === mt) SC.prepararAO(o.geometry); });
  return true;
}
function construirBiblioteca(defs) {
  (defs || []).forEach((d) => { matInst.set(d.id, SC.construirMaterial(THREE, d)); matDefs.set(d.id, { id: d.id, n: d.n, mapas: {} }); });
  (defs || []).forEach((d) => Object.keys(d.mapas || {}).forEach((k) => aplicarMapa(d.id, k, d.mapas[k])));
}
function liberarMateriales() { texClave.forEach((k) => cacheTex.soltar(k)); texClave.clear(); cacheTex.vaciar(); matInst.forEach((mt) => mt.dispose()); matInst.clear(); matDefs.clear(); }
const defDeMaterial = (m) => ({ c: "#" + m.color.getHexString(), w: m.wireframe, m: m.metalness, ro: m.roughness, o: m.opacity, e: "#" + m.emissive.getHexString(), ei: m.emissiveIntensity });
const serMateriales = () => [...matDefs.values()].map((d) => ({ id: d.id, n: d.n, ...defDeMaterial(matInst.get(d.id)), mapas: JSON.parse(JSON.stringify(d.mapas)) }));
const usosMat = (id) => objs.filter((o) => o.userData.mat === id);
const nombreMat = (base, ignorar) => SC.nombreUnico([...matDefs.values()].map((d) => ({ id: d.id, n: d.n })), base, ignorar);
function promover() {   // el material propio del objeto pasa a la biblioteca (misma instancia: sin copia ni recarga)
  if (visor || !sel || !sel.material) return null; if (sel.userData.mat) return sel.userData.mat;
  const id = SC.nuevoId(); matInst.set(id, sel.material); matDefs.set(id, { id, n: nombreMat("Material de " + sel.name), mapas: {} }); sel.userData.mat = id; return id;
}
function asignarMaterial(id) {
  if (visor || !sel || sel.userData.tipo !== "malla") return false; const antes = sel.userData.mat, vieja = sel.material;
  if (!id) { if (!antes) return true; sel.material = SC.construirMaterial(THREE, defDeMaterial(vieja)); sel.userData.mat = null; }
  else { const nuevo = matInst.get(id); if (!nuevo || id === antes) return false; sel.material = nuevo; sel.userData.mat = id; if (nuevo.aoMap) SC.prepararAO(sel.geometry); if (!antes) vieja.dispose(); }
  confirmar(); sync(); return true;
}
function duplicarMaterial() {
  const id = sel && sel.userData.mat; if (visor || !id) return false; const d = serMateriales().find((x) => x.id === id), nid = SC.nuevoId();
  matInst.set(nid, SC.construirMaterial(THREE, d)); matDefs.set(nid, { id: nid, n: nombreMat(d.n + " copia"), mapas: {} }); Object.keys(d.mapas).forEach((k) => aplicarMapa(nid, k, d.mapas[k])); return asignarMaterial(nid);
}
function eliminarMaterial() {
  const id = sel && sel.userData.mat; if (visor || !id || usosMat(id).length > 1) return false;
  asignarMaterial(null); const mt = matInst.get(id); Object.keys(SC.SLOTS).forEach((k) => quitarTextura(id, k)); mt.dispose(); matInst.delete(id); matDefs.delete(id); confirmar(); sync(); return true;
}
function cambiarMapa(slot, nombre) {
  if (visor || !sel || sel.userData.tipo !== "malla") return false; const id = promover();
  if (!nombre) { quitarTextura(id, slot); delete matDefs.get(id).mapas[slot]; } else aplicarMapa(id, slot, SC.normalizarMapa({ a: nombre }));
  confirmar(); sync(); return true;
}
function parametrosMapa(slot, cambios) {
  const id = sel && sel.userData.mat, def = id && matDefs.get(id); if (visor || !def || !def.mapas[slot]) return false;
  aplicarMapa(id, slot, SC.normalizarMapa({ ...def.mapas[slot], ...cambios })); confirmar(); sync(); return true;
}
function refrescarRecursos() { imgPorAsset.clear(); objs.filter((o) => o.userData.tipo === "modelo").forEach(cargarModelo); pintarModelos(); [...matDefs.values()].forEach((d) => Object.keys(d.mapas).forEach((k) => aplicarMapa(d.id, k, d.mapas[k]))); if (sel) sync(); }
function renombrarRecurso(viejo, nuevo) { let n = 0; objs.filter((o) => o.userData.tipo === "modelo" && o.userData.a === viejo).forEach((o) => { o.userData.a = nuevo; cargarModelo(o); n++; }); pintarModelos(); matDefs.forEach((d) => Object.keys(d.mapas).forEach((k) => { if (d.mapas[k].a === viejo) { aplicarMapa(d.id, k, { ...d.mapas[k], a: nuevo }); n++; } })); if (n) { confirmar(); if (sel) sync(); } return n; }
function pintarMapas() {
  urlsVista.forEach((u) => URL.revokeObjectURL(u)); urlsVista = []; C.mapas.replaceChildren(); if (!sel || sel.userData.tipo !== "malla") return;
  const id = sel.userData.mat, def = id ? matDefs.get(id) : null, lista = assets ? assets.lista() : [];
  if (!lista.length && !def) C.mapas.append(h("small", { textContent: "Importa imágenes PNG, JPEG o WebP con «+ Recurso» para usarlas como texturas." }));
  Object.keys(SC.SLOTS).forEach((slot) => {
    const spec = def && def.mapas[slot], etq = "Mapa " + SC.NOMBRE_SLOT[slot].toLowerCase();
    const s2 = h("select", { "aria-label": etq, className: "txt", on: { change: () => cambiarMapa(slot, s2.value) } }, h("option", { value: "", textContent: "(ninguno)" }), ...lista.map((a) => h("option", { value: a.nombre, textContent: a.nombre })),
      ...(spec && !lista.some((a) => a.nombre === spec.a) ? [h("option", { value: spec.a, textContent: spec.a + " (no disponible)" })] : [])); s2.value = spec ? spec.a : "";
    const fila = h("div", { className: "mapa" }, h("label", { className: "fila" }, h("span", { textContent: SC.NOMBRE_SLOT[slot] }), s2));
    if (spec) {
      const asset = assets && assets.hallar(spec.a);
      if (asset && asset.blob) { const u = URL.createObjectURL(asset.blob); urlsVista.push(u); fila.append(h("img", { src: u, alt: "Vista previa de " + spec.a, className: "mini" })); }
      else fila.append(h("small", { className: "falta", textContent: "El recurso «" + spec.a + "» no está en el proyecto. La referencia se conserva." }));
      const num = (txt, v, cambio) => h("input", { type: "number", step: .1, value: v, className: "num", title: txt, "aria-label": etq + ": " + txt, on: { change: (e) => { const x = parseFloat(e.target.value); if (isFinite(x)) cambio(x); else e.target.value = v; } } });
      fila.append(h("small", { textContent: "Repetir X·Y · Desplazar X·Y · Girar °" }), h("div", { className: "mapaPar" }, num("repetir X", spec.r[0], (x) => parametrosMapa(slot, { r: [x, spec.r[1]] })), num("repetir Y", spec.r[1], (y) => parametrosMapa(slot, { r: [spec.r[0], y] })),
        num("desplazar X", spec.d[0], (x) => parametrosMapa(slot, { d: [x, spec.d[1]] })), num("desplazar Y", spec.d[1], (y) => parametrosMapa(slot, { d: [spec.d[0], y] })), num("girar en grados", spec.g, (g) => parametrosMapa(slot, { g }))));
    }
    C.mapas.append(fila);
  });
}
function poblarMaterial(m) {
  const id = m.userData.mat, def = id ? matDefs.get(id) : null, n = id ? usosMat(id).length : 0;
  C.matSel.replaceChildren(h("option", { value: "", textContent: "(propio del objeto)" }), ...[...matDefs.values()].map((d) => h("option", { value: d.id, textContent: d.n + " (" + usosMat(d.id).length + ")" }))); C.matSel.value = id || "";
  C.matNombre.value = def ? def.n : ""; C.matNombre.disabled = !def; C.bGuardarMat.disabled = !!id; C.bDupMat.disabled = !id; C.bDelMat.disabled = !id || n > 1;
  C.bDelMat.title = id && n > 1 ? "En uso por " + n + " objetos: asígnales otro material primero" : ""; C.matInfo.textContent = id ? (n > 1 ? "Compartido por " + n + " objetos: los cambios afectan a todos." : "Material de la biblioteca (un objeto).") : "Material propio: sin biblioteca ni texturas hasta que lo guardes.";
  C.emis.value = "#" + m.material.emissive.getHexString(); sl.emi.set(m.material.emissiveIntensity); pintarMapas();
}
let camP, camO, ortho = false, pivote = "objeto", pivoteObj = null, arrastrando = null, ejesH = null, widget = null, io = null, enPantalla = true, onVis = null, ortoAlto = 10, claveWidget = "";
let snap = { on: false, pos: .5, rot: 15, esc: .1 }, espacioLocal = false, mostrarEjes = false;
function cargarPrefs() { try { const p = JSON.parse(localStorage.getItem("pkStudioE3") || "{}"); if (p.snap) ["pos", "rot", "esc"].forEach((k) => { if (isFinite(p.snap[k]) && p.snap[k] >= 0) snap[k] = +p.snap[k]; }); snap.on = !!(p.snap && p.snap.on); if (p.pivote === "centro") pivote = "centro"; espacioLocal = !!p.local; mostrarEjes = !!p.ejes; } catch (_) { /* preferencias dañadas: se usan las de fábrica */ } }
function guardarPrefs() { try { localStorage.setItem("pkStudioE3", JSON.stringify({ snap, pivote, local: espacioLocal, ejes: mostrarEjes })); } catch (_) { /* sin almacenamiento */ } }
function aplicarSnap() { tc.setTranslationSnap(snap.on && snap.pos > 0 ? snap.pos : null); tc.setRotationSnap(snap.on && snap.rot > 0 ? snap.rot * Math.PI / 180 : null); tc.setScaleSnap(snap.on && snap.esc > 0 ? snap.esc : null); }
const cajaDe = (m) => { const b = new THREE.Box3().setFromObject(m); return { min: [b.min.x, b.min.y, b.min.z], max: [b.max.x, b.max.y, b.max.z] }; };
function transformables() { const padres = new Map(objs.map((o) => [o.userData.id, (o.parent && o.parent.userData.id) || null])); return VP.raices(selIds, padres).map((i) => byId.get(i)).filter((m) => m && m.visible && !m.userData.bloqueado); }
function engancharGizmo() {   // un objeto con pivote «objeto» → gizmo directo; varios o pivote «centro» → gizmo sobre un pivote vacío
  if (!tc) return; tc.detach(); boxH.visible = false; const ms = transformables(); if (!ms.length) return;
  if (ms.length === 1 && pivote === "objeto") { tc.attach(ms[0]); boxH.visible = true; boxH.setFromObject(ms[0]); return; }
  S.updateMatrixWorld(true); const w = new THREE.Vector3();
  const c = pivote === "centro" ? VP.centroCajas(ms.map(cajaDe)).centro : ((ms.includes(sel) ? sel : ms[ms.length - 1]).getWorldPosition(w), w.toArray());
  pivoteObj.position.set(c[0], c[1], c[2]); pivoteObj.rotation.set(0, 0, 0); pivoteObj.scale.set(1, 1, 1); pivoteObj.updateMatrixWorld(true); tc.attach(pivoteObj);
}
function aplicarDeltas(ms, eje, d) { const w = new THREE.Vector3(); ms.forEach((m, i) => { if (!d[i]) return; m.getWorldPosition(w); w[eje] += d[i]; (m.parent || S).worldToLocal(w); m.position.copy(w); }); S.updateMatrixWorld(true); confirmar(); }
function alinearSel(eje, modo) { const ms = transformables(); if (ms.length < 2) return false; S.updateMatrixWorld(true); aplicarDeltas(ms, eje, VP.alinear(ms.map(cajaDe), eje, modo)); return true; }
function distribuirSel(eje) { const ms = transformables(); if (ms.length < 3) return false; S.updateMatrixWorld(true); aplicarDeltas(ms, eje, VP.distribuir(ms.map(cajaDe), eje)); return true; }
function distActual() { return Math.max(1, Math.hypot(Cm.position.x - orbit.target.x, Cm.position.y - orbit.target.y, Cm.position.z - orbit.target.z)); }
function ponerCamara(centro, dir, dist, radio) {
  orbit.target.set(centro[0], centro[1], centro[2]); Cm.position.set(centro[0] + dir[0] * dist, centro[1] + dir[1] * dist, centro[2] + dir[2] * dist);
  if (ortho && radio) { ortoAlto = radio * 2.3; camO.zoom = 1; redim(); } orbit.update();
}
function irAVista(nombre) { ponerCamara([orbit.target.x, orbit.target.y, orbit.target.z], VP.direccion(nombre), distActual()); }
function enfocar(soloSel) {
  const ms = soloSel ? seleccionados().filter((m) => m.visible) : objs.filter((o) => o.visible && o.userData.tipo !== "grupo"); S.updateMatrixWorld(true);
  const e = VP.esfera(ms.map(cajaDe)); if (!e) return false; let dx = Cm.position.x - orbit.target.x, dy = Cm.position.y - orbit.target.y, dz = Cm.position.z - orbit.target.z; const l = Math.hypot(dx, dy, dz) || 1;
  ponerCamara(e.centro, [dx / l, dy / l, dz / l], VP.distanciaParaEsfera(e.radio, camP.fov, camP.aspect || 1), e.radio); return true;
}
function ponerOrtho(o) {
  if (!camO || o === ortho) return; const tg = orbit.target, p = Cm.position, d = distActual(), l = Math.hypot(p.x - tg.x, p.y - tg.y, p.z - tg.z) || 1, u = [(p.x - tg.x) / l, (p.y - tg.y) / l, (p.z - tg.z) / l];
  const tan = Math.tan(camP.fov * Math.PI / 360);
  if (o) { ortoAlto = 2 * d * tan; camO.zoom = 1; camO.position.set(tg.x + u[0] * d, tg.y + u[1] * d, tg.z + u[2] * d); }
  else { const dd = Math.max(1, ortoAlto / camO.zoom / (2 * tan)); camP.position.set(tg.x + u[0] * dd, tg.y + u[1] * dd, tg.z + u[2] * dd); }
  ortho = o; Cm = o ? camO : camP; orbit.object = Cm; tc.camera = Cm; redim(); orbit.update();
  if (C.ortho) { C.ortho.textContent = o ? "Perspectiva" : "Ortográfica"; C.ortho.setAttribute("aria-pressed", String(o)); C.ortho.classList.toggle("on", o); }
}
function teclaVista(e) {
  const c = e.ctrlKey || e.metaKey, mapa = { Numpad1: ["frontal", "trasera"], Numpad3: ["derecha", "izquierda"], Numpad7: ["superior", "inferior"] };
  if (mapa[e.code]) { irAVista(mapa[e.code][c ? 1 : 0]); return true; }
  if (e.code === "Numpad5") { ponerOrtho(!ortho); return true; }
  if (e.code === "NumpadDecimal" || (e.key.toLowerCase() === "f" && !c)) { enfocar(true); return true; }
  if (e.code === "Home") { enfocar(false); return true; }
  return false;
}
function crearWidget() {   // orientación XYZ: se actualiza con la matriz de vista; tocar una letra mira desde ese eje
  const NS = "http://www.w3.org/2000/svg", mk2 = (n) => document.createElementNS(NS, n);
  widget = mk2("svg"); widget.setAttribute("viewBox", "-42 -42 84 84"); widget.setAttribute("class", "e3widget"); widget.setAttribute("role", "group"); widget.setAttribute("aria-label", "Orientación de los ejes XYZ. Toca una letra para mirar desde ese eje.");
  widget.ejes = ["x", "y", "z"].map((n) => { const g = mk2("g"), l = mk2("line"), c = mk2("circle"), tx = mk2("text"); g.setAttribute("class", "e3eje e3eje-" + n); c.setAttribute("r", "9"); tx.textContent = n.toUpperCase(); tx.setAttribute("text-anchor", "middle"); tx.setAttribute("dy", "4");
    g.append(l, c, tx); g.addEventListener("click", () => irAVista({ x: "derecha", y: "superior", z: "frontal" }[n])); widget.append(g); return { g, l, c, tx }; });
  vistaEl.append(widget);
}
function actualizarWidget() {
  if (!widget || !Cm.matrixWorldInverse || !Cm.matrixWorldInverse.elements) return; const pr = VP.proyectarEjes(Cm.matrixWorldInverse.elements), clave = pr.map((a) => a.x.toFixed(2) + a.y.toFixed(2)).join(); if (clave === claveWidget) return; claveWidget = clave;
  pr.forEach((a, k) => { const e = widget.ejes[k], X = a.x * 26, Y = -a.y * 26; e.l.setAttribute("x2", X); e.l.setAttribute("y2", Y); e.c.setAttribute("cx", X); e.c.setAttribute("cy", Y); e.tx.setAttribute("x", X); e.tx.setAttribute("y", Y); e.g.setAttribute("opacity", a.prof > 0 ? "1" : ".5"); });
}
const sl = {}, C = {};

// ---------- construcción / serialización ----------
function mk(d) {
  let m;
  if (d.tipo === "grupo") m = new THREE.Group();
  else if (d.tipo === "modelo") { m = new THREE.Group(); m.userData.a = d.a; }
  else {
    const mat = d.mat && matInst.get(d.mat) ? matInst.get(d.mat) : SC.construirMaterial(THREE, d);
    m = new THREE.Mesh(SC.geometria(THREE, d.t), mat); m.castShadow = m.receiveShadow = true; m.userData.t = d.t; m.userData.mat = d.mat && matInst.has(d.mat) ? d.mat : null; if (mat.aoMap) SC.prepararAO(m.geometry);
  }
  m.userData.id = d.id; m.userData.tipo = d.tipo; m.userData.bloqueado = !!d.b; m.userData.fisica = d.fisica; m.name = d.n;
  m.position.fromArray(d.p); m.rotation.set(d.r[0], d.r[1], d.r[2]); m.scale.fromArray(d.s); m.visible = d.v;
  objs.push(m); byId.set(d.id, m); if (d.tipo === "modelo") cargarModelo(m); return m;
}
function construir(lista) { const nuevos = lista.map(mk); lista.forEach((d, i) => (byId.get(d.parent) || S).add(nuevos[i])); return nuevos; }
const ser = (m) => {
  const d = { id: m.userData.id, parent: (m.parent && m.parent.userData.id) || null, tipo: m.userData.tipo, n: m.name, p: m.position.toArray(), r: [m.rotation.x, m.rotation.y, m.rotation.z], s: m.scale.toArray(), v: m.visible, b: !!m.userData.bloqueado };
  if (d.tipo === "modelo") d.a = m.userData.a;
  if (d.tipo === "malla") Object.assign(d, { t: m.userData.t, ...defDeMaterial(m.material), mat: m.userData.mat || null });
  if (m.userData.fisica) d.fisica = { ...m.userData.fisica };
  return d;
};
const datosActuales = () => ({ version: SC.VERSION, objetos: SC.ordenar(objs.map(ser)), materiales: serMateriales(), escena: esc });
const foto = () => JSON.stringify(datosActuales());
function confirmar() { if (visor) return; engancharGizmo(); const s = foto(); if (s === undo[undo.length - 1]) return; undo.push(s); if (undo.length > 80) undo.shift(); redo = []; pintarLista(); if (alCambiar && !quieto) alCambiar(JSON.parse(s)); }
function liberar(m) { const mods = []; m.traverse((o) => { if (o.userData.tipo === "modelo" && o.userData.id) mods.push(o); }); mods.forEach(vaciarModelo); m.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material && !o.userData.mat) o.material.dispose(); }); }
function limpiar() { select([]); objs.filter((o) => o.parent === S).forEach((o) => { S.remove(o); liberar(o); }); objs = []; byId = new Map(); liberarMateriales(); }
// Reconstruye la escena a partir de datos. Si algo falla, `quieto` siempre se restablece (corrige H1).
function reconstruir(datos, conservar) {
  const r = SC.migrar(datos); quieto = true;
  try { limpiar(); esc = { ...r.escena.escena }; construirBiblioteca(r.escena.materiales); omitidos = visor ? Math.max(0, r.escena.objetos.length - LIMITE_VISOR) : 0; construir(omitidos ? r.escena.objetos.slice(0, LIMITE_VISOR) : r.escena.objetos); aplicarEscena(); if (conservar) select(conservar.map((i) => byId.get(i)).filter(Boolean)); }
  finally { quieto = false; }
  return r;
}
const restaurar = (txt) => { if (visor) return false; const ids = selIds.slice(), r = reconstruir(JSON.parse(txt), ids); pintarLista(); alCambiar && alCambiar(r.escena); };
function aplicarEscena() {
  vistaEl.style.background = esc.fondo; hemi.intensity = .8 * esc.luz; sun.intensity = .9 * esc.luz; const sombras = esc.sombras && CAL[cal].sombras; R.shadowMap.enabled = sombras; sun.castShadow = sombras; ground.visible = sombras; grid.visible = vistaGrid === null ? esc.cuadricula : vistaGrid;
  objs.forEach((o) => o.material && (o.material.needsUpdate = true));
  if (C.fondo) { C.fondo.value = esc.fondo; sl.luz.set(esc.luz); C.sombras.checked = esc.sombras; C.cuadr.checked = esc.cuadricula; }
  if (C.fisEscena) { C.fisEscena.checked = !!(esc.fisica && esc.fisica.activa); C.fisGravedad.value = esc.fisica && esc.fisica.gravedad ? esc.fisica.gravedad[1] : -9.81; }
}

// ---------- selección ----------
const seleccionados = () => selIds.map((i) => byId.get(i)).filter(Boolean);
function select(lista, aditivo) {
  if (visor) { selIds = []; sel = null; return; }
  let ms = (Array.isArray(lista) ? lista : lista ? [lista] : []).filter(Boolean);
  if (aditivo) { const cur = new Set(selIds); ms.forEach((m) => (cur.has(m.userData.id) ? cur.delete(m.userData.id) : cur.add(m.userData.id))); ms = [...cur].map((i) => byId.get(i)); }
  selIds = ms.map((m) => m.userData.id); sel = ms.length ? ms[ms.length - 1] : null;
  const unico = ms.length === 1 ? ms[0] : null;
  engancharGizmo();
  insp.classList.toggle("sel", ms.length === 1); insp.classList.toggle("multi", ms.length > 1); insp.classList.toggle("esgrupo", !!unico && unico.userData.tipo === "grupo"); insp.classList.toggle("esmodelo", !!unico && unico.userData.tipo === "modelo");
  if (C.nmulti) C.nmulti.textContent = ms.length + " objetos seleccionados";
  if (unico) sync(); pintarLista();
}
function sync(ligero) {
  const m = sel; if (!m) return;
  ["x", "y", "z"].forEach((a) => { sl["p" + a].set(m.position[a]); sl["r" + a].set(Math.round(THREE.MathUtils.radToDeg(m.rotation[a]))); sl["s" + a].set(m.scale[a]); });
  if (ligero) return;
  C.nombre.value = m.name; sl.uni.set(m.scale.x); C.infoModelo.textContent = m.userData.tipo === "modelo" ? "Modelo «" + m.userData.a + "» · " + (m.userData.estado === "ok" ? contarMallas(m) + " mallas · " + (clipsModelo.get(m.userData.id) || []).length + " animaciones" : m.userData.estado === "error" ? "no se pudo cargar" : "cargando…") : ""; C.bloq.checked = !!m.userData.bloqueado; llenarPadres(m);
  if (m.material) { const M = m.material; C.color.value = "#" + M.color.getHexString(); sl.metal.set(M.metalness); sl.rug.set(M.roughness); sl.opac.set(M.opacity); C.malla.checked = M.wireframe; poblarMaterial(m); }
  const f = m.userData.fisica; C.fisTipo.value = f ? f.tipo : "none"; C.fisForma.value = f ? f.forma : "box"; C.fisMasa.value = f ? f.masa : 1; C.fisFriccion.value = f ? f.friccion : .6; C.fisRest.value = f ? f.restitucion : .1; C.fisSensor.checked = !!(f && f.sensor);
  [C.fisForma, C.fisMasa, C.fisFriccion, C.fisRest, C.fisSensor].forEach((el) => { el.disabled = !f; });
}
function llenarPadres(m) {
  const datos = objs.map(ser), prohibidos = new Set([m.userData.id, ...SC.descendientes(datos, m.userData.id)]);
  C.padre.replaceChildren(h("option", { value: "", textContent: "(raíz)" }));
  objs.filter((o) => o.userData.tipo === "grupo" && !prohibidos.has(o.userData.id)).forEach((g) => C.padre.append(h("option", { value: g.userData.id, textContent: g.name })));
  C.padre.value = (m.parent && m.parent.userData.id) || "";
}

// ---------- operaciones de escena ----------
function nombreLibre(base, ignorar) { return SC.nombreUnico(objs.map(ser), base, ignorar); }
function agregar(t) {
  if (visor) return false;
  const [d] = SC.migrar({ objetos: [{ t, n: nombreLibre(SC.NOMBRES[t] + " " + (++cnt)), p: [(Math.random() - .5) * 3, t === "plane" ? .01 : .6, (Math.random() - .5) * 3], r: [t === "plane" ? -Math.PI / 2 : 0, 0, 0], c: PAL[cnt % PAL.length] }] }).escena.objetos;
  d.id = SC.nuevoId(); select(construir([d])); confirmar();
}
function duplicar() {
  if (visor) return false;
  const nuevos = []; seleccionados().forEach((m) => { const datos = objs.map(ser); const copia = SC.duplicarSubarbol(datos.concat(nuevos), m.userData.id, true); nuevos.push(...copia); });
  if (!nuevos.length) return; const ms = construir(nuevos); select(ms.filter((m, i) => !nuevos[i].parent || !nuevos.some((n) => n.id === nuevos[i].parent))); confirmar();
}
function eliminar() {
  if (visor) return false;
  const ms = seleccionados().filter((m) => !m.userData.bloqueado); if (!ms.length) return; select([]);
  ms.forEach((m) => { if (!byId.has(m.userData.id)) return; m.traverse((o) => { const i = objs.indexOf(o); if (i >= 0) { objs.splice(i, 1); byId.delete(o.userData.id); } }); m.parent.remove(m); liberar(m); }); confirmar();
}
function agrupar() {
  if (visor) return false;
  const ms = seleccionados().filter((m) => !m.userData.bloqueado); if (!ms.length) return;
  S.updateMatrixWorld(true); const c = new THREE.Vector3(), w = new THREE.Vector3(); ms.forEach((m) => { m.getWorldPosition(w); c.add(w); }); c.multiplyScalar(1 / ms.length);
  const padre = ms[0].parent || S; padre.worldToLocal(c);
  const [d] = SC.migrar({ objetos: [{ tipo: "grupo", n: nombreLibre("Grupo"), p: c.toArray() }] }).escena.objetos; d.id = SC.nuevoId();
  const g = mk(d); padre.add(g); g.updateMatrixWorld(true); ms.forEach((m) => g.attach(m)); select([g]); confirmar();
}
function desagrupar() {
  if (visor) return false;
  const gs = seleccionados().filter((m) => m.userData.tipo === "grupo" && !m.userData.bloqueado); if (!gs.length) return; const libres = [];
  gs.forEach((g) => { S.updateMatrixWorld(true); const padre = g.parent || S; g.children.slice().forEach((hj) => { padre.attach(hj); libres.push(hj); });
    g.traverse((o) => { if (o === g) { objs.splice(objs.indexOf(o), 1); byId.delete(o.userData.id); } }); padre.remove(g); });
  select(libres); confirmar();
}
function reparentar(m, padreId) {
  if (visor) return false;
  if (m.userData.bloqueado) return; const datos = objs.map(ser);
  if (!SC.puedeReparentar(datos, m.userData.id, padreId || null)) { alAviso && alAviso(["Ese cambio de padre crearía un ciclo o el destino no es un grupo."]); return sync(); }
  S.updateMatrixWorld(true); (padreId ? byId.get(padreId) : S).attach(m); confirmar();
}
const alternar = (campo) => { if (visor) return false; const ms = seleccionados(); if (!ms.length) return; const v = !ms.every((m) => (campo === "v" ? m.visible : m.userData.bloqueado)); ms.forEach((m) => { if (campo === "v") m.visible = v; else m.userData.bloqueado = v; }); select(ms); confirmar(); };

// ---------- lista jerárquica ----------
function pintarLista() {
  const inf = pane && pane.querySelector && pane.querySelector(".e3info"); if (inf) inf.textContent = objs.length + " objetos · calidad " + cal;
  if (!arbolEl) return; arbolEl.replaceChildren(); if (!objs.length) return arbolEl.append(h("small", { textContent: "Escena vacía. Añade formas desde la barra superior." }));
  const datos = objs.map(ser), idsFiltro = new Set(SC.buscar(datos, filtro)), enSel = new Set(selIds);
  const fila = (m, prof) => {
    const id = m.userData.id, g = m.userData.tipo === "grupo", abierto = !plegados.has(id);
    if (visor) return h("div", { className: "f", style: "padding-left:" + prof * 14 + "px" },
      h("button", { className: "plg", textContent: g ? (abierto ? "▾" : "▸") : "·", "aria-label": g ? "Plegar o desplegar " + m.name : "", on: { click: () => { if (g) { abierto ? plegados.add(id) : plegados.delete(id); pintarLista(); } } } }),
      h("span", { className: "n solo", textContent: (g ? "▣ " : "") + m.name + (m.visible ? "" : " (oculto)") }));
    return h("div", { className: "f" + (enSel.has(id) ? " on" : ""), style: "padding-left:" + prof * 14 + "px" },
      h("button", { className: "plg", textContent: g ? (abierto ? "▾" : "▸") : "·", title: g ? "Plegar o desplegar" : "", on: { click: () => { if (g) { abierto ? plegados.add(id) : plegados.delete(id); pintarLista(); } } } }),
      h("button", { className: "n", textContent: (g ? "▣ " : "") + m.name, title: "Clic: seleccionar · Mayús/Ctrl+clic: añadir", on: { click: (e) => select(m, e.shiftKey || e.ctrlKey || e.metaKey) } }),
      h("button", { textContent: m.visible ? "◉" : "○", title: "Mostrar u ocultar", on: { click: () => { m.visible = !m.visible; select(seleccionados()); confirmar(); } } }),
      h("button", { textContent: m.userData.bloqueado ? "🔒" : "🔓", title: "Bloquear u desbloquear", on: { click: () => { m.userData.bloqueado = !m.userData.bloqueado; select(seleccionados()); confirmar(); } } }));
  };
  const rec = (padre, prof) => padre.children.filter((o) => o.userData.id).forEach((m) => { if (filtro && !idsFiltro.has(m.userData.id) && !SC.descendientes(datos, m.userData.id).some((x) => idsFiltro.has(x))) return;
    arbolEl.append(fila(m, prof)); if (m.userData.tipo === "grupo" && (!plegados.has(m.userData.id) || filtro)) rec(m, prof + 1); });
  rec(S, 0);
}

// ---------- interfaz ----------
function slider(txt, min, max, step, fn, clase, num) {
  const i = h("input", { type: "range", min, max, step }), o = num ? h("input", { type: "number", step, className: "numreal", "aria-label": txt }) : h("output");
  const etiqueta = (v) => { if (num) o.value = +(+v).toFixed(3); else o.textContent = +(+v).toFixed(2); };
  i.oninput = () => { if (!sel) return; fn(+i.value); etiqueta(+i.value); boxH.setFromObject(sel); }; i.onchange = confirmar;
  if (num) o.onchange = () => { const v = parseFloat(o.value); if (!isFinite(v) || !sel) return; fn(v); i.value = v; boxH.setFromObject(sel); confirmar(); };
  return { el: h("label", { className: "fila " + (clase || "") + (num ? " conNum" : "") }, h("span", { textContent: txt }), i, o), set(v) { i.value = v; etiqueta(v); } };
}
const secc = (t, ...k) => h("section", { className: "bloque" }, h("h3", { textContent: t }), ...k);
const f2 = (t, el, clase) => h("label", { className: "fila " + (clase || "") }, h("span", { textContent: t }), el);
const btn = (t, f, c) => h("button", { textContent: t, className: c || "", on: { click: f } });
function montar(paneEl, inspEl, lista, cambio, aviso, opts) {
  if (montado) destruir();
  opts = opts || {}; assets = opts.assets || null; descargar = opts.descargar || null; visor = opts.modo === "visor"; prefCal = opts.prefCalidad || "auto"; cal = CAL[opts.calidad] ? opts.calidad : "media"; alCalidad = opts.alCalidad || null; vistaGrid = null;
  if (visor) alCambiar = null;
  pane = paneEl; insp = inspEl; listaEl = lista; alCambiar = visor ? null : cambio; alAviso = aviso;
  try { R = new THREE.WebGLRenderer({ antialias: CAL[cal].aa, alpha: true }); } catch (e) { pane.textContent = "No se pudo iniciar WebGL en este dispositivo."; return false; }
  R.setPixelRatio(Math.min(devicePixelRatio, CAL[cal].pr)); R.shadowMap.enabled = CAL[cal].sombras;
  R.domElement.addEventListener("webglcontextlost", (e) => { e.preventDefault(); alAviso && alAviso(["Se perdió el contexto gráfico (WebGL). Cambia de pestaña y vuelve para reintentarlo."]); });
  S = new THREE.Scene(); Cm = new THREE.PerspectiveCamera(50, 1, .1, 300); Cm.position.set(6, 5, 8); camP = Cm; ortho = false; camO = visor ? null : new THREE.OrthographicCamera(-5, 5, 5, -5, .1, 1000);
  hemi = new THREE.HemisphereLight(0xffffff, 0x555566, .8); sun = new THREE.DirectionalLight(0xffffff, .9); sun.position.set(5, 10, 7); sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12 }); sun.shadow.mapSize.set(1024, 1024); S.add(hemi, sun);
  ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ opacity: .25 })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; S.add(ground);
  grid = new THREE.GridHelper(20, 20, 0x777777, 0x999999); grid.material.transparent = true; grid.material.opacity = .5; S.add(grid);
  boxH = new THREE.BoxHelper(new THREE.Mesh(), 0xffc400); boxH.visible = false; S.add(boxH);
  vistaEl = h("div", { className: "e3vista" }); vistaEl.append(R.domElement);
  orbit = new THREE.OrbitControls(Cm, R.domElement); orbit.enableDamping = true;
  // lista con búsqueda
  const buscador = h("input", { type: "search", placeholder: "Buscar objeto…", className: "txt", on: { input: (e) => { filtro = e.target.value; pintarLista(); } } }); arbolEl = h("div", { className: "arbol" });
  listaEl.replaceChildren(buscador, arbolEl);
  if (visor) { montarVisor(); ro = new ResizeObserver(redim); ro.observe(vistaEl); observar(); montado = true; aplicarEscena(); pintarLista(); return true; }
  tc = new THREE.TransformControls(Cm, R.domElement); tc.setSize(1.1); S.add(tc);
  pivoteObj = new THREE.Object3D(); S.add(pivoteObj); ejesH = new THREE.AxesHelper(2); ejesH.visible = false; S.add(ejesH);
  tc.addEventListener("dragging-changed", (e) => {
    orbit.enabled = !e.value;
    if (e.value) { if (tc.object === pivoteObj) { S.updateMatrixWorld(true); arrastrando = transformables().map((m) => ({ m, padre: m.parent })); arrastrando.forEach(({ m }) => pivoteObj.attach(m)); } }
    else { if (arrastrando) { arrastrando.forEach(({ m, padre }) => padre.attach(m)); arrastrando = null; } if (sel && selIds.length === 1) sync(); confirmar(); }
  });
  tc.addEventListener("objectChange", () => { if (arrastrando) return; sync(true); boxH.setFromObject(sel); });
  cargarPrefs(); tc.setSpace(espacioLocal ? "local" : "world"); aplicarSnap(); ejesH.visible = mostrarEjes;
  const modo = (m) => { tc.setMode(m); ["translate", "rotate", "scale"].forEach((x) => C["m" + x].classList.toggle("on", x === m)); };
  const bm = (x, t) => (C["m" + x] = h("button", { textContent: t, className: x === "translate" ? "on" : "", on: { click: () => modo(x) } }));
  C.snap = h("button", { textContent: "Imán", "aria-pressed": String(snap.on), className: snap.on ? "on" : "", on: { click: () => { snap.on = !snap.on; C.snap.classList.toggle("on", snap.on); C.snap.setAttribute("aria-pressed", String(snap.on)); aplicarSnap(); guardarPrefs(); } } });
  C.ejes = h("button", { textContent: "Ejes: " + (espacioLocal ? "locales" : "mundo"), on: { click: () => { espacioLocal = !espacioLocal; tc.setSpace(espacioLocal ? "local" : "world"); C.ejes.textContent = "Ejes: " + (espacioLocal ? "locales" : "mundo"); guardarPrefs(); } } });
  C.pivote = h("button", { textContent: "Pivote: " + pivote, title: "Dónde se coloca el gizmo: en el objeto o en el centro de la selección", on: { click: () => { pivote = pivote === "objeto" ? "centro" : "objeto"; C.pivote.textContent = "Pivote: " + pivote; guardarPrefs(); engancharGizmo(); } } });
  const barra = h("div", { className: "e3bar", role: "toolbar", "aria-label": "Herramientas de transformación" }, bm("translate", "Mover"), bm("rotate", "Rotar"), bm("scale", "Escalar"), C.snap, C.ejes, C.pivote, btn("Enfocar selección", () => enfocar(true)), btn("Enfocar todo", () => enfocar(false)));
  C.ortho = h("button", { textContent: "Ortográfica", "aria-pressed": "false", on: { click: () => ponerOrtho(!ortho) } });
  C.ejesH = h("button", { textContent: "Ejes XYZ", "aria-pressed": String(mostrarEjes), className: mostrarEjes ? "on" : "", on: { click: () => { mostrarEjes = !mostrarEjes; ejesH.visible = mostrarEjes; C.ejesH.classList.toggle("on", mostrarEjes); C.ejesH.setAttribute("aria-pressed", String(mostrarEjes)); guardarPrefs(); } } });
  const vistas = h("div", { className: "e3bar e3vistas", role: "toolbar", "aria-label": "Vistas de cámara" }, h("span", { textContent: "Vista:" }), ...Object.keys(VP.NOMBRES_VISTA).map((k) => btn(VP.NOMBRES_VISTA[k], () => irAVista(k))), C.ortho, C.ejesH);
  const formas = h("div", { className: "e3formas" }, h("span", { textContent: "Añadir:" })); SC.FORMAS.forEach((k) => formas.append(btn(SC.NOMBRES[k], () => agregar(k))));
  formas.append(btn("Grupo vacío", () => { const [d] = SC.migrar({ objetos: [{ tipo: "grupo", n: nombreLibre("Grupo") }] }).escena.objetos; d.id = SC.nuevoId(); select(construir([d])); confirmar(); }));
  C.selModelo = h("select", { className: "e3sel", "aria-label": "Modelo del proyecto" });
  const modelos = h("div", { className: "e3modelos" }, h("span", { textContent: "Modelos:" }), C.selModelo, btn("Añadir modelo", () => agregarModelo(C.selModelo.value)), btn("Exportar selección (GLB)", () => exportarGLB(true)), btn("Exportar escena (GLB)", () => exportarGLB(false)));
  pane.replaceChildren(barra, vistas, formas, modelos, vistaEl); crearWidget(); pintarModelos();
  // inspector
  C.nombre = h("input", { type: "text", maxLength: 60, className: "txt", on: { change: () => { if (!sel) return; const n = nombreLibre(C.nombre.value.trim() || sel.name, sel.userData.id); sel.name = n; C.nombre.value = n; pintarLista(); confirmar(); } } });
  C.color = h("input", { type: "color", on: { input: () => sel && sel.material.color.set(C.color.value), change: confirmar } });
  C.malla = h("input", { type: "checkbox", on: { change: () => { if (sel && sel.material) { sel.material.wireframe = C.malla.checked; confirmar(); } } } });
  C.bloq = h("input", { type: "checkbox", on: { change: () => { if (sel) { sel.userData.bloqueado = C.bloq.checked; select(sel); confirmar(); } } } });
  C.padre = h("select", { className: "txt", on: { change: () => sel && reparentar(sel, C.padre.value) } });
  const tipoFisica = (value) => { if (!sel) return; sel.userData.fisica = value === "none" ? null : SC.normalizarFisicaBody({ ...(sel.userData.fisica || {}), tipo: value }); sync(); confirmar(); };
  const campoFisica = (campo, valor) => { if (!sel || !sel.userData.fisica) return; sel.userData.fisica[campo] = valor; confirmar(); };
  C.fisTipo = h("select", { className: "txt", on: { change: () => tipoFisica(C.fisTipo.value) } });
  [["none", "Sin cuerpo"], ["static", "Estático"], ["kinematic", "Cinemático"], ["dynamic", "Dinámico"]].forEach(([v, t]) => C.fisTipo.append(h("option", { value: v, textContent: t })));
  C.fisForma = h("select", { className: "txt", on: { change: () => campoFisica("forma", C.fisForma.value) } }); [["box", "Caja"], ["sphere", "Esfera"]].forEach(([v, t]) => C.fisForma.append(h("option", { value: v, textContent: t })));
  const fisNum = (key, min, max, step, value) => h("input", { type: "number", min, max, step, value, className: "num", on: { change: (e) => { const v = Math.max(min, Math.min(max, parseFloat(e.target.value) || min)); e.target.value = v; campoFisica(key, v); } } });
  C.fisMasa = fisNum("masa", .05, 1000, .05, 1); C.fisFriccion = fisNum("friccion", 0, 2, .05, .6); C.fisRest = fisNum("restitucion", 0, 1, .05, .1);
  C.fisSensor = h("input", { type: "checkbox", on: { change: () => campoFisica("sensor", C.fisSensor.checked) } });
  sl.metal = slider("Metal", 0, 1, .05, (v) => (sel.material.metalness = v), "soloMalla"); sl.rug = slider("Rugosidad", 0, 1, .05, (v) => (sel.material.roughness = v), "soloMalla");
  sl.opac = slider("Opacidad", .1, 1, .05, (v) => { sel.material.opacity = v; sel.material.transparent = v < 1; sel.material.needsUpdate = true; }, "soloMalla");
  sl.uni = slider("Tamaño", .1, 5, .05, (v) => { sel.scale.setScalar(v); sync(true); });
  const prec = [];
  [["p", "position", "Pos", -10, 10, .1], ["r", "rotation", "Rot°", -180, 180, 1], ["s", "scale", "Esc", .1, 5, .05]].forEach(([k, prop, lab, mn, mx, st]) => ["x", "y", "z"].forEach((a) => {
    sl[k + a] = slider(lab + " " + a.toUpperCase(), mn, mx, st, (v) => { if (prop === "rotation") sel.rotation[a] = THREE.MathUtils.degToRad(v); else sel[prop][a] = v; }, "", true); prec.push(sl[k + a].el); }));
  const acts = h("div", { className: "acts" }, btn("Duplicar", duplicar), btn("Eliminar", eliminar, "d"), btn("Agrupar", agrupar), btn("Desagrupar", desagrupar, "soloGrupo"),
    btn("Al suelo", () => { if (sel && !sel.userData.bloqueado) { S.updateMatrixWorld(true); const y = new THREE.Box3().setFromObject(sel).min.y; sel.position.y -= y; sync(true); confirmar(); } }),
    btn("Restablecer", () => { if (sel && !sel.userData.bloqueado) { sel.rotation.set(sel.userData.t === "plane" ? -Math.PI / 2 : 0, 0, 0); sel.scale.set(1, 1, 1); sync(); confirmar(); } }));
  sl.emi = slider("Intensidad de emisión", 0, 5, .1, (v) => (sel.material.emissiveIntensity = v), "soloMalla");
  C.emis = h("input", { type: "color", "aria-label": "Color de emisión", on: { input: () => sel && sel.material && sel.material.emissive.set(C.emis.value), change: confirmar } });
  C.matSel = h("select", { className: "txt", "aria-label": "Material de la biblioteca", on: { change: () => asignarMaterial(C.matSel.value || null) } });
  C.matNombre = h("input", { type: "text", maxLength: 60, className: "txt", "aria-label": "Nombre del material", on: { change: () => { const id = sel && sel.userData.mat; if (!id) return; matDefs.get(id).n = nombreMat(C.matNombre.value.trim() || matDefs.get(id).n, id); confirmar(); sync(); } } });
  C.bGuardarMat = btn("Guardar como material", () => { if (promover()) { confirmar(); sync(); } }); C.bDupMat = btn("Duplicar material", duplicarMaterial); C.bDelMat = btn("Eliminar material", eliminarMaterial, "d");
  C.matInfo = h("small", { className: "ayuda" }); C.mapas = h("div", { className: "mapas" });
  const matSec = secc("Material y texturas", f2("Material", C.matSel), f2("Nombre", C.matNombre), h("div", { className: "acts" }, C.bGuardarMat, C.bDupMat, C.bDelMat), C.matInfo, f2("Emisión", C.emis), sl.emi.el, h("h3", { textContent: "Mapas (imágenes del proyecto)" }), C.mapas); matSec.classList.add("soloMalla");
  C.infoModelo = h("small", { className: "ayuda infoModelo" });
  C.nmulti = h("p", { className: "vacio" });
  const multi = h("div", { className: "multi-bloque" }, C.nmulti, h("div", { className: "acts" }, btn("Agrupar", agrupar), btn("Duplicar", duplicar), btn("Eliminar", eliminar, "d"), btn("Mostrar/ocultar", () => alternar("v")), btn("Bloquear/desbloquear", () => alternar("b"))),
    h("h3", { textContent: "Alinear (cajas envolventes)" }), h("div", { className: "alinear" }, ...["x", "y", "z"].flatMap((ej) => [["min", "mín"], ["centro", "centro"], ["max", "máx"]].map(([md, tx]) => btn(ej.toUpperCase() + " " + tx, () => alinearSel(ej, md))))),
    h("h3", { textContent: "Distribuir (3 o más)" }), h("div", { className: "alinear" }, ...["x", "y", "z"].map((ej) => btn("Distribuir " + ej.toUpperCase(), () => distribuirSel(ej)))),
    h("small", { textContent: "El gizmo mueve la selección completa; el botón «Pivote» elige si se coloca en el centro de la selección o en el último objeto." }));
  C.fondo = h("input", { type: "color", on: { input: () => { esc.fondo = C.fondo.value; vistaEl.style.background = esc.fondo; }, change: confirmar } });
  esc.fisica ||= { activa: false, gravedad: [0, -9.81, 0] };
  C.fisEscena = h("input", { type: "checkbox", checked: !!esc.fisica.activa, on: { change: () => { esc.fisica.activa = C.fisEscena.checked; confirmar(); } } });
  C.fisGravedad = h("input", { type: "number", min: -50, max: 50, step: .1, value: esc.fisica.gravedad[1], className: "num", on: { change: (e) => { esc.fisica.gravedad[1] = Math.max(-50, Math.min(50, parseFloat(e.target.value) || 0)); e.target.value = esc.fisica.gravedad[1]; confirmar(); } } });
  sl.luz = slider("Luz", .2, 2, .05, () => {}); sl.luz.el.querySelector("input").oninput = (e) => { const v = +e.target.value; esc.luz = v; hemi.intensity = .8 * v; sun.intensity = .9 * v; e.target.nextSibling.textContent = v; };
  C.sombras = h("input", { type: "checkbox", checked: true, on: { change: () => { esc.sombras = C.sombras.checked; aplicarEscena(); confirmar(); } } });
  C.cuadr = h("input", { type: "checkbox", checked: true, on: { change: () => { esc.cuadricula = C.cuadr.checked; aplicarEscena(); confirmar(); } } });
  const numIn = (v, step, fn) => h("input", { type: "number", min: 0, step, value: v, className: "num", on: { change: (e) => { const x = Math.max(0, parseFloat(e.target.value) || 0); e.target.value = x; fn(x); aplicarSnap(); guardarPrefs(); } } });
  const herramientas = secc("Herramientas", f2("Imán: posición", numIn(snap.pos, .1, (x) => (snap.pos = x))), f2("Imán: rotación °", numIn(snap.rot, 1, (x) => (snap.rot = x))), f2("Imán: escala", numIn(snap.esc, .05, (x) => (snap.esc = x))));
  insp.replaceChildren(herramientas, h("div", { className: "vacio", textContent: "Toca un objeto de la escena para editarlo. Mayús/Ctrl+clic suma a la selección." }), multi,
    h("div", { className: "conSel" }, secc("Objeto", f2("Nombre (para Pk)", C.nombre), f2("Padre", C.padre), f2("Bloqueado", C.bloq), f2("Color", C.color, "soloMalla"), sl.metal.el, sl.rug.el, sl.opac.el, sl.uni.el, f2("Malla", C.malla, "soloMalla")),
      matSec, C.infoModelo, secc("Físicas", f2("Cuerpo", C.fisTipo), f2("Forma aproximada", C.fisForma), f2("Masa", C.fisMasa), f2("Fricción", C.fisFriccion), f2("Rebote", C.fisRest), f2("Sensor", C.fisSensor), h("small", { className: "ayuda", textContent: "Colisiones aproximadas con cajas o esferas; solo se simulan objetos raíz. El motor admite hasta 80 cuerpos y 500 partículas por escena." })), h("details", {}, h("summary", { textContent: "Transformación precisa" }), ...prec), acts),
    secc("Escena", f2("Activar motor 3D", C.fisEscena), f2("Gravedad Y", C.fisGravedad), f2("Fondo", C.fondo), sl.luz.el, f2("Sombras", C.sombras), f2("Cuadrícula", C.cuadr)),
    h("small", { className: "ayuda", textContent: "En Pk: crear j = escena3d.buscar(\"Cubo 1\") para mover un objeto de esta escena." }));
  // interacción
  const ray = new THREE.Raycaster(), mouse = new THREE.Vector2(); let down = null; const cv = R.domElement;
  cv.addEventListener("pointerdown", (e) => (down = [e.clientX, e.clientY]));
  cv.addEventListener("pointerup", (e) => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5 || tc.axis) return;
    const r = cv.getBoundingClientRect(); mouse.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(mouse, Cm);
    const hit = ray.intersectObjects(objs.filter((o) => o.userData.tipo !== "grupo" && o.visible && !o.userData.bloqueado), true)[0];
    let pick = hit && hit.object; while (pick && byId.get(pick.userData.id) !== pick) pick = pick.parent;
    if (pick) select(pick, e.shiftKey || e.ctrlKey || e.metaKey); else if (!(e.shiftKey || e.ctrlKey)) select([]);
  });
  onKey = (e) => {
    if (!visible || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return; const k = e.key.toLowerCase(), c = e.ctrlKey || e.metaKey;
    if (teclaVista(e)) { e.preventDefault(); return; }
    if (c && k === "z") { e.preventDefault(); e.shiftKey ? rehacer() : deshacer(); } else if (c && k === "y") { e.preventDefault(); rehacer(); }
    else if (c && k === "d") { e.preventDefault(); duplicar(); } else if (c && k === "g") { e.preventDefault(); agrupar(); }
    else if (k === "delete" || k === "backspace") eliminar(); else if (k === "escape") select([]);
    else if (k === "g") modo("translate"); else if (k === "r") modo("rotate"); else if (k === "s") modo("scale");
  };
  document.addEventListener("keydown", onKey);
  ro = new ResizeObserver(redim); ro.observe(vistaEl); observar();
  montado = true; aplicarEscena(); pintarLista(); return true;
}
function montarVisor() {
  const dibujaTodo = () => { const v = new THREE.Vector3(); let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], n = 0; S.updateMatrixWorld(true);
    objs.forEach((o) => { if (!o.visible || o.userData.tipo === "grupo") return; o.getWorldPosition(v); n++; [v.x, v.y, v.z].forEach((c, k) => { lo[k] = Math.min(lo[k], c); hi[k] = Math.max(hi[k], c); }); });
    if (!n) return; const c = lo.map((a, k) => (a + hi[k]) / 2), r = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2 + 1.5;
    let dx = Cm.position.x - orbit.target.x, dy = Cm.position.y - orbit.target.y, dz = Cm.position.z - orbit.target.z; const l = Math.hypot(dx, dy, dz) || 1, d = r * 2.4;
    orbit.target.set(c[0], c[1], c[2]); Cm.position.set(c[0] + dx / l * d, c[1] + dy / l * d, c[2] + dz / l * d); };
  const reset = () => { orbit.target.set(0, 0, 0); Cm.position.set(6, 5, 8); };
  const bq = h("select", { "aria-label": "Calidad gráfica", className: "e3sel", on: { change: () => alCalidad && alCalidad(bq.value) } },
    ...[["auto", "Calidad: auto"], ["baja", "Calidad: baja"], ["media", "Calidad: media"], ["alta", "Calidad: alta"]].map(([v, t]) => h("option", { value: v, textContent: t, selected: v === prefCal })));
  const bg = h("button", { textContent: "Cuadrícula", "aria-pressed": "true", on: { click: () => { vistaGrid = !(vistaGrid === null ? esc.cuadricula : vistaGrid); bg.setAttribute("aria-pressed", String(vistaGrid)); aplicarEscena(); } } });
  const barra = h("div", { className: "e3bar visor", role: "toolbar", "aria-label": "Controles del visor" }, h("button", { textContent: "Encuadrar", on: { click: dibujaTodo } }), h("button", { textContent: "Restablecer vista", on: { click: reset } }), bg, bq,
    h("span", { className: "e3info", textContent: objs.length + " objetos" }));
  const cv = R.domElement; cv.tabIndex = 0; cv.setAttribute("role", "img"); cv.setAttribute("aria-label", "Vista 3D de la escena. Un dedo orbita, dos dedos acercan o desplazan.");
  pane.replaceChildren(barra, vistaEl); insp.replaceChildren(); insp.hidden = true; orbit.enablePan = true;
}
function bucle() { raf = requestAnimationFrame(bucle); orbit.update(); if (sel && sel.visible && !arrastrando) boxH.setFromObject(sel); R.render(S, Cm); if (widget) actualizarWidget(); }
function redim() {
  if (!montado) return; const w = vistaEl.clientWidth, hh = vistaEl.clientHeight; if (!w || !hh) return; R.setSize(w, hh); const a = w / hh;
  camP.aspect = a; camP.updateProjectionMatrix();
  if (camO) { camO.left = -ortoAlto * a / 2; camO.right = ortoAlto * a / 2; camO.top = ortoAlto / 2; camO.bottom = -ortoAlto / 2; camO.updateProjectionMatrix(); }
}
// El render corre solo si la pestaña es visible, el viewport está en pantalla y la página no está en segundo plano. Un único requestAnimationFrame.
const bucleActivo = () => visible && enPantalla && !document.hidden;
function actualizarBucle() { const act = bucleActivo(); if (act && !raf) { raf = requestAnimationFrame(bucle); setTimeout(redim, 30); } else if (!act && raf) { cancelAnimationFrame(raf); raf = 0; } }
function observar() {
  io && io.disconnect(); io = new IntersectionObserver((es) => { enPantalla = es[es.length - 1].isIntersecting; actualizarBucle(); }); io.observe(vistaEl);
  if (!onVis) { onVis = () => actualizarBucle(); document.addEventListener("visibilitychange", onVis); }
}
function mostrar(v) { visible = !!v && montado; actualizarBucle(); }
function destruir() {
  if (!montado) return; mostrar(false); document.removeEventListener("keydown", onKey); ro && ro.disconnect(); io && io.disconnect(); io = null;
  onVis && document.removeEventListener("visibilitychange", onVis); onVis = null; enPantalla = true;
  limpiar(); R.dispose && R.dispose(); R.domElement.remove(); montado = false; visor = false; tc = null; sel = null; selIds = []; imgPorAsset.clear(); clipsModelo.clear(); assets = null; descargar = null; C.selModelo = null; urlsVista.forEach((u) => URL.revokeObjectURL(u)); urlsVista = []; pivoteObj = null; ejesH = null; widget = null; camO = null; ortho = false; arrastrando = null; claveWidget = "";
}
function cargar(d) {
  const r = reconstruir(d || { objetos: [] }); cnt = objs.reduce((m, o) => Math.max(m, parseInt((o.name.match(/(\d+)$/) || [0, 0])[1], 10) || 0), 0);
  undo = [foto()]; redo = []; pintarLista();
  if (omitidos && alAviso) alAviso(["Se muestran " + LIMITE_VISOR + " de " + (LIMITE_VISOR + omitidos) + " objetos (límite del modo visor móvil)."]);
  if (r.avisos.length && alAviso) alAviso(r.avisos);
  if (r.migrada && alCambiar && !visor) alCambiar(r.escena);   // guarda la escena ya migrada a v2
  return r;
}
const deshacer = () => { if (!visor && undo.length > 1) { redo.push(undo.pop()); restaurar(undo[undo.length - 1]); } };
const rehacer = () => { if (!visor && redo.length) { const s = redo.pop(); undo.push(s); restaurar(s); } };
window.Editor3D = {
  disponible: () => typeof THREE !== "undefined" && !!SC && !!THREE.OrbitControls && !!THREE.TransformControls,
  montar, cargar, deshacer, rehacer, agregar, destruir, mostrar, refrescarRecursos, renombrarRecurso,
  captura: () => {   // imagen de la escena sin ayudas, para usarla de fondo en el diseñador
    if (!montado) return null; const v = [grid.visible, boxH.visible, tc && tc.visible, ejesH && ejesH.visible]; grid.visible = boxH.visible = false; if (tc) tc.visible = false; if (ejesH) ejesH.visible = false;
    S.background = new THREE.Color(esc.fondo); R.render(S, Cm); const img = R.domElement.toDataURL("image/jpeg", .72); S.background = null;
    grid.visible = v[0]; boxH.visible = v[1]; if (tc) tc.visible = !!v[2]; if (ejesH) ejesH.visible = !!v[3]; R.render(S, Cm);
    return { img, camara: { pos: Cm.position.toArray(), target: orbit.target.toArray() } };
  }, datos: datosActuales, huella: foto, modo: () => (visor ? "visor" : "editor"), montado: () => montado, seleccion: () => selIds.slice(), _debug: { agrupar, desagrupar, duplicar, eliminar, reparentar: (id, p) => reparentar(byId.get(id), p), seleccionar: (ids, ad) => select(ids.map((i) => byId.get(i)), ad), bloquear: () => alternar("b"), poner: (id, p) => { byId.get(id).position.set(p[0], p[1], p[2]); confirmar(); },
    agregarModelo, exportarGLB, estadoModelo: (id) => byId.get(id).userData.estado, mallasModelo: (id) => contarMallas(byId.get(id)), materiales: serMateriales, asignarMat: (o, m) => { select([byId.get(o)]); return asignarMaterial(m); }, guardarMat: (o) => { select([byId.get(o)]); promover(); confirmar(); if (sel) sync(); return sel ? sel.userData.mat : null; },
    mapa: (o, s, n) => { select([byId.get(o)]); return cambiarMapa(s, n); }, params: (o, s, c) => { select([byId.get(o)]); return parametrosMapa(s, c); }, duplicarMat: (o) => { select([byId.get(o)]); return duplicarMaterial(); }, eliminarMat: (o) => { select([byId.get(o)]); return eliminarMaterial(); },
    cacheTamano: () => cacheTex.tamano, texCargada: (mid, s) => { const mt = matInst.get(mid), tx = mt && mt[SC.SLOTS[s]]; return !!(tx && tx.image); }, compartido: (a, b) => byId.get(a).material === byId.get(b).material,
    vista: irAVista, ortho: ponerOrtho, enfocar, alinear: alinearSel, distribuir: distribuirSel, pivote: (p) => { pivote = p; engancharGizmo(); }, setSnap: (o) => { Object.assign(snap, o); aplicarSnap(); },
    camara: () => ({ ortho, pos: [Cm.position.x, Cm.position.y, Cm.position.z], target: [orbit.target.x, orbit.target.y, orbit.target.z], tcCamara: tc && tc.camera === Cm }),
    gizmo: () => (tc && tc.object ? (tc.object === pivoteObj ? "pivote" : "objeto") : null), gizmoPos: () => (tc && tc.object ? tc.object.position.toArray() : null), ajustes: () => ({ snap: { ...snap }, pivote, espacioLocal }), raf: () => raf, activo: bucleActivo }
};
})();
