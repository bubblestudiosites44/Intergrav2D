import { state } from "./state.js";

export function resize() {
  const canvas = state.canvas, ctx = state.ctx, DPR = state.DPR;
  const rect = canvas.getBoundingClientRect();
  state.W = Math.max(1, Math.floor(rect.width * DPR));
  state.H = Math.max(1, Math.floor(rect.height * DPR));
  canvas.width = state.W; canvas.height = state.H;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  state.center.x = state.W / (2 * DPR); state.center.y = state.H / (2 * DPR);
  state.trailCanvas.width = Math.max(1, Math.floor(state.W / DPR));
  state.trailCanvas.height = Math.max(1, Math.floor(state.H / DPR));
  state.objCanvas.width = Math.max(1, Math.floor(state.W / DPR));
  state.objCanvas.height = Math.max(1, Math.floor(state.H / DPR));
  clearTrails();
}
window.addEventListener("resize", resize);

function drawBackground() {
  const DPR = state.DPR;
  state.ctx.fillStyle = "#0E0B04";
  state.ctx.fillRect(0, 0, state.canvas.width / DPR, state.canvas.height / DPR);
}

function renderMenuBackground() {
  // clean black
  drawBackground();
  const DPR = state.DPR;
  const vw = state.canvas.width / DPR, vh = state.canvas.height / DPR;
  const cx = vw / 2, cy = vh / 2;
  const t = performance.now() * 0.001;
  const ctx = state.ctx;
  // central star glow
  ctx.save();
  const R = 26, G = ctx.createRadialGradient(cx, cy, R * 0.2, cx, cy, R * 3.2);
  G.addColorStop(0, "rgba(220,240,255,1)"); // Light blue center
  G.addColorStop(0.4, "rgba(100,160,255,0.9)"); // Mid blue glow
  G.addColorStop(1, "rgba(50,100,180,0)"); // Faint blue fade
  ctx.globalCompositeOperation = "lighter";
  ctx.fillStyle = G; ctx.beginPath(); ctx.arc(cx, cy, R * 3.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "rgba(220,240,255,1)"; ctx.beginPath(); ctx.arc(cx, cy, Math.max(10, R * 0.6), 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // simple orbits
  const rings = [
    { r: Math.min(vw, vh) * 0.18, w: 0.6, n: 24, speed: 0.35 },
    { r: Math.min(vw, vh) * 0.3,  w: 0.6, n: 36, speed: -0.22 },
    { r: Math.min(vw, vh) * 0.42, w: 0.6, n: 48, speed: 0.16 },
  ];
  ctx.strokeStyle = "rgba(255,255,255,0.08)";
  ctx.lineWidth = 1;
  for (const ring of rings) { ctx.beginPath(); ctx.arc(cx, cy, ring.r, 0, Math.PI * 2); ctx.stroke(); }
  // orbiting bodies with subtle trails
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < rings.length; i++) {
    const ring = rings[i];
    const count = Math.max(6, Math.floor(ring.n * 0.12));
    for (let k = 0; k < count; k++) {
      const phase = (k / count) * Math.PI * 2 + i * 0.8;
      const ang = phase + t * ring.speed;
      const px = cx + Math.cos(ang) * ring.r;
      const py = cy + Math.sin(ang) * ring.r;
      // small tail
      const tailLen = 26;
      const tx = cx + Math.cos(ang - 0.08) * (ring.r), ty = cy + Math.sin(ang - 0.08) * (ring.r);
      ctx.strokeStyle = "rgba(255,255,255,0.22)";
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(px, py); ctx.stroke();
      // body
      ctx.fillStyle = "rgba(255,255,255,0.9)";
      ctx.beginPath(); ctx.arc(px, py, 2, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();

  // gentle snowfall
  const S = state.menuSnow || (state.menuSnow = []);
  const maxS = Math.min(180, Math.floor(vw * 0.1));
  while (S.length < maxS) S.push({x: Math.random()*vw, y: -Math.random()*vh, vx:(Math.random()*0.2-0.1), vy:0.6+Math.random()*0.8, r: 1 + Math.random()*2, alpha: 0.5 + Math.random()*0.4});
  for (let i=0;i<S.length;i++){ const s=S[i]; s.x+=s.vx; s.y+=s.vy; if(s.y>vh+10){ s.x=Math.random()*vw; s.y=-10; } ctx.fillStyle=`rgba(220,240,255,${s.alpha})`; ctx.beginPath(); ctx.arc(s.x,s.y,s.r,0,Math.PI*2); ctx.fill(); }
}

export function clearTrails(){ state.trailCtx.clearRect(0,0,state.trailCanvas.width,state.trailCanvas.height); }
state.clearTrails = clearTrails;

export function setZoom(z) {
  state.zoom = Math.min(state.ZOOM_MAX, Math.max(state.ZOOM_MIN, z));
}

export function zoomAbout(targetZoom, screenPt, worldPt) {
  const tz = Math.min(state.ZOOM_MAX, Math.max(state.ZOOM_MIN, targetZoom));
  state.targetZoom = tz;
  state._zoomFocusScreen = screenPt;
  state._zoomFocusWorld = worldPt || { x: screenPt.x / state.zoom + state.cam.x, y: screenPt.y / state.zoom + state.cam.y };
}

export function drawField(targetCtx) {
  const DPR = state.DPR;
  const vw = state.canvas.width / DPR, vh = state.canvas.height / DPR;
  const step = 48, dot = 2, scale = 0.0006;
  const startX = state.cam.x + step * 0.5, startY = state.cam.y + step * 0.5;
  targetCtx.save();
  for (let y = startY; y < state.cam.y + vh; y += step) {
    for (let x = startX; x < state.cam.x + vw; x += step) {
      let ax = 0, ay = 0;
      for (let i = 0; i < state.circles.length; i++) {
        const c = state.circles[i], dx = c.x - x, dy = c.y - y;
        const rsq = dx*dx + dy*dy + state.params.softening, r = Math.sqrt(rsq);
        const invR3 = 1 / (rsq * r); const f = state.params.gravity * c.m * invR3;
        ax += dx * f; ay += dy * f;
      }
      if (state.params.blackHoleEnabled && state.params.centralMass > 0) {
        const dx = state.center.x - x, dy = state.center.y - y;
        const rsq = dx*dx + dy*dy + state.params.softening, r = Math.sqrt(rsq);
        const invR3 = 1 / (rsq * r); const f = state.params.gravity * state.params.centralMass * invR3;
        ax += dx * f; ay += dy * f;
      }
      const mag = Math.hypot(ax, ay);
      const a = Math.max(0, Math.min(0.6, mag * scale));
      if (a > 0.02) { targetCtx.fillStyle = `rgba(255,255,255,${a})`; targetCtx.fillRect(x - dot/2, y - dot/2, dot, dot); }
    }
  }
  targetCtx.restore();
}

export function drawObjectHalos(targetCtx){
  targetCtx.save(); targetCtx.globalCompositeOperation = "lighter";
  for (let i=0;i<state.circles.length;i++){
    const c=state.circles[i]; if (!isCircleVisible(c.x,c.y,Math.max(60, c.r*18))) continue;
    const maxR = Math.max(60, c.r*18);
    const g = targetCtx.createRadialGradient(c.x, c.y, c.r*0.5, c.x, c.y, maxR);
    const a = Math.min(0.25, 0.02 + c.m * 0.000002);
    g.addColorStop(0, `rgba(255,255,255,${a})`);
    g.addColorStop(1, "rgba(255,255,255,0)");
    targetCtx.fillStyle = g; targetCtx.beginPath();
    targetCtx.arc(c.x, c.y, maxR, 0, Math.PI*2); targetCtx.fill();
  }
  targetCtx.restore();
}

function drawExplosionGlow(targetCtx){
  targetCtx.save(); targetCtx.globalCompositeOperation = "lighter";
  for (let i=0;i<state.circles.length;i++){ const c=state.circles[i]; if(!(c.exGlow>0)) continue;
    if (!isCircleVisible(c.x,c.y,Math.max(26, c.r*12))) continue;
    const glow = (c.coreGlow == null ? 1 : c.coreGlow);
    const a = Math.min(0.35, (0.1 + (c.r*0.06)) * Math.max(0, glow));
    const R = Math.max(26, c.r * 12);
    const g = targetCtx.createRadialGradient(c.x, c.y, c.r*0.3, c.x, c.y, R);
    g.addColorStop(0, `rgba(255,160,60,${a})`); g.addColorStop(1, "rgba(255,160,60,0)");
    targetCtx.fillStyle = g; targetCtx.beginPath(); targetCtx.arc(c.x,c.y,R,0,Math.PI*2); targetCtx.fill();
  }
  targetCtx.restore();
}

function drawClumpExplosionGlow(targetCtx){
  if (!state.params.clumpExplosionGlow) return;
  targetCtx.save(); targetCtx.globalCompositeOperation = "lighter";
  for (let i=0;i<state.circles.length;i++){ const c=state.circles[i]; if(!c._fromClumpExplosion) continue;
    if (!isCircleVisible(c.x,c.y,Math.max(26, c.r*12))) continue;
    const glow = (c.coreGlow == null ? 1 : c.coreGlow);
    const a = Math.min(0.35, (0.1 + (c.r*0.06)) * Math.max(0, glow));
    const R = Math.max(26, c.r * 12);
    const g = targetCtx.createRadialGradient(c.x, c.y, c.r*0.3, c.x, c.y, R);
    g.addColorStop(0, `rgba(255,160,60,${a})`); g.addColorStop(1, "rgba(255,160,60,0)");
    targetCtx.fillStyle = g; targetCtx.beginPath(); targetCtx.arc(c.x,c.y,R,0,Math.PI*2); targetCtx.fill();
  }
  targetCtx.restore();
}

function drawStarGlows(targetCtx){
  targetCtx.save(); targetCtx.globalCompositeOperation = "lighter";
  for (let i=0;i<state.circles.length;i++){
    const c = state.circles[i]; if (!c.starGlow && !c.star) continue;
    if (!isCircleVisible(c.x,c.y, Math.max(40, (c.r||1)*20))) continue;
    const R = Math.max(40, (c.r||1) * 22), a = 0.22 + 0.18*(c.starGlow||0) + (c.star?0.12:0);
    const g = targetCtx.createRadialGradient(c.x,c.y,(c.r||1)*0.4, c.x,c.y, R);
    g.addColorStop(0, `rgba(255,120,60,${Math.min(0.9,a)})`); g.addColorStop(1, "rgba(255,120,60,0)");
    targetCtx.fillStyle = g; targetCtx.beginPath(); targetCtx.arc(c.x,c.y,R,0,Math.PI*2); targetCtx.fill();
  }
  targetCtx.restore();
}

export function drawAimOverlay(targetCtx) {
  const sx = state.aimStart.x, sy = state.aimStart.y, cx = state.aimCurr.x, cy = state.aimCurr.y;
  const dx = sx - cx, dy = sy - cy; const len = Math.hypot(dx, dy); if (len < 1) return;
  targetCtx.save(); targetCtx.translate(0.5, 0.5);
  targetCtx.strokeStyle = "rgba(255,255,255,0.9)"; targetCtx.fillStyle = "rgba(255,255,255,0.9)"; targetCtx.lineWidth = 1;
  targetCtx.beginPath(); targetCtx.moveTo(sx, sy); targetCtx.lineTo(cx, cy); targetCtx.stroke();
  const ang = Math.atan2(dy, dx); const ah = Math.min(18, 6 + len * 0.1); const aw = Math.max(6, Math.min(12, ah * 0.6));
  // Curved trajectory preview under gravity
  const speed = Math.min(state.params.maxLaunchSpeed, len * state.params.launchPower);
  let px = sx, py = sy, vx = Math.cos(ang) * speed, vy = Math.sin(ang) * speed;
  const dt = 0.02, steps = 120, G = state.params.gravity, soft = state.params.softening;
  targetCtx.strokeStyle = "rgba(255,0,0,0.45)";
  targetCtx.lineWidth = 1; targetCtx.beginPath(); targetCtx.moveTo(px, py);
  for (let i = 0; i < steps; i++) {
    let ax = 0, ay = 0;
    // attraction from bodies (respect white holes)
    for (let k = 0; k < state.circles.length; k++) {
      const c = state.circles[k]; const dx = c.x - px, dy = c.y - py;
      const rsq = dx*dx + dy*dy + soft, r = Math.sqrt(rsq), invR3 = 1 / (rsq * r);
      const sign = (c.whiteHole ? -1 : 1);
      const f = G * c.m * invR3 * sign;
      ax += dx * f; ay += dy * f;
    }
    // central mass if enabled (respect central white-hole toggle)
    if (state.params.blackHoleEnabled && state.params.centralMass > 0) {
      const dx0 = state.center.x - px, dy0 = state.center.y - py;
      const rsq0 = dx0*dx0 + dy0*dy0 + soft, r0 = Math.sqrt(rsq0), invR30 = 1 / (rsq0 * r0);
      const sign0 = (state.params.whiteHole ? -1 : 1);
      const f0 = G * state.params.centralMass * invR30 * sign0;
      ax += dx0 * f0; ay += dy0 * f0;
    }
    // approximate clump spin damping for preview (tighter arcs when high damping)
    if ((state.params.clumpSpinDamp ?? 0) > 0.001) {
      // find dominant nearby clump centroid
      let counts = new Map(), sums = new Map();
      const Rn = 120, Rn2 = Rn*Rn;
      for (let k = 0; k < state.circles.length; k++) {
        const c = state.circles[k]; if (!c.clumpId) continue;
        const dx = c.x - px, dy = c.y - py; if (dx*dx + dy*dy > Rn2) continue;
        counts.set(c.clumpId, (counts.get(c.clumpId) || 0) + 1);
        const sum = sums.get(c.clumpId) || {mx:0,my:0};
        sum.mx += c.x; sum.my += c.y; sums.set(c.clumpId, sum);
      }
      let bestId = null, bestCnt = 0;
      counts.forEach((v,k)=>{ if(v>bestCnt){ bestCnt=v; bestId=k; } });
      if (bestId != null) {
        const s = sums.get(bestId), cx = s.mx / bestCnt, cy = s.my / bestCnt;
        const dx = cx - px, dy = cy - py, r = Math.hypot(dx,dy) || 1e-6;
        const ux = dx / r, uy = dy / r, tx = -uy, ty = ux;
        const vt = vx * tx + vy * ty;
        const damp = Math.max(0, Math.min(1.2, state.params.clumpSpinDamp));
        vx -= tx * vt * damp * Math.min(1, dt * 2);
        vy -= ty * vt * damp * Math.min(1, dt * 2);
      }
    }
    vx += ax * dt; vy += ay * dt; px += vx * dt; py += vy * dt;
    targetCtx.lineTo(px, py);
    if (i % 8 === 0 && (px < -2000 || py < -2000 || px > 1e5 || py > 1e5)) break;
  }
  targetCtx.stroke();
  targetCtx.strokeStyle = "rgba(255,255,255,0.9)";
  targetCtx.beginPath();
  targetCtx.moveTo(sx, sy);
  targetCtx.lineTo(sx - Math.cos(ang - 0.35) * ah, sy - Math.sin(ang - 0.35) * ah);
  targetCtx.lineTo(sx - Math.cos(ang + 0.35) * ah, sy - Math.sin(ang + 0.35) * ah);
  targetCtx.closePath(); targetCtx.fill();
  targetCtx.beginPath(); targetCtx.arc(sx, sy, Math.max(2, state.params.spawnRadius), 0, Math.PI * 2); targetCtx.stroke();
  targetCtx.restore();
}

function anchorWorld(c, off){ const ang=c?.rot||0, ca=Math.cos(ang), sa=Math.sin(ang); return { x:c.x + (off.ox*ca - off.oy*sa), y:c.y + (off.ox*sa + off.oy*ca) }; }

/* add: visibility helper for 2D culling */
function isCircleVisible(x, y, r=0){
  const vw = state.canvas.width / state.DPR, vh = state.canvas.height / state.DPR;
  const ww = vw / state.zoom, wh = vh / state.zoom;
  const xmin = state.cam.x - r, ymin = state.cam.y - r;
  const xmax = state.cam.x + ww + r, ymax = state.cam.y + wh + r;
  return x >= xmin && x <= xmax && y >= ymin && y <= ymax;
}

function rockVerts(c){
  if (c._rockVerts) return c._rockVerts;
  let s = (c.id * 9301 + 49297) % 233280; const rnd=()=> (s = (s*9301+49297)%233280) / 233280;
  const n = 7 + ((c.id % 4)|0), R = c.r; const v=[];
  for(let i=0;i<n;i++){ const a=i/n*2*Math.PI + rnd()*0.2, m=0.7+rnd()*0.5; v.push({x:Math.cos(a)*R*m, y:Math.sin(a)*R*m}); }
  return (c._rockVerts = v);
}

export function render() {
  if (state.appPhase === "menu") { renderMenuBackground(); return; }
  drawBackground();

  if (state.params.endlessTrails) {
    // accumulate lines forever
  } else {
    state.trailCtx.fillStyle = "#0E0B04";
    state.trailCtx.fillRect(0, 0, state.trailCanvas.width, state.trailCanvas.height);
  }

  state.objCtx.clearRect(0, 0, state.objCanvas.width, state.objCanvas.height);
  state.objCtx.setTransform(state.zoom,0,0,state.zoom,-state.cam.x*state.zoom,-state.cam.y*state.zoom);
  state.trailCtx.setTransform(state.zoom,0,0,state.zoom,-state.cam.x*state.zoom,-state.cam.y*state.zoom);

  // slightly visible border at despawn bounds
  state.objCtx.save();
  state.objCtx.strokeStyle = "rgba(255,255,255,0.15)";
  state.objCtx.lineWidth = 1 / state.zoom;
  state.objCtx.setLineDash([6 / state.zoom, 6 / state.zoom]);
  { const M = state.params.hugeWorld ? 2000 : 200, vw = state.canvas.width / state.DPR, vh = state.canvas.height / state.DPR;
    state.objCtx.strokeRect(-M, -M, vw + 2 * M, vh + 2 * M); }
  state.objCtx.restore();

  if (state.params.blackHoleEnabled && !state.params.centralStar) {
    if (isCircleVisible(state.center.x, state.center.y, state.params.blackHoleRadius))
      { state.objCtx.strokeStyle = "#fff"; state.objCtx.lineWidth = 1;
        state.objCtx.beginPath();
        state.objCtx.arc(state.center.x, state.center.y, state.params.blackHoleRadius, 0, Math.PI * 2);
        state.objCtx.stroke();
      }
  } else if (state.params.blackHoleEnabled && state.params.centralStar) {
    if (isCircleVisible(state.center.x, state.center.y, (state.params.centralStarRadius || 32)*3.2)) {
      const cx = state.center.x, cy = state.center.y, R = state.params.centralStarRadius || 32;
      const g = state.objCtx.createRadialGradient(cx, cy, R * 0.2, cx, cy, R * 3.2);
      g.addColorStop(0, "rgba(255,255,220,1)");
      g.addColorStop(0.4, "rgba(255,210,120,0.9)");
      g.addColorStop(1, "rgba(255,170,60,0)");
      state.objCtx.save();
      state.objCtx.globalCompositeOperation = "lighter";
      state.objCtx.fillStyle = g;
      state.objCtx.beginPath(); state.objCtx.arc(cx, cy, R * 3.2, 0, Math.PI * 2); state.objCtx.fill();
      state.objCtx.fillStyle = "rgba(255,255,240,1)";
      state.objCtx.beginPath(); state.objCtx.arc(cx, cy, Math.max(12, R * 0.6), 0, Math.PI * 2); state.objCtx.fill();
      state.objCtx.restore();
    }
  }

  if (state.params.showObjectFields) drawObjectHalos(state.objCtx);
  if (state.params.explosionGlow) drawExplosionGlow(state.objCtx);
  drawClumpExplosionGlow(state.objCtx);
  drawStarGlows(state.objCtx);

  if (!state.params.centralStar) {
    state.objCtx.strokeStyle = "#fff"; state.objCtx.lineWidth = 1;
    state.objCtx.beginPath(); state.objCtx.arc(state.center.x, state.center.y, state.params.blackHoleCoreRadius, 0, Math.PI * 2); state.objCtx.fill(); state.objCtx.stroke();
  }

  // draw wires (thin lines between connected objects)
  if (state.wires && state.wires.length) {
    state.objCtx.strokeStyle = "rgba(255,255,255,0.6)";
    state.objCtx.lineWidth = 0.8 / state.zoom;
    for (const w of state.wires) {
      const a = state.circles.find(c=>c.id===w.a), b = state.circles.find(c=>c.id===w.b); if (!a || !b) continue;
      if (!(isCircleVisible(a.x,a.y,a.r) || isCircleVisible(b.x,b.y,b.r))) continue;
      const ap = w.aOff ? anchorWorld(a, w.aOff) : {x:a.x,y:a.y}, bp = w.bOff ? anchorWorld(b, w.bOff) : {x:b.x,y:b.y};
      state.objCtx.beginPath(); state.objCtx.moveTo(ap.x, ap.y); state.objCtx.lineTo(bp.x, bp.y); state.objCtx.stroke();
    }
  }
  // live preview while dragging in Wire mode
  if (state.wireDragging && state.wireStartId && state.wirePreview) {
    const a = state.circles.find(c=>c.id===state.wireStartId);
    if (a) {
      state.objCtx.strokeStyle = "rgba(255,255,255,0.35)";
      state.objCtx.lineWidth = 0.8 / state.zoom;
      state.objCtx.setLineDash([4 / state.zoom, 4 / state.zoom]);
      state.objCtx.beginPath(); state.objCtx.moveTo(a.x, a.y); state.objCtx.lineTo(state.wirePreview.x, state.wirePreview.y); state.objCtx.stroke();
      state.objCtx.setLineDash([]);
    }
  }

  for (let i = 0; i < state.circles.length; i++) {
    const c = state.circles[i];
    if (!isCircleVisible(c.x, c.y, c.r)) { c.px = c.x; c.py = c.y; continue; }
    const col = c.color || "#ffffff";
    state.objCtx.fillStyle = col; state.objCtx.strokeStyle = col; state.objCtx.lineWidth = 1;
    let drewRock = false;

    // special render for spawned black/white holes
    if (c.bh) {
      const R = c.bhVisualR || 24;
      state.objCtx.save();
      state.objCtx.strokeStyle = c.whiteHole ? "rgba(200,220,255,0.9)" : "#fff";
      state.objCtx.lineWidth = 1;
      state.objCtx.beginPath(); state.objCtx.arc(c.x, c.y, R, 0, Math.PI * 2); state.objCtx.stroke();
      state.objCtx.beginPath(); state.objCtx.arc(c.x, c.y, Math.max(2, c.r), 0, Math.PI * 2);
      state.objCtx.fillStyle = c.whiteHole ? "rgba(230,240,255,0.9)" : "#fff";
      state.objCtx.fill();
      state.objCtx.restore();
      // trails for BH not needed; continue to position update below
    } else if (c.shape === "cube" || c.shape === "triangle") {
      state.objCtx.save();
      state.objCtx.translate(c.x, c.y);
      if (c.rot) state.objCtx.rotate(c.rot);
      if (c.shape === "cube") {
        const s = c.r * 2;
        state.objCtx.beginPath(); state.objCtx.rect(-s/2, -s/2, s, s); state.objCtx.fill(); state.objCtx.stroke();
      } else {
        const R = c.r, a = Math.PI * 2 / 3;
        state.objCtx.beginPath();
        for (let k=0;k<3;k++){ const ang = -Math.PI/2 + k*a; const px = Math.cos(ang)*R, py = Math.sin(ang)*R; if(k===0) state.objCtx.moveTo(px,py); else state.objCtx.lineTo(px,py); }
        state.objCtx.closePath(); state.objCtx.fill(); state.objCtx.stroke();
      }
      state.objCtx.restore();
    } else {
      if ((state.params.rockyClumpParticles && c._fromClumpExplosion) || c.rock) {
        const vs = rockVerts(c); drewRock = true;
        state.objCtx.save(); state.objCtx.translate(c.x, c.y);
        state.objCtx.beginPath(); for (let k=0;k<vs.length;k++){ const p=vs[k]; if(k===0) state.objCtx.moveTo(p.x,p.y); else state.objCtx.lineTo(p.x,p.y); }
        state.objCtx.closePath(); state.objCtx.fill(); state.objCtx.stroke(); state.objCtx.restore();
      } else {
        state.objCtx.beginPath(); state.objCtx.arc(c.x, c.y, c.r, 0, Math.PI * 2); state.objCtx.fill(); state.objCtx.stroke();
      }
    }
    // texture overlay (apply to all particles and shapes)
    if (
      state.params.objectTextures && !c.bh &&
      (state.mercuryTex && state.mercuryTex.complete)
    ) {
      state.objCtx.save();
      state.objCtx.translate(c.x, c.y);
      if (c.rot) state.objCtx.rotate(c.rot);
      state.objCtx.beginPath();
      if (drewRock) { const vs = rockVerts(c); for(let k=0;k<vs.length;k++){ const p=vs[k]; if(k===0) state.objCtx.moveTo(p.x,p.y); else state.objCtx.lineTo(p.x,p.y); } state.objCtx.closePath(); }
      else if (c.shape === "cube") {
        const s = c.r * 2;
        state.objCtx.beginPath(); state.objCtx.rect(-s/2, -s/2, s, s);
      } else if (c.shape === "triangle") {
        const R = c.r, a = Math.PI * 2 / 3;
        for (let k=0;k<3;k++){ const ang = -Math.PI/2 + k*a; const px = Math.cos(ang)*R, py = Math.sin(ang)*R; if(k===0) state.objCtx.moveTo(px,py); else state.objCtx.lineTo(px,py); }
        state.objCtx.closePath();
      } else {
        state.objCtx.arc(0, 0, c.r, 0, Math.PI * 2);
      }
      state.objCtx.clip();
      state.objCtx.rotate((Date.now()*0.00015) + (c.id*0.37));
      state.objCtx.globalAlpha = 0.7;
      state.objCtx.drawImage(state.mercuryTex, -c.r, -c.r, c.r*2, c.r*2);
      state.objCtx.restore();
    }
    if (state.params.endlessTrails) {
      if (c.px !== undefined && (isCircleVisible(c.x,c.y,c.r) || isCircleVisible(c.px,c.py,c.r))) { state.trailCtx.strokeStyle = col; state.trailCtx.lineWidth = 1; state.trailCtx.beginPath(); state.trailCtx.moveTo(c.px, c.py); state.trailCtx.lineTo(c.x, c.y); state.trailCtx.stroke(); }
    }
    // hot collision particle trail overlay (additive orange streak)
    if (c.hotTrail > 0 && state.params.endlessTrails) {
      state.trailCtx.save();
      state.trailCtx.globalCompositeOperation = "lighter";
      state.trailCtx.strokeStyle = `rgba(255,140,40,${Math.min(0.9, c.hotTrail)})`;
      state.trailCtx.lineWidth = Math.max(1, c.r * 0.8);
      if (c.px !== undefined) { state.trailCtx.beginPath(); state.trailCtx.moveTo(c.px, c.py); state.trailCtx.lineTo(c.x, c.y); state.trailCtx.stroke(); }
      state.trailCtx.restore();
    }
    c.px = c.x; c.py = c.y;
  }

  if (state.params.showOrbitConnections) {
    const cs=state.circles, G=state.params.gravity; state.objCtx.strokeStyle="rgba(255,255,255,0.28)"; state.objCtx.lineWidth=0.75;
    for(let i=0;i<cs.length;i++){ const A=cs[i]; let links=0;
      for(let j=0;j<cs.length&&links<2;j++){ if(i===j) continue; const B=cs[j]; if(A.m<B.m) continue;
        const dx=B.x-A.x, dy=B.y-A.y, r=Math.hypot(dx,dy); if(r< A.r+B.r || r>260) continue;
        const rx=dx/r, ry=dy/r, rvx=B.vx-A.vx, rvy=B.vy-A.vy, vrel=Math.hypot(rvx,rvy)||1e-6;
        const tang=Math.abs(rvx*rx+rvy*ry)/vrel; if(tang>0.35) continue;
        const vc=Math.sqrt(Math.max(1e-6, G*(A.m+B.m)/r)); if(Math.abs(vrel-vc)/vc<0.45){
          state.objCtx.beginPath(); state.objCtx.moveTo(A.x,A.y); state.objCtx.lineTo(B.x,B.y); state.objCtx.stroke(); links++; }
      }
    }
  }

  if (state.aiming) drawAimOverlay(state.objCtx);
  state.objCtx.setTransform(1,0,0,1,0,0); state.trailCtx.setTransform(1,0,0,1,0,0);

  const DPR = state.DPR;
  const vw = state.canvas.width / DPR, vh = state.canvas.height / DPR;
  if (vw <= 0 || vh <= 0) return;
  // draw 1:1 without screen-space scaling
  const vwI = Math.max(1, Math.floor(vw)), vhI = Math.max(1, Math.floor(vh));
  const swTrail = Math.max(1, Math.min(vwI, Math.floor(state.trailCanvas.width)));
  const shTrail = Math.max(1, Math.min(vhI, Math.floor(state.trailCanvas.height)));
  const swObj = Math.max(1, Math.min(vwI, Math.floor(state.objCanvas.width)));
  const shObj = Math.max(1, Math.min(vhI, Math.floor(state.objCanvas.height)));
  if (state.params.pixelGrav) {
    const scale = 3; // pixel size factor
    const pcw = Math.max(1, Math.floor(vwI / scale));
    const pch = Math.max(1, Math.floor(vhI / scale));
    const pc = state.pixelCanvas, pctx = state.pixelCtx;
    pc.width = pcw; pc.height = pch;
    pctx.imageSmoothingEnabled = false;
    pctx.clearRect(0, 0, pcw, pch);
    try { pctx.drawImage(state.trailCanvas, 0, 0, swTrail, shTrail, 0, 0, pcw, pch); } catch {}
    try { pctx.drawImage(state.objCanvas, 0, 0, swObj, shObj, 0, 0, pcw, pch); } catch {}
    state.ctx.imageSmoothingEnabled = false;
    state.ctx.clearRect(0, 0, vwI, vhI);
    state.ctx.drawImage(pc, 0, 0, pcw, pch, 0, 0, vwI, vhI);
  } else {
    try { state.ctx.drawImage(state.trailCanvas, 0, 0, swTrail, shTrail, 0, 0, swTrail, shTrail); } catch {}
    try { state.ctx.drawImage(state.objCanvas, 0, 0, swObj, shObj, 0, 0, swObj, shObj); } catch {}
  }
  // black hole lensing warp (screen-space)
  if (state.params.blackHoleWarp && state.params.blackHoleEnabled && !state.params.centralStar) {
    const cx = state.center.x, cy = state.center.y, R = state.params.blackHoleWarpRadius;
    const wc = state.warpCanvas, wctx = state.warpCtx;
    const vw2 = vwI, vh2 = vhI;
    if (vw2 > 0 && vh2 > 0) { wc.width = vw2; wc.height = vh2; wctx.clearRect(0,0,vw2,vh2); wctx.drawImage(state.ctx.canvas,0,0,vw2,vh2); }
    const N = 28, k = state.params.blackHoleWarpStrength;
    state.ctx.save();
    for (let i=0;i<N;i++){
      const r0 = (i/N)*R, r1 = ((i+1)/N)*R, rm = (r0+r1)*0.5, t = rm/R, s = 1 - k*(1 - t)*(1 - t);
      state.ctx.save();
      state.ctx.beginPath(); state.ctx.arc(cx,cy,r1,0,Math.PI*2);
      state.ctx.arc(cx,cy,r0,0,Math.PI*2,true); state.ctx.clip();
      state.ctx.translate(cx,cy); state.ctx.scale(s,s); state.ctx.translate(-cx,-cy);
      state.ctx.drawImage(wc,0,0);
      state.ctx.restore();
    }
    state.ctx.restore();
  }
}

state.render = render;