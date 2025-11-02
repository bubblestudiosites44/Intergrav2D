import GUI from "lil-gui";
import { state } from "./state.js";
import { render, setZoom, zoomAbout } from "./render.js";
import { spawnCircle, burstRain, spawnRingSystem, spawnByMode } from "./physics.js";
import { pointerPos, screenToWorld, randColor } from "./utils.js";
import { playClick } from "./sfx.js";
import { setupTopbarAndShortcuts } from "./ui_controls.js";
import { setupCanvasInteractions } from "./ui_pointer.js";
import { buildGUI } from "./ui_gui.js";
import { updateHUD as _updateHUD } from "./ui_hud.js";

const PRESETS_KEY = "intergrav_presets_v1";
const CURRENT_KEY = "intergrav_current_v1";

export function setupUI() {
  setupTopbarAndShortcuts();
  setupCanvasInteractions();
  buildGUI();
}

export function updateHUD() { return _updateHUD(); }