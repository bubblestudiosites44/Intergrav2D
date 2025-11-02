import { state } from "./state.js";
import { spawnCircle, burstRain } from "./physics.js";
import { zoomAbout, setZoom } from "./render.js";
import { playClick } from "./sfx.js";
import { saveCurrent } from "./ui_persist.js";

function setTimeUI(v) {
  const input = document.getElementById("time-speed");
  const val = document.getElementById("time-speed-value");
  if (input) input.value = String(v);
  if (val) val.textContent = `${Number(v).toFixed(1)}×`;
}

export function setupTopbarAndShortcuts() {
  document.getElementById("btn-add")?.addEventListener("click", () => { playClick(); spawnCircle(state.center.x, 80); });
  document.getElementById("btn-clear")?.addEventListener("click", () => { playClick(); state.params.clear(); });
  document.getElementById("btn-reset-map")?.addEventListener("click", () => { playClick(); state.resetMap?.(); });
  document.getElementById("btn-pause")?.addEventListener("click", (e) => {
    playClick(); state.paused = !state.paused; e.currentTarget.textContent = state.paused ? "Resume" : "Pause";
  });
  document.getElementById("btn-rain")?.addEventListener("click", () => { playClick(); burstRain(); });
  document.getElementById("btn-zoom-in")?.addEventListener("click", () => {
    playClick(0.6); const vw = state.canvas.width / state.DPR, vh = state.canvas.height / state.DPR; zoomAbout((state.targetZoom||state.zoom) * 1.2, { x: vw/2, y: vh/2 });
  });
  document.getElementById("btn-zoom-out")?.addEventListener("click", () => {
    playClick(0.6); const vw = state.canvas.width / state.DPR, vh = state.canvas.height / state.DPR; zoomAbout((state.targetZoom||state.zoom) / 1.2, { x: vw/2, y: vh/2 });
  });

  const timeInput = document.getElementById("time-speed");
  if (timeInput) {
    timeInput.addEventListener("input", (e)=>{ state.params.timeScale = Number(e.target.value); setTimeUI(state.params.timeScale); saveCurrent(); });
    setTimeUI(state.params.timeScale);
  }

  window.addEventListener("keydown", (e) => {
    if (e.key === " ") { e.preventDefault(); document.getElementById("btn-pause")?.click(); }
    if (e.key.toLowerCase() === "c") state.params.clear();
    if (e.key.toLowerCase() === "a") spawnCircle(state.center.x, 80);
    if (e.key.toLowerCase() === "v") { state.params.viewOnly = !state.params.viewOnly; saveCurrent(); }
  });

  // ensure camera reset when exiting view mode via GUI toggle
  state.params.viewOnly && (()=>{}); // no-op, kept for parity
  // Mouse wheel zoom about cursor
  state.canvas.addEventListener("wheel", (e) => {
    e.preventDefault();
    const rect = state.canvas.getBoundingClientRect();
    const sp = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    const factor = (e.deltaY < 0) ? 1.1 : (1 / 1.1);
    const target = (state.targetZoom || state.zoom) * factor;
    zoomAbout(target, sp);
  }, { passive: false });
}