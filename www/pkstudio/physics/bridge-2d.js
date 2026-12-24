// Adaptador pequeño para conectar PK Physics 2D con un canvas de juego.
(() => {
  "use strict";
  const api = (window.PkFisica2D = {});
  api.MAX_CUERPOS = 80;
  api.MAX_PARTICULAS = 500;
  api.crear = (canvas, opciones = {}) => {
    if (!(canvas instanceof HTMLCanvasElement)) throw new TypeError("PkFisica2D.crear necesita un canvas.");
    if (!window.PkPhysics) throw new Error("PK Physics no está cargado. Incluye primero vendor/pk-physics.min.js.");
    const P = window.PkPhysics, ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("El navegador no pudo crear el contexto 2D.");
    const gravedad = Array.isArray(opciones.gravedad) ? opciones.gravedad : [0, -9.81];
    const world = new P.World2D({ gravity: new P.Vector2(+gravedad[0] || 0, +gravedad[1] || -9.81) });
    const particles = new P.ParticleSystem2D({ gravity: world.gravity, maxParticles: api.MAX_PARTICULAS });
    const bodies = new Map(), colors = new Map(), particleColors = new Map();
    let renderer = null, scale = Math.max(10, +opciones.escala || 48), raf = 0, alive = true, last = 0;
    const resize = () => {
      const rect = canvas.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.max(1, Math.round(rect.width * dpr)); canvas.height = Math.max(1, Math.round(rect.height * dpr));
      scale = Math.max(10, (+opciones.escala || 48) * dpr);
      renderer = new P.CanvasRenderer2D(ctx, { scale, background: opciones.fondo || null, colorForBody: (body) => colors.get(body.id) || "#438dff" });
    };
    const add = (config = {}) => {
      if (bodies.size >= api.MAX_CUERPOS) throw new RangeError("PK Physics limita la escena a 80 cuerpos.");
      const id = String(config.id || "cuerpo-" + (bodies.size + 1));
      if (bodies.has(id)) throw new Error("Ya existe un cuerpo con id " + id + ".");
      const shape = config.forma === "circle" ? new P.CircleShape(Math.max(.05, +config.radio || .5)) : new P.BoxShape2D(new P.Vector2(Math.max(.05, (+config.ancho || 1) / 2), Math.max(.05, (+config.alto || 1) / 2)));
      const material = new P.Material2D({ friction: Math.max(0, +config.friccion || 0), restitution: Math.min(1, Math.max(0, +config.rebote || 0)) });
      const body = world.addBody(new P.Body2D({ shape, type: ["static", "kinematic", "dynamic"].includes(config.tipo) ? config.tipo : "dynamic", position: new P.Vector2(+config.x || 0, +config.y || 0), velocity: new P.Vector2(+config.vx || 0, +config.vy || 0), mass: config.tipo === "dynamic" ? Math.max(.05, +config.masa || 1) : undefined, material, sensor: !!config.sensor }));
      bodies.set(id, body); colors.set(body.id, /^#[0-9a-f]{6}$/i.test(config.color || "") ? config.color : "#438dff");
      return body;
    };
    const emitir = (o = {}) => {
      if (particles.count >= api.MAX_PARTICULAS) return null;
      const particle = particles.emit({ position: new P.Vector2(+o.x || 0, +o.y || 0), velocity: new P.Vector2(+o.vx || 0, +o.vy || 0), lifetimeSeconds: Math.max(.1, Math.min(30, +o.vida || 2)), radius: Math.max(.02, Math.min(1, +o.radio || .08)), mass: 1 });
      if (particle) particleColors.set(particle.id, /^#[0-9a-f]{6}$/i.test(o.color || "") ? o.color : opciones.colorParticulas || "#52d5ff");
      return particle;
    };
    const drawParticles = () => {
      const ox = canvas.width / 2, oy = canvas.height / 2;
      ctx.save();
      for (const p of particles.particles) { ctx.fillStyle = particleColors.get(p.id) || "#52d5ff"; ctx.beginPath(); ctx.arc(ox + p.position.x * scale, oy - p.position.y * scale, Math.max(1, p.radius * scale), 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
    };
    const step = (dt) => { const frame = Math.max(0, Math.min(.05, Number(dt) || 0)); world.update(frame); particles.update(frame); const live = new Set(particles.particles.map((p) => p.id)); for (const id of particleColors.keys()) if (!live.has(id)) particleColors.delete(id); if (renderer) { renderer.render(world); drawParticles(); } };
    const tick = (now) => { if (!alive) return; const dt = last ? (now - last) / 1000 : 0; last = now; step(dt); raf = requestAnimationFrame(tick); };
    resize(); const obs = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(resize); if (obs) obs.observe(canvas); else window.addEventListener("resize", resize);
    return { world, bodies, add, body: (id) => bodies.get(String(id)) || null, emitir, step, start() { if (!raf) raf = requestAnimationFrame(tick); }, pause() { if (raf) cancelAnimationFrame(raf); raf = 0; }, destroy() { alive = false; this.pause(); if (obs) obs.disconnect(); else window.removeEventListener("resize", resize); world.clear(); particles.clear(); bodies.clear(); } };
  };
})();
