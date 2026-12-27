// «Хлеб Капитолия» — 2D doodle cast in a detailed 3D ancient Rome.
// Rules: strictly 2D characters billboarded to the camera; mouth articulates only on
// the character's own spoken lines; crisp PBR render with MSAA (no grain/SSAO/DOF/bloom/
// haze/FXAA); fixed per-plan camera framing with smooth continuous dolly, cuts only
// between plans; physically grounded props and parabolic bread throws.
import * as THREE from './lib/three.module.js';
import { makeEnvironment, makeSky } from './roman_base.js';
import { RM } from './roman_materials.js';
import {
  MB, grp, place, box, cyl, sph, cone,
} from './roman_helpers.js';
import {
  mkGround, mkFortWall, mkTorch, mkTower, mkLoaf, mkAmphora, mkTable, mkShelf,
  mkGranaryRoom, mkTent, mkCampFire, mkRam, mkShield, mkSpear, mkBanner, mkDistantRome,
} from './roman_assets.js';
import { drawCast, blinkAt } from './toon.js';
import { CAPS } from './captions.js';
import { WORDS } from './words.js';
import { makeRig, clamp } from './cinema.js';

const W = 1080, H = 1920, FPS = 30, TOTAL = 2196; // 73.2 s
// Local QA only: ?qa=1 halves the WebGL buffer so constrained software GL can render
// reliably; captions stay at full 1080x1920. Cloud renders always use the full buffer.
const QA = new URLSearchParams(location.search).has('qa');
const GW = QA ? 540 : W, GH = QA ? 960 : H;
const glCanvas = document.getElementById('gl');
glCanvas.width = GW; glCanvas.height = GH;
const outCanvas = document.getElementById('c');
const outG = outCanvas.getContext('2d');
const renderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: !QA, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(GW, GH, false);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.14;

const scene = new THREE.Scene();
const skies = {
  dusk: makeSky('dusk'),
  night: makeSky('night'),
  dawn: makeSky('dawn'),
  interior: new THREE.Color('#3a3029'),
};
scene.background = skies.dusk;
const camera = new THREE.PerspectiveCamera(70, W / H, 0.05, 180);
const probes = {
  night: new THREE.LightProbe(makeEnvironment('night'), 0.55),
  dawn:  new THREE.LightProbe(makeEnvironment('dawn'), 0.55),
  warm:  new THREE.LightProbe(makeEnvironment('cell'), 0.48),
};
for (const p of Object.values(probes)) { p.visible = false; scene.add(p); }
let activeProbe = null;

const hemi = new THREE.HemisphereLight('#b7cbe0', '#6e5a43', 0.95); scene.add(hemi);
const sun = new THREE.DirectionalLight('#ffe0b0', 2.0);
sun.position.set(7, 12, 8); sun.castShadow = true;
sun.shadow.mapSize.set(QA ? 512 : 2048, QA ? 512 : 2048);
sun.shadow.camera.left = -12; sun.shadow.camera.right = 12;
sun.shadow.camera.top = 12; sun.shadow.camera.bottom = -12;
sun.shadow.camera.near = 0.5; sun.shadow.camera.far = 45;
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.015;
sun.shadow.radius = 2.0;
scene.add(sun, sun.target);
const rim = new THREE.DirectionalLight('#9ec3e8', 0.65); rim.position.set(-8, 7, -6); scene.add(rim);
scene.fog = null; // no atmospheric haze — clean, crisp render

const LIGHTS = {
  dusk:  { hemi: 0.85, sun: 2.35, sunCol: '#ffc38a', rim: 0.85, env: 'warm', bg: '#6a5c68', torch: [0, 2.3, -1.1], ti: 2.6 },
  night: { hemi: 0.68, sun: 1.35, sunCol: '#b7cdeb', rim: 0.95, env: 'night', bg: '#24334a', torch: [0, 2.4, -3.8], ti: 3.0 },
  dawn:  { hemi: 0.95, sun: 2.65, sunCol: '#ffd7a0', rim: 0.80, env: 'dawn', bg: '#a8908a', torch: [-3.8, 1.1, -1.6], ti: 2.4 },
  interior: { hemi: 0.72, sun: 1.15, sunCol: '#ffd9a4', rim: 0.55, env: 'warm', bg: '#3a3029', torch: [0, 2.2, -2.7], ti: 2.8 },
};
// A single shared warm point light (positioned per lighting preset) — keeps the WebGL
// shader lean and avoids SwiftShader context loss from a dozen simultaneous point lights.
const torchLight = new THREE.PointLight('#ffb45c', 2.5, 7.0, 1.6);
scene.add(torchLight);
function applyLight(preset, sunPos = [7, 12, 8]) {
  const p = LIGHTS[preset] || LIGHTS.dusk;
  hemi.intensity = p.hemi; sun.intensity = p.sun; sun.color.set(p.sunCol);
  rim.intensity = p.rim; sun.position.set(...sunPos);
  torchLight.intensity = p.ti; torchLight.position.set(...p.torch);
  sun.target.position.set(0, 0, -1); sun.target.updateMatrixWorld();
  scene.background = skies[preset] || skies.dusk;
  if (activeProbe) activeProbe.visible = false;
  activeProbe = probes[p.env];
  if (activeProbe) activeProbe.visible = true;
}

// ---------- 3D sets ----------
const sets = {};
function loafOn(x, y, z, s = 1, ry = 0) { return place(mkLoaf(s), x, y + 0.145 * s, z, 0, ry, 0); }
function amphoraOn(x, y, z, s = 1, wine = false) { return place(mkAmphora(s, wine), x, y, z); }

