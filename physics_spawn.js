import { state } from "./state.js";
import { randColor } from "./utils.js";

let _idCounter = 0;

function grayColor() { 
  const l = 55 + Math.floor(state.rng() * 25); 
  return `hsl(0 0% ${l}%)`; 
}

function isDarkColor(col){ if(!col) return true; const s=String(col).toLowerCase(); if(s==="#000"||s==="#000000") return true; const m=/hsl\(\s*[\d.]+\s+[\d.]+%\s+([\d.]+)%\s*\)/.exec(s); return m ? (+m[1] < 8) : false; }
function safeCoreColor(){ return "hsl(30 100% 60%)"; }

export function spawnCircle(x, y, vx, vy) {
  const r = Math.max(0.1, state.params.spawnRadius + (state.rng() * 2 - 1) * state.params.spawnJitter);
  const m = Math.PI * r * r;
  state.circles.push({ x, y, vx: vx ?? ((state.rng() * 2 - 1) * 50), vy: vy ?? ((state.rng() * 2 - 1) * 50), r, m, color: randColor(), id: (++_idCounter), homeX: x, homeY: y });
}

export function spawnCircleR(x, y, vx = 0, vy = 0, r = 2, color) {
  const m = Math.PI * r * r, c = { x, y, vx, vy, r, m, color: color ?? randColor(), id: (++_idCounter), homeX: x, homeY: y };
  state.circles.push(c); return c;
}

export function burstRain() {
  const n = 16 + Math.floor(state.rng() * 10);
  for (let i = 0; i < n; i++) {
    const x = 20 + state.rng() * (state.canvas.width / state.DPR - 40);
    const y = 70;
    spawnCircle(x, y);
  }
}

export function spawnRingSystem(x, y, vx = 0, vy = 0, N = 100, rSmall = 1.2) {
  const coreColor = state.params.realisticColors ? "hsl(45 25% 75%)" : undefined;
  let core = spawnCircleR(x, y, vx, vy, Math.max(12, state.params.spawnRadius * 4), coreColor); let M = core.m;
  const dx = state.center.x - x, dy = state.center.y - y, d = Math.hypot(dx, dy) || 1;
  const minR = core.r * 4; let hill = Infinity;
  if (state.params.blackHoleEnabled && state.params.centralMass > 0) hill = d * Math.cbrt(M / (3 * state.params.centralMass));
  const safeFrac = 0.28; let R = Math.max(minR, Math.min(hill * safeFrac, Math.max(minR, core.r * 6)));
  const vCirc = Math.sqrt(Math.max(1e-6, state.params.gravity * M / R));
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2, cx = Math.cos(a), cy = Math.sin(a);
    const px = x + R * cx, py = y + R * cy, tx = -cy, ty = cx, speed = vCirc;
    const col = state.params.realisticColors ? grayColor() : undefined;
    spawnCircleR(px, py, vx + tx * speed, vy + ty * speed, rSmall, col);
  }
  return core;
}

function spawnBlackHoleAt(x, y, kind = "black", strength = "weak") {
  const isWhite = kind === "white";
  const mass = strength === "strong" ? 60000 : 8000;
  const rVis = Math.max(10, state.params.blackHoleRadius); // visual ring size
  const coreR = Math.max(3, state.params.blackHoleCoreRadius);
  const c = {
    x, y, vx: 0, vy: 0,
    r: coreR, m: mass, color: "#ffffff",
    id: (++_idCounter),
    static: true,
    bh: true,
    whiteHole: isWhite,
    bhVisualR: rVis
  };
  state.circles.push(c);
  return c;
}

function spawnClump(x,y,vx,vy,o={}){ 
  const R=Math.max(10,state.params.spawnRadius*(o.scale||4.5)),id=(++_idCounter)|0,cN=o.coreN??14,sN=o.shellN??30,sp=o.shellSpread??1.0,coreR=Math.max(0.9,R*0.12); 
  let M=0;
  for(let i=0;i<cN;i++){ 
    const a=Math.random()*Math.PI*2, rr=coreR*Math.sqrt(Math.random()); 
    const c=spawnCircleR(x+Math.cos(a)*rr,y+Math.sin(a)*rr,vx,vy,(o.corePartR??1.2),o.coreColor||safeCoreColor()); 
    c.clumpId=id;c.clumpType="core";c.noExplode=true;c.coreGlow=1;
    if (o.rocky) { c.rock = true; c.color = grayColor(); }
    c._lockEligibleAt = (state.time || 0) + (state.params.clumpLockDelay ?? 0.8);
    M+=c.m; 
  }
  for(let i=0;i<sN;i++){ 
    const a=Math.random()*Math.PI*2, rr=(R*0.5)+(R*0.5*sp)*Math.sqrt(Math.random()); 
    const col=o.shellColor??(state.params.realisticColors?"hsl(0 0% 82%)":undefined); 
    const s=spawnCircleR(x+Math.cos(a)*rr,y+Math.sin(a)*rr,vx,vy,(o.shellPartR??1.6),col); 
    s.clumpId=id;s.clumpType="shell";s.noExplode=true;
    if (o.rocky) { s.rock = true; s.color = grayColor(); }
    s._lockEligibleAt = (state.time || 0) + (state.params.clumpLockDelay ?? 0.8);
    M+=s.m; 
  }
  const hN=o.haloN??16; 
  for(let i=0;i<hN;i++){ 
    const a=Math.random()*Math.PI*2, rr=R*(1.05+Math.random()*0.5); 
    const h=spawnCircleR(x+Math.cos(a)*rr,y+Math.sin(a)*rr,vx,vy,1.0,o.haloColor??(state.params.realisticColors?"hsl(0 0% 84%)":undefined)); 
    h.clumpId=id;h.clumpType="halo";h.noExplode=true;
    if (o.rocky) { h.rock = true; h.color = grayColor(); }
    h._lockEligibleAt = (state.time || 0) + (state.params.clumpLockDelay ?? 0.8);
  }
  if(o.ringN){ 
    const N=o.ringN, Rr=R*(o.ringMul||1.7), spdScale = (o.ringSpeedScale ?? 1.0);
    const v=Math.sqrt(Math.max(1e-6,state.params.gravity*(M||Math.PI*R*R)/Rr)) * spdScale; 
    for(let i=0;i<N;i++){ 
      const a=i/N*2*Math.PI, cx=Math.cos(a), sy=Math.sin(a), tx=-sy, ty=cx; 
      const d=spawnCircleR(x+cx*Rr,y+sy*Rr,vx+tx*v,vy+ty*v,0.9,o.ringColor??(state.params.realisticColors?"hsl(0 0% 86%)":undefined)); 
      d.clumpId=id; d.clumpType="ring"; d.noExplode=true; 
      if (o.rocky) { d.rock = true; d.color = grayColor(); }
    } 
  }
  if(o.moonlets){ 
    const k=4+Math.floor(Math.random()*3), base=R*2.2; 
    for(let i=0;i<k;i++){ 
      const a=Math.random()*2*Math.PI, Rm=base*(1+Math.random()*0.8), px=x+Math.cos(a)*Rm, py=y+Math.sin(a)*Rm, tx=-Math.sin(a), ty=Math.cos(a), v=Math.sqrt(Math.max(1e-6,state.params.gravity*M/Rm)); 
      spawnCircleR(px,py,vx+tx*v,vy+ty*v,1.2+(Math.random()*0.6), state.params.realisticColors?grayColor():undefined); 
    } 
  }
  // fixed total mass to match a single body of radius R
  if (state.params.clumpFixedMass) {
    let sum=0; const list=state.circles.filter(c=>c.clumpId===id);
    for (const p of list) sum += p.m;
    const target = Math.PI * R * R, f = sum>0 ? (target / sum) : 1;
    for (const p of list) p.m *= f;
  }
}

