import { state } from "./state.js";
import { spawnCircleR } from "./physics_spawn.js";
import { playExplosion } from "./sfx.js";

export function resolveCollisions(circles) {
  const gm = state.params.gravityModel;
  if (!(gm === "newton" || gm === "kepler_newton_mix" || gm === "enhanced_newton")) return;
  for (let i = 0; i < circles.length; i++) {
    const A = circles[i];
    for (let j = i + 1; j < circles.length; j++) {
      const B = circles[j];
      if (A._explosionParticle || B._explosionParticle) {
        const bothExpl = A._explosionParticle && B._explosionParticle;
        if (!(bothExpl && state.params.explosionParticleCollisions)) continue;
      }
      // skip collision resolution between clump core and shell of same clump
      if (A.clumpId && B.clumpId && A.clumpId === B.clumpId) {
        const ts = (A.clumpType === "core" && B.clumpType === "shell") || (A.clumpType === "shell" && B.clumpType === "core");
        if (ts) continue;
      }
      const dx = B.x - A.x, dy = B.y - A.y, dist2 = dx * dx + dy * dy, minDist = A.r + B.r;
      if (dist2 > 0 && dist2 < minDist * minDist) {
        const dist = Math.sqrt(dist2) || 1e-6, nx = dx / dist, ny = dy / dist;
        const overlap = (minDist - dist), totalMass = A.m + B.m || 1;
        const sA = !!A.static, sB = !!B.static;
        if (sA && sB) continue;
        if (sA && !sB) { B.x += nx * overlap; B.y += ny * overlap; }
        else if (!sA && sB) { A.x -= nx * overlap; A.y -= ny * overlap; }
        else {
          const pushA = (overlap * (B.m / totalMass)), pushB = (overlap * (A.m / totalMass));
          A.x -= nx * pushA * 0.5; A.y -= ny * pushA * 0.5; B.x += nx * pushB * 0.5; B.y += ny * pushB * 0.5;
        }
        const rvx = B.vx - A.vx, rvy = B.vy - A.vy, rel = rvx * nx + rvy * ny;
        if (rel < 0) {
          // Optional: vanish collided particles (only the impacted ones)
          if (state.params.vanishOnCollision) {
            if (!A.static && !A.bh) A._remove = true;
            if (!B.static && !B.bh) B._remove = true;
            continue;
          }
          // all-collide-clump squish only when originalClumpCollision is OFF
          const clumpSquish = (!state.params.originalClumpCollision) && (A.clumpId && B.clumpId && A.clumpId !== B.clumpId);
          const interClump = (A.clumpId && B.clumpId && A.clumpId !== B.clumpId);
          const momentumHit = !!(state.params.clumpMomentum && interClump);
          let e = momentumHit ? 1 : (clumpSquish ? 0 : (1 - state.params.collideDamping));
          if (state.params.stickyCollisions && !clumpSquish) e = 0; // legacy sticky, but clumpSquish overrides
          const impact = -rel;
          if (sA && !sB) {
            const j = -(1 + e) * rel / (1 / B.m);
            const jx = j * nx, jy = j * ny; B.vx += jx / B.m; B.vy += jy / B.m;
          } else if (!sA && sB) {
            const j = -(1 + e) * rel / (1 / A.m);
            const jx = j * nx, jy = j * ny; A.vx -= jx / A.m; A.vy -= jy / A.m;
          } else {
            const j = -(1 + e) * rel / (1 / A.m + 1 / B.m);
            const jx = j * nx, jy = j * ny;
            A.vx -= jx / A.m; A.vy -= jy / A.m; B.vx += jx / B.m; B.vy += jy / B.m;
          }
          // extra tangential friction when sticky: kill sliding
          if (!momentumHit && ((state.params.stickyCollisions && !sA && !sB) || clumpSquish)) {
            const tx = -ny, ty = nx, vt = rvx * tx + rvy * ty;
            const tangDamp = clumpSquish ? 0.85 : 1.0;
            const jt = -(vt * tangDamp) / (1 / A.m + 1 / B.m);
            A.vx -= (jt * tx) / A.m; A.vy -= (jt * ty) / A.m; B.vx += (jt * tx) / B.m; B.vy += (jt * ty) / B.m;
          }
          // clump core "squish" wobble (disabled for Momentum hits)
          if (!momentumHit && clumpSquish && !sA && !sB) {
            const tx = -ny, ty = nx;
            const amp = Math.min(1.0, overlap * 0.02);
            const phase = (state.time || 0) * 6 + ((A.id ^ B.id) & 7);
            const wob = Math.sin(phase) * amp;
            if (A.clumpType === "core") { A.vx += tx * wob; A.vy += ty * wob; }
            if (B.clumpType === "core") { B.vx -= tx * wob; B.vy -= ty * wob; }
          }
          // Option: permanently disable reclumping by turning off gravity for both clumps
          if (state.params.clumpDisableReclump && A.clumpId && B.clumpId && A.clumpId !== B.clumpId) {
            // Only disable the directly-collided particles, not whole clumps
            const mark = (C) => { C._noGravity = true; C._noClumpCohesion = true; };
            mark(A); mark(B);
          }
          // Clump Explosions: convert collided clump particles to core
          if (state.params.clumpExplosions && impact > (state.params.clumpExplosionThreshold ?? 140)) {
            const toCore = (C, other) => {
              if (C?.clumpId && C.clumpType !== "core" && (!other?.clumpId || other.clumpId !== C.clumpId)) {
                C._origColor = C._origColor || C.color;
                const hotParam = state.params.clumpExplosionHotColor || "hsl(30 100% 60%)";
                C._hotColor = (hotParam === "#000" || hotParam === "#000000") ? "hsl(30 100% 60%)" : hotParam;
                C.clumpType = "core"; C.color = C._hotColor; C.noExplode = true; C.coreGlow = 1; C._fromClumpExplosion = true;
                C._heatT = 0; // seconds since turned hot
              }
            };
            toCore(A, B); toCore(B, A);
            // play sound: either first-hit-only or all-hit based on setting
            if ((state.params.clumpExplosionSound || state.params.clumpExplosionSoundAll) && A.clumpId && B.clumpId && A.clumpId !== B.clumpId) {
              const a = Math.min(A.clumpId, B.clumpId), b = Math.max(A.clumpId, B.clumpId);
              const key = `${a}-${b}`;
              const shouldPlay = state.params.clumpExplosionSoundAll || !state.clumpExplosionSounded.has(key);
              if (shouldPlay) {
                try { playExplosion(Math.min(1, impact / 600), (A.r + B.r) * 0.02); } catch {}
                if (!state.params.clumpExplosionSoundAll) state.clumpExplosionSounded.add(key);
              }
            }
          }
          // Clump vs Clump: apply short repel cooldown to avoid instant re-clumping
          if (!state.params.originalClumpCollision && A.clumpId && B.clumpId && A.clumpId !== B.clumpId && impact > 40) {
            const a = Math.min(A.clumpId, B.clumpId), b = Math.max(A.clumpId, B.clumpId);
            const key = `${a}-${b}`;
            state.clumpCooldowns.set(key, (state.time || 0) + (state.params.clumpReclumpDelay ?? 1.2));
          }
          // Self-clump cooldown: prevent a broken clump from reclumping to itself
          if (A.clumpId && B.clumpId && A.clumpId === B.clumpId && impact > 40) {
            const id = A.clumpId;
            state.clumpCooldowns.set(`${id}-${id}`, (state.time || 0) + (state.params.clumpReclumpDelay ?? 1.2));
          }
          if (state.params.collisionExplosion && !A._fragment && !B._fragment && !sA && !sB && !(A.noExplode || B.noExplode)) {
            const speed = -rel;
            if (
              speed > state.params.collisionExplosionThreshold &&
              (
                (A.r >= (state.params.collisionExplosionMinRadius ?? 1.6) && B.r >= (state.params.collisionExplosionMinRadius ?? 1.6))
                || state.params.smallParticleCollisions
              )
            ) {
              const minR = (state.params.collisionExplosionMinRadius ?? 1.6);
              const bigSmall = (A.r >= B.r * 2.0) ? { big: A, small: B } : (B.r >= A.r * 2.0) ? { big: B, small: A } : null;
              const trailOn = !!state.params.particleCollisionTrail;
              const col = (l)=>`hsl(30 90% ${l}%)`;
              const particlesFor = (C)=> {
                if (bigSmall && C === bigSmall.small) return 5;
                if (A._breakupVel || B._breakupVel) return 5;
                if (state.params.smallParticleCollisions && C.r < minR) return 1;
                return Math.min(180, Math.max(4, Math.round(C.r * C.r * 0.8)));
              };
              const emit = (C, dirSign = 1)=>{
                const N = particlesFor(C);
                if (N <= 1) {
                  const ang = Math.atan2(ny, nx) + (Math.random() - 0.5) * 0.6 * dirSign;
                  const sp = Math.min(220, speed * (0.6 + Math.random() * 0.6));
                  const vx = C.vx + Math.cos(ang) * sp, vy = C.vy + Math.sin(ang) * sp;
                  const p = spawnCircleR(C.x + nx * 1.5 * dirSign, C.y + ny * 1.5 * dirSign, vx, vy, 0.9, col(60));
                  p.exGlow = 1; if (trailOn) p.hotTrail = 1; p._explosionParticle = true; p._explLife = 0;
                } else {
                  for (let k = 0; k < N; k++) {
                    const ang = Math.atan2(ny, nx) + (Math.random() - 0.5) * Math.PI;
                    const sp = Math.min(600, speed * (0.8 + Math.random() * 0.6));
                    const vx = C.vx + Math.cos(ang) * sp, vy = C.vy + Math.sin(ang) * sp;
                    const p = spawnCircleR(C.x + nx * 2, C.y + ny * 2, vx, vy, 0.9, col(60));
                    p.exGlow = 1; if (trailOn) p.hotTrail = 1; p._explosionParticle = true; p._explLife = 0;
                  }
                }
              };
              if (bigSmall) { emit(bigSmall.small, 1); } else { emit(A, 1); emit(B, -1); }
              const RATIO = 2.0;
              if (A.r >= B.r * RATIO) { B._fragment = true; B._remove = true; }
              else if (B.r >= A.r * RATIO) { A._fragment = true; A._remove = true; }
              else { A._fragment = true; B._fragment = true; A._remove = true; B._remove = true; }
              try { playExplosion(Math.min(1, speed / 600), (A.r + B.r) * 0.02 * (state.params.smallParticleCollisions ? 0.6 : 1)); } catch {}
            }
          }
          // Defer clump locking after collisions so it doesn't lock mid-throw/impact
          if (state.params.clumpLock) {
            const t = (state.time || 0) + (state.params.clumpLockDelay ?? 0.8);
            if (A.clumpId) A._lockEligibleAt = t;
            if (B.clumpId) B._lockEligibleAt = t;
          }
        }
      }
    }
  }
}