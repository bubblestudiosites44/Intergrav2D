import { state } from "./state.js";

const PRESETS_KEY = "intergrav_presets_v1";
const CURRENT_KEY = "intergrav_current_v1";

export function getSerializableParams(){ const o={}; for(const k in state.params){ const v=state.params[k]; if(typeof v!=="function") o[k]=v; } return o; }
export function saveCurrent(){ try{ localStorage.setItem(CURRENT_KEY, JSON.stringify(getSerializableParams())); }catch{} }
export function loadCurrent(){ try{ const s=localStorage.getItem(CURRENT_KEY); if(!s) return; Object.assign(state.params, JSON.parse(s)); }catch{} }
export function loadPresets(){ try{ return JSON.parse(localStorage.getItem(PRESETS_KEY)||"{}"); }catch{ return {}; } }
export function savePresets(p){ try{ localStorage.setItem(PRESETS_KEY, JSON.stringify(p)); }catch{} }

export function resetToDefaults(){
  try { localStorage.removeItem(CURRENT_KEY); } catch {}
  if (state._defaults) Object.assign(state.params, JSON.parse(JSON.stringify(state._defaults)));
}