import { state } from "./state.js";

export function applyGravity(ax, ay, circles, dt) {
  const soft = state.params.softening, G = state.params.gravity;
  const inactive = circles.map(c => !!c._noGravity);

  function centralAccel(dx0, dy0, mass) {
    const ecc = Math.max(0, Math.min(0.9, state.params.pullEccentricity || 0));
    const ang = ((state.params.pullAngleDeg || 0) * Math.PI) / 180;
    const ca = Math.cos(-ang), sa = Math.sin(-ang);
    const rx = dx0 * ca - dy0 * sa, ry = dx0 * sa + dy0 * ca;
    const ryw = ry * (1 - ecc);
    const ca2 = Math.cos(ang), sa2 = Math.sin(ang);
    const dx = rx * ca2 - ryw * sa2, dy = rx * sa2 + ryw * ca2;

    const rsq = dx * dx + dy * dy + soft;
    const r = Math.sqrt(rsq) || 1e-6;
    const p = Math.max(0.5, Math.min(4.0, state.params.pullPower || 2));
    const invR = 1 / r;
    const factor = (state.params.whiteHole ? -1 : 1) * G * mass * Math.pow(invR, p + 1);

    let fx = dx * factor, fy = dy * factor;

    if (state.params.centerPullMode === "spiral" && (state.params.spiralStrength || 0) > 0) {
      const sgn = state.params.spiralCW ? -1 : 1;
      const sx = -dy * invR, sy = dx * invR;
      const sf = factor * (state.params.spiralStrength || 0) * sgn;
      fx += sx * sf; fy += sy * sf;
    }
    return { fx, fy, dx, dy, r, factor };
  }

  if (state.params.gravityModel === "newton") {
    for (let i = 0; i < circles.length; i++) for (let j = i + 1; j < circles.length; j++) {
      if (inactive[i] || inactive[j]) continue;
      const A = circles[i], B = circles[j], dx = B.x - A.x, dy = B.y - A.y;
      if (A._explosionParticle || B._explosionParticle) continue;
      let pairMul = 1;
      if (A.clumpId && B.clumpId) {
        if (A.clumpId !== B.clumpId) {
          const a = Math.min(A.clumpId, B.clumpId), b = Math.max(A.clumpId, B.clumpId), key = `${a}-${b}`;
          if ((state.clumpCooldowns.get(key) || 0) > (state.time || 0)) pairMul = -0.3;
        } else {
          const keySelf = `${A.clumpId}-${A.clumpId}`;
          if ((state.clumpCooldowns.get(keySelf) || 0) > (state.time || 0)) pairMul = 0.2;
        }
      }
      const rsq = dx * dx + dy * dy + soft, r = Math.sqrt(rsq), invR3 = 1 / (rsq * r);
      const f = G * invR3 * pairMul;
      const sAB = (B.whiteHole ? -1 : 1), sBA = (A.whiteHole ? -1 : 1);
      ax[i] += dx * f * B.m * sAB; ay[i] += dy * f * B.m * sAB;
      ax[j] -= dx * f * A.m * sBA; ay[j] -= dy * f * A.m * sBA;
    }
  } else if (state.params.gravityModel === "kepler_newton_mix") {
    for (let i = 0; i < circles.length; i++) for (let j = i + 1; j < circles.length; j++) {
      if (inactive[i] || inactive[j]) continue;
      const A = circles[i], B = circles[j], dx = B.x - A.x, dy = B.y - A.y;
      if (A._explosionParticle || B._explosionParticle) continue;
      let pairMul = 1;
      if (A.clumpId && B.clumpId) {
        if (A.clumpId !== B.clumpId) {
          const a = Math.min(A.clumpId, B.clumpId), b = Math.max(A.clumpId, B.clumpId), key = `${a}-${b}`;
          if ((state.clumpCooldowns.get(key) || 0) > (state.time || 0)) pairMul = -0.3;
        } else {
          const keySelf = `${A.clumpId}-${A.clumpId}`;
          if ((state.clumpCooldowns.get(keySelf) || 0) > (state.time || 0)) pairMul = 0.2;
        }
      }
      const rsq = dx * dx + dy * dy + soft, r = Math.sqrt(rsq), invR3 = 1 / (rsq * r), f = G * invR3 * pairMul;
      const sAB = (B.whiteHole ? -1 : 1), sBA = (A.whiteHole ? -1 : 1);
      ax[i] += dx * f * B.m * sAB; ay[i] += dy * f * B.m * sAB;
      ax[j] -= dx * f * A.m * sBA; ay[j] -= dy * f * A.m * sBA;
    }
    for (let i = 0; i < circles.length; i++) {
      if (inactive[i]) continue;
      const A = circles[i]; let mx = 0, my = 0, mt = 0, dom = null;
      for (let j = 0; j < circles.length; j++) { if (j === i) continue; const B = circles[j]; mx += B.x * B.m; my += B.y * B.m; mt += B.m; if (!dom || B.m > dom.m) dom = B; }
      if (mt <= 0) continue; const useDom = dom && dom.m > mt * 0.6; const tx = useDom ? dom.x : mx / mt, ty = useDom ? dom.y : my / mt;
      const dx = tx - A.x, dy = ty - A.y, r = Math.hypot(dx, dy); if (!r) continue; const ux = dx / r, uy = dy / r, vr = A.vx * ux + A.vy * uy, k = state.params.keplerRadialDamp;
      A.vx -= ux * vr * k * dt * 2; A.vy -= uy * vr * k * dt * 2;
    }
  } else if (state.params.gravityModel === "exaggerated_visuals") {
    // Newtonian with boosted influence for small objects and reduced softening
    const rSmall = 8, maxBoost = 0.5; // up to +50% pull for the tiniest
    for (let i = 0; i < circles.length; i++) for (let j = i + 1; j < circles.length; j++) {
      if (inactive[i] || inactive[j]) continue;
      const A = circles[i], B = circles[j];
      if (A._explosionParticle || B._explosionParticle) continue;
      const dx = B.x - A.x, dy = B.y - A.y;
      let pairMul = 1;
      if (A.clumpId && B.clumpId) {
        if (A.clumpId !== B.clumpId) {
          const a = Math.min(A.clumpId, B.clumpId), b = Math.max(A.clumpId, B.clumpId), key = `${a}-${b}`;
          if ((state.clumpCooldowns.get(key) || 0) > (state.time || 0)) pairMul = -0.3;
        } else {
          const keySelf = `${A.clumpId}-${A.clumpId}`;
          if ((state.clumpCooldowns.get(keySelf) || 0) > (state.time || 0)) pairMul = 0.2;
        }
      }
      const tA = Math.max(0, Math.min(1, (rSmall - (A.r || 0)) / rSmall));
      const tB = Math.max(0, Math.min(1, (rSmall - (B.r || 0)) / rSmall));
      const boostA = 1 + maxBoost * tA, boostB = 1 + maxBoost * tB;
      const softA = state.params.softening * (0.7 + 0.3 * (1 - tA));
      const softB = state.params.softening * (0.7 + 0.3 * (1 - tB));
      const rsq = dx * dx + dy * dy + 0.5 * (softA + softB);
      const r = Math.sqrt(rsq), invR3 = 1 / (rsq * r);
      const f = G * invR3 * pairMul;
      const sAB = (B.whiteHole ? -1 : 1), sBA = (A.whiteHole ? -1 : 1);
      ax[i] += dx * f * (B.m * boostB) * sAB; ay[i] += dy * f * (B.m * boostB) * sAB;
      ax[j] -= dx * f * (A.m * boostA) * sBA; ay[j] -= dy * f * (A.m * boostA) * sBA;
    }
  } else if (state.params.gravityModel === "enhanced_newton") {
    // Full Newtonian pairwise with clump cooldown modulation
    for (let i = 0; i < circles.length; i++) for (let j = i + 1; j < circles.length; j++) {
      if (inactive[i] || inactive[j]) continue;
      const A = circles[i], B = circles[j], dx = B.x - A.x, dy = B.y - A.y;
      if (A._explosionParticle || B._explosionParticle) continue;
      let pairMul = 1;
      if (A.clumpId && B.clumpId) {
        if (A.clumpId !== B.clumpId) {
          const a = Math.min(A.clumpId, B.clumpId), b = Math.max(A.clumpId, B.clumpId), key = `${a}-${b}`;
          if ((state.clumpCooldowns.get(key) || 0) > (state.time || 0)) pairMul = -0.3;
        } else {
          const keySelf = `${A.clumpId}-${A.clumpId}`;
          if ((state.clumpCooldowns.get(keySelf) || 0) > (state.time || 0)) pairMul = 0.2;
        }
      }
      const rsq = dx * dx + dy * dy + soft, r = Math.sqrt(rsq), invR3 = 1 / (rsq * r), f = G * invR3 * pairMul;
      const sAB = (B.whiteHole ? -1 : 1), sBA = (A.whiteHole ? -1 : 1);
      ax[i] += dx * f * B.m * sAB; ay[i] += dy * f * B.m * sAB;
      ax[j] -= dx * f * A.m * sBA; ay[j] -= dy * f * A.m * sBA;
    }
    // Hierarchical orbit stabilization toward dominant local attractor
    for (let i = 0; i < circles.length; i++) {
      if (inactive[i]) continue;
      const A = circles[i];
      let dom = null, best = 0;
      // consider central mass as competitor
      if (state.params.blackHoleEnabled && state.params.centralMass > 0) {
        const dx0 = state.center.x - A.x, dy0 = state.center.y - A.y, r2 = dx0 * dx0 + dy0 * dy0 + soft;
        best = state.params.centralMass / r2; dom = { x: state.center.x, y: state.center.y, m: state.params.centralMass, _isCenter: true };
      }
      for (let j = 0; j < circles.length; j++) {
        if (j === i) continue;
        const B = circles[j]; if (B._explosionParticle) continue;
        const dx = B.x - A.x, dy = B.y - A.y, r2 = dx * dx + dy * dy + soft, influ = B.m / r2;
        if (influ > best) { best = influ; dom = B; }
      }
      if (!dom) continue;
      const dx = dom.x - A.x, dy = dom.y - A.y, r = Math.hypot(dx, dy) || 1, ux = dx / r, uy = dy / r, tx = -uy, ty = ux;
      // damp radial velocity
      const vr = A.vx * ux + A.vy * uy, kRad = (state.params.keplerRadialDamp ?? 0.5);
      A.vx -= ux * vr * kRad * dt * 2; A.vy -= uy * vr * kRad * dt * 2;
      // steer tangential speed toward circular velocity around dominant
      const vt = A.vx * tx + A.vy * ty, vCirc = Math.sqrt(Math.max(1e-6, G * (dom.m || 0) / r));
      const dv = (vCirc - vt);
      const steer = 0.6; // gentle correction
      A.vx += tx * dv * steer * dt; A.vy += ty * dv * steer * dt;
    }
  } else {
    for (let i = 0; i < circles.length; i++) {
      if (inactive[i]) continue;
      const A = circles[i];
      let fx = 0, fy = 0;
      const useCenter = (state.params.gravityModel === "kepler_central");
      let attractor = null;

      if (!useCenter && circles.length > 1) {
        let idx = -1, bestM = -1;
        for (let j = 0; j < circles.length; j++) { if (j === i) continue; const m = circles[j].m; if (m > bestM) { bestM = m; idx = j; } }
        if (idx >= 0) attractor = circles[idx];
      }

      if (state.params.gravityModel === "gravity_zen") {
        const Rn = state.params.gzenNeighborRadius;
        let sx = 0, sy = 0, cnt = 0;
        for (let j = 0; j < circles.length; j++) { if (j === i) continue;
          const B = circles[j], dx = B.x - A.x, dy = B.y - A.y; if (dx * dx + dy * dy < Rn * Rn) { sx += B.x; sy += B.y; cnt++; }
        }
        const cx = cnt ? sx / cnt : (A.homeX ?? A.x), cy = cnt ? sy / cnt : (A.homeY ?? A.y);
        const dx = cx - A.x, dy = cy - A.y, r = Math.hypot(dx, dy) || 1;
        const ux = dx / r, uy = dy / r, tx = -uy, ty = ux;
        const inv = 1 / (1 + r * 0.015);
        fx += ux * state.params.gzenAttraction * inv; fy += uy * state.params.gzenAttraction * inv;
        fx += tx * state.params.gzenSwirl * inv;     fy += ty * state.params.gzenSwirl * inv;
        const vr = A.vx * ux + A.vy * uy, align = state.params.gzenAlign;
        A.vx -= ux * vr * align * dt * 3; A.vy -= uy * vr * align * dt * 3;
        const damp = Math.max(0, 1 - 0.25 * dt); A.vx *= damp; A.vy *= damp;
      } else if (state.params.gravityModel === "newton_opposition") {
        const Rn = state.params.gzenNeighborRadius;
        let sx = 0, sy = 0, cnt = 0;
        for (let j = 0; j < circles.length; j++) { if (j === i) continue;
          const B = circles[j], dx = B.x - A.x, dy = B.y - A.y; if (dx * dx + dy * dy < Rn * Rn) { sx += B.x; sy += B.y; cnt++; }
        }
        const cx = cnt ? sx / cnt : (A.homeX ?? A.x), cy = cnt ? sy / cnt : (A.homeY ?? A.y);
        const dx = cx - A.x, dy = cy - A.y, r = Math.hypot(dx, dy) || 1;
        const ux = dx / r, uy = dy / r, tx = -uy, ty = ux;
        const inv = 1 / (1 + r * 0.015);
        fx += ux * state.params.gzenAttraction * inv; fy += uy * state.params.gzenAttraction * inv;
        fx += tx * state.params.gzenSwirl * inv;     fy += ty * state.params.gzenSwirl * inv;
        const vr = A.vx * ux + A.vy * uy, align = state.params.gzenAlign;
        A.vx -= ux * vr * align * dt * 3; A.vy -= uy * vr * align * dt * 3;
        const damp = Math.max(0, 1 - 0.25 * dt); A.vx *= damp; A.vy *= damp;
      } else if (useCenter || (!attractor && state.params.blackHoleEnabled && state.params.centralMass > 0)) {
        const c = centralAccel(state.center.x - A.x, state.center.y - A.y, state.params.centralMass);
        fx += c.fx; fy += c.fy;
        if (state.params.centerPullMode === "spiral" && (state.params.spiralStrength || 0) > 0) {
          const sgn = state.params.spiralCW ? -1 : 1, invR = c.r ? 1 / c.r : 0;
          const sx = -c.dy * invR, sy = c.dx * invR; const sf = c.factor * (state.params.spiralStrength || 0) * sgn; fx += sx * sf; fy += sy * sf;
        }
        if (c.r > 1e-6) {
          const ux = c.dx / c.r, uy = c.dy / c.r, vr = A.vx * ux + A.vy * uy, k = state.params.keplerRadialDamp;
          A.vx -= ux * vr * k * dt * 2; A.vy -= uy * vr * k * dt * 2;
        }
      } else if (attractor) {
        const dx = attractor.x - A.x, dy = attractor.y - A.y;
        const rsq = dx * dx + dy * dy + soft, r = Math.sqrt(rsq), invR3 = 1 / (rsq * r);
        const f = G * attractor.m * invR3;
        fx += dx * f; fy += dy * f;
        if (r > 1e-6) {
          const ux = dx / r, uy = dy / r, vr = A.vx * ux + A.vy * uy, k = state.params.keplerRadialDamp;
          A.vx -= ux * vr * k * dt * 2; A.vy -= uy * vr * k * dt * 2;
        }
      }
      ax[i] += fx; ay[i] += fy;
    }
  }

  // Clump stabilizer: gentle cohesion + spin damping to prevent expansion/unraveling
  {
    const groups = new Map();
    for (let i = 0; i < circles.length; i++) {
      const c = circles[i]; if (!c.clumpId) continue;
      let g = groups.get(c.clumpId); if (!g) { g = { m: 0, mx: 0, my: 0, mvx: 0, mvy: 0, idx: [] }; groups.set(c.clumpId, g); }
      g.m += c.m; g.mx += c.x * c.m; g.my += c.y * c.m; g.mvx += c.vx * c.m; g.mvy += c.vy * c.m; g.idx.push(i);
    }
    for (const g of groups.values()) {
      if (g.m <= 0) continue;
      const cx = g.mx / g.m, cy = g.my / g.m, gvx = g.mvx / g.m, gvy = g.mvy / g.m;
      const tough = Math.max(0, Math.min(3, state.params.clumpToughness || 1));
      for (const i of g.idx) {
        const A = circles[i]; 
        if (A.clumpType === "ring") continue; // let rings free-orbit; no clump damping/cohesion
        if (A._noClumpCohesion) continue;
        const dx = cx - A.x, dy = cy - A.y;
        const lockActive = !!(state.params.clumpLock && (A._lockEligibleAt||0) <= (state.time||0));
        const r = Math.hypot(dx, dy) || 1, ux = dx / r, uy = dy / r;
        // cohesion inward (small spring toward centroid)
        const baseK = A.clumpType === "halo" || A.clumpType === "ring" ? 58 : 96;
        const k = (baseK * tough) / (1 + r * 0.02);
        ax[i] += ux * k; ay[i] += uy * k;
        // per-particle rest distance when locked (anti-stretch)
        if (lockActive && A._restR == null) A._restR = r;
        if (lockActive && A._restR != null) {
          const err = (A._restR - r), ks = 220 * tough;
          ax[i] += ux * err * ks * 0.01; ay[i] += uy * err * ks * 0.01; A._restR += (r - A._restR) * 0.02;
        }
        // tangential spin damping around centroid (relative to group motion)
        const tx = -uy, ty = ux;
        const rvx = A.vx - gvx, rvy = A.vy - gvy;
        const vt = rvx * tx + rvy * ty;
        if (lockActive) { A.vx -= tx * vt; A.vy -= ty * vt; } else {
          const damp = Math.max(0, Math.min(1.2, state.params.clumpSpinDamp ?? 0.65));
          A.vx -= tx * vt * Math.min(1, dt * 2) * damp;
          A.vy -= ty * vt * Math.min(1, dt * 2) * damp;
        }
        // if nearly idle and locked, zero tiny residual spin completely
        if (lockActive && Math.abs(vt) < 0.6) { A.vx -= tx * vt; A.vy -= ty * vt; }
        // cancel outward radial velocity if locked (stronger clamp)
        if (lockActive) {
          const vr = rvx * ux + rvy * uy;
          if (vr > 0) {
            const s = Math.min(1, dt * 10);
            A.vx -= ux * vr * s; A.vy -= uy * vr * s;
          }
        } else {
          // mild outward clamp even when not locked to resist easy separation
          const vr = rvx * ux + rvy * uy;
          if (vr > 0) { const s = Math.min(1, dt * 4) * (0.4 * tough); A.vx -= ux * vr * s; A.vy -= uy * vr * s; }
        }
      }
    }
  }

  if (state.params.blackHoleEnabled && state.params.centralMass > 0 && (state.params.gravityModel === "newton" || state.params.gravityModel === "enhanced_newton")) {
    for (let i = 0; i < circles.length; i++) {
      if (inactive[i]) continue;
      const A = circles[i], dx0 = state.center.x - A.x, dy0 = state.center.y - A.y;
      const c = centralAccel(dx0, dy0, state.params.centralMass);
      // soften central pull for clump members near the center to avoid over-dense collapse
      if (A.clumpId) {
        const tR = (state.params.blackHoleRadius || 24) * 8;
        const t = Math.max(0, Math.min(1, c.r / tR));
        const scale = 0.35 + 0.65 * t; // strong reduction close-in, normal far out
        ax[i] += c.fx * scale; ay[i] += c.fy * scale;
      } else {
        ax[i] += c.fx; ay[i] += c.fy;
      }
    }
  }
}