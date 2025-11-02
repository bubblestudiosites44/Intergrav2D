import { state } from "./state.js";

export function updateHUD() {
  if (!state.hud) return;
  state.hud.textContent = `${state.circles.length} objects — ${Math.round(state.fps)} FPS`;
}