function spawnEarthClump(x,y,vx,vy){ 
  // Oceanic clump base
  const oceanCol = "hsl(205 70% 46%)";
  const landCol = "hsl(120 35% 52%)";
  const params = { scale:4.8, coreN:16, shellN:34, shellSpread:1.0, haloN:14, shellColor:oceanCol, corePartR:1.2, shellPartR:1.6 };
  const R = Math.max(10, state.params.spawnRadius * (params.scale||4.8));
  const clumpId = (++_idCounter) | 0; 
  const coreR = Math.max(0.9, R * 0.12);
  // core
  for(let i=0;i<params.coreN;i++){ 
    const a=Math.random()*Math.PI*2, rr=coreR*Math.sqrt(Math.random());
    const c=spawnCircleR(x+Math.cos(a)*rr,y+Math.sin(a)*rr,vx,vy,params.corePartR, safeCoreColor()); 
    c.clumpId=clumpId;c.clumpType="core";c.noExplode=true;c.coreGlow=1;
    c._lockEligibleAt = (state.time || 0) + (state.params.clumpLockDelay ?? 0.8);
  }
  // shell (ocean)
  for(let i=0;i<params.shellN;i++){ 
    const a=Math.random()*Math.PI*2, rr=(R*0.5)+(R*0.5*params.shellSpread)*Math.sqrt(Math.random());
    const s=spawnCircleR(x+Math.cos(a)*rr,y+Math.sin(a)*rr,vx,vy,params.shellPartR,oceanCol); 
    s.clumpId=clumpId;s.clumpType="shell";s.noExplode=true;
    s._lockEligibleAt = (state.time || 0) + (state.params.clumpLockDelay ?? 0.8);
  }
  // halo
  for(let i=0;i<params.haloN;i++){ 
    const a=Math.random()*Math.PI*2, rr=R*(1.05+Math.random()*0.45); 
    const h=spawnCircleR(x+Math.cos(a)*rr,y+Math.sin(a)*rr,vx,vy,1.0,state.params.realisticColors? "hsl(205 40% 62%)":oceanCol); 
    h.clumpId=clumpId;h.clumpType="halo";h.noExplode=true;
    h._lockEligibleAt = (state.time || 0) + (state.params.clumpLockDelay ?? 0.8);
  }
  // Continents: rough patches positioned by angle around the clump
  const patches = [
    { ang: -2.6, w: R*0.55, h: R*0.35, n: 26 },
    { ang: -0.4, w: R*0.55, h: R*0.30, n: 28 },
    { ang:  1.9, w: R*0.22, h: R*0.16, n: 8  },
    { ang:  2.6, w: R*0.20, h: R*0.18, n: 6  },
    { ang:  0.6, w: R*0.22, h: R*0.16, n: 6  },
  ];
  for(const p of patches){
    for(let i=0;i<p.n;i++){
      // sample inside ellipse with slight noise
      const r1=Math.sqrt(Math.random()), th=Math.random()*Math.PI*2;
      const ex=(Math.cos(th)*p.w*r1)* (0.9+Math.random()*0.2);
      const ey=(Math.sin(th)*p.h*r1)* (0.9+Math.random()*0.2);
      const cx=Math.cos(p.ang), sy=Math.sin(p.ang);
      const px = x + cx*(R*0.7) - sy*0 + ex;
      const py = y + sy*(R*0.7) + cx*0 + ey;
      const rr = 1.6 + Math.random()*0.7;
      const isLand = Math.random() < 0.7;
      const color = isLand ? landCol : oceanCol;
      const s = spawnCircleR(px, py, vx, vy, rr, color);
      s.clumpId = clumpId; s.clumpType = "shell"; s.noExplode = true;
      s._lockEligibleAt = (state.time || 0) + (state.params.clumpLockDelay ?? 0.8);
    }
  }
  // fixed total mass to match a single body of radius R
  if (state.params.clumpFixedMass) {
    let sum=0; const list=state.circles.filter(c=>c.clumpId===clumpId);
    for (const q of list) sum += q.m;
    const target = Math.PI * R * R, f = sum>0 ? (target / sum) : 1;
    for (const q of list) q.m *= f;
  }
  return clumpId;
}

