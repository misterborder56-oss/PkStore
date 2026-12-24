// Decide si Studio abre la escena 3D como editor o como visor de solo lectura, y qué calidad gráfica usar.
// Son funciones puras sobre un objeto de capacidades, así que se prueban en Node con dispositivos simulados.
(function (raiz, fabrica) { if (typeof module === "object" && module.exports) module.exports = fabrica(); else raiz.Dispositivo = fabrica(); })(typeof self !== "undefined" ? self : this, function () {
"use strict";
const LADO_ESCRITORIO_SEGURO = 700;   // lado corto mínimo (px CSS) para permitir «Vista de escritorio»
function leer(w) {
  const mq = (q) => { try { return !!(w.matchMedia && w.matchMedia(q).matches); } catch (_) { return false; } }, n = w.navigator || {};
  return { coarse: mq("(pointer: coarse)"), sinHover: mq("(hover: none)"), anyFine: mq("(any-pointer: fine)"), tactil: (n.maxTouchPoints || 0) > 0,
    lado: Math.min(w.innerWidth || 0, w.innerHeight || 0), ua: /Android|iPhone|iPad|iPod|Mobile/i.test(n.userAgent || ""), memoria: n.deviceMemory || null, nucleos: n.hardwareConcurrency || null, dpr: w.devicePixelRatio || 1 };
}
// El agente de usuario solo desempata: la decisión sale del puntero principal, del hover y del tamaño.
function decidir(c, pref) {
  const tactilPrincipal = c.coarse && c.sinHover, pantallaPequena = c.tactil && !c.anyFine && c.lado < 600, pistaUA = c.ua && c.tactil && !c.anyFine;
  const auto = !!(tactilPrincipal || pantallaPequena || pistaUA), puedeEscritorio = c.lado >= LADO_ESCRITORIO_SEGURO;
  let modo = auto ? "visor" : "editor", razon = auto ? "dispositivo táctil" : "equipo de escritorio";
  if (pref === "visor") { modo = "visor"; razon = "forzado por el usuario"; }
  else if (pref === "escritorio") { if (puedeEscritorio) { modo = "editor"; razon = "vista de escritorio elegida"; } else { modo = "visor"; razon = "pantalla demasiado pequeña para el editor"; } }
  return { modo, razon, auto, puedeEscritorio };
}
function calidadAuto(c) {
  if ((c.memoria && c.memoria <= 2) || (c.nucleos && c.nucleos <= 2)) return "baja";
  if ((c.memoria && c.memoria <= 4) || (c.nucleos && c.nucleos <= 4) || c.dpr >= 3) return "media";
  if (!c.memoria && !c.nucleos) return c.tactil && !c.anyFine ? "media" : "alta";
  return "alta";
}
return { LADO_ESCRITORIO_SEGURO, leer, decidir, calidadAuto };
});

// Carga el shell del editor después de que boot() monte el Studio.
if (typeof window !== "undefined" && !window.__pkStudioShellLoader) {
  window.__pkStudioShellLoader = true;
  window.addEventListener("DOMContentLoaded", () => {
    const stylesheet = document.createElement("link");
    stylesheet.rel = "stylesheet";
    stylesheet.href = new URL("studio-shell.css", document.baseURI).href;
    document.head.append(stylesheet);
    const script = document.createElement("script");
    script.src = new URL("studio-shell.js", document.baseURI).href;
    document.body.append(script);
  }, { once: true });
}