function buildWallTop() {
  const g = grp();
  // solid walkway + descending outer wall face + rear wall (camera always inside)
  g.add(place(box(12, 0.30, 4.5, RM.stoneStep), 0, -0.15, 0.65));
  g.add(place(box(12, 3.6, 0.85, RM.stoneDark), 0, -1.80, -1.65));
  g.add(place(box(12, 3.4, 0.45, RM.stone), 0, 1.70, 3.15));
  // front parapet (z=-1.55) with merlons and cornice
  g.add(place(box(12, 1.15, 0.62, RM.stone), 0, 0.575, -1.48));
  g.add(place(box(12.1, 0.12, 0.74, RM.marble), 0, 1.18, -1.48));
  for (let x = -5.2; x <= 5.2; x += 1.3) {
    g.add(place(box(0.80, 0.62, 0.64, RM.stone, 0.02), x, 1.54, -1.48));
    g.add(place(box(0.90, 0.10, 0.72, RM.stoneStep), x, 1.90, -1.48));
  }
  g.add(place(mkTower(1.15, 5.4), -5.4, -0.15, -1.65));
  g.add(place(mkTower(1.15, 5.4),  5.4, -0.15, -1.65));
  g.add(place(mkBanner('SPQR', RM.bannerRed), -3.5, 0, 0.15, 0, 0.18, 0));
  g.add(place(mkBanner('X', RM.bannerRed), 3.5, 0, 0.15, 0, -0.18, 0));
  g.add(place(mkTorch(), -2.2, 1.7, -1.10, -0.25, 0, 0));
  g.add(place(mkTorch(),  2.2, 1.7, -1.10, -0.25, 0, 0));
  // bread crate on left, wine amphorae on right — clear of actors in the centre
  g.add(place(box(1.05, 0.48, 0.68, MB.wood, 0.02), -2.55, 0.24, 0.75));
  g.add(loafOn(-2.80, 0.48, 0.62, 0.95, 0.3));
  g.add(loafOn(-2.35, 0.48, 0.86, 0.95, -0.5));
  g.add(loafOn(-2.60, 0.71, 0.74, 0.90, 0.9));
  g.add(amphoraOn(2.45, 0, 0.85, 1.05, true));
  g.add(amphoraOn(3.05, 0, 0.55, 0.90, true));
  // lower ground with distant Gaul camp beyond the wall
  g.add(place(mkGround(34, 30, 3), 0, -3.55, -13.0));
  g.add(place(mkTent('#c4ab86', 2.6, 2.0, 2.4), -3.8, -3.55, -9.2, 0, 0.3, 0));
  g.add(place(mkTent('#b4a082', 2.4, 1.9, 2.2), 3.6, -3.55, -10.0, 0, -0.4, 0));
  g.add(place(mkCampFire(), 0, -3.55, -8.8));
  g.add(place(mkDistantRome(4), 0, -3.55, -19));
  return g;
}

function buildRampartWide() {
  const g = grp();
  g.add(mkGround(46, 46, 12));
  g.add(place(mkFortWall(17, 4.6, 1.1, 21, true), 0, 0, -5.2));
  g.add(place(mkTower(1.5, 6.6), -8.3, 0, -5.2));
  g.add(place(mkTower(1.5, 6.6),  8.3, 0, -5.2));
  g.add(place(mkBanner('SPQR'), -3.0, 0, -4.4, 0, 0.2, 0));
  g.add(place(mkBanner('X'), 3.0, 0, -4.4, 0, -0.2, 0));
  g.add(place(mkDistantRome(8), 0, 0, -20));
  // Gaul siege camp outside the wall (flanks clear for the actors in the centre)
  g.add(place(mkTent('#c7ae89', 2.8, 2.1, 2.5), -6.4, 0, 1.6, 0, 0.3, 0));
  g.add(place(mkTent('#b9a27f', 2.6, 2.0, 2.4), 6.4, 0, 1.8, 0, -0.35, 0));
  g.add(place(mkTent('#c9b494', 2.2, 1.8, 2.1), -5.6, 0, 7.2, 0, 0.1, 0));
  g.add(place(mkCampFire(), -4.4, 0, 3.8));
  g.add(place(mkRam(), 5.2, 0, 5.6, 0, 0.35, 0));
  // bread loaves lying on the ground near the wall (physics: grounded)
  const loaves = [[-3.9, -3.0, 0.4], [-1.8, -2.8, -0.6], [0.9, -3.2, 1.1], [2.7, -2.9, -0.3], [4.4, -3.1, 0.7]];
  for (const [x, z, ry] of loaves) g.add(loafOn(x, 0.03, z, 1.0, ry));
  g.add(place(mkShield(), -6.2, 0.36, 1.4, 0.08, 0.3, 0));
  g.add(place(mkSpear(2.3), -6.5, 0, 1.8, 0, 0, 0.08));
  return g;
}

function buildGranary() {
  const g = mkGranaryRoom(7.6, 6.4, 3.5);
  g.add(place(mkShelf(2.5, 2.2, 0.48), -2.25, 0, -2.85));
  g.add(place(mkShelf(2.5, 2.2, 0.48),  2.25, 0, -2.85));
  // nearly empty shelves: a few clay amphorae & sacks, lots of bare wood
  const items = [
    [-3.1, 0.22, -2.85, 0.85], [-2.2, 0.22, -2.85, 0.80],
    [1.55, 0.22, -2.85, 0.85], [2.90, 0.86, -2.85, 0.75],
  ];
  for (const [x, y, z, s] of items) g.add(amphoraOn(x, y, z, s));
  for (const [x, z] of [[-1.6, -2.85], [2.0, -2.85], [-3.2, 1.8]]) {
    const sack = sph(0.34, 12, 8, RM.canvas);
    sack.scale.set(1.25, 0.55, 0.85);
    g.add(place(sack, x, 0.19, z));
  }
  // central oak table with last loaves & bronze goblet (behind actors' zone)
  g.add(place(mkTable(1.9, 0.88, 0.78), 0, 0, -2.00));
  g.add(loafOn(-0.40, 0.78, -2.02, 1.0, 0.3));
  g.add(loafOn(0.32, 0.78, -1.92, 0.95, -0.8));
  g.add(place(cyl(0.045, 0.035, 0.14, 10, RM.bronze), 0.70, 0.85, -2.10));
  // empty grain bins along right wall
  g.add(place(box(1.5, 0.55, 0.75, MB.woodDark, 0.02), 3.05, 0.275, 0.90));
  g.add(place(box(1.4, 0.06, 0.65, RM.canvas), 3.05, 0.58, 0.90));
  return g;
}

