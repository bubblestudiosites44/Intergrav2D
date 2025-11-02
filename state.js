export const state = {
  DPR: Math.max(1, window.devicePixelRatio || 1),
  W: 0, H: 0,
  paused: false,
  zoom: 1, ZOOM_MIN: 0.25, ZOOM_MAX: 8,
  center: { x: 0, y: 0 },
  cam: { x: 0, y: 0 },
  initialCam: { x: 0, y: 0 }, initialZoom: 1,
  circles: [],
  rng: null,
  canvas: null, ctx: null,
  trailCanvas: null, trailCtx: null,
  objCanvas: null, objCtx: null,
  keys: new Set(),
  aiming: false,
  aimStart: { x: 0, y: 0 }, aimCurr: { x: 0, y: 0 },
  hud: null,
  fps: 60,
  _viewPrev: false,
  time: 0,
  clumpCooldowns: new Map(),
  params: {
    gravity: 2000,
    softening: 400,
    drag: 0.0005,
    collideDamping: 0.5,
    spawnRadius: 3,
    spawnJitter: 2,
    rain: false,
    trails: true,
    trailFade: 0.08,
    randomColors: false,
    showField: false,
    clear() { state.circles.length = 0; state.clearTrails(); state.wires = []; state.clumpExplosionSounded?.clear?.(); },
    blackHoleRadius: 24,
    blackHoleCoreRadius: 2,
    launchPower: 6,
    maxLaunchSpeed: 900,
    centralMass: 6000,
    blackHoleEnabled: true,
    showObjectFields: false,
    endlessTrails: false,
    longTrails: false,
    longTrailFade: 0.01,
    spawnMode: "one",
    collisionExplosion: false,
    collisionExplosionThreshold: 180,
    collisionExplosionMinRadius: 1.6,
    timeScale: 1.0,
    realisticColors: true,
    viewOnly: false,
    showOrbitConnections: false,
    // new gravity model options
    gravityModel: "newton", // "newton" | "kepler_central" | "kepler_dominant" | "gravity_zen"
    keplerRadialDamp: 0.5, // 0..1, reduces radial velocity in Kepler modes
    explosionGlow: false,
    // Center pull customization
    centerPullMode: "radial", // "radial" | "spiral"
    pullPower: 2.0,           // inverse power (2 = inverse-square)
    pullEccentricity: 0.0,    // 0..0.9, elliptical pull shape
    pullAngleDeg: 0,          // 0..360, angle of ellipse major axis
    spiralStrength: 0.0,      // 0..2, tangential component strength
    spiralCW: true,           // clockwise vs counterclockwise
    // visual warp around black hole
    blackHoleWarp: false,
    blackHoleWarpRadius: 140,
    blackHoleWarpStrength: 0.3,
    // Gravity Zen params
    gzenAttraction: 160,      // stronger radial pull for visible clumping
    gzenSwirl: 120,           // stronger swirl for stable orbits
    gzenNeighborRadius: 120,  // slightly tighter neighborhood
    gzenAlign: 0.85,          // stronger radial alignment
    // Visual: central star swap
    centralStar: false,
    centralStarRadius: 32,
    // Allow tiny particles to trigger a minimal explosion (1 particle) to avoid lag
    smallParticleCollisions: false,
    particleCollisionTrail: true, // new: hot trail for collision particles
    lagPreventionOnParticles: false, // delete a fraction of explosion particles after 0.4s and fade others
    explosionParticleCollisions: false, // allow explosion particles to collide with each other
    simpleMode: false,
    whiteHole: false,
    objectTextures: false,
    textureMinRadius: 3,
    hugeWorld: false,
    clumpExplosions: false,
    clumpExplosionGlow: false,
    clumpExplosionThreshold: 140,
    clumpExplosionHotColor: "hsl(30 100% 60%)",
    clumpReclumpDelay: 1.2,
    clumpCoolDelay: 10,       // seconds before cooling starts
    clumpCoolDuration: 6,     // seconds to fully cool/fade
    // new customization
    clumpSpinDamp: 0.65,      // 0..1.2 damping for clump spin
    clumpLock: false,         // lock clump spin and outward expansion
    clumpLockDelay: 0.8,     // seconds before lock engages after spawn/impact
    stickyCollisions: false,  // NEW: make collisions non-bouncy/sticky
    originalClumpCollision: false, // revert to original clump collision behavior
    clumpToughness: 1.0,      // 0..3, higher = harder to separate (non-collision)
    clumpDisableReclump: false, // when true, disable gravity for clumps after inter-clump collision
    vanishOnCollision: false,   // NEW: remove directly-collided particles on impact
    clumpFixedMass: false,     // NEW: make total clump mass equal to single body of same radius
    clumpExplosionSound: false, // NEW: play sound on first clump collision
    clumpMomentum: false,       // NEW: Momentum for clumps (no slow on inter-clump collisions)
    clumpExplosionSoundAll: false, // NEW: play sound on every clump collision
    pixelGrav: false,              // NEW: PixelGrav mode (chunky pixels)
    rockyClumpParticles: false,    // NEW: render cooled clump-collision parts as rocks
  },
  render: () => {},
  clearTrails: () => {},
  appPhase: "menu",
  // offscreen buffer for warp pass
  warpCanvas: null, warpCtx: null,
  trackTargetId: null, // camera target id when tracking in View mode
  currentPresetId: null,
  resetMap: null,
  wires: [], wireStartId: null, wireDragging: false, wirePreview: null,
  dragging: false, dragId: null, dragPrev: null,
  mercuryTex: null,
  disabledClumps: new Set(),
  menuLeaves: [], // falling leaves for menu
  clumpExplosionSounded: new Set(), // NEW: remember sounded clump-pairs
  // pixelation buffer
  pixelCanvas: null, pixelCtx: null,
  uiReady: false, // mark when UI has been constructed during preload
};

export function initState() {
  state.canvas = document.getElementById("scene");
  state.ctx = state.canvas.getContext("2d", { alpha: false });
  state.ctx.imageSmoothingEnabled = true;
  state.ctx.imageSmoothingQuality = "high";

  state.trailCanvas = document.createElement("canvas");
  state.trailCtx = state.trailCanvas.getContext("2d");
  state.objCanvas = document.createElement("canvas");
  state.objCtx = state.objCanvas.getContext("2d");

  state.hud = document.getElementById("hud");
  state.rng = mulberry32(Date.now() >>> 0);
  state.initialCam = { x: 0, y: 0 }; state.initialZoom = 1;
  state.targetZoom = state.zoom; state.viewDriftT = 0;
  // init warp buffer
  state.warpCanvas = document.createElement("canvas");
  state.warpCtx = state.warpCanvas.getContext("2d");
  // pixelation buffer
  state.pixelCanvas = document.createElement("canvas");
  state.pixelCtx = state.pixelCanvas.getContext("2d");
  // snapshot default params for reset
  state._defaults = JSON.parse(JSON.stringify(state.params));
  // load object texture
  state.mercuryTex = new Image();
  state.mercuryTex.src = "texture.png";
}

function mulberry32(a) {
  return function() {
    let t = (a += 0x6D2B79F5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}