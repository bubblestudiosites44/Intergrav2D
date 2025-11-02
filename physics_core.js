import { state } from "./state.js";
import { applyGravity } from "./physics_gravity.js";
import { resolveCollisions } from "./physics_collisions.js";
import { handleBreakupVelocity, updateExplosionParticles, tidalDisrupt, applyStellarHeating } from "./physics_effects.js";

export function step(dt) {
  const base = Math.min(dt, 1 / 60); dt = base * state.params.timeScale;
  state.time = (state.time || 0) + dt;
  const circles = state.circles;
  const ax = new Array(circles.length).fill(0), ay = new Array(circles.length).fill(0);

  applyGravity(ax, ay, circles, dt);

  for (let i = 0; i < circles.length; i++) {
    const c = circles[i];
    if (!c.static) {
      c.vx += ax[i] * dt; c.vy += ay[i] * dt;
      const drag = (1 - state.params.drag * dt);
      c.vx *= drag; c.vy *= drag;
    }
  }

  for (let i = 0; i < circles.length; i++) { const c = circles[i]; if (!c.static) { c.x += c.vx * dt; c.y += c.vy * dt; } }

  handleBreakupVelocity(circles, dt);
  updateExplosionParticles(circles, dt);
  applyStellarHeating(circles, dt);

  resolveCollisions(circles);
  // remove collision breaking feature

  // Wire distance constraints (linked objects)
  if (state.wires && state.wires.length) {
    const map = new Map(circles.map(c=>[c.id, c]));
    for (const w of state.wires) {
      const A = map.get(w.a), B = map.get(w.b); if (!A || !B) continue;
      const aw = w.aOff ? anchorWorld(A, w.aOff) : A, bw = w.bOff ? anchorWorld(B, w.bOff) : B;
      const dx = bw.x - aw.x, dy = bw.y - aw.y, d = Math.hypot(dx, dy) || 1;
      if (!w.rest || !isFinite(w.rest)) { w.rest = d; if (w.min==null) w.min=0.7; if (w.max==null) w.max=1.3; if (w.stiffness==null) w.stiffness=0.6; }
      let target = d, mn = w.rest*(w.min??0.7), mx = w.rest*(w.max??1.3);
      if (d < mn) target = mn; else if (d > mx) target = mx;
      if (target !== d) {
        const nx = dx / d, ny = dy / d, diff = d - target;
        const wa = A.static ? 0 : 1, wb = B.static ? 0 : 1, wsum = wa + wb; if (wsum === 0) continue;
        const corr = (w.stiffness ?? 0.6) * diff, ca = (wa/wsum) * corr, cb = (wb/wsum) * corr;
        A.x += nx * ca; A.y += ny * ca; B.x -= nx * cb; B.y -= ny * cb;
        const rvx = (B.vx - A.vx), rvy = (B.vy - A.vy), rel = rvx*nx + rvy*ny, damp = 0.5;
        if (!A.static) { A.vx += nx * rel * damp; A.vy += ny * rel * damp; }
        if (!B.static) { B.vx -= nx * rel * damp; B.vy -= ny * rel * damp; }
      }
    }
  }

  for (let i = 0; i < circles.length; i++) {
    const c = circles[i];
    if (c.rotSpeed) { c.rot = (c.rot || 0) + c.rotSpeed * dt; }
  }

  let k = 0;
  const vw = state.canvas.width / state.DPR, vh = state.canvas.height / state.DPR, M = state.params.hugeWorld ? 2000 : 200;
  for (let i = 0; i < circles.length; i++) {
    const c = circles[i], dx = c.x - state.center.x, dy = c.y - state.center.y;
    const d2 = dx * dx + dy * dy, core = state.params.blackHoleCoreRadius + c.r;
    const out = (c.x < -M || c.x > vw + M || c.y < -M || c.y > vh + M);
    if (!c._remove && ((!state.params.blackHoleEnabled || d2 > core * core) && !out)) circles[k++] = c;
  }
  circles.length = k;
  // prune wires that reference missing circles
  const ids = new Set(circles.map(c=>c.id));
  state.wires = (state.wires||[]).filter(w => ids.has(w.a) && ids.has(w.b));
}

function anchorWorld(c, off){ const ang=c?.rot||0, ca=Math.cos(ang), sa=Math.sin(ang); return { x:c.x + (off.ox*ca - off.oy*sa), y:c.y + (off.ox*sa + off.oy*ca) }; }