function buildCamp() {
  const g = grp();
  g.add(mkGround(46, 46, 17));
  g.add(place(mkFortWall(17, 4.6, 1.1, 31, true), 0, 0, -7.4));
  g.add(place(mkTower(1.5, 6.4), -8.2, 0, -7.4));
  g.add(place(mkTower(1.5, 6.4),  8.2, 0, -7.4));
  g.add(place(mkBanner('SPQR'), -2.8, 0, -6.6));
  g.add(place(mkCampFire(), -3.8, 0, -1.6));
  g.add(place(mkTent('#c7ae89', 2.8, 2.1, 2.5), -5.0, 0, -3.8, 0, 0.25, 0));
  g.add(place(mkTent('#b9a27f', 2.6, 2.0, 2.4), 4.8, 0, -3.9, 0, -0.3, 0));
  g.add(place(mkRam(), 6.2, 0, 2.4, 0, -0.5, 0));
  g.add(place(mkShield(), -3.2, 0.36, 0.6, 0.06, 0.4, 0));
  g.add(place(mkSpear(2.3), -3.6, 0, 0.9, 0, 0, -0.08));
  g.add(place(mkSpear(2.2), 3.3, 0, 0.4, 0, 0, 0.06));
  // fresh loaves lying by the camp fire / at warriors' feet
  for (const [x, z, s, ry] of [[-1.5, -2.6, 1.0, 0.4], [0.8, -2.8, 1.0, -0.6],
    [1.9, -4.2, 0.95, 1.2], [-0.4, -4.6, 1.0, -0.2], [2.8, -5.0, 0.95, 0.7]])
    g.add(loafOn(x, 0.03, z, s, ry));
  return g;
}

function buildGate() {
  const g = grp();
  g.add(mkGround(46, 46, 23));
  g.add(place(mkFortWall(14, 4.8, 1.15, 41, true), 0, 0, -4.6));
  g.add(place(mkTower(1.4, 6.5), -6.9, 0, -4.6));
  g.add(place(mkTower(1.4, 6.5),  6.9, 0, -4.6));
  g.add(place(mkBanner('SPQR', RM.bannerRed), -2.6, 0, -3.8, 0, 0.15, 0));
  g.add(place(mkBanner('X', RM.bannerRed), 2.6, 0, -3.8, 0, -0.15, 0));
  g.add(place(mkTorch(), -1.7, 2.4, -3.85, -0.2, 0, 0));
  g.add(place(mkTorch(),  1.7, 2.4, -3.85, -0.2, 0, 0));
  // stone approach slabs leading up to the gate (solid, grounded)
  for (let i = 0; i < 4; i++)
    g.add(place(box(3.4 + i * 0.4, 0.10, 0.9, RM.stoneStep, 0.015), 0, 0.05, -3.5 + i * 0.9));
  // the last single loaf lying against the wall
  g.add(loafOn(0.75, 0.03, -1.6, 1.05, 0.35));
  g.add(place(amphoraOn(-3.5, 0, -2.2, 0.95), -3.5, 0, -2.2));
  return g;
}

sets.wallTop = buildWallTop();
sets.rampartWide = buildRampartWide();
sets.granary = buildGranary();
sets.camp = buildCamp();
sets.gate = buildGate();
for (const s of Object.values(sets)) scene.add(s);
const setNames = Object.keys(sets);
function showOnly(name) { setNames.forEach(n => sets[n].visible = (n === name)); }