function spawnEarthClumpRealistic(x,y,vx,vy){
  const id = spawnEarthClump(x,y,vx,vy);
  const R = Math.max(10, state.params.spawnRadius * 4.8);
  const oceanCol = "hsl(205 65% 46%)", landCol = "hsl(120 32% 50%)";
  for (let i=0;i<60;i++){ const a=Math.random()*Math.PI*2, r=R*(0.48+Math.random()*0.42);
    const px=x+Math.cos(a)*r, py=y+Math.sin(a)*r, rr=1.0+Math.random()*0.9, col=(Math.random()<0.7?landCol:oceanCol);
    const s=spawnCircleR(px,py,vx,vy,rr,col); s.clumpId=id; s.clumpType="shell"; s.noExplode=true; s._lockEligibleAt=(state.time||0)+(state.params.clumpLockDelay??0.8);
  }
  return id;
}

function spawnHyperRealisticClump(x,y,vx,vy){
  const id = (++_idCounter)|0;
  const scale = 2.6; const R = Math.max(8, state.params.spawnRadius * scale);
  const innerCol = "hsl(25 80% 56%)", midCol = "hsl(25 35% 50%)", outerCol = state.params.realisticColors ? "hsl(24 10% 72%)" : "#bbb";
  const craterCol = state.params.realisticColors ? "hsl(24 8% 46%)" : "#777";
  const corePart = 1.0, midPart = 1.2, outerPart = 1.3;
  const innerR = R * 0.22, midR = R * 0.42, outerR = R * 0.62;

  const spawnLayer = (count, rad, pr, col, tag) => {
    for (let i=0;i<count;i++){
      const a=Math.random()*Math.PI*2, rr=rad*Math.sqrt(Math.random());
      const c=spawnCircleR(x+Math.cos(a)*rr,y+Math.sin(a)*rr,vx,vy,pr,col);
      c.clumpId=id; c.clumpType=tag; c.noExplode=true;
      c._lockEligibleAt = (state.time || 0) + (state.params.clumpLockDelay ?? 0.8);
    }
  };
  spawnLayer(10, innerR, corePart, innerCol, "core");
  spawnLayer(18, midR,  midPart,  midCol,  "core");
  spawnLayer(26, outerR, outerPart, outerCol, "core");

  // light halo dust
  for(let i=0;i<8;i++){
    const a=Math.random()*Math.PI*2, rr=R*(0.9+Math.random()*0.5);
    const h=spawnCircleR(x+Math.cos(a)*rr,y+Math.sin(a)*rr,vx,vy,0.9, state.params.realisticColors?"hsl(24 10% 78%)":"#ddd");
    h.clumpId=id; h.clumpType="halo"; h.noExplode=true;
    h._lockEligibleAt = (state.time || 0) + (state.params.clumpLockDelay ?? 0.8);
  }

  // small dark crater specks near surface
  const craterN = 14;
  for(let i=0;i<craterN;i++){
    const a=Math.random()*Math.PI*2, rr=outerR*(0.95+Math.random()*0.2);
    const rPart = 0.6 + Math.random()*0.6;
    const d=spawnCircleR(x+Math.cos(a)*rr,y+Math.sin(a)*rr,vx,vy,rPart,craterCol);
    d.clumpId=id; d.clumpType="crater"; d.noExplode=true;
    d._lockEligibleAt = (state.time || 0) + (state.params.clumpLockDelay ?? 0.8);
  }

  if (state.params.clumpFixedMass) {
    let sum=0; const list=state.circles.filter(c=>c.clumpId===id);
    for (const p of list) sum += p.m;
    const target = Math.PI * R * R, f = sum>0 ? (target / sum) : 1;
    for (const p of list) p.m *= f;
  }
}

function spawnStarClump(x,y,vx,vy,kind="red_dwarf"){
  const cfg = {
    red_dwarf: { scale:4.2, coreN:50, shellN:70, heatR:180, heatV:90, dens:1.8, coreCol:"hsl(10 90% 58%)", shellCol:"hsl(8 70% 52%)", corePartR:1.2, shellPartR:1.0 },
    red_giant: { scale:7.5, coreN:60, shellN:80, heatR:260, heatV:110, dens:2.1, coreCol:"hsl(8 95% 62%)", shellCol:"hsl(10 70% 58%)", corePartR:1.6, shellPartR:1.3 },
    hypergiant:{ scale:10.5,coreN:70, shellN:90, heatR:340, heatV:130, dens:2.5, coreCol:"hsl(6 98% 64%)", shellCol:"hsl(8 78% 60%)", corePartR:2.0, shellPartR:1.6 }
  }[kind] || cfg.red_dwarf;
  const R = Math.max(10, state.params.spawnRadius * cfg.scale), id = (++_idCounter)|0;
  // core
  for(let i=0;i<cfg.coreN;i++){ const a=Math.random()*2*Math.PI, rr=R*0.22*Math.sqrt(Math.random());
    const c=spawnCircleR(x+Math.cos(a)*rr,y+Math.sin(a)*rr,vx,vy,cfg.corePartR,cfg.coreCol);
    c.clumpId=id; c.clumpType="core"; c.noExplode=true; c.coreGlow=1; c.starGlow=1; c._lockEligibleAt=(state.time||0)+(state.params.clumpLockDelay??0.8);
  }
  // shell
  for(let i=0;i<cfg.shellN;i++){ const a=Math.random()*2*Math.PI, rr=(R*0.5)+(R*0.5)*Math.sqrt(Math.random());
    const s=spawnCircleR(x+Math.cos(a)*rr,y+Math.sin(a)*rr,vx,vy,cfg.shellPartR,cfg.shellCol);
    s.clumpId=id; s.clumpType="shell"; s.noExplode=true; s.starGlow=0.8; s._lockEligibleAt=(state.time||0)+(state.params.clumpLockDelay??0.8);
  }
  // designate one central as the heat emitter "star"
  const starCore = state.circles.find(c=>c.clumpId===id && c.clumpType==="core");
  if (starCore) { starCore.star=true; starCore.starType=kind; starCore.starHeatRadius=R*(cfg.heatR/R); starCore.starHeatStrength=cfg.heatV; }
  // densify mass (big ≠ many particles; increase density)
  const list = state.circles.filter(c=>c.clumpId===id); for(const p of list){ p.m *= cfg.dens; }
}

