import { state } from "./state.js";
import { spawnCircleR } from "./physics_spawn.js";
import { playExplosion } from "./sfx.js";

export function handleBreakupVelocity(circles, dt) {
  for (let i = 0; i < circles.length; i++) {
    const c = circles[i]; const bv = c._breakupVel; if (!bv) continue;
    bv.t = (bv.t || 0) + dt; bv.s = Math.min((bv.s || 0) + 40 * dt, 600);
    if (!bv.ejectDone && bv.t > 2.3) {
      const N = Math.max(60, Math.min(200, Math.round(c.r * 8)));
      for (let k = 0; k < N; k++) {
        const a = 2 * Math.PI * k / N, sp = 180 + 120 * Math.random();
        const vx = c.vx + Math.cos(a) * sp, vy = c.vy + Math.sin(a) * sp;
        spawnCircleR(c.x + Math.cos(a) * c.r * 0.6, c.y + Math.sin(a) * c.r * 0.6, vx, vy, 1.0, c.color);
      }
      bv.ejectDone = true;
    }
    if (!bv.explodeDone && bv.t > 2.6) {
      const N2 = 120;
      for (let k = 0; k < N2; k++) {
        const a = Math.random() * 2 * Math.PI, sp = 300 + 300 * Math.random();
        const p = spawnCircleR(c.x, c.y, c.vx + Math.cos(a) * sp, c.vy + Math.sin(a) * sp, 0.9, "hsl(30 90% 60%)");
        p.exGlow = 1; p.hotTrail = 1; p._explosionParticle = true; p._explLife = 0;
      }
      c._remove = true; bv.explodeDone = true; try { playExplosion(1, c.r * 0.03); } catch {}
    }
  }
}

export function updateExplosionParticles(circles, dt) {
  let explCount = 0;
  for (let i = 0; i < circles.length; i++) { const c = circles[i]; if (c._explosionParticle && !c._fadeOut) explCount++; }

  for (let i = 0; i < circles.length; i++) {
    const c = circles[i];
    // Clump explosion cooling: fade glow and color back after delay
    if (c._fromClumpExplosion) {
      c._heatT = (c._heatT || 0) + dt;
      const delay = state.params.clumpCoolDelay ?? 10, dur = Math.max(0.001, state.params.clumpCoolDuration ?? 6);
      const t = Math.max(0, (c._heatT - delay) / dur);
      if (t > 0) {
        c.coreGlow = Math.max(0, 1 - Math.min(1, t));
        const hot = isDarkColor(c._hotColor) ? "hsl(30 100% 60%)" : c._hotColor;
        const orig = isDarkColor(c._origColor) ? "#ffffff" : c._origColor;
        const A = parseHsl(hot), B = parseHsl(orig);
        if (A && B) {
          c.color = lerpHsl(hot, lightenHsl(orig, 6), Math.min(1, t));
        } else {
          // fallback: simple step blend to original after halfway
          c.color = (t > 0.5) ? orig : hot;
        }
      }
    }
    if (c.exGlow) c.exGlow = Math.max(0, c.exGlow - dt * 0.6);
    if (c.hotTrail) c.hotTrail = Math.max(0, c.hotTrail - dt * 1.6);
    if (c._explosionParticle) {
      c._explLife = (c._explLife || 0) + dt;
      if (state.params.lagPreventionOnParticles) {
        const maxLife = 2.2, fadeWindow = 0.7;
        if (!c._fadeOut && c._explLife > (maxLife - fadeWindow)) { c._fadeOut = true; c._fadeT = Math.max(c._fadeT||0, c._explLife - (maxLife - fadeWindow)); }
        if (!c._fadeOut && explCount > 600 && c._explLife > 0.2 && Math.random() < Math.min(0.9, (explCount - 600) / 600)) { c._fadeOut = true; c._fadeT = 0; }
      }
      if (c._explLife > 0.4 && !c._explHandled) {
        c._explHandled = true;
        if (state.params.lagPreventionOnParticles) {
          if (Math.random() < 0.40) { c._fadeOut = true; c._fadeT = 0; }
        }
      }
      if (c._fadeOut) {
        c._fadeT = (c._fadeT || 0) + dt;
        c.r *= (1 - Math.min(0.2, dt * 0.8));
        c.exGlow = Math.max(0, c.exGlow - dt * 2.2);
        c.hotTrail = Math.max(0, c.hotTrail - dt * 3.0);
        if (c._fadeT > 0.6 || c.r < 0.25) c._remove = true;
      }
    }
  }
}