// ---------- 2D actor cards ----------
const ACTOR_H = 1.95, ACTOR_W = 1.95 * 0.9;
const ACTOR_PLANE_GEO = new THREE.PlaneGeometry(ACTOR_W, ACTOR_H);
const SHADOW_GEO = new THREE.CircleGeometry(0.34, 20);
const SHADOW_MAT = new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.22, depthWrite: false });
const cardCache = new Map();
function actorCard(who) {
  if (!cardCache.has(who)) {
    const cv = document.createElement('canvas'); cv.width = 900; cv.height = 1000;
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.minFilter = THREE.LinearFilter;
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.35,
      side: THREE.DoubleSide, depthWrite: true });
    cardCache.set(who, { cv, g: cv.getContext('2d'), tex, mat });
  }
  return cardCache.get(who);
}
const POSE_ARCS = {
  idle:  ['hang', 'pointUp', 'shrug', 'handsUp', 'reach', 'cross'],
  throw: ['hold', 'reach', 'handsUp', 'pointFwd', 'hold'],
  laugh: ['handsUp', 'pointFwd', 'shrug', 'wave', 'handsUp'],
  fear:  ['shrug', 'handsUp', 'reach', 'hide', 'handsUp'],
  hold:  ['hold', 'pointFwd', 'reach', 'carry', 'hold'],
};
const EXPR_ARCS = {
  laugh: ['laugh', 'grin', 'smug', 'laugh'],
  shock: ['blank', 'realize', 'shock', 'shock'],
  doubt: ['doubt', 'curious', 'nervous', 'doubt'],
  calm:  ['neutral', 'curious', 'neutral', 'smile'],
};
function wordIndex(sec) {
  let lo = 0, hi = WORDS.length - 1;
  while (lo < hi) { const m = (lo + hi) >> 1; if (WORDS[m].e < sec) lo = m + 1; else hi = m; }
  return lo;
}
// Spoken character lines (quoted dialogue in the narration) — ONLY these words animate a mouth.
const SPOKEN = {
  romanA: [[29.10, 30.65]],  // «Мы выбрасываем последний хлеб?» (по таймкодам слов)
  romanB: [[30.82, 32.15]],  // «Может, ещё и вино выльем?»
};
function talkAmount(who, sec) {
  const w = WORDS[wordIndex(sec)];
  if (!w || sec < w.s || sec > w.e) return 0;
  for (const [a, b] of (SPOKEN[who] || [])) {
    if (w.s >= a && w.e <= b + 0.05) {
      const mid = (w.s + w.e) / 2;
      return clamp(1 - Math.abs(sec - mid) / Math.max(0.10, (w.e - w.s) * 0.9), 0, 1);
    }
  }
  return 0;
}
function actorState(c, sec, wi, frame) {
  const arc = POSE_ARCS[c.arc || 'idle'];
  const stride = Math.max(2, c.poseEvery || 3);
  const key = Math.floor(wi / stride + (c.who.charCodeAt(0) % 5));
  let pose = arc[key % arc.length];
  if (c.prop && !['hold', 'desk', 'reach', 'pointFwd', 'carry', 'handsUp', 'sketch', 'lantern'].includes(pose))
    pose = 'hold';
  let expr = c.expr || 'neutral';
  if (Array.isArray(c.exprKeys)) {
    expr = c.exprKeys[0][1];
    for (const [t, e] of c.exprKeys) if (sec >= t) expr = e;
  } else if (c.exprArc) {
    const ea = EXPR_ARCS[c.exprArc] || EXPR_ARCS.calm;
    expr = ea[Math.floor(wi / 4 + (c.who.charCodeAt(1) % 3)) % ea.length];
  }
  return {
    expr, pose,
    talk: talkAmount(c.who, sec),
    blink: !!blinkAt(frame, (c.who.charCodeAt(0) + c.who.length) % 17),
    look: c.look || 0, sit: !!c.sit,
    lean: (c.lean || 0) + Math.sin(sec * 1.5 + wi * 0.35) * 0.018,
    tilt: Math.sin(sec * 1.05 + c.who.charCodeAt(0)) * 0.012,
    walk: c.walk ? sec * 4.5 : 0,
    wavePhase: (c.who.charCodeAt(0) % 7) * 0.4,
    prop: c.prop || null, propSide: c.propSide || 'R',
  };
}
function mkActorCard(who, state, f) {
  const card = actorCard(who);
  card.g.clearRect(0, 0, 900, 1000);
  const px = drawCast(card.g, who, state, f);
  card.tex.needsUpdate = true;
  const g = grp();
  const plane = new THREE.Mesh(ACTOR_PLANE_GEO, card.mat);
  plane.position.y = ACTOR_H / 2;
  plane.castShadow = true;
  g.add(plane);
  const sh = new THREE.Mesh(SHADOW_GEO, SHADOW_MAT);
  sh.rotation.x = -Math.PI / 2; sh.position.y = 0.008; g.add(sh);
  const sx = ACTOR_W / 900, sy = ACTOR_H / 1000;
  return {
    group: g,
    hands: {
      R: [(px.R[0] - 450) * sx, (1000 - px.R[1]) * sy],
      L: [(px.L[0] - 450) * sx, (1000 - px.L[1]) * sy],
    },
  };
}
const pool = new Map();
function getActor(who) {
  if (!pool.has(who)) { const g = new THREE.Group(); g.userData.isActor = true; scene.add(g); pool.set(who, g); }
  return pool.get(who);
}
const VIS_HALF_W = 0.60, VIS_TOP = 1.62, VIS_BOT = 0.02;
const tmpV = new THREE.Vector3(), tmpV2 = new THREE.Vector3(), tmpCorner = new THREE.Vector3();
let castScale = 1;

function placeActors(shot, sec, f, camPos) {
  for (const g of pool.values()) { g.visible = false; g.clear(); if (g.parent !== scene) scene.add(g); }
  for (const c of shot.cast) {
    const st = actorState(c, sec, wordIndex(sec), f);
    const actor = getActor(c.who);
    actor.clear();
    const { group, hands } = mkActorCard(c.who, st, f);
    actor.add(group);
    actor.position.set(c.pos[0], c.pos[1], c.pos[2]);
    actor.scale.setScalar(castScale);
    actor.updateMatrixWorld(true);
    const wp = actor.getWorldPosition(tmpV);
    actor.rotation.y = Math.atan2(camPos.x - wp.x, camPos.z - wp.z);
    actor.updateMatrixWorld(true);
    if (st.prop) {
      const h = hands[st.propSide === 'L' ? 'L' : 'R'];
      const map = {
        loaf: () => mkLoaf(0.72),
        amphora: () => mkAmphora(0.62, true),
        goblet: () => cyl(0.05, 0.035, 0.14, 10, RM.bronze),
        spear: () => grp(place(cyl(0.016, 0.02, 2.0, 8, MB.woodDark), 0, -0.85, 0),
                         place(cone(0.045, 0.22, 8, RM.iron), 0, 0.25, 0)),
        shield: () => place(mkShield(), 0, -0.30, 0),
      };
      const maker = map[st.prop];
      if (maker) {
        const prop = maker();
        prop.userData.isProp = true;
        prop.position.set(h[0], h[1], 0.06); // grip exactly at drawn hand
        actor.add(prop);
      }
    }
    actor.visible = true;
  }
}