export function spawnByMode(mode, x, y, vx = 0, vy = 0) {
  // normalize aliases from GUI to concrete spawners
  const alias = {
    planetRings50: "rings50",
    rings100: "ring100",
    ringSpaced400: "ringDust400",
    miniRing40: "ringTight40",
    galaxy2: "galaxy2",
    miniMoons3: "miniMoons3",
    breakupVelocity: "breakupVelocity",
    staticCircle: "staticCircle",
    staticSquare: "staticSquare",
    staticTriangle: "staticTriangle",
    rotCircle: "rotCircle",
    rotSquare: "rotSquare",
    rotTriangle: "rotTriangle",
    sunflower200: "sunflower200",
    ellipseBelt200: "ellipseBelt200",
    chain10: "chain10",
    pinwheel4: "pinwheel4",
    arcRing180: "arcRing180",
    twinComets: "twinComets",
    clumpPlanet: "clumpPlanetDefault",
    clumpPlanetWired: "clumpPlanetWired",
    clumpPlanetMega: "clumpPlanetHuge",
    clumpPlanetDense: "clumpPlanetSuperDense",
    clumpPlanetLoose: "clumpPlanetLoose",
    clumpPlanetRinged: "clumpPlanetRinged",
    clumpPlanetMini: "clumpPlanet25",
    clumpPlanetGiant: "clumpPlanetHuge",
    clumpPlanetCore35Shell40: "clumpPlanetCore35Shell40",
    clumpPlanetRing100: "clumpPlanetRing100",
    clumpPlanetMoonlets: "clumpPlanetMoonlets",
    clumpPlanetTiny: "clumpPlanetTiny",
    clumpPlanetMeteor: "clumpPlanetMeteor",
    clumpPlanet400: "clumpPlanet400",
    clumpPlanetHyperRealistic: "clumpPlanetHyperRealistic",
  };
  mode = alias[mode] || mode;

  if (mode === "one") return spawnCircle(x, y, vx, vy);
  if (mode === "clumps100") for (let i = 0; i < 100; i++) spawnCircle(x, y, vx, vy);
  else if (mode === "ring100") spawnRingSystem(x, y, vx, vy, 100, 1.2);
  else if (mode === "binary") {
    const r = state.params.spawnRadius * 3, off = 16 + r; let nx = -(vy || 1), ny = (vx || 1);
    const nl = Math.hypot(nx, ny) || 1, tx = nx / nl, ty = ny / nl, x1 = x + tx * off, y1 = y + ty * off, x2 = x - nx * off, y2 = y - ny * off, s = 80;
    spawnCircleR(x1, y1, vx - ty * s, vy + tx * s, r); spawnCircleR(x2, y2, vx + ty * s, vy - nx * s, r);
  } else if (mode === "triple") {
    const R = 24, s = 90, a0 = Math.atan2(vy, vx);
    for (let i = 0; i < 3; i++) { const a = a0 + i * 2 * Math.PI / 3, px = x + Math.cos(a) * R, py = y + Math.sin(a) * R, tx = -Math.sin(a), ty = Math.cos(a);
      spawnCircleR(px, py, vx + tx * s, vy + ty * s, state.params.spawnRadius * 2); }
  } else if (mode === "cluster50") {
    const n = 50, R = 40;
    for (let i = 0; i < n; i++) { const a = Math.random() * 2 * Math.PI, r = R * Math.sqrt(Math.random());
      spawnCircleR(x + Math.cos(a) * r, y + Math.sin(a) * r, vx + (Math.random() - 0.5) * 20, vy + (Math.random() - 0.5) * 20, 2); }
  } else if (mode === "line10") {
    const n = 10, step = 8; const nx = (vx || 1), ny = (vy || 1), nl = Math.hypot(nx, ny) || 1, tx = nx / nl, ty = ny / nl;
    for (let i = 0; i < n; i++) spawnCircleR(x + tx * step * (i - n / 2), y + ty * step * (i - n / 2), vx, vy, 2.5);
  } else if (mode === "disk200") {
    const core = spawnCircleR(x, y, vx, vy, Math.max(10, state.params.spawnRadius * 3), state.params.realisticColors ? "hsl(45 20% 72%)" : undefined);
    for (let i = 0; i < 200; i++) { const r = 20 + Math.random() * 120, a = Math.random() * 2 * Math.PI, px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
      const tx = -Math.sin(a), ty = Math.cos(a), v = Math.sqrt(Math.max(1e-6, state.params.gravity * core.m / r));
      const col = state.params.realisticColors ? "hsl(0 0% 78%)" : undefined; spawnCircleR(px, py, vx + tx * v, vy + ty * v, 1.5, col); }
  } else if (mode === "belt200") {
    const core = spawnCircleR(x, y, vx, vy, Math.max(10, state.params.spawnRadius * 3), state.params.realisticColors ? "hsl(45 20% 70%)" : undefined);
    for (let i = 0; i < 200; i++) { const r = 60 + Math.random() * 60, a = Math.random() * 2 * Math.PI, px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
      const tx = -Math.sin(a), ty = Math.cos(a), v = Math.sqrt(Math.max(1e-6, state.params.gravity * core.m / r)) * (0.95 + Math.random() * 0.1);
      const col = state.params.realisticColors ? grayColor() : undefined; spawnCircleR(px, py, vx + tx * v, vy + ty * v, 1.2, col); }
  } else if (mode === "spray100") { for (let i = 0; i < 100; i++) { const j = state.rng();
      spawnCircleR(x, y, vx - (j - 0.5) * 200, vy + (state.rng() - 0.5) * 200, 2); } }
  else if (mode === "ringDense300") { spawnRingSystem(x, y, vx, vy, 300, 1.0); }
  else if (mode === "ringThin50") { spawnRingSystem(x, y, vx, vy, 50, 0.9); }
  else if (mode === "ringDust400") { spawnRingSystem(x, y, vx, vy, 400, 0.6); }
  else if (mode === "ringTight50") { spawnRingSystem(x, y, vx, vy, 50, 1.0); }
  else if (mode === "ringMulti3x80") {
    const core = spawnCircleR(x, y, vx, vy, Math.max(12, state.params.spawnRadius * 4), state.params.realisticColors ? "hsl(45 25% 75%)" : undefined);
    const M = core.m, Ns = 80, ks = [5, 6.5, 8];
    for (let k = 0; k < ks.length; k++) { const R = core.r * ks[k], v = Math.sqrt(Math.max(1e-6, state.params.gravity * M / R));
      for (let i = 0; i < Ns; i++) { const a = i / Ns * 2 * Math.PI, px = x + Math.cos(a) * R, py = y + Math.sin(a) * R, tx = -Math.sin(a), ty = Math.cos(a);
        const col = state.params.realisticColors ? grayColor() : undefined; spawnCircleR(px, py, vx + tx * v, vy + ty * v, 1.0, col); } }
  } else if (mode === "ringEccentric120") {
    const core = spawnCircleR(x, y, vx, vy, Math.max(12, state.params.spawnRadius * 4), state.params.realisticColors ? "hsl(45 25% 75%)" : undefined);
    const N = 120, aR = core.r * 7, bR = aR * 0.7, M = core.m;
    for (let i = 0; i < N; i++) { const t = i / N * 2 * Math.PI, cx = Math.cos(t), sy = Math.sin(t);
      const px = x + aR * cx, py = y + bR * sy, tx = -aR * sy, ty = bR * cx; const tl = Math.hypot(tx, ty) || 1, ux = -tx / tl, uy = -ty / tl;
      const r = Math.hypot(aR * cx, bR * sy), v = Math.sqrt(Math.max(1e-6, state.params.gravity * M / r)) * 0.98;
      const col = state.params.realisticColors ? grayColor() : undefined; spawnCircleR(px, py, vx + ux * v, vy + uy * v, 1.0, col); }
  } else if (mode === "moons10") {
    const core = spawnCircleR(x, y, vx, vy, Math.max(12, state.params.spawnRadius * 4));
    for (let i = 0; i < 10; i++) { const R = core.r * 3 + i * core.r * 0.8, a = Math.random() * Math.PI * 2, px = x + Math.cos(a) * R, py = y + Math.sin(a) * R;
      const tx = -Math.sin(a), ty = Math.cos(a), v = Math.sqrt(Math.max(1e-6, state.params.gravity * core.m / R));
      const col = state.params.realisticColors ? "hsl(0 0% 78%)" : undefined; spawnCircleR(px, py, vx + tx * v, vy + ty * v, Math.max(1.2, core.r * 0.25 * (0.6 + Math.random() * 0.6)), col); }
  } else if (mode === "ringGap2x120") {
    const core = spawnCircleR(x, y, vx, vy, Math.max(12, state.params.spawnRadius * 4));
    const M = core.m, Ns = 120, Rs = [core.r * 4.5, core.r * 7.5];
    for (const R of Rs) { const v = Math.sqrt(Math.max(1e-6, state.params.gravity * M / R));
      for (let i = 0; i < Ns; i++) { const a = i / Ns * 2 * Math.PI, px = x + Math.cos(a) * R, py = y + Math.sin(a) * R, tx = -Math.sin(a), ty = Math.cos(a);
        const col = state.params.realisticColors ? grayColor() : undefined; spawnCircleR(px, py, vx + tx * v, vy + ty * v, 0.9, col); } }
  } else if (mode === "shepherdMoons") {
    const core = spawnCircleR(x, y, vx, vy, Math.max(12, state.params.spawnRadius * 4));
    const M = core.m, Rin = core.r * 5.5, Rout = core.r * 6.8; const moons = [[Rin * 0.95, 1.8], [Rout * 1.05, 1.6]];
    for (const [R, rr] of moons) { const a = Math.random() * 2 * Math.PI, px = x + Math.cos(a) * R, py = y + Math.sin(a) * R;
      const tx = -Math.sin(a), ty = Math.cos(a), v = Math.sqrt(Math.max(1e-6, state.params.gravity * M / R)); spawnCircleR(px, py, vx + tx * v, vy + ty * v, rr); }
    for (let i = 0; i < 220; i++) { const R = Rin + (Rout - Rin) * Math.random(), a = Math.random() * 2 * Math.PI;
      const px = x + Math.cos(a) * R, py = y + Math.sin(a) * R, tx = -Math.sin(a), ty = Math.cos(a);
      const v = Math.sqrt(Math.max(1e-6, state.params.gravity * M / R)) * (0.96 + Math.random() * 0.08);
      const col = state.params.realisticColors ? grayColor() : undefined; spawnCircleR(px, py, vx + tx * v, vy + ty * v, 0.9, col); }
  } else if (mode === "barredSpiral800") {
    const core = spawnCircleR(x, y, vx, vy, 16); const M=core.m,N=800,a0=10,b=0.19;
    for(let arm=0;arm<2;arm++) for(let k=0;k<N/2;k++){ const t=k/(N/2)*5.2*Math.PI+arm*Math.PI, R=Math.min(240,Math.max(18,a0*Math.exp(b*t)));
      const ang=t, px=x+Math.cos(ang)*R, py=y+Math.sin(ang)*R, v=Math.sqrt(Math.max(1e-6,state.params.gravity*M/R))*(0.9+state.rng()*0.2);
      const tx=-Math.sin(ang), ty=Math.cos(ang); spawnCircleR(px,py,vx+tx*v,vy+ty*v,0.9, state.params.realisticColors? (state.rng()<0.1?"hsl(210 15% 82%)":"hsl(0 0% 86%)"):undefined); } 
  } else if (mode === "accretionJet") {
    const core = spawnCircleR(x, y, vx, vy, Math.max(14, state.params.spawnRadius * 4));
    const N = 140, jet = 280; for (let s of [-1, 1]) for (let i = 0; i < N; i++) {
      const off = i * 2, px = x, py = y + s * off;
      spawnCircleR(px, py, vx, vy + s * (jet * (0.8 + Math.random() * 0.4)), 0.9, state.params.realisticColors ? "hsl(0 0% 88%)" : undefined);
    }
  } else if (mode === "rosette150") {
    const core = spawnCircleR(x, y, vx, vy, Math.max(12, state.params.spawnRadius * 4));
    const M = core.m, N = 150;
    for (let i = 0; i < N; i++) { const t = i / N * 2 * Math.PI * 2.2, R = core.r * (5 + 3 * Math.cos(3 * t));
      const px = x + Math.cos(t) * R, py = y + Math.sin(t) * R;
      const tx = -Math.sin(t), ty = Math.cos(t), v = Math.sqrt(Math.max(1e-6, state.params.gravity * M / Math.max(8, R)));
      const col = state.params.realisticColors ? grayColor() : undefined;
      spawnCircleR(px, py, vx + tx * v, vy + ty * v, 1.0, col);
    }
  } else if (mode === "satSwarm50") {
    const core = spawnCircleR(x, y, vx, vy, Math.max(14, state.params.spawnRadius * 4));
    const M = core.m, N = 50;
    for (let i = 0; i < N; i++) { const R = core.r * (4 + state.rng() * 6), a = state.rng() * Math.PI * 2;
      const px = x + Math.cos(a) * R, py = y + Math.sin(a) * R, v = Math.sqrt(Math.max(1e-6, state.params.gravity * M / R)) * (0.95 + state.rng() * 0.1);
      const tx = -Math.sin(a), ty = Math.cos(a); spawnCircleR(px, py, vx + tx * v, vy + ty * v, 0.9 + state.rng() * 0.6, state.params.realisticColors ? grayColor() : undefined); }
  } else if (mode === "lissajous80") {
    const Ax = 80, Ay = 50, a = 3, b = 2, phi = 0.6; const N = 80;
    for (let i = 0; i < N; i++) { const t = i / N * 2 * Math.PI, ct = Math.cos, st = Math.sin;
      const px = x + Ax * st(a * t + phi), py = y + Ay * st(b * t);
      const dx = Ax * a * ct(a * t + phi), dy = Ay * b * ct(b * t); const dl = Math.hypot(dx, dy) || 1, ux = -dy / dl, uy = dx / dl;
      spawnCircleR(px, py, vx + ux * 120, vy + uy * 120, 1.0, state.params.realisticColors ? "hsl(0 0% 85%)" : undefined); }
  } else if (mode === "binaryBelt") {
    const r = state.params.spawnRadius * 3, off = 28; const c1 = spawnCircleR(x - off, y, vx, vy, r), c2 = spawnCircleR(x + off, y, vx, vy, r);
    const belts = [{ c: c1, R: r * 6 }, { c: c2, R: r * 6 }];
    for (const b of belts) { const M = b.c.m, Ns = 80, R = b.R;
      for (let i = 0; i < Ns; i++) { const a = i / Ns * 2 * Math.PI, px = b.c.x + Math.cos(a) * R, py = b.c.y + Math.sin(a) * R;
        const tx = -Math.sin(a), ty = Math.cos(a), v = Math.sqrt(Math.max(1e-6, state.params.gravity * M / R));
        spawnCircleR(px, py, b.c.vx + tx * v, b.c.vy + ty * v, 1.0, state.params.realisticColors ? grayColor() : undefined); } }
  } else if (mode === "vortex300") {
    const core = spawnCircleR(x, y, vx, vy, Math.max(12, state.params.spawnRadius * 4));
    const M = core.m, N = 300, a0 = 10, b = 0.18;
    for (let k = 0; k < N; k++) { const t = k / N * 6 * Math.PI, R = Math.min(260, Math.max(16, a0 * Math.exp(b * t)));
      const ang = t, px = x + Math.cos(ang) * R, py = y + Math.sin(ang) * R, v = Math.sqrt(Math.max(1e-6, state.params.gravity * M / R)) * (0.9 + state.rng() * 0.2);
      const tx = -Math.sin(ang), ty = Math.cos(ang); spawnCircleR(px, py, vx + tx * v, vy + ty * v, 0.9, state.params.realisticColors ? (state.rng() < 0.1 ? "hsl(210 15% 82%)" : "hsl(0 0% 86%)") : undefined); }
  } else if (mode === "cometShower50") {
    for (let i = 0; i < 50; i++) { const px = x - 260 + Math.random() * 40, py = y - 120 + Math.random() * 240;
      const sp = 220 + Math.random() * 160, ang = (Math.random() < 0.5 ? 0.2 : -0.2); spawnCircleR(px, py, vx + sp * Math.cos(ang), vy + sp * Math.sin(ang), 1.2); }
  } else if (mode === "meteorBurst20") {
    for (let i = 0; i < 20; i++) { const ang = Math.random() * Math.PI * 2, sp = 140 + Math.random() * 180;
      const vx2 = vx + Math.cos(ang) * sp, vy2 = vy + Math.sin(ang) * sp;
      spawnCircleR(x, y, vx2, vy2, 1.1 + Math.random() * 0.7, state.params.realisticColors ? "hsl(0 0% 78%)" : undefined);
    }
  } else if (mode === "bhWeak") { spawnBlackHoleAt(x, y, "black", "weak"); return; }
  else if (mode === "bhStrong") { spawnBlackHoleAt(x, y, "black", "strong"); return; }
  else if (mode === "whWeak") { spawnBlackHoleAt(x, y, "white", "weak"); return; }
  else if (mode === "whStrong") { spawnBlackHoleAt(x, y, "white", "strong"); return; }
  else if (mode === "rock") {
    const r = Math.max(0.6, state.params.spawnRadius || 2);
    const c = spawnCircleR(x, y, vx, vy, r, state.params.realisticColors ? "hsl(30 8% 72%)" : "#aaaaaa");
    c.rock = true; return;
  }
  else if (mode === "meteor") {
    const r = 1.2 + Math.random() * 0.6;
    spawnCircleR(x, y, vx * 1.6, vy * 1.6, r, state.params.realisticColors ? "hsl(0 0% 78%)" : undefined);
  } else if (mode === "comet") {
    const core = spawnCircleR(x, y, vx, vy, 2, state.params.realisticColors ? "hsl(40 30% 90%)" : undefined);
    const vl = Math.hypot(vx, vy) || 1, ux = -vx / vl, uy = -vy / vl;
    const N = 24; for (let i = 1; i <= N; i++) {
      const off = i * 2.4, fade = 0.5 + 0.5 * (1 - i / N);
      spawnCircleR(x + ux * off, y + uy * off, vx * (0.7 + 0.25 * Math.random()), vy * (0.7 + 0.25 * Math.random()), 0.8, state.params.realisticColors ? `hsl(35 20% ${80 * fade}%)` : undefined);
    }
  } else if (mode === "cometRealistic") {
    const rn = 0.4;
    const core = spawnCircleR(x, y, vx, vy, rn, state.params.realisticColors ? "hsl(35 12% 92%)" : "#fff");
    const vl = Math.hypot(vx, vy) || 1, ux = -vx / vl, uy = -vy / vl;
    const N = 24; for (let i = 1; i <= N; i++) {
      const off = i * 1.8, fade = 0.35 + 0.65 * (1 - i / N);
      spawnCircleR(x + ux * off, y + uy * off, vx * (0.78 + 0.18 * Math.random()), vy * (0.78 + 0.18 * Math.random()), 0.25, state.params.realisticColors ? `hsl(35 10% ${78 * fade}%)` : "#ddd");
    }
  } else if (mode === "rings50") { return spawnRingSystem(x, y, vx, vy, 50, 1.1); }
  else if (mode === "ringTight40") { return spawnRingSystem(x, y, vx, vy, 40, 1.0); }
  else if (mode === "galaxy2") {
    const core = spawnCircleR(x, y, vx, vy, Math.max(10, state.params.spawnRadius * 3));
    const M=core.m,N=400,a0=10,b=0.19;
    for(let arm=0;arm<2;arm++) for(let k=0;k<N/2;k++){
      const t=k/(N/2)*5*Math.PI+arm*Math.PI, R=Math.min(220,Math.max(16,a0*Math.exp(b*t)));
      const ang=t, px=x+Math.cos(ang)*R, py=y+Math.sin(ang)*R, v=Math.sqrt(Math.max(1e-6,state.params.gravity*M/R));
      const tx=-Math.sin(ang), ty=Math.cos(ang); spawnCircleR(px,py,vx+tx*v,vy+ty*v,0.9, state.params.realisticColors? "hsl(0 0% 86%)":undefined);
    }
  } else if (mode === "miniMoons3") {
    const core = spawnCircleR(x, y, vx, vy, Math.max(8, state.params.spawnRadius * 2.5));
    for (let i=0;i<3;i++){ const R=core.r*(3+i*0.8), a=Math.random()*Math.PI*2;
      const tx=-Math.sin(a), ty=Math.cos(a), v=Math.sqrt(Math.max(1e-6,state.params.gravity*core.m/R));
      spawnCircleR(x+Math.cos(a)*R,y+Math.sin(a)*R,vx+tx*v,vy+ty*v,1.2+(i*0.2), state.params.realisticColors? "hsl(0 0% 80%)":undefined);
    }
  } else if (mode === "breakupVelocity") {
    const c = spawnCircleR(x, y, vx, vy, Math.max(10, state.params.spawnRadius*4));
    c._breakupVel = { t:0, s:0 }; return;
  } else if (mode === "staticCircle") { const c=spawnCircleR(x,y,0,0,Math.max(8,state.params.spawnRadius*3)); c.static=true; }
  else if (mode === "staticSquare") { const c=spawnCircleR(x,y,0,0,Math.max(8,state.params.spawnRadius*3)); c.static=true; c.shape="cube"; }
  else if (mode === "staticTriangle") { const c=spawnCircleR(x,y,0,0,Math.max(8,state.params.spawnRadius*3)); c.static=true; c.shape="triangle"; }
  else if (mode === "rotCircle") { const c=spawnCircleR(x,y,vx,vy,Math.max(8,state.params.spawnRadius*3)); c.rotSpeed=1.2; }
  else if (mode === "rotSquare") { const c=spawnCircleR(x,y,vx,vy,Math.max(8,state.params.spawnRadius*3)); c.shape="cube"; c.rotSpeed=1.2; }
  else if (mode === "rotTriangle") { const c=spawnCircleR(x,y,vx,vy,Math.max(8,state.params.spawnRadius*3)); c.shape="triangle"; c.rotSpeed=1.6; }
  else if (mode === "sunflower200") {
    const N=200, phi=(Math.sqrt(5)-1)/2*Math.PI*2, rStep=2.1;
    for(let i=0;i<N;i++){ const R=rStep*Math.sqrt(i), a=i*phi, px=x+Math.cos(a)*R, py=y+Math.sin(a)*R;
      spawnCircleR(px,py,vx,vy,0.9, state.params.realisticColors? "hsl(0 0% 86%)":undefined);
    }
  } else if (mode === "ellipseBelt200") {
    const core=spawnCircleR(x,y,vx,vy,Math.max(10,state.params.spawnRadius*3)); const N=200, aR=core.r*7, bR=aR*0.65, M=core.m;
    for(let i=0;i<N;i++){ const t=i/N*2*Math.PI, cx=Math.cos(t), sy=Math.sin(t);
      const px=x+aR*cx, py=y+bR*sy, tx=-aR*sy, ty=bR*cx, tl=Math.hypot(tx,ty)||1, ux=-tx/tl, uy=-ty/tl;
      const r=Math.hypot(aR*cx,bR*sy), v=Math.sqrt(Math.max(1e-6,state.params.gravity*M/r))*0.98;
      spawnCircleR(px,py,vx+ux*v,vy+uy*v,1.0, state.params.realisticColors? grayColor():undefined);
    }
  } else if (mode === "chain10") {
    const n=10, step=10, ids=[];
    for(let i=0;i<n;i++){ const c=spawnCircleR(x+i*step,y,vx,vy,1.6, state.params.realisticColors? grayColor():undefined); ids.push(c.id); }
    state.wires = state.wires || [];
    for(let i=0;i<n-1;i++){ state.wires.push({ a: ids[i], b: ids[i+1], min:0.9, max:1.1, stiffness:0.7 }); }
  } else if (mode === "pinwheel4") {
    const arms=4, N=60, base=18;
    for(let arm=0;arm<arms;arm++) for(let k=0;k<N;k++){ const t=k/N*4*Math.PI+arm*(Math.PI*2/arms), R=base+k*2.2;
      const px=x+Math.cos(t)*R, py=y+Math.sin(t)*R, tx=-Math.sin(t), ty=Math.cos(t);
      spawnCircleR(px,py,vx+tx*80,vy+ty*80,0.9, state.params.realisticColors? "hsl(0 0% 86%)":undefined);
    }
  } else if (mode === "arcRing180") {
    const core=spawnCircleR(x,y,vx,vy,Math.max(10,state.params.spawnRadius*3));
    const N=180, R=core.r*6, M=core.m;
    for(let i=0;i<N;i++){ const a=(i/N)*Math.PI, cx=Math.cos(a), sy=Math.sin(a), tx=-sy, ty=cx;
      const v=Math.sqrt(Math.max(1e-6,state.params.gravity*M/R));
      spawnCircleR(x+R*cx,y+R*sy,vx+tx*v,vy+ty*v,1.0, state.params.realisticColors? grayColor():undefined);
    }
  } else if (mode === "twinComets") {
    spawnByMode("comet", x-40, y, vx+140, vy-20);
    spawnByMode("comet", x+40, y, vx-140, vy+20);
  } else if (mode === "clumpPlanetPumpkin") {
    spawnClump(x,y,vx,vy,{ coreN:18, shellN:42, scale:4.4, shellColor:"hsl(25 70% 45%)", haloColor:"hsl(25 55% 62%)", corePartR:1.2, shellPartR:1.7 });
    const R = Math.max(10, state.params.spawnRadius * 4.4);
    for(let i=0;i<10;i++){
      const ox=(Math.random()*2-1)*1.6, oy=-(R*0.9) - Math.random()*4;
      spawnCircleR(x+ox, y+oy, vx, vy, 0.9 + Math.random()*0.4, "hsl(120 40% 35%)");
    }
    return;
  } else if (mode === "clumpPlanetDefault") { spawnClump(x,y,vx,vy,{}); return; }
  else if (mode === "clumpPlanetWired") {
    // spawn moderate clump then lightly wire some neighbors for rigidity
    const before = state.circles.length;
    spawnClump(x,y,vx,vy,{ coreN:20, shellN:40, scale:4.5 });
    const after = state.circles.length;
    const ids = state.circles.slice(before, after).map(c=>c.id);
    state.wires = state.wires || [];
    for (let i=0;i<ids.length-1;i+=3){ state.wires.push({ a: ids[i], b: ids[i+1], min:0.8, max:1.25, stiffness:0.6 }); }
    return;
  } else if (mode === "clumpPlanetHuge") { spawnClump(x,y,vx,vy,{ coreN:100, shellN:300, corePartR:2.2, shellPartR:2.4, scale:7.0 }); return; }
  else if (mode === "clumpPlanetSuperDense") { spawnClump(x,y,vx,vy,{ coreN:80, shellN:180, corePartR:2.0, shellPartR:2.2, scale:5.5 }); return; }
  else if (mode === "clumpPlanet25") { spawnClump(x,y,vx,vy,{ coreN:12, shellN:25, corePartR:1.1, shellPartR:1.3, scale:3.2 }); return; }
  else if (mode === "clumpPlanetEarth") { spawnEarthClump(x, y, vx, vy); return; }
  else if (mode === "clumpPlanetRealisticEarth") { spawnEarthClumpRealistic(x, y, vx, vy); return; }
  else if (mode === "clumpPlanetMoon") { spawnClump(x,y,vx,vy,{ coreN:10, shellN:28, scale:3.6, shellColor:"hsl(0 0% 82%)" }); return; }
  else if (mode === "clumpPlanetCore35Shell40") { 
    spawnClump(x,y,vx,vy,{ coreN:35, shellN:40, corePartR:1.2, shellPartR:1.6, scale:4.5 }); return; 
  }
  else if (mode === "clumpPlanetRing100") { 
    spawnClump(x,y,vx,vy,{ coreN:20, shellN:40, ringN:100, ringMul:1.7, corePartR:1.2, shellPartR:1.5, scale:4.4 }); return; 
  }
  else if (mode === "clumpPlanetMoonlets") { 
    spawnClump(x,y,vx,vy,{ coreN:18, shellN:36, moonlets:true, corePartR:1.2, shellPartR:1.6, scale:4.2 }); return; 
  }
  else if (mode === "clumpPlanetTiny") { 
    spawnClump(x,y,vx,vy,{ coreN:8, shellN:14, corePartR:0.9, shellPartR:1.1, scale:2.2 }); return; 
  }
  else if (mode === "clumpPlanetMeteor") { 
    spawnClump(x,y,vx,vy,{ coreN:4, shellN:8, corePartR:0.8, shellPartR:1.0, scale:1.6 }); return; 
  }
  else if (mode === "clumpPlanet400") { 
    // total ~400 in core+shell; halo kept minimal
    spawnClump(x,y,vx,vy,{ coreN:120, shellN:280, haloN:8, corePartR:1.4, shellPartR:1.6, scale:5.2 }); return; 
  }
  else if (mode === "clumpPlanetAsteroidRealistic") {
    // Very small asteroid made of clumps: tiny particle size, normal-ish count
    spawnClump(x,y,vx,vy,{ coreN:12, shellN:30, haloN:6, corePartR:0.35, shellPartR:0.45, scale:1.8,
      shellColor: state.params.realisticColors ? "hsl(30 10% 70%)" : "#aaaaaa",
      haloColor: state.params.realisticColors ? "hsl(30 8% 76%)" : "#cccccc"
    }); return;
  }
  else if (mode === "clumpPlanetSmallDenseRinged") {
    spawnClump(x,y,vx,vy,{ coreN:28, shellN:52, corePartR:1.3, shellPartR:1.5, scale:3.0, ringN:100, ringMul:6.5, ringSpeedScale:0.55 });
    return;
  }
  else if (mode === "clumpPlanetHyperRealistic") {
    spawnHyperRealisticClump(x,y,vx,vy); return;
  }
  else if (mode === "clumpPlanetRock") { 
    spawnClump(x,y,vx,vy,{ coreN:18, shellN:42, haloN:12, corePartR:1.2, shellPartR:1.6, scale:4.2, rocky:true }); return; 
  }
  else if (mode === "clumpPlanetSnow") {
    spawnClump(x,y,vx,vy,{
      coreN:10, shellN:24, haloN:10, corePartR:1.0, shellPartR:1.2, scale:3.0,
      coreColor:"hsl(0 0% 98%)", shellColor:"hsl(0 0% 96%)", haloColor:"hsl(210 40% 92%)"
    }); return;
  }
  else {
    // Safe fallback so unknown modes still spawn
    return spawnCircle(x, y, vx, vy);
  }
}