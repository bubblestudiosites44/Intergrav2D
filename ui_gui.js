import GUI from "lil-gui";
import { state } from "./state.js";
import { setZoom } from "./render.js";
import { randColor } from "./utils.js";
import { saveCurrent, loadCurrent, getSerializableParams, loadPresets, savePresets } from "./ui_persist.js";
import { playClick } from "./sfx.js";
import { buildSimpleGUI } from "./ui_simple_gui.js";
import { resetToDefaults } from "./ui_persist.js";
import { uploadPresetToWorkshop } from "./workshop.js";

function setTimeUI(v) {
  const input = document.getElementById("time-speed");
  const val = document.getElementById("time-speed-value");
  if (input) input.value = String(v);
  if (val) val.textContent = `${Number(v).toFixed(1)}×`;
}

export function buildGUI() {
  loadCurrent();
  setTimeUI(state.params.timeScale);

  // autosave on any input change in the UI
  document.addEventListener("change", () => { try { saveCurrent(); } catch {} }, { capture: true });

  const gui = new GUI({ width: 320 });
  gui.title("InterGrav");
  gui.domElement.style.position = "fixed";
  gui.domElement.style.left = "12px";
  gui.domElement.style.top = "64px";

  gui.add(state.params, "simpleMode").name("Simple Mode").onChange(() => {
    saveCurrent();
    requestAnimationFrame(() => { gui.destroy(); buildGUI(); });
  });
  gui.add({ resetSettings: () => { resetToDefaults(); gui.controllersRecursive?.().forEach(c=>c.updateDisplay?.()); setTimeUI(state.params.timeScale); state.clearTrails(); } }, "resetSettings").name("Reset settings");

  if (state.params.simpleMode) { buildSimpleGUI(gui); enableFreeEntry(gui); return; }

  const fView = gui.addFolder("View");
  fView.add(state.params, "viewOnly").name("View mode (no spawn)").onChange((v) => {
    if (!v) { state.cam.x = state.initialCam.x; state.cam.y = state.initialCam.y; setZoom(state.initialZoom); state._pointers = null; state._panLast = null; }
    saveCurrent();
  });
  fView.add({ reset: () => { state.cam.x = state.initialCam.x; state.cam.y = state.initialCam.y; setZoom(state.initialZoom); } }, "reset").name("Reset camera");

  const fMode = gui.addFolder("Spawn Menu");
  fMode.add(state.params, "spawnMode", {
    "One planet": "one", "Meteor": "meteor", "Comet": "comet", "Small planet + 50 ringlets": "planetRings50",
    "One Clump Planet": "clumpPlanet", "One Clump Planet (Wired)": "clumpPlanetWired", "Clump Planet — Mega (100)": "clumpPlanetMega",
    "Snow Clump Planet": "clumpPlanetSnow",
    "Clump Planet — Ringed": "clumpPlanetRinged",
    "Clump Planet — Mini": "clumpPlanetMini", "Clump Planet — Giant": "clumpPlanetGiant", "Clump Planet — Core35+Shell40": "clumpPlanetCore35Shell40",
    "Clump Planet — Ringed (100)": "clumpPlanetRing100", "Clump Planet — Moonlets": "clumpPlanetMoonlets", "Clump Planet — Tiny": "clumpPlanetTiny",
    "Clump Planet — Meteor": "clumpPlanetMeteor", "Clump Planet — 400 Particles": "clumpPlanet400", "Clump Planet — Huge (300)": "clumpPlanetHuge",
    "Small Dense Ringed Clump": "clumpPlanetSmallDenseRinged",
    "Clump Planet — Super Dense": "clumpPlanetSuperDense", "Clump Planet — Small (25)": "clumpPlanet25", "Clump Planet — Earth": "clumpPlanetEarth",
    "Clump Planet — Realistic Earth": "clumpPlanetRealisticEarth", "Clump Planet — Moon": "clumpPlanetMoon", "Realistic Asteroid Clump": "clumpPlanetAsteroidRealistic", "Meteor burst (20)": "meteorBurst20",
    "Mini moons (3)": "miniMoons3", "Breakup Velocity": "breakupVelocity", "Ring system (100 orbiters)": "ring100",
    "Rings (100)": "rings100", "Ring system (300 orbiters)": "ringDense300", "Ring — thin (50)": "ringThin50",
    "Ring — dust (400 tiny)": "ringDust400", "Ring — tight (100 close)": "ringTight100", "Ring — multi (3x80)": "ringMulti3x80",
    "Ring — eccentric (120)": "ringEccentric120", "Ring — with gap (2x120)": "ringGap2x120", "Shepherd moons + ring": "shepherdMoons",
    "Ring — spaced (400)": "ringSpaced400", "Moons (10 around core)": "moons10", "Spiral galaxy (2 arms)": "galaxy2", "Barred spiral (800)": "barredSpiral800",
    "Accretion jet (core + jets)": "accretionJet", "Comet shower (50)": "cometShower50", "Binary pair": "binary",
    "Triple system": "triple", "Cluster (50)": "cluster50", "Line (10)": "line10", "Grid (8x8)": "grid8x8",
    "Disk (200)": "disk200", "Asteroid belt (200)": "belt200", "Spray (100)": "spray100", "Rosette orbits (150)": "rosette150",
    "Satellite swarm (50)": "satSwarm50", "Lissajous path (80)": "lissajous80", "Binary + belts": "binaryBelt", "Vortex spiral (300)": "vortex300",
    "Wire": "wire", "Drag": "drag",
    "Mini ring (40)": "miniRing40",
    "Static Circle": "staticCircle", "Static Square": "staticSquare", "Static Triangle": "staticTriangle",
    "Rotating Circle": "rotCircle", "Rotating Square": "rotSquare", "Rotating Triangle": "rotTriangle",
    "Weak Black Hole": "bhWeak", "Strong Black Hole": "bhStrong",
    "Weak White Hole": "whWeak", "Strong White Hole": "whStrong",
    "Sunflower Spiral (200)": "sunflower200",
    "Ellipse Belt (200)": "ellipseBelt200",
    "Chain (10, wired)": "chain10",
    "Pinwheel": "pinwheel4",
    "Arc Ring (180)": "arcRing180",
    "Twin Comets": "twinComets",
    "Pumpkin Clump Planet": "clumpPlanetPumpkin",
    "Realistic Comet (tiny)": "cometRealistic",
    "Hyper Realistic Clump Planet": "clumpPlanetHyperRealistic",
    "Red Dwarf Star (clump)": "clumpStarRedDwarf",
    "Red Giant Star (clump)": "clumpStarRedGiant",
    "Hypergiant Star (clump)": "clumpStarHypergiant",
    "Rock (single)": "rock",
    "Clump Planet — Rock": "clumpPlanetRock"
  }).name("spawn mode").onChange(saveCurrent);

  const fPhysics = gui.addFolder("Physics");
  fPhysics.add(state.params, "gravity", 10, 5000, 10);
  fPhysics.add(state.params, "lagPreventionOnParticles").name("Lag Prevention On Particles");
  fPhysics.add(state.params, "softening", 200, 6000, 10);
  fPhysics.add(state.params, "drag", 0.0, 0.2, 0.002).name("drag (air)");
  fPhysics.add(state.params, "collideDamping", 0, 1, 0.05).name("collision damping");
  fPhysics.add(state.params, "collisionExplosion").name("Collision Explosion");
  fPhysics.add(state.params, "collisionExplosionThreshold", 50, 800, 10).name("Explosion threshold");
  fPhysics.add(state.params, "explosionGlow").name("Explosion Glow");
  fPhysics.add(state.params, "explosionParticleCollisions").name("Explosion particles collide");
  fPhysics.add(state.params, "smallParticleCollisions").name("small particle collisions");
  fPhysics.add(state.params, "particleCollisionTrail").name("Particle collision trail");
  fPhysics.add(state.params, "vanishOnCollision").name("Vanish on collision");
  fPhysics.add(state.params, "stickyCollisions").name("Sticky collisions (no bounce)").onChange(saveCurrent);
  fPhysics.add(state.params, "gravityModel", {
    "Newton's law (default)": "newton",
    "Kepler — central mass": "kepler_central",
    "Kepler — dominant mass": "kepler_dominant",
    "Newtonian Opposition": "newton_opposition",
    "Keplers & Newtons Law": "kepler_newton_mix",
    "Exaggerated Visuals": "exaggerated_visuals",
    "Enhanced Newton's law": "enhanced_newton"
  }).name("gravity mode").onChange(saveCurrent);

  const fClump = gui.addFolder("Clump Physics");
  fClump.add(state.params, "clumpFixedMass").name("Clumps have fixed mass").onChange(saveCurrent);
  fClump.add(state.params, "clumpExplosions").name("Enable clump explosions").onChange(saveCurrent);
  fClump.add(state.params, "clumpExplosionGlow").name("Explosion glow").onChange(saveCurrent);
  fClump.add(state.params, "clumpExplosionThreshold", 20, 800, 10).name("Explode threshold").onChange(saveCurrent);
  fClump.addColor(state.params, "clumpExplosionHotColor").name("Explosion color").onChange(saveCurrent);
  fClump.add(state.params, "clumpExplosionSound").name("Explosion sound (first hit)").onChange(saveCurrent);
  fClump.add(state.params, "clumpExplosionSoundAll").name("Explosion sound (all hit)").onChange(saveCurrent);
  fClump.add(state.params, "clumpReclumpDelay", 0, 100, 0.1).name("Re-clump delay (s)").onChange(saveCurrent);
  fClump.add(state.params, "clumpCoolDelay", 0, 20, 0.5).name("Cool delay (s)").onChange(saveCurrent);
  fClump.add(state.params, "clumpCoolDuration", 1, 30, 0.5).name("Cool duration (s)").onChange(saveCurrent);
  fClump.add(state.params, "clumpSpinDamp", 0, 1.2, 0.05).name("Spin damping").onChange(saveCurrent);
  fClump.add(state.params, "clumpLock").name("Lock spin/outward").onChange(saveCurrent);
  fClump.add(state.params, "clumpToughness", 0, 3, 0.1).name("Toughness").onChange(saveCurrent);
  fClump.add(state.params, "clumpMomentum").name("Momentum (no slow on clump hit)").onChange(saveCurrent);
  fClump.add(state.params, "originalClumpCollision").name("Original clump collision").onChange(saveCurrent);
  fClump.add(state.params, "clumpDisableReclump").name("Disable reclump after collision").onChange(saveCurrent);
  fClump.add(state.params, "rockyClumpParticles").name("Rocky clump particles").onChange(saveCurrent);

  const fSpawn = gui.addFolder("Spawning");
  fSpawn.add(state.params, "spawnRadius", 0.1, 32, 0.1).name("spawn radius");
  fSpawn.add(state.params, "spawnJitter", 0, 32, 1).name("spawn jitter");
  fSpawn.add(state.params, "launchPower", 1, 20, 0.5).name("launch power");
  fSpawn.add(state.params, "maxLaunchSpeed", 100, 2000, 50).name("max launch speed");

  const fTrails = gui.addFolder("Visuals — Trails & Color");
  const realisticCtrl = fTrails.add(state.params, "realisticColors").name("realistic colors").onChange((v) => {
    if (v) state.params.randomColors = false; recolorAllIfNeeded(); gui.controllersRecursive?.().forEach(c => c.updateDisplay?.()); saveCurrent();
  });
  fTrails.add(state.params, "randomColors").name("random vibrant colors").onChange(() => {
    if (state.params.realisticColors) state.params.randomColors = false; recolorAllIfNeeded(); gui.controllersRecursive?.().forEach(c => c.updateDisplay?.()); saveCurrent();
  });
  fTrails.add(state.params, "trailFade", 0.02, 0.25, 0.005).name("trail fade");
  fTrails.add(state.params, "endlessTrails").name("Endless Trails").onChange(() => { state.params.longTrails = false; state.clearTrails(); saveCurrent(); });
  fTrails.add(state.params, "longTrails").name("Long Trails (slow fade)").onChange(() => { state.params.endlessTrails = false; state.params.trails = false; state.clearTrails(); saveCurrent(); });
  fTrails.add(state.params, "longTrailFade", 0.002, 0.08, 0.002).name("long trail fade");

  const fCenter = gui.addFolder("Center — Black Hole");
  fCenter.add(state.params, "blackHoleEnabled").name("enabled").onChange(saveCurrent);
  fCenter.add(state.params, "centralMass", 0, 200000, 1000).name("central mass").onChange(saveCurrent);
  fCenter.add(state.params, "blackHoleRadius", 8, 120, 1).name("visual radius").onChange(saveCurrent);
  fCenter.add(state.params, "whiteHole").name("white hole (repel)").onChange(saveCurrent);
  fCenter.add(state.params, "blackHoleCoreRadius", 1, 12, 1).name("swallow core").onChange(saveCurrent);
  fCenter.add(state.params, "centerPullMode", { "Radial": "radial", "Spiral": "spiral" }).name("Center pull mode").onChange(saveCurrent);
  fCenter.add(state.params, "pullPower", 1.0, 3.5, 0.1).name("falloff power (1/r^p)").onChange(saveCurrent);
  fCenter.add(state.params, "pullEccentricity", 0.0, 0.9, 0.01).name("shape eccentricity").onChange(saveCurrent);
  fCenter.add(state.params, "pullAngleDeg", 0, 360, 1).name("shape angle (°)").onChange(saveCurrent);
  fCenter.add(state.params, "spiralStrength", 0.0, 2.0, 0.05).name("spiral strength").onChange(saveCurrent);
  fCenter.add(state.params, "spiralCW").name("spiral clockwise").onChange(saveCurrent);
  fCenter.add(state.params, "centralStar").name("Use central star (bright 32)").onChange(saveCurrent);
  fCenter.add(state.params, "blackHoleWarp").name("visual warp").onChange(saveCurrent);
  fCenter.add(state.params, "blackHoleWarpRadius", 40, 320, 5).name("warp radius").onChange(saveCurrent);
  fCenter.add(state.params, "blackHoleWarpStrength", 0.05, 0.8, 0.05).name("warp strength").onChange(saveCurrent);

  const fViz = gui.addFolder("Visualization");
  fViz.add(state.params, "showField").name("show gravitational field").onChange(saveCurrent);
  fViz.add(state.params, "showObjectFields").name("object glow").onChange(saveCurrent);
  fViz.add(state.params, "showOrbitConnections").name("orbit connections").onChange(saveCurrent);
  fViz.add(state.params, "objectTextures").name("Object Textures").onChange(saveCurrent);
  fViz.add(state.params, "hugeWorld").name("Huge world (bigger bounds)").onChange(saveCurrent);
  fViz.add(state.params, "pixelGrav").name("PixelGrav (chunky pixels)").onChange(saveCurrent);

  const fTime = gui.addFolder("Time");
  const timeCtrl = fTime.add(state.params, "timeScale", 0.1, 5, 0.1).name("time speed");
  fTime.add({ "0.5×": () => timeCtrl.setValue(0.5) }, "0.5×");
  fTime.add({ "1×": () => timeCtrl.setValue(1.0) }, "1×");
  fTime.add({ "2×": () => timeCtrl.setValue(2.0) }, "2×");
  timeCtrl.onChange((v) => { setTimeUI(v); saveCurrent(); });

  const fPresets = gui.addFolder("Presets");
  const presetsState = { name: "My Preset", chosen: "(none)" };
  function refreshPresetList(drop) { const p = loadPresets(); const keys = Object.keys(p); if (keys.length === 0) keys.push("(none)"); drop.options(keys); if (!keys.includes(presetsState.chosen)) presetsState.chosen = keys[0]; drop.updateDisplay(); }
  fPresets.add(presetsState, "name").name("preset name");
  const dropdown = fPresets.add(presetsState, "chosen", ["(none)"]).name("available");
  fPresets.add({ save: () => { const p = loadPresets(); p[presetsState.name] = getSerializableParams(); savePresets(p); refreshPresetList(dropdown); } }, "save").name("Save preset");
  fPresets.add({ load: () => { const p = loadPresets(); const sel = p[presetsState.chosen]; if (!sel) return; Object.assign(state.params, sel); gui.controllersRecursive?.().forEach(c => c.updateDisplay?.()); saveCurrent(); } }, "load").name("Load selected");
  fPresets.add({ del: () => { const p = loadPresets(); delete p[presetsState.chosen]; savePresets(p); presetsState.chosen = "(none)"; refreshPresetList(dropdown); } }, "del").name("Delete selected");
  fPresets.add({ upload: async () => {
    const all = loadPresets();
    let title = presetsState.chosen && all[presetsState.chosen] ? presetsState.chosen : presetsState.name || "My Preset";
    const params = all[title] || getSerializableParams();
    try { await uploadPresetToWorkshop(title, params); alert("Uploaded to Workshop"); } catch { alert("Upload failed"); }
  } }, "upload").name("Upload To Workshop");
  refreshPresetList(dropdown);

  gui.add(state.params, "clear").name("Clear all");

  document.addEventListener("pointerdown", (e) => {
    if (e.target && e.target.closest(".lil-gui")) playClick(0.5);
  }, true);

  function recolorAllIfNeeded() {
    if (!state.params.realisticColors && state.params.randomColors) {
      for (const c of state.circles) c.color = randColor();
    }
  }
}

/* free-entry: double-click a control to set any number (ignores slider limits) */
function enableFreeEntry(gui){
  const attach=(c)=>{ const el=c?.domElement; if(!el) return;
    el.addEventListener("dblclick", ()=>{ const cur=c.object?.[c.property]; const s=prompt(`Set ${c._name||c.property}:`, String(cur)); if(s==null) return;
      const v=Number(s); if(!Number.isFinite(v)) return; c.object[c.property]=v; c.updateDisplay?.(); try{ saveCurrent(); }catch{}; });
  };
  gui.controllersRecursive?.().forEach(attach);
}