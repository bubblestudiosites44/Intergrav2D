import { state } from "./state.js";
import { spawnByMode } from "./physics.js";
import { pointerPos, screenToWorld } from "./utils.js";
import { zoomAbout, setZoom } from "./render.js";

export function setupCanvasInteractions() {
  const cv = state.canvas;
  const pickNearby = (p, sr = 28) => { let pick=null,best=1e9; for (const c of state.circles){ const d=Math.hypot(c.x-p.x,c.y-p.y); const th=Math.max(c.r+8, sr/state.zoom); if(d<th && d<best){best=d; pick=c;} } return pick; };

  cv.addEventListener("pointerdown", (e) => {
    if (state.params.viewOnly) {
      e.preventDefault();
      const worldP = screenToWorld(pointerPos(e));
      let pick = null, best = 1e9;
      for (const c of state.circles) { const d = Math.hypot(c.x-worldP.x, c.y-worldP.y); const th = Math.max(8, c.r+6); if (d<th && d<best){ best=d; pick=c; } }
      if (pick) { state.trackTargetId = pick.id; state._pointers = null; state._panLast = null; return; } else { state.trackTargetId = null; }
      cv.setPointerCapture(e.pointerId);
      if (!state._pointers) state._pointers = new Map(); const p = pointerPos(e); state._pointers.set(e.pointerId, p);
      if (state._pointers.size === 1) { state._panLast = p; }
      else if (state._pointers.size === 2) {
        const [a,b] = [...state._pointers.values()];
        state._pinchStartDist = Math.hypot(b.x-a.x, b.y-a.y);
        state._pinchStartZoom = state.zoom;
        const mid = { x:(a.x+b.x)/2, y:(a.y+b.y)/2 };
        state._pinchMidScreen = mid; state._pinchWorld = screenToWorld(mid);
      }
      return;
    }
    if (state.params.spawnMode === "wire") {
      const p = screenToWorld(pointerPos(e));
      let pick = pickNearby(p, 28);
      if (pick) { state.wireStartId = pick.id; state.wireDragging = true; state.wirePreview = p; }
      return;
    }
    if (state.params.spawnMode === "drag") {
      const p = screenToWorld(pointerPos(e));
      let pick = null, best = 1e9;
      for (const c of state.circles) { const d=Math.hypot(c.x-p.x, c.y-p.y); if (c.static) continue; if (d < Math.max(8,c.r+6) && d < best) { best=d; pick=c; } }
      if (pick) { state.dragId = pick.id; state.dragging = true; state.dragPrev = { x: p.x, y: p.y, t: performance.now() }; }
      return;
    }
    const p = screenToWorld(pointerPos(e));
    state.aiming = true; state.aimStart.x = p.x; state.aimStart.y = p.y; state.aimCurr.x = p.x; state.aimCurr.y = p.y;
  });

  cv.addEventListener("pointermove", (e) => {
    if (state.params.viewOnly) {
      e.preventDefault();
      if (!state._pointers) return;
      const p = pointerPos(e); state._pointers.set(e.pointerId, p);
      if (state._pointers.size === 1 && state._panLast) {
        const dx = p.x - state._panLast.x, dy = p.y - state._panLast.y;
        state.cam.x -= dx / state.zoom; state.cam.y -= dy / state.zoom; state._panLast = p; return;
      }
      if (state._pointers.size >= 2) {
        const [a,b] = [...state._pointers.values()].slice(0,2);
        const dist = Math.hypot(b.x-a.x, b.y-a.y) || 1;
        const scale = dist / (state._pinchStartDist || dist);
        const newZoom = (state._pinchStartZoom || state.zoom) * scale;
        const mid = { x:(a.x+b.x)/2, y:(a.y+b.y)/2 };
        zoomAbout(newZoom, mid, state._pinchWorld); return;
      }
      return;
    }
    if (state.dragging && state.dragId) {
      const p = screenToWorld(pointerPos(e)); const now = performance.now();
      const c = state.circles.find(c=>c.id===state.dragId);
      if (c) {
        const dt = Math.max(1/120, (now - (state.dragPrev?.t||now)) / 1000);
        c.vx = (p.x - (state.dragPrev?.x ?? p.x)) / dt; c.vy = (p.y - (state.dragPrev?.y ?? p.y)) / dt;
        c.x = p.x; c.y = p.y; state.dragPrev = { x: p.x, y: p.y, t: now };
      }
      return;
    }
    if (state.wireDragging) { state.wirePreview = screenToWorld(pointerPos(e)); return; }
    if (!state.aiming) return;
    const p = screenToWorld(pointerPos(e)); state.aimCurr.x = p.x; state.aimCurr.y = p.y;
  });

  cv.addEventListener("pointerup", (e) => {
    if (state.params.viewOnly) {
      e.preventDefault();
      if (state._pointers) state._pointers.delete(e.pointerId);
      if (state._pointers && state._pointers.size === 1) { state._panLast = [...state._pointers.values()][0]; } else { state._panLast = null; }
      return;
    }
    if (state.dragging) { state.dragging = false; state.dragId = null; state.dragPrev = null; return; }
    if (state.wireDragging) {
      const p = screenToWorld(pointerPos(e));
      let pick = pickNearby(p, 28);
      if (pick && state.wireStartId && pick.id !== state.wireStartId) {
        const a = state.wireStartId, b = pick.id;
        const exists = state.wires.some(w => (w.a===a && w.b===b) || (w.a===b && w.b===a));
        if (!exists) {
          const A = state.circles.find(c=>c.id===a), B = state.circles.find(c=>c.id===b);
          const aOff = anchorOffset(A, B), bOff = anchorOffset(B, A);
          const aw = anchorWorld(A, aOff), bw = anchorWorld(B, bOff);
          const rest = Math.hypot(bw.x - aw.x, bw.y - aw.y) || 1;
          state.wires.push({ a, b, rest, aOff, bOff, min: 0.7, max: 1.3, stiffness: 0.6 });
        }
      }
      state.wireStartId = null; state.wireDragging = false; state.wirePreview = null; return;
    }
    if (!state.aiming) return;
    const dx = state.aimStart.x - state.aimCurr.x, dy = state.aimStart.y - state.aimCurr.y;
    const speed = Math.min(state.params.maxLaunchSpeed, Math.hypot(dx, dy) * state.params.launchPower);
    const ang = Math.atan2(dy, dx); const vx = Math.cos(ang) * speed, vy = Math.sin(ang) * speed;
    spawnByMode(state.params.spawnMode, state.aimStart.x, state.aimStart.y, vx, vy);
    state.aiming = false;
  });

  cv.addEventListener("pointercancel", () => { state.aiming = false; });
}