// --- helpers (local) ---
function parseHsl(str) {
  const m = /^hsl\(\s*([\d.]+)\s+([\d.]+)%\s+([\d.]+)%\s*\)$/i.exec(str || "");
  if (!m) return null; return { h: +m[1], s: +m[2], l: +m[3] };
}
function fmtHsl({h,s,l}){ return `hsl(${(h+360)%360} ${Math.max(0,Math.min(100,s))}% ${Math.max(0,Math.min(100,l))}%)`; }
function lerpHsl(a, b, t) {
  const A = parseHsl(a), B = parseHsl(b); if (!A || !B) return t>=1?b:a;
  const wrap = (ah,bh)=>{ let d=((bh-ah+540)%360)-180; return ah + d*t; };
  return fmtHsl({ h: wrap(A.h,B.h), s: A.s + (B.s-A.s)*t, l: A.l + (B.l-A.l)*t });
}
function lightenHsl(col, dl=6){ const p=parseHsl(col); if(!p) return col; return fmtHsl({h:p.h,s:p.s,l:Math.min(100,p.l+dl)}); }
function isDarkColor(col){ if(!col) return true; const s=String(col).toLowerCase(); if(s==="#000"||s==="#000000") return true; const p=parseHsl(s); return p ? (p.l < 8) : false; }

export function tidalDisrupt() {
  const cR = 60, minN = 3, tR = state.params.blackHoleRadius * 6;
  for (let i = 0; i < state.circles.length; i++) {
    const c = state.circles[i], dx = state.center.x - c.x, dy = state.center.y - c.y, d = Math.hypot(dx, dy);
    if (d > tR || c.r < 4) continue;
    let n = 0;
    for (let j = 0; j < state.circles.length && n < minN; j++) {
      if (j === i) continue; const B = state.circles[j], ddx = c.x - B.x, ddy = c.y - B.y;
      if (ddx * ddx + ddy * ddy < cR * cR) n++;
    }
    if (n >= minN && state.rng() < 0.12 && !c._broken) {
      c._broken = true;
      const rCh = Math.max(1, c.r * 0.35), rRm = Math.max(2, c.r * 0.6); c.r = rRm; c.m = Math.PI * rRm * rRm;
      const invd = d ? 1 / d : 0, ux = dx * invd, uy = dy * invd, tx = -uy, ty = ux, inSp = 120 + 200 * (1 - d / tR), tan = 150;
      const vx = c.vx + ux * inSp + tx * (state.rng() < 0.5 ? tan : -tan), vy = c.vy + uy * inSp + ty * (state.rng() < 0.5 ? tan : -tan);
      state.circles.push({ x: c.x + rCh * tx * 0.5, y: c.y + rCh * ty * 0.5, vx, vy, r: rCh, m: Math.PI * rCh * rCh, color: c.color, id: (Date.now() + i) });
    }
  }
}

export function applyStellarHeating(circles, dt){
  const stars = circles.filter(c=>c.star);
  if (!stars.length) return;
  for (const s of stars){
    const HR = Math.max(40, s.starHeatRadius || 200), HR2 = HR*HR, kick = (s.starHeatStrength||100);
    for (let i=0;i<circles.length;i++){
      const p = circles[i]; if (!p.clumpId || p.clumpId===s.clumpId) continue;
      const dx = p.x - s.x, dy = p.y - s.y, d2 = dx*dx + dy*dy; if (d2 > HR2) continue;
      const r = Math.sqrt(d2)||1, ux = dx/r, uy = dy/r, t = 1 - r/HR;
      if (p.clumpType !== "core" && Math.random() < Math.min(0.35, 0.08 + t*0.4)) {
        p._noClumpCohesion = true;
        p.vx += ux * (kick * (0.5 + t)) * dt;
        p.vy += uy * (kick * (0.5 + t)) * dt;
        p.hotTrail = Math.min(1.2, (p.hotTrail||0) + 0.8*t);
        p.color = "hsl(12 90% 65%)";
        // star-scorch: very close parts can explode off as hot fragments
        p._scorchT = (p._scorchT || 0) + dt;
        if (t > 0.75 && p._scorchT > 0.25 && Math.random() < 0.35 * dt) {
          const tx = -uy, ty = ux, N = 6 + ((Math.random()*10)|0);
          for (let k=0;k<N;k++){ const ang=(Math.random()-0.5)*0.9, sp=220+220*Math.random();
            const jx = ux*sp + tx*sp*0.25*Math.sin(ang), jy = uy*sp + ty*sp*0.25*Math.cos(ang);
            const q = spawnCircleR(p.x, p.y, p.vx + jx, p.vy + jy, 0.6 + Math.random()*0.5, "hsl(30 90% 60%)");
            q.exGlow = 1; q.hotTrail = 1; q._explosionParticle = true; q._explLife = 0; q._noClumpCohesion = true;
          }
          p.r *= 0.7; p.m = Math.PI * p.r * p.r; p._scorchT = 0;
        }
      }
    }
  }
}