// ---------- physical bread throw animation (parabola, grounded landing) ----------
// Each throw: [set, tLaunch, from[x,y,z], to[x,y,z], flightSec]
const THROWS = [
  ['wallTop', 1.95, [-0.75, 1.35, -1.35], [-1.2, -3.40, -7.2], 1.25],
  ['wallTop', 3.05, [ 0.75, 1.35, -1.35], [ 1.1, -3.40, -7.8], 1.30],
  ['wallTop', 22.35, [-0.75, 1.35, -1.35], [-1.4, -3.40, -6.9], 1.20],
  ['wallTop', 23.70, [ 0.75, 1.35, -1.35], [ 0.9, -3.40, -7.4], 1.20],
  ['wallTop', 25.10, [-0.75, 1.35, -1.35], [-0.2, -3.40, -7.0], 1.25],
  ['camp', 37.80, [0.0, 4.60, -7.0], [ 0.9, 0.15, -3.0], 1.15],
  ['camp', 39.60, [0.0, 4.60, -7.0], [-1.4, 0.15, -2.7], 1.15],
  ['camp', 41.20, [0.0, 4.60, -7.0], [ 2.2, 0.15, -4.0], 1.20],
];
const flying = {};
function updateThrows(sec) {
  for (const key of setNames) {
    if (!flying[key]) {
      flying[key] = THROWS.filter(t => t[0] === key).map(([set, t0, a, b, dur], i) => {
        const o = mkLoaf(1.0);
        o.visible = false;
        o.userData.isProp = true;
        sets[key].add(o);
        return { o, t0, a, b, dur, i };
      });
    }
    for (const th of flying[key]) {
      const u = (sec - th.t0) / th.dur;
      if (u < 0 || u > 1) { th.o.visible = false; continue; }
      th.o.visible = true;
      const [ax, ay, az] = th.a, [bx, by, bz] = th.b;
      const gAcc = 9.6;
      const vy = (by - ay + 0.5 * gAcc * th.dur * th.dur) / th.dur;
      const t = u * th.dur;
      th.o.position.set(ax + (bx - ax) * u, ay + vy * t - 0.5 * gAcc * t * t, az + (bz - az) * u);
      th.o.rotation.set(u * 4.2, u * 2.1, u * 3.0);
    }
  }
}

