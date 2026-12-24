// Código que viaja DENTRO de tu web publicada: dibuja la escena 3D detrás de la interfaz y expone `Escena`.
function RUNTIME() {
  const D = window.__ESCENA3D, SC = window.SceneCore, listos = [], cadas = [], teclas = new Set(), clics = new Map(), objetos = new Map();
  let lista = false, pausado = false;
  const E = window.Escena = {
    listo(f) { lista ? f(E) : listos.push(f); }, cada(f) { cadas.push(f); }, tecla: (k) => teclas.has(k), obtener: (n) => objetos.get(n) || null, nombres: () => [...objetos.keys()],
    choca(a, b) { return !!a && !!b && a.visible && b.visible && new THREE.Box3().setFromObject(a).intersectsBox(new THREE.Box3().setFromObject(b)); },
    alTocar(n, f) { clics.set(n, f); }, pausar() { pausado = true; }, seguir() { pausado = false; }, pulsar(k) { teclas.add(k); }, soltar(k) { teclas.delete(k); }, camara: null, escena: null,
    fisica: { activo: false, world: null, particulas: null, cuerpo(n) { return this._cuerpos.get(n) || null; }, emitir() { return null; }, _cuerpos: new Map() }
  };
  addEventListener("keydown", (e) => { teclas.add(e.key); if (/^Arrow| $/.test(e.key) && !/INPUT|TEXTAREA/.test(e.target.tagName)) e.preventDefault(); });
  addEventListener("keyup", (e) => teclas.delete(e.key)); addEventListener("blur", () => teclas.clear());
  const bytes = (url) => { const b = atob(url.split(",")[1]), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer; };
  function iniciar() {
    if (!window.THREE) return console.error("No se cargó three.js: la escena 3D necesita conexión a internet");
    let R; try { R = new THREE.WebGLRenderer({ antialias: true }); } catch (e) { return console.error("Este navegador no permite WebGL"); }
    R.setPixelRatio(Math.min(devicePixelRatio, 2)); const cv = R.domElement; cv.style.cssText = "position:fixed;z-index:0;touch-action:none;pointer-events:auto"; document.documentElement.insertBefore(cv, document.body);
    const S = E.escena = new THREE.Scene(), C = E.camara = new THREE.PerspectiveCamera(50, 1, .1, 500), r = SC.migrar(D.escena), X = r.escena.escena;
    const cam = D.camara || { pos: [6, 5, 8], target: [0, 0, 0] }; C.position.fromArray(cam.pos); C.lookAt(new THREE.Vector3().fromArray(cam.target));
    S.background = new THREE.Color(X.fondo); R.shadowMap.enabled = X.sombras;
    const sol = new THREE.DirectionalLight(0xffffff, .9 * X.luz); sol.position.set(5, 10, 7); sol.castShadow = X.sombras; Object.assign(sol.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15 }); S.add(new THREE.HemisphereLight(0xffffff, 0x555566, .8 * X.luz), sol);
    const imagen = (n) => D.recursos[n], mats = new Map();
    r.escena.materiales.forEach((d) => { const m = SC.construirMaterial(THREE, d); mats.set(d.id, m); Object.keys(d.mapas).forEach((k) => { const sp = d.mapas[k]; if (imagen(sp.a)) m[SC.SLOTS[k]] = SC.crearTextura(THREE, sp, imagen(sp.a)); else console.warn("Falta la imagen " + sp.a); }); });
    const porId = new Map(), raices = [];
    r.escena.objetos.forEach((d) => {
      let o;
      if (d.tipo === "malla") { const m = mats.get(d.mat) || SC.construirMaterial(THREE, d); o = new THREE.Mesh(SC.geometria(THREE, d.t), m); if (m.aoMap) SC.prepararAO(o.geometry); o.castShadow = o.receiveShadow = true; }
      else { o = new THREE.Group(); if (d.tipo === "modelo") { const u = D.recursos[d.a]; if (u && THREE.GLTFLoader) new THREE.GLTFLoader().parse(bytes(u), "", (g) => { g.scene.traverse((h) => { h.castShadow = h.receiveShadow = true; }); o.add(g.scene); }, (e) => console.error("Modelo " + d.n + ": " + e.message)); else console.warn("No se puede mostrar el modelo " + d.n); } }
      o.name = d.n; o.position.fromArray(d.p); o.rotation.set(d.r[0], d.r[1], d.r[2]); o.scale.fromArray(d.s); o.visible = d.v; porId.set(d.id, o); objetos.set(d.n, o); ((d.parent && porId.get(d.parent)) || S).add(o); raices.push(o);
    });
    const pf = X.fisica || {}, P = window.PkPhysics;
    if (pf.activa && P) {
      const gravedad = pf.gravedad || [0, -9.81, 0], world = new P.World3D({ gravity: new P.Vector3(gravedad[0], gravedad[1], gravedad[2]) });
      let nCuerpos = 0;
      r.escena.objetos.forEach((d) => {
        const f = d.fisica, o = porId.get(d.id); if (!f || !o || d.parent) return;
        if (nCuerpos >= 80) { console.warn("PK Physics: límite de 80 cuerpos; se omitieron cuerpos adicionales."); return; }
        const q = o.quaternion, pos = new P.Vector3(o.position.x, o.position.y, o.position.z), ori = new P.Quaternion(q.x, q.y, q.z, q.w);
        const sx = Math.max(.1, Math.abs(o.scale.x)), sy = Math.max(.1, Math.abs(o.scale.y)), sz = Math.max(.1, Math.abs(o.scale.z));
        const forma = f.forma === "sphere" ? new P.SphereShape(Math.max(.1, Math.min(sx, sy, sz) * .5)) : new P.BoxShape3D(new P.Vector3(sx * .5, sy * .5, sz * .5));
        const material = new P.Material3D({ density: 1, friction: f.friccion, restitution: f.restitucion });
        const cuerpo = world.addBody(new P.Body3D({ shape: forma, type: f.tipo, position: pos, orientation: ori, mass: f.tipo === "dynamic" ? f.masa : undefined, material, sensor: f.sensor }));
        E.fisica._cuerpos.set(d.n, cuerpo); nCuerpos++;
      });
      const particulas = new P.ParticleSystem3D({ gravity: new P.Vector3(gravedad[0], gravedad[1], gravedad[2]), maxParticles: 500 }), vistasParticula = new Map();
      E.fisica.activo = true; E.fisica.world = world; E.fisica.particulas = particulas;
      E.fisica.emitir = (op = {}) => {
        if (particulas.count >= 500) return null;
        const vec = (v, fallback) => Array.isArray(v) && v.length === 3 ? new P.Vector3(+v[0] || 0, +v[1] || 0, +v[2] || 0) : fallback;
        const part = particulas.emit({ position: vec(op.posicion, P.Vector3.zero), velocity: vec(op.velocidad, P.Vector3.zero), lifetimeSeconds: Math.min(30, Math.max(.1, +op.vida || 2)), radius: Math.min(1, Math.max(.02, +op.radio || .08)), mass: 1 });
        if (part) { const m = new THREE.Mesh(new THREE.SphereGeometry(part.radius, 8, 6), new THREE.MeshStandardMaterial({ color: /^#[0-9a-f]{6}$/i.test(op.color || "") ? op.color : "#39aaff" })); S.add(m); vistasParticula.set(part.id, m); }
        return part;
      };
      E.cada((dt) => {
        world.update(dt); const cuerpos = E.fisica._cuerpos;
        for (const [nombre, cuerpo] of cuerpos) { const o = objetos.get(nombre); if (!o) continue;
          if (cuerpo.type === "dynamic") { o.position.set(cuerpo.position.x, cuerpo.position.y, cuerpo.position.z); o.quaternion.set(cuerpo.orientation.x, cuerpo.orientation.y, cuerpo.orientation.z, cuerpo.orientation.w); }
          else if (cuerpo.type === "kinematic") { cuerpo.position = new P.Vector3(o.position.x, o.position.y, o.position.z); cuerpo.orientation = new P.Quaternion(o.quaternion.x, o.quaternion.y, o.quaternion.z, o.quaternion.w); }
        }
        particulas.update(dt); const vivas = new Set(particulas.particles.map((x) => x.id));
        for (const [id, m] of vistasParticula) { if (!vivas.has(id)) { S.remove(m); m.geometry.dispose(); m.material.dispose(); vistasParticula.delete(id); } else { const p = particulas.particles.find((x) => x.id === id); m.position.set(p.position.x, p.position.y, p.position.z); } }
      });
    } else if (pf.activa && !P) console.error("PK Physics no está disponible en este proyecto.");
    const ajustar = () => {   // el lienzo ocupa exactamente la página visible, solo si tiene 3D
      const s = [...document.querySelectorAll("section")].find((x) => !x.hidden);
      if (!s || !s.hasAttribute("data-3d")) { cv.style.display = "none"; return; }
      const b = s.getBoundingClientRect(); cv.style.display = "block"; cv.style.left = b.left + "px"; cv.style.top = b.top + "px"; R.setSize(b.width, b.height); C.aspect = b.width / Math.max(1, b.height); C.updateProjectionMatrix();
    };
    ajustar(); addEventListener("resize", () => setTimeout(ajustar, 0)); addEventListener("scroll", ajustar); new MutationObserver(ajustar).observe(document.body, { subtree: true, attributes: true, attributeFilter: ["hidden"] });
    const rayo = new THREE.Raycaster();
    cv.addEventListener("pointerdown", (e) => { const b = cv.getBoundingClientRect(); rayo.setFromCamera({ x: (e.clientX - b.left) / b.width * 2 - 1, y: -((e.clientY - b.top) / b.height) * 2 + 1 }, C);
      const hit = rayo.intersectObjects(S.children, true)[0]; for (let o = hit && hit.object; o; o = o.parent) { const f = clics.get(o.name); if (f && o.visible) { f(o); break; } } });
    lista = true; listos.forEach((f) => { try { f(E); } catch (e) { console.error(e); } });
    let antes = performance.now();
    (function paso(t) { requestAnimationFrame(paso); const dt = Math.min(.05, Math.max(0, ((t || antes) - antes) / 1000)); antes = t || antes;
      if (cv.style.display === "none") return; if (!pausado) for (const f of cadas) { try { f(dt, E); } catch (e) { console.error(e); cadas.splice(cadas.indexOf(f), 1); } } R.render(S, C); })();
  }
  document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", iniciar) : iniciar();
}