function anchorWorld(c, off){ const ang=c?.rot||0, ca=Math.cos(ang), sa=Math.sin(ang); return { x:c.x + (off.ox*ca - off.oy*sa), y:c.y + (off.ox*sa + off.oy*ca) }; }
function anchorOffset(C, D){
  const ang=C?.rot||0, ca=Math.cos(-ang), sa=Math.sin(-ang);
  const dx=D.x-C.x, dy=D.y-C.y, r=Math.hypot(dx,dy)||1, ux=dx/r, uy=dy/r;
  const lx=ux*ca - uy*sa, ly=ux*sa + uy*ca, s=C.shape==="cube"||C.shape==="square"?"cube":C.shape==="triangle"?"tri":"circ";
  if(s==="cube"){ const half=C.r; const m=Math.max(Math.abs(lx),Math.abs(ly))||1; return { ox:(lx/m)*half, oy:(ly/m)*half }; }
  if(s==="tri"){ const R=C.r, v=[-Math.PI/2, -Math.PI/2+2*Math.PI/3, -Math.PI/2+4*Math.PI/3].map(a=>({x:Math.cos(a)*R,y:Math.sin(a)*R}));
    let best=v[0],bd=-1; for(const p of v){ const d=p.x*lx+p.y*ly; if(d>bd){bd=d; best=p;} } return { ox:best.x, oy:best.y }; }
  return { ox:ux*C.r, oy:uy*C.r };
}