import { state } from "./state.js";

export function clamp(v, lo, hi){ return Math.min(hi, Math.max(lo, v)); }

export function randColor() {
  const r = state.rng;
  if (state.params.realisticColors) {
    const h = 30 + Math.floor(r() * 50);     // warm-white to soft-yellow
    const s = 10 + Math.floor(r() * 20);     // low saturation
    const l = 60 + Math.floor(r() * 15);     // dimmer lightness
    return `hsl(${h} ${s}% ${l}%)`;
  }
  if (state.params.randomColors) {
    const h = Math.floor(r() * 360), s = 75 + Math.floor(r() * 25), l = 50 + Math.floor(r() * 10);
    return `hsl(${h} ${s}% ${l}%)`;
  }
  return "#ffffff";
}

export function pointerPos(e) {
  const rect = state.canvas.getBoundingClientRect();
  return { x: (e.clientX - rect.left), y: (e.clientY - rect.top) };
}

export function screenToWorld(p) {
  return { x: p.x / state.zoom + state.cam.x, y: p.y / state.zoom + state.cam.y };
}