// ---------- shots (16 plans, cuts only between plans; fixed framing per plan) ----------
const A = (who, pos, opts = {}) => ({ who, pos, arc: 'idle', poseEvery: 3, ...opts });
const SHOTS = [
  { s: 0, e: 165, set: 'wallTop', light: 'dusk', fov: 74,
    cam: [0.10, 1.45, 2.45], look: [0.0, 1.00, -1.4], bounds: [-2.5, 2.5, 1.0, 2.4, 1.8, 2.80],
    cast: [A('romanA', [-0.56, 0, -0.75], { arc: 'throw', prop: 'loaf', propSide: 'R', expr: 'stern', exprKeys: [[0, 'stern'], [3.2, 'neutral']] }),
           A('romanB', [0.56, 0, -0.75], { arc: 'throw', expr: 'nervous' })] },
  { s: 165, e: 318, set: 'rampartWide', light: 'dusk', fov: 74,
    cam: [-0.60, 1.65, 7.00], look: [0.0, 1.05, -1.5], bounds: [-4.0, 4.0, 1.1, 2.6, 5.5, 8.0],
    cast: [A('gaulA', [-0.92, 0, 2.80], { expr: 'stern', prop: 'spear', propSide: 'R' }),
           A('gaulB', [0.88, 0, 2.75], { expr: 'doubt' })] },
  { s: 318, e: 444, set: 'rampartWide', light: 'dusk', fov: 72,
    cam: [2.00, 1.55, 7.20], look: [-0.40, 1.00, 2.4], bounds: [0.5, 4.0, 1.1, 2.6, 6.0, 8.2],
    cast: [A('gaulChief', [-0.72, 0, 3.35], { expr: 'stern', prop: 'shield', propSide: 'L' }),
           A('gaulB', [0.72, 0, 3.25], { expr: 'doubt', exprArc: 'doubt' })] },
  { s: 444, e: 606, set: 'granary', light: 'interior', fov: 74,
    cam: [0.10, 1.55, 2.55], look: [0.0, 0.95, -1.0], bounds: [-2.5, 2.5, 1.0, 2.4, 2.0, 2.85],
    cast: [A('centurion', [-0.72, 0, -0.95], { expr: 'stern', exprKeys: [[0, 'stern'], [3.0, 'nervous']] }),
           A('romanA', [0.72, 0, -0.95], { expr: 'nervous', prop: 'amphora', propSide: 'L' })] },
  { s: 606, e: 795, set: 'wallTop', light: 'dusk', fov: 74,
    cam: [-0.90, 1.45, 2.45], look: [0.15, 1.00, -1.3], bounds: [-3.0, 1.0, 1.0, 2.4, 1.8, 2.80],
    cast: [A('romanA', [-0.58, 0, -0.75], { arc: 'throw', prop: 'loaf', propSide: 'R', expr: 'stern', poseEvery: 2 }),
           A('romanB', [0.58, 0, -0.75], { arc: 'throw', prop: 'loaf', propSide: 'L', expr: 'neutral', poseEvery: 2 })] },
  { s: 795, e: 966, set: 'wallTop', light: 'dusk', fov: 72,
    cam: [0.05, 1.45, 2.35], look: [0.0, 1.00, -0.5], bounds: [-2.0, 2.0, 1.0, 2.4, 1.8, 2.80],
    cast: [A('romanA', [-0.56, 0, -0.75], { arc: 'laugh', expr: 'laugh', prop: 'loaf', propSide: 'R' }),
           A('romanB', [0.56, 0, -0.75], { arc: 'laugh', expr: 'laugh', exprKeys: [[0, 'laugh'], [3.6, 'grin']], prop: 'amphora', propSide: 'L' })] },
  { s: 966, e: 1155, set: 'camp', light: 'dawn', fov: 72,
    cam: [-0.15, 1.45, 4.30], look: [0.0, 1.00, -1.6], bounds: [-2.5, 2.5, 1.0, 2.4, 3.5, 4.8],
    cast: [A('gaulA', [-0.68, 0, 0.40], { expr: 'shock', exprKeys: [[0, 'curious'], [1.8, 'shock']], arc: 'fear' }),
           A('gaulB', [0.72, 0, 0.60], { expr: 'realize', arc: 'idle' })] },
  { s: 1155, e: 1362, set: 'camp', light: 'dawn', fov: 72,
    cam: [1.85, 1.50, 4.55], look: [-0.35, 1.00, -0.9], bounds: [0.5, 3.0, 1.0, 2.4, 3.8, 5.0],
    cast: [A('gaulChief', [-0.68, 0, 0.50], { expr: 'proud', exprKeys: [[0, 'curious'], [2.5, 'proud'], [5.5, 'grin']] }),
           A('gaulA', [0.68, 0, 0.70], { expr: 'grin', arc: 'laugh' })] },
  { s: 1362, e: 1476, set: 'rampartWide', light: 'dawn', fov: 72,
    cam: [-2.60, 1.60, 6.90], look: [0.60, 1.00, 2.5], bounds: [-4.0, -1.0, 1.1, 2.6, 6.0, 7.8],
    cast: [A('gaulB', [0.80, 0, 3.10], { expr: 'doubt', arc: 'hold' })] },
  { s: 1476, e: 1656, set: 'granary', light: 'interior', fov: 72,
    cam: [-1.40, 1.50, 2.55], look: [0.30, 0.95, -0.7], bounds: [-2.8, 0.8, 1.0, 2.4, 2.0, 2.85],
    cast: [A('romanA', [0.75, 0, -0.70], { expr: 'nervous', exprKeys: [[0, 'nervous'], [3.8, 'realize']], prop: 'loaf', propSide: 'R' })] },
  { s: 1656, e: 1779, set: 'granary', light: 'interior', fov: 72,
    cam: [1.35, 1.50, 2.55], look: [-0.25, 0.95, -0.7], bounds: [-0.5, 2.8, 1.0, 2.4, 2.0, 2.85],
    cast: [A('romanB', [-0.75, 0, -0.70], { expr: 'smug', exprKeys: [[0, 'neutral'], [2.0, 'smug']], prop: 'goblet', propSide: 'L' })] },
  { s: 1779, e: 1853, set: 'camp', light: 'dawn', fov: 72,
    cam: [-0.35, 1.45, 4.20], look: [-0.30, 1.00, 0.4], bounds: [-2.5, 1.5, 1.0, 2.4, 3.5, 4.8],
    cast: [A('gaulChief', [-0.35, 0, 0.65], { expr: 'smug', exprKeys: [[0, 'smug'], [1.6, 'proud']], prop: 'loaf', propSide: 'R' })] },
  { s: 1853, e: 1944, set: 'wallTop', light: 'dusk', fov: 72,
    cam: [-0.55, 1.42, 2.35], look: [-0.65, 1.00, -0.55], bounds: [-2.5, 1.0, 1.0, 2.4, 1.8, 2.8],
    cast: [A('romanA', [-0.56, 0, -0.75], { expr: 'nervous', exprArc: 'fear', prop: 'loaf', propSide: 'R' })] },
  { s: 1944, e: 2055, set: 'rampartWide', light: 'dusk', fov: 72,
    cam: [0.90, 1.65, 7.20], look: [-0.20, 1.00, 3.2], bounds: [-1.0, 3.0, 1.1, 2.6, 6.0, 8.0],
    cast: [A('gaulChief', [-0.78, 0, 3.35], { expr: 'doubt', exprKeys: [[0, 'doubt'], [3.5, 'shock']] }),
           A('gaulB', [0.78, 0, 3.45], { expr: 'doubt' })] },
  { s: 2055, e: 2121, set: 'gate', light: 'night', fov: 66,
    cam: [0.35, 1.05, 1.35], look: [0.55, 0.30, -1.75], bounds: [-0.8, 1.8, 0.85, 2.0, 0.6, 2.2],
    cast: [] },
  { s: 2121, e: TOTAL, set: 'granary', light: 'interior', fov: 72,
    cam: [0.0, 1.55, 2.50], look: [0.0, 0.95, -1.70], bounds: [-2.5, 2.5, 1.0, 2.4, 2.0, 2.85],
    cast: [] },
];

