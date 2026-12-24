// Matemática pura del viewport (sin three.js): vistas, encuadre, alineación, distribución, snap y orientación de ejes.
// Las cajas son {min:[x,y,z], max:[x,y,z]} en coordenadas de mundo. Se prueba en Node.
(function (raiz, fabrica) { if (typeof module === "object" && module.exports) module.exports = fabrica(); else raiz.Vista3D = fabrica(); })(typeof self !== "undefined" ? self : this, function () {
"use strict";
const EJE = { x: 0, y: 1, z: 2 };
// Dirección desde el objetivo hacia la cámara. En superior/inferior se desvía una milésima para no caer en el polo del OrbitControls.
const PRESETS = { frontal: [0, 0, 1], trasera: [0, 0, -1], izquierda: [-1, 0, 0], derecha: [1, 0, 0], superior: [0, 1, 0.001], inferior: [0, -1, 0.001] };
const NOMBRES_VISTA = { frontal: "Frontal", trasera: "Trasera", izquierda: "Izquierda", derecha: "Derecha", superior: "Superior", inferior: "Inferior" };
const unit = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const direccion = (nombre) => { if (!PRESETS[nombre]) throw new Error("Vista desconocida: " + nombre); return unit(PRESETS[nombre]); };
const centroCajas = (cajas) => { const lo = [1e18, 1e18, 1e18], hi = [-1e18, -1e18, -1e18]; cajas.forEach((c) => { for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], c.min[k]); hi[k] = Math.max(hi[k], c.max[k]); } }); return { min: lo, max: hi, centro: lo.map((a, k) => (a + hi[k]) / 2) }; };
function esfera(cajas) { if (!cajas.length) return null; const u = centroCajas(cajas); return { centro: u.centro, radio: Math.max(.5, Math.hypot(u.max[0] - u.min[0], u.max[1] - u.min[1], u.max[2] - u.min[2]) / 2) }; }
// Distancia a la que una esfera de ese radio cabe entera en la vista (se usa el menor de los dos campos de visión).
function distanciaParaEsfera(radio, fovVGrados, aspecto) {
  const fv = fovVGrados * Math.PI / 180, fh = 2 * Math.atan(Math.tan(fv / 2) * aspecto), f = Math.min(fv, fh);
  return radio * 1.15 / Math.sin(f / 2);
}
const ajustar = (v, paso) => { if (!(paso > 0)) return v; const r = Math.round(v / paso) * paso; return Math.abs(r) < 1e-12 ? 0 : +r.toFixed(10); };
// Proyecta los ejes del mundo a la pantalla a partir de la matriz de vista (matrixWorldInverse.elements, columnas).
function proyectarEjes(e) { return ["x", "y", "z"].map((n, k) => ({ eje: n, x: e[k * 4], y: e[k * 4 + 1], prof: e[k * 4 + 2] })); }
function alinear(cajas, eje, modo) {
  const k = EJE[eje]; if (k === undefined) throw new Error("Eje desconocido: " + eje); if (!cajas.length) return [];
  const u = centroCajas(cajas), meta = modo === "min" ? u.min[k] : modo === "max" ? u.max[k] : u.centro[k];
  return cajas.map((c) => (modo === "min" ? meta - c.min[k] : modo === "max" ? meta - c.max[k] : meta - (c.min[k] + c.max[k]) / 2));
}
// Reparte los objetos con huecos iguales entre cajas, manteniendo fijos los dos extremos. Devuelve un desplazamiento por objeto.
function distribuir(cajas, eje) {
  const k = EJE[eje]; if (k === undefined) throw new Error("Eje desconocido: " + eje); const n = cajas.length, d = new Array(n).fill(0); if (n < 3) return d;
  const orden = cajas.map((c, i) => [(c.min[k] + c.max[k]) / 2, i]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  const ini = cajas[orden[0]].min[k], fin = cajas[orden[n - 1]].max[k], suma = orden.reduce((s, i) => s + (cajas[i].max[k] - cajas[i].min[k]), 0), hueco = (fin - ini - suma) / (n - 1);
  let cursor = ini; orden.forEach((i) => { d[i] = cursor - cajas[i].min[k]; cursor += (cajas[i].max[k] - cajas[i].min[k]) + hueco; }); return d;
}
// De una selección deja solo los «raíces»: los que no tienen un antecesor también seleccionado (evita transformarlos dos veces).
function raices(ids, padres) { const s = new Set(ids); return ids.filter((id) => { let p = padres.get(id), n = 0; while (p && n++ < 1000) { if (s.has(p)) return false; p = padres.get(p); } return true; }); }
return { PRESETS, NOMBRES_VISTA, direccion, centroCajas, esfera, distanciaParaEsfera, ajustar, proyectarEjes, alinear, distribuir, raices };
});
