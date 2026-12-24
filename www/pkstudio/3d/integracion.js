// Integración del editor 3D en Estudio Web. No modifica tu código: añade capas con Studio.wrap.
// En el proyecto P se guardan: P.escena3d, P.camara3d, P.foto3d, P.recursos3d y, en cada página, con3d.
(() => {
"use strict";
const esMovil = () => Dispositivo.decidir(Dispositivo.leer(window), "auto").modo === "visor";
const VENDOR = new URL("vendor/", location.href).href;
const BRIDGE2D = new URL("physics/bridge-2d.js", location.href).href;
const marco = document.createElement("div"); marco.id = "v3d"; marco.hidden = true; marco.style.cssText = "position:fixed;inset:0;z-index:99999;background:#0d1320"; document.body.append(marco);
let frame = null;
const guardar = () => store();
function abrir() {
  snap();   // «Deshacer» de Estudio Web puede revertir toda la sesión 3D
  frame = document.createElement("iframe"); frame.title = "Editor 3D"; frame.src = "3d/editor.html"; frame.style.cssText = "width:100%;height:100%;border:0;display:block"; marco.replaceChildren(frame); marco.hidden = false;
}
function cerrar() { marco.hidden = true; marco.replaceChildren(); frame = null; guardar(); draw(); panel(); }
addEventListener("message", (e) => {
  const d = e.data; if (!frame || e.source !== frame.contentWindow || !d || d.canal !== "estudio3d") return;
  if (d.t === "listo") frame.contentWindow.postMessage({ canal: "estudio3d", t: "iniciar", escena: P.escena3d || null, recursos: P.recursos3d || {} }, "*");
  else if (d.t === "cambio" && !esMovil()) { P.escena3d = d.escena; guardar(); }
  else if (d.t === "foto") { if (typeof d.img === "string" && d.img.startsWith("data:image/")) { P.foto3d = d.img; if (!esMovil()) P.camara3d = d.camara; guardar(); } }
  else if (d.t === "recurso" && !esMovil()) { (P.recursos3d ||= {})[d.nombre] = d.datos; guardar(); }
  else if (d.t === "descargar") { const a = document.createElement("a"); a.href = URL.createObjectURL(d.blob); a.download = d.nombre; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
  else if (d.t === "cerrar") cerrar();
});

// ---------- la web generada: el 3D va detrás de la interfaz ----------
const seguro = (o) => JSON.stringify(o).replace(/</g, "\\u003c");
build = Studio.wrap("build", "Escena 3D", build, (antes) => function (modo) {
  let h = antes.apply(this, arguments); const con = P.pages.filter((p) => p.con3d); if (!con.length) return h;
  for (const p of con) h = h.replace(new RegExp('<section(?=[^>]*\\sdata-n="' + String(p.id).replace(/[^\w-]/g, "\\$&") + '")'), "<section data-3d");
  const escena = P.escena3d || { objetos: [] }, usados = new Set([...(escena.materiales || []).flatMap((m) => Object.values(m.mapas || {}).map((x) => x.a)), ...(escena.objetos || []).filter((o) => o.tipo === "modelo").map((o) => o.a)]);
  const recursos = Object.fromEntries(Object.entries(P.recursos3d || {}).filter(([n]) => usados.has(n)));
  const modelos = (escena.objetos || []).some((o) => o.tipo === "modelo");
  const tieneFisica = !!(escena.escena && escena.escena.fisica && escena.escena.fisica.activa), tieneFisica2D = !!P.fisica2d;
  const extra = "<style>html,body{pointer-events:none}body{position:relative;z-index:1;background:transparent!important}section>*{pointer-events:auto}section:not([data-3d]){pointer-events:auto}section[data-3d]{background:transparent!important}</style>" +
    '<script src="' + VENDOR + 'three.min.js"><\/script>' + (modelos ? '<script src="' + VENDOR + 'GLTFLoader.js"><\/script>' : "") + (tieneFisica || tieneFisica2D ? '<script src="' + VENDOR + 'pk-physics.min.js"><\/script>' : "") + (tieneFisica2D ? '<script src="' + BRIDGE2D + '"><\/script>' : "") +
    "<script>window.__ESCENA3D=" + seguro({ escena, camara: P.camara3d || null, recursos }) + ";<\/script><script>" + window.RUNTIME3D.replace(/<\/script/gi, "<\\/script") + "<\/script>";
  return h.replace("<body>", () => "<body>" + extra);
});
// ---------- diseñador: la foto de tu escena de fondo ----------
draw = Studio.wrap("draw", "Fondo 3D", draw, (antes) => function () {
  const r = antes.apply(this, arguments), c = $("#canvas");
  if (c && page().con3d) { c.style.backgroundImage = P.foto3d ? 'url("' + P.foto3d + '")' : "linear-gradient(#1a2233,#2b3a5c)"; c.style.backgroundSize = "cover"; c.style.backgroundPosition = "center"; }
  return r;
});
// ---------- pestaña 3D ----------
panel = Studio.wrap("panel", "Pestaña 3D", panel, (antes) => function () {
  const r = antes.apply(this, arguments), t = $("#tabs"), p = $("#panel");
  t.insertAdjacentHTML("beforeend", `<button data-tab="3D" class="${tab === "3D" ? "on" : ""}"><b>🧊</b>3D</button>`);
  if (tab !== "3D") return r;
  p.hidden = false; const movil = esMovil();
  p.innerHTML = `<h3>Escena 3D del proyecto</h3>
<label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="v3dPag" style="width:auto" ${page().con3d ? "checked" : ""}> Mostrar el 3D detrás de «${esc(page().name)}»</label>
<p><button data-v3d="abrir">${movil ? "👁 Ver escena 3D" : "🧊 Abrir editor 3D"}</button> <button data-v3d="ejemplo">🎮 Crear juego de ejemplo</button></p>
${movil ? "<p><small>En el móvil la escena 3D es solo de vista. Tu interfaz la puedes diseñar completa.</small></p>" : ""}
<p><small>PK Physics 3D: activa el motor en «Escena» y configura cada cuerpo desde «Físicas». Admite cajas y esferas; máximo 80 cuerpos y 500 partículas.</small></p>
<p><a href="examples/physics-2d.html" target="_blank" rel="noopener">Abrir ejemplo PK Physics 2D</a> · API: <code>PkFisica2D.crear(canvas)</code>.</p>
<label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="v2dFis" style="width:auto" ${P.fisica2d ? "checked" : ""}> Añadir puente PK Physics 2D a la vista previa y al sitio exportado</label>
<p><small>Diseña la interfaz aquí; en tu JavaScript (pestaña Código) controlas la escena:<br><code>Escena.listo(() => { })</code><br><code>Escena.obtener('Jugador')</code><br><code>Escena.cada(dt => { })</code><br><code>Escena.tecla('ArrowLeft')</code> · <code>pulsar/soltar</code><br><code>Escena.choca(a, b)</code> · <code>Escena.alTocar('Cubo 1', fn)</code></small></p>`;
  return r;
});
document.addEventListener("click", (e) => { const b = e.target.closest && e.target.closest("[data-v3d]"); if (!b) return; if (b.dataset.v3d === "abrir") abrir(); else ejemplo(); });
document.addEventListener("change", (e) => { if (e.target.id === "v2dFis") { snap(); P.fisica2d = e.target.checked; guardar(); draw(); return; } if (e.target.id !== "v3dPag") return; snap(); page().con3d = e.target.checked; guardar(); draw(); });

// ---------- juego de ejemplo: interfaz de Estudio Web + escena 3D ----------
const JS_EJEMPLO = `// Tu interfaz (Estudio Web) controla la escena 3D
let puntos = 0;
Escena.listo(() => {
  const jugador = Escena.obtener('Jugador'), cuerpo = Escena.fisica.cuerpo('Jugador');
  const monedas = Escena.nombres().filter(n => n.startsWith('Moneda')).map(n => Escena.obtener(n));
  const marcador = document.querySelector('#puntos>div') || document.getElementById('puntos');
  for (const [id, tecla] of [['izq', 'ArrowLeft'], ['der', 'ArrowRight'], ['arr', 'ArrowUp'], ['aba', 'ArrowDown']]) {
    const b = document.getElementById(id);
    b.style.touchAction = 'none';
    b.addEventListener('pointerdown', e => { e.preventDefault(); Escena.pulsar(tecla); });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(t => b.addEventListener(t, () => Escena.soltar(tecla)));
  }
  Escena.cada(dt => {
    const vx = (Escena.tecla('ArrowRight') ? 4 : 0) - (Escena.tecla('ArrowLeft') ? 4 : 0);
    const vz = (Escena.tecla('ArrowDown') ? 4 : 0) - (Escena.tecla('ArrowUp') ? 4 : 0);
    cuerpo.velocity = new PkPhysics.Vector3(vx, cuerpo.velocity.y, vz);
    for (const m of monedas) {
      m.rotation.y += dt * 3;
      if (Escena.choca(jugador, m)) {
        puntos++;
        const x = Math.random() * 7 - 3.5, z = Math.random() * 7 - 3.5;
        m.position.set(x, 0.5, z);
        const cm = Escena.fisica.cuerpo(m.name); if (cm) cm.position = new PkPhysics.Vector3(x, .5, z);
        marcador.textContent = 'Puntos: ' + puntos;
      }
    }
  });
});
`;
async function ejemplo() {
  const obj = (n, t, p, c, s, r, fisica) => ({ id: "ej" + n.replace(/\W/g, ""), tipo: "malla", n, t, p, r: r || [0, 0, 0], s: s || [1, 1, 1], c, m: .2, ro: .6, fisica: fisica || null });
  const escena = SceneCore.migrar({ version: SceneCore.VERSION, escena: { fondo: "#111a33", luz: 1.1, sombras: true, cuadricula: true, fisica: { activa: true, gravedad: [0, -9.81, 0] } }, objetos: [
    obj("Suelo", "box", [0, -.25, 0], "#2a3b66", [6, .5, 6], null, { tipo: "static", forma: "box", masa: 1, friccion: .8, restitucion: .1 }), obj("Jugador", "box", [0, .7, 0], "#4cc9f0", [1, 1, 1], null, { tipo: "dynamic", forma: "box", masa: 1, friccion: .6, restitucion: .1 }),
    ...[[-2.5, -2], [2.5, -1.5], [-2, 2], [2, 2.5], [0, -3]].map(([x, z], i) => obj("Moneda " + (i + 1), "torus", [x, .6, z], "#ffd60a", [.6, .6, .6], null, { tipo: "static", forma: "sphere", masa: 1, friccion: .2, restitucion: .1, sensor: true }))] }).escena;
  let i = 0; const el = (type, o) => ({ id: "j" + (++i), type, parent: "", ...TYPES[type][1], z: i, ...o });
  const boton = (hid, text, x, y) => el("boton", { hid, text, x, y, w: 66, h: 56, size: 26, radius: 16 });
  const juego = { schema: 3, name: "Juego 3D de ejemplo", w: 400, h: 700, camara3d: { pos: [0, 10, 9], target: [0, 0, 0] }, escena3d: escena, recursos3d: {},
    pages: [{ id: "juego", name: "Juego", bg: "#111a33", con3d: true, els: [
      el("titulo", { text: "Recoge las monedas", x: 20, y: 18, w: 360, h: 44, size: 28, color: "#ffffff", align: "center" }),
      el("texto", { hid: "puntos", text: "Puntos: 0", x: 100, y: 68, w: 200, h: 34, size: 22, color: "#ffd60a", align: "center" }),
      boton("arr", "▲", 167, 556), boton("izq", "◀", 93, 620), boton("aba", "▼", 167, 620), boton("der", "▶", 241, 620)] }],
    files: { "style.css": "", "main.js": JS_EJEMPLO } };
  snap(); await open_("p3d" + Date.now(), juego); tab = "3D"; panel(); draw(); say("Juego de ejemplo creado: pulsa «▶ Probar»");
}
window.Estudio3D = { abrir, cerrar, ejemplo };
panel(); draw();
})();