// ---------- camera rig: fixed framing per plan, smooth continuous dolly ----------
const rig = makeRig(camera, SHOTS);
const frV = new THREE.Vector3(), frFwd = new THREE.Vector3(), frCorner = new THREE.Vector3();
function castOverflow(cam, shot, scale = 1) {
  const hw = VIS_HALF_W * scale, top = VIS_TOP * scale, bot = VIS_BOT * scale;
  let worst = 0;
  for (const c of shot.cast) {
    frV.set(c.pos[0], c.pos[1], c.pos[2]);
    const yaw = Math.atan2(cam.position.x - frV.x, cam.position.z - frV.z);
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    for (const [dx, dy] of [[-hw, bot], [hw, bot], [-hw, top], [hw, top]]) {
      frCorner.set(c.pos[0] + cy * dx, c.pos[1] + dy, c.pos[2] - sy * dx).project(cam);
      worst = Math.max(worst, Math.abs(frCorner.x) / 0.90, Math.abs(frCorner.y) / 0.93);
    }
  }
  return worst;
}
// Solve framing ONCE at startup; applying fixed values every frame = zero per-frame adjustment.
const fix = SHOTS.map(s => ({ fov: 0, back: 0, scale: 1 }));
function tryFix(s, fov, back, scale) {
  let worst = 0;
  for (let k = 0; k <= 6; k++) {
    const f = Math.round(s.s + (s.e - 1 - s.s) * (k / 6));
    camera.fov = fov; camera.updateProjectionMatrix();
    rig.apply(f);
    if (back) {
      frFwd.set(0, 0, -1).applyQuaternion(camera.quaternion).normalize();
      camera.position.addScaledVector(frFwd, -back);
      if (s.bounds) {
        const [x0, x1, y0, y1, z0, z1] = s.bounds;
        camera.position.set(clamp(camera.position.x, x0, x1), clamp(camera.position.y, y0, y1), clamp(camera.position.z, z0, z1));
      }
      camera.updateMatrixWorld(true);
    }
    worst = Math.max(worst, castOverflow(camera, s, scale));
  }
  return worst;
}
function prepareShots() {
  SHOTS.forEach((s, i) => {
    let fov = s.fov, back = 0, scale = 1;
    // Solve framing ONCE per plan against the whole smooth camera path (same solver as
    // the previous Alcatraz render: no frame-to-frame adjustment, no cropped sprites).
    for (let k = 0; k < 80; k++) {
      const over = tryFix(s, fov, back, scale);
      if (over <= 0.94) break;
      if (fov < 86) fov = Math.min(86, fov + 2);
      else if (back < 0.6) back += 0.08;
      else scale = Math.max(0.72, scale * 0.94 / over);
    }
    fix[i] = { fov, back, scale };
    console.log('FIX', i, s.set, JSON.stringify(fix[i]), tryFix(s, fov, back, scale).toFixed(3));
  });
  camera.fov = 70; camera.updateProjectionMatrix();
}
prepareShots();

function applyFixed(shot) {
  const f = fix[rig.shots.indexOf(shot)];
  if (!f) return;
  castScale = f.scale;
  if (f.fov !== shot.fov) { camera.fov = f.fov; camera.updateProjectionMatrix(); }
  if (f.back) {
    frFwd.set(0, 0, -1).applyQuaternion(camera.quaternion).normalize();
    camera.position.addScaledVector(frFwd, -f.back);
    if (shot.bounds) {
      const [x0, x1, y0, y1, z0, z1] = shot.bounds;
      camera.position.set(clamp(camera.position.x, x0, x1), clamp(camera.position.y, y0, y1), clamp(camera.position.z, z0, z1));
    }
    camera.updateMatrixWorld(true);
  }
}

// ---------- word-synced Montserrat Black captions (safe margins) ----------
function drawCaption(f) {
  const cap = CAPS.find(c => f >= c.start && f <= c.end);
  if (!cap) return;
  // Word-timed group (1-3 actually spoken words); short 2-frame fade only at edges.
  const k = Math.min(1, (f - cap.start + 1) / 2, (cap.end - f + 1) / 2);
  outG.save();
  outG.globalAlpha = clamp(k, 0, 1);
  outG.textAlign = 'center'; outG.textBaseline = 'middle';
  outG.lineJoin = 'round'; outG.miterLimit = 2;
  const FONT = 'Montserrat, "Arial Black", sans-serif';
  const maxW = W * 0.88;
  let size = 70;
  const setFont = () => { outG.font = `900 ${size}px ${FONT}`; };
  const wrap = (text) => {
    const words = text.split(' '), lines = [];
    for (const wd of words) {
      if (!lines.length) { lines.push(wd); continue; }
      const next = lines[lines.length - 1] + ' ' + wd;
      if (outG.measureText(next).width <= maxW) lines[lines.length - 1] = next;
      else lines.push(wd);
    }
    return lines;
  };
  setFont();
  let lines = wrap(cap.text);
  const widest = Math.max(...lines.map(l => outG.measureText(l).width));
  if (widest > maxW) { size = Math.max(38, Math.floor(size * maxW / widest)); setFont(); lines = wrap(cap.text); }
  while (lines.length > 2 && size > 38) { size -= 2; setFont(); lines = wrap(cap.text); }
  for (const l of lines) {
    const wd = outG.measureText(l).width;
    if (wd > maxW) { size = Math.max(30, Math.floor(size * maxW / wd)); setFont(); }
  }
  lines = wrap(cap.text);
  // Highlight only the word being spoken right now (by exact word index in cap.wi).
  const sec = f / FPS;
  let activeWi = cap.wi[0];
  for (const wi of cap.wi) if (sec >= WORDS[wi].s - 0.02) activeWi = wi;
  const activeWord = WORDS[activeWi].w.replace(/[^а-яёa-z0-9]/gi, '').toLowerCase();
  const activePos = cap.wi.indexOf(activeWi);
  const step = size * 1.20;
  const y0 = 1605 - (lines.length - 1) * step * 0.5;
  outG.lineWidth = Math.max(11, size * 0.25);
  outG.strokeStyle = 'rgba(20,16,14,0.97)';
  let tokenIdx = 0;
  lines.forEach((line, i) => {
    const yy = y0 + i * step;
    const tokens = line.split(' ');
    const widths = tokens.map(t => outG.measureText(t).width);
    const gap = outG.measureText(' ').width;
    let x = W / 2 - (widths.reduce((a, b) => a + b, 0) + gap * (tokens.length - 1)) / 2;
    tokens.forEach((tok, j) => {
      const norm = tok.replace(/[^а-яёa-z0-9]/gi, '').toLowerCase();
      const isActive = (norm && norm === activeWord) || tokenIdx === activePos;
      outG.strokeText(tok, x, yy);
      outG.fillStyle = isActive ? '#ffd76a' : '#fffdf6';
      outG.fillText(tok, x, yy);
      x += widths[j] + gap;
      tokenIdx++;
    });
  });
  outG.restore();
}

