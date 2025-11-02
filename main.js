// Minimalist physics sandbox: Gravity Zen
import GUI from "lil-gui";
import { initState, state } from "./state.js";
import { resize } from "./render.js";
import { step } from "./physics.js";
import { setupUI, updateHUD } from "./ui.js";
import { setZoom } from "./render.js";
import { playClick } from "./sfx.js";
import { listWorkshopPresets } from "./workshop.js";

// bootstrap
initState();
resize();

state.appPhase = "warning";
let last = performance.now();
let fps = 60, fpsAlpha = 0.05;
let menuSpawnT = 0;

// add menu music
let menuMusic = null;
// tips for loading screen
const loadingTips = [
  "Dont spawn too many spiral galaxies unless you have a NASA computer.",
  "Fix the settings and adjust it to your liking!",
  "Orbit orbit orbit.",
  "You can change the gravity mode in settings!",
  "Clumps and clusters are actually different!",
  "Did you know clump planets have cores?",
  "You cant make clump planets by particles!",
  "Clumps have different logic, so they dont count as particles.",
  "Collision trails are useless for clump planets.",
  "Did you know if clump planets had the same mass, they could have rings?",
  "Thanks for the support."
];

function startMenuMusic(){ 
  if(menuMusic) return; 
  menuMusic = new Audio("Winter_Lounge_-_atw.mp3"); 
  menuMusic.loop = true; 
  const target = 0.9; menuMusic.volume = 0.0;
  const begin = () => {
    menuMusic.play().then(()=>{
      const t0=performance.now(), dur=5000;
      const tick=(t)=>{ const a=Math.min(1,(t-t0)/dur); if(menuMusic){ menuMusic.volume = target * a; if(a<1) requestAnimationFrame(tick); } };
      requestAnimationFrame(tick);
    }).catch(()=>{});
  };
  begin();
  document.addEventListener("pointerdown", function onPD(){ 
    document.removeEventListener("pointerdown", onPD, true); 
    if(menuMusic?.paused) begin(); 
  }, true);
}
function fadeOutMenuMusic(ms=700){ if(!menuMusic) return; const t0=performance.now(), v0=menuMusic.volume; const tick=(t)=>{ const a=Math.min(1,(t-t0)/ms); if(menuMusic){ menuMusic.volume = v0*(1-a); if(a<1) requestAnimationFrame(tick); else { menuMusic.pause(); } } }; requestAnimationFrame(tick); }
// add: animated loading sequence
function beginLoading(onDone, dur=1200){
  const fill = loadingEl.querySelector(".loading-fill");
  const perc = document.getElementById("loading-perc");
  const tipEl = document.getElementById("loading-tip");
  if (tipEl && loadingTips?.length) tipEl.textContent = loadingTips[(Math.random() * loadingTips.length) | 0];
  let t0 = performance.now();
  const step = (t)=>{ const a=Math.min(1,(t-t0)/dur); const p=Math.round(a*100); if(fill) fill.style.width = p+"%"; if(perc) perc.textContent = p+"%"; if(a<1) requestAnimationFrame(step); else onDone?.(); };
  requestAnimationFrame(step);
}

async function preloadForSim(update) {
  const steps = 5; let k = 0; const bump = ()=>update(++k/steps);
  try { await document.fonts?.ready; } finally { bump(); }
  try { await state.mercuryTex?.decode?.(); } catch {} finally { bump(); }
  try { state.trailCtx.fillRect(0,0,1,1); state.objCtx.fillRect(0,0,1,1); } finally { bump(); }
  if (!state.uiReady) { setupUI(); state.uiReady = true; } bump();
  await new Promise(r=>setTimeout(r, 300)); bump();
}

