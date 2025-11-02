import { state } from "./state.js";
import { setZoom } from "./render.js";
import { saveCurrent } from "./ui_persist.js";
import { resetToDefaults } from "./ui_persist.js";

function setTimeUI(v) {
  const input = document.getElementById("time-speed");
  const val = document.getElementById("time-speed-value");
  if (input) input.value = String(v);
  if (val) val.textContent = `${Number(v).toFixed(1)}×`;
}

export function buildSimpleGUI(gui) {
  const fQuick = gui.addFolder("Quick Setup");
  fQuick.add(state.params, "viewOnly").name("View mode").onChange(saveCurrent);
  fQuick.add(state.params, "spawnMode", {
    "One planet": "one",
    "One Clump Planet": "clumpPlanet",
    "Snow Clump Planet": "clumpPlanetSnow",
    "One Clump Planet (Wired)": "clumpPlanetWired",
    "Clump Planet — Mega (100)": "clumpPlanetMega",
    "Clump Planet — Core35+Shell40": "clumpPlanetCore35Shell40",
    "Clump Planet — Ringed (100)": "clumpPlanetRing100",
    "Clump Planet — Moonlets": "clumpPlanetMoonlets",
    "Clump Planet — Tiny": "clumpPlanetTiny",
    "Clump Planet — Meteor": "clumpPlanetMeteor",
    "Clump Planet — 400 Particles": "clumpPlanet400",
    "Small Dense Ringed Clump": "clumpPlanetSmallDenseRinged",
    "Clump Planet — Huge (300)": "clumpPlanetHuge",
    "Clump Planet — Super Dense": "clumpPlanetSuperDense",
    "Clump Planet — Small (25)": "clumpPlanet25",
    "Clump Planet — Earth": "clumpPlanetEarth",
    "Clump Planet — Realistic Earth": "clumpPlanetRealisticEarth",
    "Clump Planet — Moon": "clumpPlanetMoon",
    "Realistic Asteroid Clump": "clumpPlanetAsteroidRealistic",
    "Ring (100)": "ring100",
    "Rings (100)": "rings100",
    "Cluster (50)": "cluster50",
    "Binary": "binary",
    "Comet shower": "cometShower50",
    "Asteroid belt (200)": "belt200",
    "Mini ring (40)": "miniRing40",
    "Wire": "wire",
    "Drag": "drag",
    "Weak Black Hole": "bhWeak",
    "Strong Black Hole": "bhStrong",
    "Weak White Hole": "whWeak",
    "Strong White Hole": "whStrong",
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
    "Clump Planet — Rock": "clumpPlanetRock",
  }).name("spawn mode").onChange(saveCurrent);

  const fPhysics = gui.addFolder("Physics");
  fPhysics.add(state.params, "gravity", 10, 5000, 10).onChange(saveCurrent);
  fPhysics.add(state.params, "drag", 0.0, 0.2, 0.002).name("air drag").onChange(saveCurrent);
  fPhysics.add(state.params, "collisionExplosion").name("Explosions on collision").onChange(saveCurrent);
  fPhysics.add(state.params, "vanishOnCollision").name("Vanish on collision").onChange(saveCurrent);
  fPhysics.add(state.params, "stickyCollisions").name("Sticky collisions (no bounce)").onChange(saveCurrent);
  fPhysics.add(state.params, "originalClumpCollision").name("Original clump collision").onChange(saveCurrent);
  fPhysics.add(state.params, "blackHoleEnabled").name("Enable center").onChange(saveCurrent);

  // New: Clump Physics (simple)
  const fClump = gui.addFolder("Clump Physics");
  fClump.add(state.params, "clumpFixedMass").name("Clumps have fixed mass").onChange(saveCurrent);
  fClump.add(state.params, "clumpExplosions").name("Enable clump explosions").onChange(saveCurrent);
  fClump.add(state.params, "clumpExplosionGlow").name("Explosion glow").onChange(saveCurrent);
  fClump.add(state.params, "clumpExplosionThreshold", 20, 800, 10).name("Explode threshold").onChange(saveCurrent);
  fClump.addColor(state.params, "clumpExplosionHotColor").name("Explosion color").onChange(saveCurrent);
  fClump.add(state.params, "clumpExplosionSound").name("Explosion sound (first hit)").onChange(saveCurrent);
  fClump.add(state.params, "clumpExplosionSoundAll").name("Explosion sound (all hit)").onChange(saveCurrent);
  fClump.add(state.params, "clumpMomentum").name("Momentum (no slow on clump hit)").onChange(saveCurrent);
  fClump.add(state.params, "clumpReclumpDelay", 0, 100, 0.1).name("Re-clump delay (s)").onChange(saveCurrent);
  fClump.add(state.params, "clumpCoolDelay", 0, 20, 0.5).name("Cool delay (s)").onChange(saveCurrent);
  fClump.add(state.params, "clumpCoolDuration", 1, 30, 0.5).name("Cool duration (s)").onChange(saveCurrent);
  fClump.add(state.params, "clumpSpinDamp", 0, 1.2, 0.05).name("Spin damping").onChange(saveCurrent);
  fClump.add(state.params, "clumpLock").name("Lock spin/outward").onChange(saveCurrent);
  fClump.add(state.params, "clumpToughness", 0, 3, 0.1).name("Toughness").onChange(saveCurrent);
  fClump.add(state.params, "clumpDisableReclump").name("Disable reclump after collision").onChange(saveCurrent);
  fClump.add(state.params, "rockyClumpParticles").name("Rocky clump particles").onChange(saveCurrent);

  const fCenter = gui.addFolder("Center");

  const fVisuals = gui.addFolder("Visuals");
  fVisuals.add(state.params, "trails").name("Trails").onChange((v) => {
    if (v) { state.params.longTrails = false; state.params.endlessTrails = false; }
    saveCurrent();
  });
  fVisuals.add(state.params, "objectTextures").name("Object Textures").onChange(saveCurrent);
  fVisuals.add(state.params, "hugeWorld").name("Huge World").onChange(saveCurrent);
  fVisuals.add(state.params, "realisticColors").name("Realistic colors").onChange(() => {
    state.params.randomColors = false; saveCurrent();
  });
  fVisuals.add(state.params, "pixelGrav").name("PixelGrav (chunky pixels)").onChange(saveCurrent);

  const fTime = gui.addFolder("Time");
  const timeCtrl = fTime.add(state.params, "timeScale", 0.1, 5, 0.1).name("Speed");
  timeCtrl.onChange((v) => { setTimeUI(v); saveCurrent(); });

  gui.add(state.params, "clear").name("Clear all");
  gui.add({ reset: () => { state.cam.x = state.initialCam.x; state.cam.y = state.initialCam.y; setZoom(state.initialZoom); } }, "reset").name("Reset camera");
  gui.add({ resetSettings: () => { resetToDefaults(); gui.controllersRecursive?.().forEach(c=>c.updateDisplay?.()); setTimeUI(state.params.timeScale); state.clearTrails(); } }, "resetSettings").name("Reset settings");
}