// ---------- deterministic geometry audit exposed for QA ----------
const BOX3 = new THREE.Box3(), BOX4 = new THREE.Box3();
function audit(shot, sec) {
  const issues = [];
  const camPos = camera.position;
  if (shot.bounds) {
    const [x0, x1, y0, y1, z0, z1] = shot.bounds;
    if (camPos.x < x0 - 0.01 || camPos.x > x1 + 0.01 || camPos.y < y0 - 0.01 ||
        camPos.y > y1 + 0.01 || camPos.z < z0 - 0.01 || camPos.z > z1 + 0.01)
      issues.push(`camera-out-of-room ${shot.set} ${camPos.toArray().map(v => v.toFixed(2)).join(',')}`);
  }
  sets[shot.set].updateMatrixWorld(true);
  const solids = [];
  const isActorOrProp = (o) => { for (let p = o; p; p = p.parent) if (p.userData?.isActor || p.userData?.isProp) return true; return false; };
  sets[shot.set].traverse(o => {
    if (!o.isMesh || !o.geometry || !o.visible || isActorOrProp(o)) return;
    const m = o.material;
    if (!m || m.transparent) return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    BOX3.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld);
    if (BOX3.max.y <= 0.04) return;
    if (BOX3.max.y - BOX3.min.y > 20 || BOX3.max.x - BOX3.min.x > 30) return;
    solids.push(BOX3.clone());
  });
  for (const c of shot.cast) {
    const g = pool.get(c.who);
    if (!g || !g.visible) continue;
    const wp = g.getWorldPosition(new THREE.Vector3());
    const want = Math.atan2(camPos.x - wp.x, camPos.z - wp.z);
    if (Math.abs(((g.rotation.y - want + Math.PI * 3) % (Math.PI * 2)) - Math.PI) > 0.02)
      issues.push(`yaw ${c.who}`);
    const bad = [];
    const walk = (o) => { if (o.userData?.isProp) return;
      if (o.isMesh && o.geometry !== ACTOR_PLANE_GEO && o.geometry !== SHADOW_GEO) bad.push(o.geometry.type);
      o.children.forEach(walk); };
    walk(g);
    if (bad.length) issues.push(`3d-actor-part ${c.who} ${bad.join(',')}`);
    const d = camPos.distanceTo(wp);
    if (d < 1.2 || d > 6.0) issues.push(`camera-dist ${c.who} ${d.toFixed(2)}`);
    const rightX = Math.cos(want), rightZ = -Math.sin(want);
    const hx = Math.abs(rightX) * VIS_HALF_W * castScale, hz = Math.abs(rightZ) * VIS_HALF_W * castScale;
    BOX4.set(
      new THREE.Vector3(wp.x - hx, wp.y + VIS_BOT * castScale, wp.z - hz),
      new THREE.Vector3(wp.x + hx, wp.y + VIS_TOP * castScale, wp.z + hz),
    );
    for (const b of solids) {
      const ix = Math.min(BOX4.max.x, b.max.x) - Math.max(BOX4.min.x, b.min.x);
      const iy = Math.min(BOX4.max.y, b.max.y) - Math.max(BOX4.min.y, b.min.y);
      const iz = Math.min(BOX4.max.z, b.max.z) - Math.max(BOX4.min.z, b.min.z);
      if (ix > 0.14 && iy > 0.32 && iz > 0.08) { issues.push(`actor-in-solid ${c.who} ${shot.set}`); break; }
    }
    for (const [dx, dy] of [[-VIS_HALF_W, VIS_BOT], [VIS_HALF_W, VIS_BOT], [-VIS_HALF_W, VIS_TOP], [VIS_HALF_W, VIS_TOP]]) {
      tmpCorner.set(dx, dy, 0);
      g.localToWorld(tmpCorner).project(camera);
      if (Math.abs(tmpCorner.x) > 0.92 || Math.abs(tmpCorner.y) > 0.95)
        issues.push(`sprite-cropped ${c.who} ${tmpCorner.x.toFixed(2)},${tmpCorner.y.toFixed(2)}`);
    }
  }
  return issues;
}

let frameNo = 0;
window.renderFrame = async function (f) {
  frameNo = Math.max(0, Math.min(TOTAL - 1, Math.round(f)));
  const sec = frameNo / FPS;
  const { s } = rig.apply(frameNo);
  applyFixed(s);
  showOnly(s.set);
  applyLight(s.light || 'dusk', s.sunPos);
  updateThrows(sec);
  placeActors(s, sec, frameNo, camera.position);
  renderer.setRenderTarget(null);
  renderer.clear(true, true, true);
  renderer.render(scene, camera);
  outG.drawImage(glCanvas, 0, 0, W, H);
  drawCaption(frameNo);
  return frameNo;
};
window.TOTAL_FRAMES = TOTAL;
window.__AUDIT__ = (f) => {
  const sec = f / FPS;
  const s = rig.shotFor(f);
  rig.apply(f);
  applyFixed(s);
  showOnly(s.set);
  applyLight(s.light || 'dusk', s.sunPos);
  updateThrows(sec);
  placeActors(s, sec, f, camera.position);
  return { shot: s.set, frame: f, sec, issues: audit(s, sec) };
};
window.__DBG__ = { scene, renderer, camera, sets, CAPS, WORDS, SHOTS, rig, fix, castOverflow };
document.fonts.ready.then(() => { window.__READY__ = true; });