function frame(t) {
  const dt = Math.max(0, (t - last) / 1000);
  last = t;
  const instFPS = 1 / (dt || 1e-6);
  fps = fps + (instFPS - fps) * fpsAlpha;
  state.fps = fps;

  if (state._viewPrev && !state.params.viewOnly) {
    state.cam.x = state.initialCam.x; state.cam.y = state.initialCam.y;
    setZoom(state.initialZoom); state.targetZoom = state.initialZoom; state._pointers = null; state._panLast = null;
  }
  state._viewPrev = state.params.viewOnly;

  // smooth zooming centered around a focus point (if set)
  if (state.targetZoom !== undefined && Math.abs(state.targetZoom - state.zoom) > 1e-4) {
    const ease = 0.2;
    state.zoom += (state.targetZoom - state.zoom) * ease;
    if (state._zoomFocusScreen && state._zoomFocusWorld) {
      const s = state._zoomFocusScreen, w = state._zoomFocusWorld;
      state.cam.x = w.x - s.x / state.zoom;
      state.cam.y = w.y - s.y / state.zoom;
    }
    if (Math.abs(state.targetZoom - state.zoom) < 1e-3) {
      state.zoom = state.targetZoom;
      state._zoomFocusScreen = null; state._zoomFocusWorld = null;
    }
  }

  // subtle camera drift in View mode with ease in/out
  if (state.params.viewOnly) {
    if (state.trackTargetId) {
      const vw = state.canvas.width / state.DPR, vh = state.canvas.height / state.DPR;
      const target = state.circles.find(c => c.id === state.trackTargetId);
      if (target) {
        const desiredX = target.x - (vw / 2) / state.zoom;
        const desiredY = target.y - (vh / 2) / state.zoom;
        const a = 0.18;
        state.cam.x += (desiredX - state.cam.x) * a;
        state.cam.y += (desiredY - state.cam.y) * a;
      } else {
        state.trackTargetId = null;
      }
    } else {
      state.viewDriftT += Math.min(dt, 0.05);
      const amp = 20, mod = 0.15 + 0.05 * Math.sin(state.viewDriftT * 0.5);
      state.cam.x += Math.cos(state.viewDriftT * 0.25) * amp * dt * mod;
      state.cam.y += Math.sin(state.viewDriftT * 0.31) * amp * dt * mod;
    }
  }

  if (state.appPhase === "menu") {
    // ensure music running on menu
    startMenuMusic();
    menuSpawnT += dt;
  }

  if (state.appPhase !== "menu" && !state.paused) step(dt);
  state.render();
  updateHUD();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

const menuEl = document.getElementById("menu");
const loadingEl = document.getElementById("loading");
const topbarEl = document.querySelector(".topbar");
const hudEl = document.getElementById("hud");
const zoomEl = document.querySelector(".zoom-controls");
const warningEl = document.getElementById("warning");
const warningBtn = document.getElementById("btn-warning-accept");

if (warningEl && menuEl) {
  menuEl.classList.add("hidden");
  warningBtn?.addEventListener("click", () => {
    warningEl.classList.add("fade-out");
    setTimeout(() => {
      warningEl.classList.add("hidden");
      menuEl.classList.remove("hidden");
      state.appPhase = "menu";
    }, 400);
  });
}

function startSimulator() {
  state.params.clear();
  state.cam.x = state.initialCam.x; state.cam.y = state.initialCam.y;
  setZoom(state.initialZoom); state.targetZoom = state.initialZoom;
  // keep any preset previously discovered (e.g. workshop default) and run it
  // (do not reset state.currentPresetId here)
  state.appPhase = "sim";
  menuEl.classList.add("hidden");
  loadingEl.classList.add("hidden");
  topbarEl.classList.remove("hidden");
  hudEl.classList.remove("hidden");
  zoomEl.classList.remove("hidden");
  if (!state.uiReady) { setupUI(); state.uiReady = true; } // avoid double-building GUI
  // stop menu music if still playing
  fadeOutMenuMusic(700);
  if (state.currentPresetId) runPreset(state.currentPresetId);
}

document.getElementById("btn-enter").addEventListener("click", async () => {
  playClick();
  fadeOutMenuMusic(700);
  loadingEl.classList.remove("hidden");
  const fill = loadingEl.querySelector(".loading-fill");
  const perc = document.getElementById("loading-perc");
  const tipEl = document.getElementById("loading-tip");
  if (tipEl) tipEl.textContent = loadingTips[(Math.random()*loadingTips.length)|0];
  const update = (p)=>{ const v=Math.round(p*100); if (fill) fill.style.width = v+"%"; if (perc) perc.textContent = v+"%"; };
  update(0);
  await preloadForSim(update);
  startSimulator();
});

// modal + Help/Saves
const modalEl = document.getElementById("modal");
const modalBody = document.getElementById("modal-body");
const modalTitle = document.getElementById("modal-title");
const modalClose = document.getElementById("modal-close");
function openModal(title, html){ modalTitle.textContent = title; modalBody.innerHTML = html; modalEl.classList.remove("hidden"); }
function closeModal(){ modalEl.classList.add("hidden"); modalBody.innerHTML=""; }
modalClose.addEventListener("click", () => { playClick(); closeModal(); });
modalEl.addEventListener("click", (e)=>{ if(e.target===modalEl) closeModal(); });
document.getElementById("btn-help").addEventListener("click", () => {
  playClick();
  openModal("How to Play", `
  <div style="line-height:1.6">
    <p>• Click and drag to spawn: drag sets launch direction and speed.</p>
    <p>• Use the Spawn Menu to choose patterns (rings, clusters, binaries).</p>
    <p>• Zoom: mouse wheel or the +/- buttons. Pan by dragging in View mode.</p>
    <p>• Time: adjust time speed in the Time folder. Space toggles Pause.</p>
    <p>• Black hole: enable central mass for dramatic orbits and disruptions.</p>
    <p>• Trails: enable to visualize paths; Endless Trails draws continuous lines.</p>
    <p>• Camera: Reset camera in View > Reset camera.</p>
    <p>• Shortcuts: Space = pause/resume, A = add, C = clear.</p>
  </div>`);
});
const PRESETS_KEY = "intergrav_presets_v1";
function loadPresets(){ try{ return JSON.parse(localStorage.getItem(PRESETS_KEY)||"{}"); }catch{ return {}; } }
/* add helper to save locally */
function savePresetLocal(name, params){ try{ const p=loadPresets(); p[name]=params; localStorage.setItem(PRESETS_KEY, JSON.stringify(p)); }catch{} }
/* also persist as current so it applies on enter */
function saveCurrentParams(params){ try{ localStorage.setItem("intergrav_current_v1", JSON.stringify(params)); }catch{} }

document.getElementById("btn-saves").addEventListener("click", () => {
  playClick();
  const presets = loadPresets();
  const names = Object.keys(presets);
  const list = names.length ? names.map(n=>`<li>${n}</li>`).join("") : "<li>(no saved presets yet)</li>";
  openModal("Saved Presets", `<ul style="padding-left:18px; line-height:1.8">${list}</ul><p style="color:#aaa">Tip: Create and manage presets from the Presets folder in Settings after entering.</p>`);
});

/* Workshop modal */
document.getElementById("btn-workshop").addEventListener("click", async () => {
  playClick();
  openModal("Workshop — Community Presets", `<div style="line-height:1.6;color:#ccc">Loading...</div>`);
  try {
    const items = await listWorkshopPresets(100);
    if (!items || !items.length) {
      modalBody.innerHTML = `<div style="color:#aaa">No presets yet. Upload one from Presets > Upload To Workshop.</div>`;
      return;
    }
    const rows = items.map((it) => {
      const uname = it.username ? String(it.username) : "unknown";
      const title = it.title || "Untitled";
      return `<button class="menu-secondary" data-id="${it.id}" style="width:100%; text-align:left; margin:6px 0">
        <div style="display:flex;align-items:center;gap:10px">
          <img src="https://images.websim.com/avatar/${encodeURIComponent(uname)}" alt="" style="width:24px;height:24px;border-radius:50%;border:1px solid #333"/>
          <div style="display:flex;flex-direction:column">
            <span style="color:#fff;font-weight:600">${title}</span>
            <span style="color:#888;font-size:12px">@${uname}</span>
          </div>
        </div>
      </button>`;
    }).join("");
    modalBody.innerHTML = `<div>${rows}<p style="color:#888;margin-top:10px">Click a preset to save it to your Presets and set it as current.</p></div>`;
    modalBody.querySelectorAll("button[data-id]").forEach((btn, i) => {
      btn.addEventListener("click", () => {
        playClick();
        const it = items[i];
        if (!it) return;
        const name = `${it.title || "Preset"} — @${it.username || "user"}`;
        const params = it.params || {};
        savePresetLocal(name, params);
        saveCurrentParams(params);
        btn.textContent = "Saved ✓";
        setTimeout(closeModal, 500);
      });
    });
  } catch (e) {
    modalBody.innerHTML = `<div style="color:#f66">Failed to load workshop presets.</div>`;
  }
});

function runPreset(presetId){
  // Ensure we run after UI is ready
  setTimeout(async () => {
    const { spawnByMode, spawnCircleR } = await import("./physics.js");
    const vw = state.canvas.width / state.DPR, vh = state.canvas.height / state.DPR;
    const cx = state.center.x, cy = state.center.y;

    const P = {
      default: ()=> {
        // nothing extra; central black hole is already enabled by default
      },
      galaxyWave: ()=> {
        // a graceful spiral galaxy near center
        spawnByMode("vortex300", cx, cy, 0, 0);
      },
      clusterAttack: ()=> {
        // four clusters converging on center
        const speed = 120;
        const pts = [
          {x: 80, y: 80, vx: speed, vy: speed},
          {x: vw-80, y: 80, vx: -speed, vy: speed},
          {x: vw-80, y: vh-80, vx: -speed, vy: -speed},
          {x: 80, y: vh-80, vx: speed, vy: -speed},
        ];
        pts.forEach(p=> spawnByMode("cluster50", p.x, p.y, p.vx, p.vy));
      },
      ringWorld: ()=> {
        spawnByMode("ringDense300", cx, cy, 0, 0);
      },
      tripleDance: ()=> {
        spawnByMode("triple", cx, cy, 0, 0);
      },
      binaryBelts: ()=> {
        spawnByMode("binaryBelt", cx, cy, 0, 0);
      },
      cometStorm: ()=> {
        for(let i=0;i<3;i++) spawnByMode("cometShower50", cx-200, cy-60+i*60, 0, 0);
      },
      satelliteGarden: ()=> {
        spawnByMode("satSwarm50", cx, cy, 0, 0);
        spawnByMode("satSwarm50", cx+100, cy+40, 0, 0);
      },
      lissajousGarden: ()=> {
        spawnByMode("lissajous80", cx, cy, 0, 0);
        spawnByMode("lissajous80", cx+120, cy-80, 0, 0);
      },
      rosetteField: ()=> {
        spawnByMode("rosette150", cx, cy, 0, 0);
      },
      accretionJets: ()=> {
        spawnByMode("accretionJet", cx, cy, 0, 0);
      },
      beltSystem: ()=> {
        spawnByMode("belt200", cx, cy, 0, 0);
      },
      denseDisk: ()=> {
        spawnByMode("disk200", cx, cy, 0, 0);
      },
      ringCollision: ()=> {
        const dx = 220, vy = 0, vx = 40;
        spawnByMode("ring100", cx - dx, cy, vx, vy);
        spawnByMode("ring100", cx + dx, cy, -vx, vy);
      },
      earthCollision: ()=> {
        state.params.blackHoleEnabled = false;
        const vw = state.canvas.width / state.DPR, vh = state.canvas.height / state.DPR;
        const sep = Math.min(vw, vh) * 0.35;
        const speed = 260;
        spawnByMode("clumpPlanetEarth", cx - sep, cy, speed, 0);
        spawnByMode("clumpPlanetEarth", cx + sep, cy, -speed, 0);
      },
    };

    (P[presetId]||P.default)();
  }, 50);
}

function enterWithPreset(presetId){
  loadingEl.classList.remove("hidden");
  closeModal();
  beginLoading(() => { startSimulator(); state.currentPresetId = presetId; runPreset(presetId); }, 1200);
}

function openPresetPicker(){
  const presets = [
    { id:"default", label:"Default — central black hole" },
    { id:"earthCollision", label:"Earth Collision" },
    { id:"galaxyWave", label:"Galaxy Wave" },
    { id:"clusterAttack", label:"Cluster Attack" },
    { id:"ringWorld", label:"Ring World" },
    { id:"tripleDance", label:"Triple Dance" },
    { id:"binaryBelts", label:"Binary + Belts" },
    { id:"cometStorm", label:"Comet Storm" },
    { id:"satelliteGarden", label:"Satellite Garden" },
    { id:"lissajousGarden", label:"Lissajous Garden" },
    { id:"rosetteField", label:"Rosette Field" },
    { id:"accretionJets", label:"Accretion Jets" },
    { id:"beltSystem", label:"Asteroid Belt System" },
    { id:"denseDisk", label:"Dense Disk" },
    { id:"ringCollision", label:"Ring Collision" },
  ];
  const listHtml = presets.map(p=>`<button class="menu-secondary" data-id="${p.id}" style="width:100%; text-align:left; margin:6px 0">${p.label}</button>`).join("");
  openModal("Enter Preset", `<div>${listHtml}</div>`);
  modalBody.querySelectorAll("button[data-id]").forEach(btn=>{
    btn.addEventListener("click", ()=> { playClick(); enterWithPreset(btn.getAttribute("data-id")); });
  });
}

document.getElementById("btn-enter-preset").addEventListener("click", () => { playClick(); openPresetPicker(); });

state.resetMap = () => {
  state.params.clear();
  state.cam.x = state.initialCam.x; state.cam.y = state.initialCam.y;
  setZoom(state.initialZoom); state.targetZoom = state.initialZoom;
  const pid = state.currentPresetId;
  if (pid) runPreset(pid);
};

// attempt to auto-download the ACP2 preset by @Rypti and set it as default
async function fetchDefaultWorkshopPreset() {
  try {
    const items = await listWorkshopPresets(200);
    if (!items || !items.length) return;
    const found = items.find(it => (String(it.username || "").toLowerCase() === "rypti") && (String(it.title || "") === "ACP2"));
    if (!found) return;
    const name = `${found.title} — @${found.username}`;
    try { savePresetLocal(name, found.params || {}); saveCurrentParams(found.params || {}); } catch {}
    // set as default preset id (used by startSimulator/runPreset)
    state.currentPresetId = found.id || "default";
    // also pre-save to local presets mapping so "Saved Presets" shows it
  } catch (e) {
    // silent fail
  }
}
// run fetch in background immediately
fetchDefaultWorkshopPreset();