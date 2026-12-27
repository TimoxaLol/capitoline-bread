// «Хлеб Капитолия» — 2D doodle cast in a detailed 3D ancient Rome.
// Rules: strictly 2D characters billboarded to the camera; mouth articulates only on
// the character's own spoken lines; crisp PBR render with MSAA (no grain/SSAO/DOF/bloom/
// haze/FXAA); fixed per-plan camera framing with smooth continuous dolly, cuts only
// between plans; physically grounded props and parabolic bread throws.
import * as THREE from './lib/three.module.js';
import { makeEnvironment, makeSky, rng } from './roman_base.js';
import { RM } from './roman_materials.js';
import {
  MB, grp, place, box, cyl, sph, cone, pipe,
} from './roman_helpers.js';
import {
  D6, ICO, mkGround, mkFlagstoneFloor, mkFortWall, mkTorch, mkTower, mkLoaf, mkBrokenLoaf,
  mkCrumbScatter, mkAmphora, mkSack, mkBasket, mkCrate, mkTable, mkShelf,
  mkGranaryRoom, mkGrainBin, mkBroom, mkBalance, mkChaffPatch,
  mkTent, mkCampFire, mkRam, mkShield, mkSpear, mkBanner, mkDistantRome,
} from './roman_assets.js';
import { drawCast, blinkAt, handPos } from './toon.js';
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

// Lighting: ONE shadow-casting directional light with a tight, per-plan frustum
// (static within each shot) for crisp small contact shadows, plus unshadowed rim,
// torch, indoor spot and bounce fills. No post-processing blur of any kind.
// Keeping a single shadow map is also essential for SwiftShader stability in the cloud.
const hemi = new THREE.HemisphereLight('#b7cbe0', '#6e5a43', 0.78); scene.add(hemi);
const sun = new THREE.DirectionalLight('#ffe0b0', 2.2);
sun.position.set(7, 12, 8); sun.castShadow = true;
sun.shadow.mapSize.set(QA ? 1024 : 2048, QA ? 1024 : 2048);
sun.shadow.camera.left = -7; sun.shadow.camera.right = 7;
sun.shadow.camera.top = 7; sun.shadow.camera.bottom = -7;
sun.shadow.camera.near = 0.3; sun.shadow.camera.far = 42;
sun.shadow.bias = -0.00018; sun.shadow.normalBias = 0.008;
sun.shadow.radius = 1.0;
scene.add(sun, sun.target);
const rim = new THREE.DirectionalLight('#9ec3e8', 0.60); rim.position.set(-8, 7, -6); scene.add(rim);
// Warm indoor torch/window spot — light only, no second shadow map.
const keySpot = new THREE.SpotLight('#ffc77a', 0, 13, 0.92, 0.42, 1.25);
scene.add(keySpot, keySpot.target);
// Warm bounce fill for shadow-side readability (no shadows, no blur).
const bounce = new THREE.PointLight('#d6a06a', 0.35, 9, 1.7);
scene.add(bounce);
scene.fog = null; // no atmospheric haze — clean, crisp render

const LIGHTS = {
  dusk:  { hemi: 0.68, sun: 2.75, sunCol: '#ffc08a', rim: 0.80, env: 'warm', bg: '#6a5c68',
    torch: [0, 2.3, -1.1], ti: 2.8, spot: 0, bounce: 0.30 },
  night: { hemi: 0.52, sun: 1.55, sunCol: '#c3d3ee', rim: 0.90, env: 'night', bg: '#24334a',
    sunPos: [-4.0, 3.0, 0.8], torch: [0, 2.4, -3.8], ti: 3.2,
    spot: 20, spotPos: [-1.7, 3.0, -2.8], spotTgt: [0, 0.3, -1.6], bounce: 0.28 },
  dawn:  { hemi: 0.76, sun: 3.00, sunCol: '#ffd7a0', rim: 0.75, env: 'dawn', bg: '#a8908a',
    torch: [-3.8, 1.1, -1.6], ti: 2.6, spot: 0, bounce: 0.28 },
  interior: { hemi: 0.48, sun: 2.30, sunCol: '#ffcf96', rim: 0.45, env: 'warm', bg: '#3a3029',
    // The key light enters through the left torch/window, casting sharp small shadows
    // across loaves, crumbs, shelving and stone joints.
    sunPos: [-2.2, 2.55, -0.8], torch: [0, 2.2, -2.7], ti: 3.0,
    spot: 26, spotPos: [-1.9, 2.45, -2.65], spotTgt: [0, 0.65, -1.6], bounce: 0.40 },
};
// A single shared warm point light (positioned per lighting preset) — keeps the WebGL
// shader lean and avoids SwiftShader context loss from a dozen simultaneous point lights.
const torchLight = new THREE.PointLight('#ffb45c', 2.5, 7.0, 1.6);
scene.add(torchLight);
function applyLight(preset, focus = [0, 0, -1], extent = 7) {
  const p = LIGHTS[preset] || LIGHTS.dusk;
  hemi.intensity = p.hemi; sun.intensity = p.sun; sun.color.set(p.sunCol);
  rim.intensity = p.rim;
  // Tight shadow frustum centred on the plan's action → small, sharp contact shadows.
  const tx = focus[0], tz = focus[2];
  if (p.sunPos) {
    sun.position.set(tx + p.sunPos[0], p.sunPos[1], tz + p.sunPos[2]);
    const tgt = p.spotTgt || [tx, 0.65, tz];
    sun.target.position.set(...tgt); sun.target.updateMatrixWorld();
  } else {
    sun.position.set(tx + 7, 12, tz + 8);
    sun.target.position.set(tx, 0, tz); sun.target.updateMatrixWorld();
  }
  const sc = sun.shadow.camera;
  sc.left = -extent; sc.right = extent; sc.top = extent; sc.bottom = -extent;
  sc.updateProjectionMatrix();
  torchLight.intensity = p.ti; torchLight.position.set(...p.torch);
  bounce.intensity = p.bounce || 0.3;
  bounce.position.set(tx - 1.6, 1.7, tz + 1.4);
  keySpot.intensity = p.spot || 0;
  if (p.spot) {
    keySpot.position.set(...p.spotPos);
    keySpot.target.position.set(...p.spotTgt); keySpot.target.updateMatrixWorld();
  }
  scene.background = skies[preset] || skies.dusk;
  if (activeProbe) activeProbe.visible = false;
  activeProbe = probes[p.env];
  if (activeProbe) activeProbe.visible = true;
}

// ---------- 3D sets ----------
const sets = {};
// Exact bottom of the hearth-baked loaf geometry (mkLoaf): rests flush on its support.
const LOAF_BOTTOM = 0.101;
function loafOn(x, y, z, s = 1, ry = 0) { return place(mkLoaf(s), x, y + LOAF_BOTTOM * s, z, 0, ry, 0); }
function amphoraOn(x, y, z, s = 1, wine = false) { return place(mkAmphora(s, wine), x, y, z); }

function buildWallTop() {
  const g = grp();
  // solid walkway + descending outer wall face + rear wall (camera always inside).
  // Parapet sits 1.95 m ahead of centre so thrown loaves have room to rise over merlons.
  g.add(place(box(12, 0.30, 5.0, RM.stoneDark), 0, -0.15, 0.45));
  g.add(place(mkFlagstoneFloor(11.6, 4.7, 71, 0.72), 0, 0.01, 0.45));
  g.add(place(box(12, 3.6, 0.85, RM.stoneDark), 0, -1.80, -2.10));
  g.add(place(box(12, 3.4, 0.45, RM.stone), 0, 1.70, 3.15));
  // front parapet (z=-1.95) with beveled merlons, capstones & marble cornice
  g.add(place(box(12, 1.15, 0.62, RM.stone, 0.015), 0, 0.575, -1.95));
  g.add(place(box(12.1, 0.12, 0.74, RM.marble, 0.012), 0, 1.18, -1.95));
  for (let x = -5.2; x <= 5.2; x += 1.3) {
    g.add(place(box(0.80, 0.62, 0.64, RM.stone, 0.02), x, 1.54, -1.95));
    g.add(place(box(0.90, 0.10, 0.72, RM.stoneStep, 0.012), x, 1.90, -1.95));
    g.add(place(box(0.08, 0.34, 0.04, MB.darkVoid), x, 1.52, -2.28));
  }
  g.add(place(mkTower(1.15, 5.4), -5.4, -0.15, -2.10));
  g.add(place(mkTower(1.15, 5.4),  5.4, -0.15, -2.10));
  g.add(place(mkBanner('SPQR', RM.bannerRed), -3.5, 0, 0.15, 0, 0.18, 0));
  g.add(place(mkBanner('X', RM.bannerRed), 3.5, 0, 0.15, 0, -0.18, 0));
  g.add(place(mkTorch(), -2.2, 1.7, -1.10, -0.25, 0, 0));
  g.add(place(mkTorch(),  2.2, 1.7, -1.10, -0.25, 0, 0));
  // bread crates, basket, wine amphorae & grain sacks — flanks only, centre clear
  g.add(place(mkCrate(1.05, true), -2.55, 0.02, 0.82, 0, 0.18, 0));
  g.add(place(mkBasket(0.95, true), -3.65, 0.02, 0.35, 0, -0.4, 0));
  g.add(place(mkSack(0.92), -3.55, 0.02, 1.15, 0, 0.5, 0));
  g.add(amphoraOn(2.45, 0.02, 0.85, 1.05, true));
  g.add(amphoraOn(3.15, 0.02, 0.50, 0.90, true));
  g.add(place(mkSack(0.85), 3.65, 0.02, 1.10, 0, -0.4, 0));
  g.add(place(mkShield('X'), -1.95, 0.85, -1.12, -0.1, 0.18, 0));
  g.add(place(mkShield('V'),  1.95, 0.85, -1.12, -0.1, -0.18, 0));
  g.add(place(mkCrumbScatter(1.0, 12, 18), -0.3, 0.055, 0.35));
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
  g.add(place(mkCrate(0.9, true), -4.8, 0.02, 5.2, 0, 0.4, 0));
  g.add(place(mkBasket(0.9, true), 4.1, 0.02, 2.2, 0, -0.2, 0));
  g.add(place(mkSack(0.95), -3.6, 0.02, 5.8, 0, 0.7, 0));
  // bread loaves lying on the ground near the wall (grounded with crumbs)
  const loaves = [[-3.9, -3.0, 0.4], [-1.8, -2.8, -0.6], [0.9, -3.2, 1.1], [2.7, -2.9, -0.3], [4.4, -3.1, 0.7]];
  for (const [x, z, ry] of loaves) {
    g.add(loafOn(x, 0.03, z, 1.0, ry));
    g.add(place(mkCrumbScatter(0.8, Math.round(x * 37 + z * 19), 9), x, 0.045, z));
  }
  g.add(place(mkBrokenLoaf(1.0), 3.3, 0.145, -3.7, 0, 0.8, 0));
  g.add(place(mkShield('X'), -6.2, 0.36, 1.4, 0.08, 0.3, 0));
  g.add(place(mkSpear(2.3), -6.5, 0, 1.8, 0, 0, 0.08));
  g.add(place(mkSpear(2.1), 6.0, 0, 1.2, 0, 0, -0.10));
  return g;
}

function buildGranary() {
  const g = mkGranaryRoom(7.6, 6.4, 3.5);
  g.add(place(mkShelf(2.5, 2.2, 0.48), -2.25, 0.02, -2.85));
  g.add(place(mkShelf(2.5, 2.2, 0.48),  2.25, 0.02, -2.85));
  // Stores are nearly gone: a few empty amphorae, one empty basket, two limp sacks.
  const items = [
    [-3.05, 0.24, -2.85, 0.80], [2.95, 0.88, -2.85, 0.72],
  ];
  for (const [x, y, z, s] of items) g.add(amphoraOn(x, y, z, s));
  g.add(place(mkAmphora(0.78, false), -2.15, 0.47, -2.75, Math.PI / 2, 0.35, 0));
  g.add(place(mkBasket(0.78, false), 2.95, 0.88, -2.85));
  g.add(place(mkSack(0.68), -3.15, 0.02, 1.55, 0, 0.4, 0));
  // Central oak table with literally the last loaf, a broken half & a bronze goblet.
  g.add(place(mkTable(1.9, 0.88, 0.78), 0, 0.02, -2.00));
  g.add(loafOn(-0.28, 0.80, -2.02, 0.95, 0.3));
  g.add(place(mkBrokenLoaf(0.88), 0.26, 0.89, -1.90, 0, 0.5, 0));
  g.add(place(cyl(0.045, 0.035, 0.14, 12, RM.bronze), 0.70, 0.87, -2.10));
  g.add(place(mkCrumbScatter(0.75, 33, 18), 0.0, 0.065, -1.98));
  // Scraped-empty grain bins, measuring balance, empty crate & broom.
  g.add(place(mkGrainBin(1.5, 0.55, 0.75), 3.05, 0.02, 0.90));
  g.add(place(mkCrate(0.85, false), 3.0, 0.02, -0.55, 0, -0.2, 0));
  g.add(place(mkBroom(), -3.35, 0.02, -0.40, 0, 0.25, 0));
  g.add(place(mkBalance(), -3.05, 0.02, 1.10, 0, 0.4, 0));
  return g;
}

// Final shot: «а в городе — пустой амбар» — zero bread, bare shelves, emptied bins,
// discarded chaff and overturned vessels. Every object is grounded with small shadows.
function buildEmptyGranary() {
  const g = mkGranaryRoom(7.6, 6.4, 3.5, true);
  g.add(place(mkShelf(2.5, 2.2, 0.48), -2.25, 0.02, -2.85));
  g.add(place(mkShelf(2.5, 2.2, 0.48),  2.25, 0.02, -2.85));
  // Bare shelves: only empty, tipped vessels and a collapsed empty basket.
  g.add(place(mkAmphora(0.80, false), -3.00, 0.49, -2.80, Math.PI / 2, 0.45, 0));
  g.add(place(mkAmphora(0.72, false),  2.85, 0.47, -2.75, Math.PI / 2, -0.9, 0.2));
  g.add(place(mkBasket(0.78, false),   1.45, 0.54, -2.85, Math.PI * 0.47, 0.2, 0));
  // Empty table: only crumbs and a bronze goblet — zero loaves.
  g.add(place(mkTable(1.9, 0.88, 0.78), 0, 0.02, -2.00));
  g.add(place(mkCrumbScatter(0.9, 91, 22), 0.0, 0.065, -1.98));
  g.add(place(cyl(0.045, 0.035, 0.14, 12, RM.bronze), 0.70, 0.87, -2.10));
  // Emptied grain bins with open slats, a tipped empty sack, broom & balance.
  g.add(place(mkGrainBin(1.5, 0.55, 0.75), 3.05, 0.02, 0.90));
  g.add(place(mkGrainBin(1.1, 0.42, 0.60), -3.05, 0.02, 1.55, 0, 0.2, 0));
  g.add(place(mkSack(0.72), -2.25, 0.27, 1.80, Math.PI / 2.2, -0.3, 0));
  g.add(place(mkBroom(), -3.35, 0.02, -0.40, 0, 0.25, 0));
  g.add(place(mkBalance(), -2.90, 0.02, -0.45, 0, -0.3, 0));
  // Only sparse straw and dust left on the flagstones (no grain piles).
  g.add(place(mkChaffPatch(2.6, 2.2, 99, 70), 0.2, 0.065, 0.5));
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
  g.add(place(mkTent('#c9b494', 2.0, 1.6, 1.9), 6.8, 0, -5.6, 0, -0.5, 0));
  g.add(place(mkRam(), 6.2, 0, 2.4, 0, -0.5, 0));
  g.add(place(mkCrate(1.0, true), -5.8, 0.02, -0.8, 0, 0.3, 0));
  g.add(place(mkBasket(0.95, true), 4.0, 0.02, -1.7, 0, -0.4, 0));
  g.add(place(mkSack(0.9), -5.2, 0.02, -5.8, 0, 0.2, 0));
  g.add(place(mkShield('V'), -3.2, 0.36, 0.6, 0.06, 0.4, 0));
  g.add(place(mkSpear(2.3), -3.6, 0, 0.9, 0, 0, -0.08));
  g.add(place(mkSpear(2.2), 3.3, 0, 0.4, 0, 0, 0.06));
  g.add(place(mkSpear(2.0), -2.8, 0, 1.7, 0, 0, 0.12));
  // fresh loaves lying by the camp fire / at warriors' feet, with real crumbs
  for (const [x, z, s, ry] of [[-1.5, -2.6, 1.0, 0.4], [0.8, -2.8, 1.0, -0.6],
    [1.9, -4.2, 0.95, 1.2], [-0.4, -4.6, 1.0, -0.2], [2.8, -5.0, 0.95, 0.7]]) {
    g.add(loafOn(x, 0.03, z, s, ry));
    g.add(place(mkCrumbScatter(0.85, Math.round(x * 41 + z * 23), 11), x, 0.045, z));
  }
  g.add(place(mkBrokenLoaf(1.0), -2.2, 0.145, -2.2, 0, -0.7, 0));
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
  // stone approach paving leading up to the gate (solid, grounded)
  g.add(place(mkFlagstoneFloor(4.2, 4.2, 91, 0.68), 0, 0.01, -1.4));
  // the last single loaf lying against the wall + scattered crumbs
  g.add(loafOn(0.75, 0.03, -1.6, 1.05, 0.35));
  g.add(place(mkCrumbScatter(0.9, 77, 15), 0.75, 0.055, -1.6));
  g.add(place(mkBrokenLoaf(0.9), -0.85, 0.145, -2.15, 0, 0.6, 0));
  g.add(place(amphoraOn(-3.5, 0, -2.2, 0.95), -3.5, 0, -2.2));
  g.add(place(mkSack(0.9), 3.2, 0.02, -2.3, 0, -0.3, 0));
  return g;
}

sets.wallTop = buildWallTop();
sets.rampartWide = buildRampartWide();
sets.granary = buildGranary();
sets.emptyGranary = buildEmptyGranary();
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
  romanA: [[28.95, 30.66]],  // «Мы выбрасываем последний хлеб?» (по таймкодам слов)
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
    if (st.prop && !(st.prop === 'loaf' && heldLoafSuppressed(c.who, sec))) {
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

// ---------- deterministic rigid-body bread physics (flight, bounce, roll, impact FX) ----------
// Each throw starts AT the throwing actor's drawn hand (or on the wall walkway for
// off-screen Roman throws) and uses an analytic ballistic arc with a vertical launch
// speed high enough to clear the battlement merlons by >0.2 m — never through a wall.
// Closed-form solution → identical on every frame/render machine, no integration drift.
const GRAV = 9.81;
const THROWS = [
  { set: 'wallTop', t0: 1.95, who: 'romanA', side: 'R', vy: 9.0, b: [-1.20, -3.449, -7.20], seed: 1 },
  { set: 'wallTop', t0: 3.05, who: 'romanB', side: 'L', vy: 9.0, b: [ 1.10, -3.449, -7.80], seed: 2 },
  { set: 'wallTop', t0: 22.35, who: 'romanA', side: 'R', vy: 9.0, b: [-1.40, -3.449, -6.90], seed: 3 },
  { set: 'wallTop', t0: 23.70, who: 'romanB', side: 'L', vy: 9.0, b: [ 0.90, -3.449, -7.40], seed: 4 },
  { set: 'wallTop', t0: 25.10, who: 'romanA', side: 'R', vy: 9.0, b: [-0.20, -3.449, -7.00], seed: 5 },
  { set: 'wallTop', t0: 26.10, who: 'romanB', side: 'L', vy: 9.0, b: [ 1.55, -3.449, -7.60], seed: 6 },
  // Loaves arrive from the Roman rampart (walkway top y=4.62) into clear ground
  // in the Gaul camp — never landing on or rolling through existing loaves/props.
  { set: 'camp', t0: 37.80, a: [0.0, 4.78, -7.00], vy: 2.0, b: [-0.30, 0.101, -1.95], seed: 7 },
  { set: 'camp', t0: 39.60, a: [0.0, 4.78, -7.00], vy: 2.0, b: [ 1.60, 0.101, -2.10], seed: 8 },
  { set: 'camp', t0: 41.20, a: [0.0, 4.78, -7.00], vy: 2.0, b: [ 0.50, 0.101, -3.70], seed: 9 },
  { set: 'camp', t0: 43.55, a: [0.0, 4.78, -7.00], vy: 2.0, b: [-1.50, 0.101, -4.20], seed: 10 },
];
// Exact hand position of a thrown loaf at its launch frame, matching placeActors().
function handLaunch(th) {
  const f = Math.round(th.t0 * FPS), sec = f / FPS;
  const shot = rig.shotFor(f);
  const c = shot.cast.find(x => x.who === th.who);
  if (!c) throw new Error(`throw ${th.t0} has no actor ${th.who} in ${shot.set}`);
  const saved = { fov: camera.fov, p: camera.position.clone(), q: camera.quaternion.clone() };
  rig.apply(f); applyFixed(shot);
  const camPos = camera.position.clone();
  camera.fov = saved.fov; camera.position.copy(saved.p); camera.quaternion.copy(saved.q);
  camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
  const st = actorState(c, sec, wordIndex(sec), f);
  const [hx, hz] = handPos(st.pose, th.side === 'L' ? -1 : 1, f, st.walk, 0, st.wavePhase);
  const sc = fix[rig.shots.indexOf(shot)].scale;
  const lx = sc * hx * 620 * (ACTOR_W / 900), ly = sc * (1000 - (992 - hz * 620)) * (ACTOR_H / 1000);
  const yaw = Math.atan2(camPos.x - c.pos[0], camPos.z - c.pos[2]);
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  th.a = [c.pos[0] + cy * lx + sy * 0.06 * sc, c.pos[1] + ly, c.pos[2] - sy * lx + cy * 0.06 * sc];
}
function initThrows() {
  for (const th of THROWS) {
    if (!th.a) handLaunch(th);
    th.dur = (th.vy + Math.sqrt(th.vy * th.vy + 2 * GRAV * (th.a[1] - th.b[1]))) / GRAV;
  }
}
function heldLoafSuppressed(who, sec) {
  return THROWS.some(th => th.who === who && sec >= th.t0 - 0.03 && sec < th.t0 + 0.65);
}
const DUST_MAT = new THREE.MeshBasicMaterial({ color: '#c8ab7e', transparent: true, opacity: 0.42, depthWrite: false });
const flying = {};
const m4tmp = new THREE.Matrix4(), qtmp = new THREE.Quaternion(), etmp = new THREE.Euler(), sctmp = new THREE.Vector3();
const vptmp = new THREE.Vector3();
function setInstance(im, i, p, rot, s) {
  etmp.set(rot[0], rot[1], rot[2]); qtmp.setFromEuler(etmp);
  sctmp.set(s[0], s[1], s[2]);
  m4tmp.compose(vptmp.set(p[0], p[1], p[2]), qtmp, sctmp);
  im.setMatrixAt(i, m4tmp);
}
function makeImpactFX(parent, seed) {
  const r = rng(seed);
  const dust = new THREE.InstancedMesh(ICO, DUST_MAT.clone(), 9);
  const crumbs = new THREE.InstancedMesh(D6, RM.crumb, 14);
  dust.visible = false; crumbs.visible = false;
  dust.userData.isProp = true; crumbs.userData.isProp = true;
  dust.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  crumbs.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  parent.add(dust, crumbs);
  const puff = [], bits = [];
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * Math.PI * 2 + r() * 0.5;
    puff.push({ a, rad: 0.08 + r() * 0.16, h: 0.10 + r() * 0.22, sz: 0.05 + r() * 0.05, delay: r() * 0.10 });
  }
  for (let i = 0; i < 14; i++) {
    const a = r() * Math.PI * 2, sp = 0.45 + r() * 1.35;
    bits.push({ vx: Math.cos(a) * sp, vz: Math.sin(a) * sp, vy: 1.2 + r() * 2.3,
      sz: 0.012 + r() * 0.016, spin: (r() - 0.5) * 12 });
  }
  return { dust, crumbs, puff, bits };
}
function updateImpactFX(fx, elapsed, groundY) {
  const DUR = 1.15;
  if (elapsed < 0 || elapsed > DUR) { fx.dust.visible = false; fx.crumbs.visible = false; return; }
  fx.dust.visible = true; fx.crumbs.visible = true;
  fx.dust.material.opacity = 0.42 * (1 - elapsed / DUR);
  fx.puff.forEach((p, i) => {
    const u = clamp((elapsed - p.delay) / (DUR - p.delay), 0, 1);
    const rad = p.rad + u * 0.32, s = p.sz * (0.6 + u * 1.6);
    setInstance(fx.dust, i, [Math.cos(p.a) * rad, groundY + 0.04 + p.h * u, Math.sin(p.a) * rad],
      [u * 2, p.a, u], [s, s * 0.75, s]);
  });
  fx.bits.forEach((b, i) => {
    const t1 = 2 * b.vy / GRAV;
    let x, y, z, rot;
    if (elapsed <= t1) {
      x = b.vx * elapsed; z = b.vz * elapsed;
      y = b.vy * elapsed - 0.5 * GRAV * elapsed * elapsed;
      rot = b.spin * elapsed;
    } else {
      const u = Math.min(1, (elapsed - t1) / 0.30);
      const vy2 = b.vy * 0.30;
      const t2 = 2 * vy2 / GRAV, tt = Math.min(elapsed - t1, t2);
      x = b.vx * t1 + b.vx * 0.55 * tt; z = b.vz * t1 + b.vz * 0.55 * tt;
      y = Math.max(0, vy2 * tt - 0.5 * GRAV * tt * tt);
      rot = b.spin * t1 + b.spin * 0.4 * tt * (1 - u);
    }
    setInstance(fx.crumbs, i, [x, groundY + 0.01 + Math.max(0, y), z],
      [rot, rot * 0.7, rot * 0.4], [b.sz, b.sz * 0.7, b.sz]);
  });
  fx.dust.instanceMatrix.needsUpdate = true;
  fx.crumbs.instanceMatrix.needsUpdate = true;
}
// Analytic position/attitude of a single loaf: ballistic flight -> 3 damped bounces -> roll to rest.
function throwPose(th, sec) {
  const t = sec - th.t0;
  if (t < 0) return null;
  const [ax, ay, az] = th.a, [bx, by, bz] = th.b, dur = th.dur, vy = th.vy;
  const vx = (bx - ax) / dur, vz = (bz - az) / dur;
  const wx = 3.6 + th.seed * 0.25, wy = 1.7 + th.seed * 0.11, wz = 2.7 + th.seed * 0.17;
  if (t <= dur) {
    return { pos: [ax + vx * t, ay + vy * t - 0.5 * GRAV * t * t, az + vz * t],
      rot: [wx * t, wy * t + th.seed, wz * t], landed: false };
  }
  let rem = t - dur, x = bx, z = bz;
  let hx = vx, hz = vz, up = Math.max(0.9, -(vy - GRAV * dur)) * 0.22;
  const restRot = [0, wy * dur + th.seed + 0.4, 0];
  let spin = 1.0;
  for (let k = 0; k < 3; k++) {
    // Dense hearth bread loses most horizontal speed on dirt impact (no rubber bounces).
    const dt = 2 * up / GRAV, fr = [0.34, 0.30, 0.26][k];
    if (rem < dt) {
      const u = rem / dt;
      return { pos: [x + hx * fr * rem, by + up * rem - 0.5 * GRAV * rem * rem, z + hz * fr * rem],
        rot: [wx * dur * spin * (1 - u) + restRot[0] * u,
              wy * dur + th.seed + wz * dur * spin * 0.2 * (1 - u),
              wz * dur * spin * (1 - u) + restRot[2] * u],
        landed: true };
    }
    rem -= dt; x += hx * fr * dt; z += hz * fr * dt;
    hx *= fr * 0.78; hz *= fr * 0.78;
    up *= [0.48, 0.42][k]; spin *= 0.45;
  }
  const speed = Math.hypot(hx, hz), mu = 1.35, tStop = speed / (mu * GRAV);
  const u = Math.min(1, rem / Math.max(0.001, tStop));
  const dist = speed * tStop * (u - 0.5 * u * u);
  if (speed > 0.001) { x += hx / speed * dist; z += hz / speed * dist; }
  return { pos: [x, by, z], rot: [restRot[0] * u, restRot[1], restRot[2] * u], landed: true };
}
function updateThrows(sec) {
  for (const key of setNames) {
    if (!flying[key]) {
      flying[key] = THROWS.filter(t => t.set === key).map(th => {
        const o = mkLoaf(1.0);
        o.visible = false;
        o.userData.isProp = true;
        const fx = makeImpactFX(sets[key], th.seed * 131 + 7);
        sets[key].add(o);
        return { ...th, o, fx };
      });
    }
    for (const th of flying[key]) {
      const p = throwPose(th, sec);
      if (!p) { th.o.visible = false; th.fx.dust.visible = false; th.fx.crumbs.visible = false; continue; }
      th.o.visible = true;
      th.o.position.set(...p.pos);
      th.o.rotation.set(...p.rot);
      updateImpactFX(th.fx, sec - (th.t0 + th.dur), th.b[1] - LOAF_BOTTOM);
    }
  }
}
// Smooth, deterministic torch/campfire flame breath (no post-blur, no flicker artifacts).
const flames = new Map();
function animateFlames(set, sec) {
  let list = flames.get(set);
  if (!list) {
    list = [];
    sets[set].traverse(o => { if (o.isMesh && o.material === RM.flame) list.push({ o, ph: o.id * 0.37 }); });
    flames.set(set, list);
  }
  for (const { o, ph } of list) {
    const s = 1 + 0.06 * Math.sin(sec * 4.7 + ph) + 0.035 * Math.sin(sec * 8.3 + ph * 2);
    o.scale.set(1 + (s - 1) * 0.4, s, 1 + (s - 1) * 0.4);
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
  { s: 2121, e: TOTAL, set: 'emptyGranary', light: 'interior', fov: 78,
    cam: [0.0, 1.60, 2.55], look: [0.0, 1.05, -2.20], bounds: [-2.5, 2.5, 1.0, 2.4, 2.0, 2.85],
    shadowExtent: 6.0, cast: [] },
];
// Static shadow frustum per plan: tight around the action so small shadows stay crisp.
for (const s of SHOTS) {
  if (!s.shadowExtent) s.shadowExtent = s.set === 'wallTop' ? 5.5
    : (s.set === 'granary' || s.set === 'emptyGranary' || s.set === 'gate') ? 6.0 : 9.5;
}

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
initThrows();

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

// ---------- Ricks-Clips style word-synced captions (Montserrat Black, exact word times) ----------
// CAPS intervals are half-open [start, end), strictly disjoint and built from the locked
// voice alignment: no two captions can ever be on screen together, no caption shows a word
// before it is spoken, and every word in the script appears exactly once.
function findCaption(f) {
  let lo = 0, hi = CAPS.length - 1;
  while (lo <= hi) {
    const m = (lo + hi) >> 1;
    if (f < CAPS[m].start) hi = m - 1;
    else if (f >= CAPS[m].end) lo = m + 1;
    else return CAPS[m];
  }
  return null;
}
// Constant Montserrat Black face, constant font size and constant outline ratio on
// EVERY caption. If a line is too wide, the whole caption (glyphs AND outline) is
// scaled uniformly — never changes typeface, weight or relative black-outline thickness.
// No drop shadow / blur / gradient, so the subtitle band stays crisp and rock-steady.
const CAP_SIZE = 88;
const CAP_STROKE = CAP_SIZE * 0.17;
const CAP_FONT = `900 ${CAP_SIZE}px Montserrat, "Arial Black", sans-serif`;
function drawCaption(f) {
  const cap = findCaption(f);
  if (!cap) return;
  const sec = f / FPS;
  const tokens0 = cap.text.split(' ');
  if (tokens0.length !== cap.wi.length) return; // fail cleanly rather than mis-highlight
  const maxW = W * 0.90;
  outG.font = CAP_FONT;
  const tokObjs = tokens0.map((t, i) => ({ t, wi: cap.wi[i] }));
  const lines = [[]];
  for (const tok of tokObjs) {
    const line = lines[lines.length - 1];
    const trial = line.concat(tok);
    const txt = trial.map(t => t.t).join(' ');
    if (line.length && outG.measureText(txt).width > maxW) lines.push([tok]);
    else lines[lines.length - 1] = trial;
  }
  const lineW = (line) => outG.measureText(line.map(x => x.t).join(' ')).width;
  // One uniform scale factor for the entire caption block (1.0 for nearly all captions).
  const fit = Math.min(1, maxW / Math.max(...lines.map(lineW)));
  outG.save();
  outG.globalAlpha = 1;
  outG.shadowColor = 'rgba(0,0,0,0)'; outG.shadowBlur = 0;
  outG.shadowOffsetX = 0; outG.shadowOffsetY = 0;
  outG.translate(W / 2, 1595);
  outG.scale(fit, fit);
  outG.textAlign = 'left'; outG.textBaseline = 'middle';
  outG.lineJoin = 'round'; outG.miterLimit = 2;
  const step = CAP_SIZE * 1.18;
  const y0 = -(lines.length - 1) * step * 0.5;
  outG.lineWidth = CAP_STROKE;
  outG.strokeStyle = '#0e0c0a';
  lines.forEach((line, li) => {
    const yy = y0 + li * step;
    const widths = line.map(x => outG.measureText(x.t).width);
    const gap = outG.measureText(' ').width;
    let x = -(widths.reduce((a, b) => a + b, 0) + gap * (line.length - 1)) / 2;
    line.forEach((tok, ti) => {
      // Highlight ONLY the exact word whose own speech interval contains this frame.
      const w = WORDS[tok.wi];
      const active = sec >= w.s && sec <= w.e + 0.02;
      outG.strokeText(tok.t, x, yy);
      outG.fillStyle = active ? '#ffd76a' : '#fffdf6';
      outG.fillText(tok.t, x, yy);
      x += widths[ti] + gap;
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
    // InstancedMesh: each instance has its own transform; treat every instance individually
    // instead of the unit-radius base geometry (which would be a false solid at the origin).
    if (o.isInstancedMesh) {
      const im = new THREE.Matrix4(), ib = new THREE.Box3();
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, im);
        ib.copy(o.geometry.boundingBox).applyMatrix4(im).applyMatrix4(o.matrixWorld);
        if (ib.max.y <= 0.04) continue;
        if (ib.max.y - ib.min.y > 20 || ib.max.x - ib.min.x > 30) continue;
        solids.push({ b: ib.clone(), c: ib.getCenter(new THREE.Vector3()), s: ib.getSize(new THREE.Vector3()) });
      }
      return;
    }
    BOX3.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld);
    if (BOX3.max.y <= 0.04) return;
    if (BOX3.max.y - BOX3.min.y > 20 || BOX3.max.x - BOX3.min.x > 30) return;
    solids.push({ b: BOX3.clone(), c: BOX3.getCenter(new THREE.Vector3()), s: BOX3.getSize(new THREE.Vector3()) });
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
    for (const { b, c: sc, s: ss } of solids) {
      const ix = Math.min(BOX4.max.x, b.max.x) - Math.max(BOX4.min.x, b.min.x);
      const iy = Math.min(BOX4.max.y, b.max.y) - Math.max(BOX4.min.y, b.min.y);
      const iz = Math.min(BOX4.max.z, b.max.z) - Math.max(BOX4.min.z, b.min.z);
      if (ix > 0.14 && iy > 0.32 && iz > 0.08) {
        issues.push(`actor-in-solid ${c.who} ${shot.set} solid@${sc.toArray().map(v => v.toFixed(2))} size${ss.toArray().map(v => v.toFixed(2))} actor@${wp.toArray().map(v => v.toFixed(2))}`);
        break;
      }
    }
    for (const [dx, dy] of [[-VIS_HALF_W, VIS_BOT], [VIS_HALF_W, VIS_BOT], [-VIS_HALF_W, VIS_TOP], [VIS_HALF_W, VIS_TOP]]) {
      tmpCorner.set(dx, dy, 0);
      g.localToWorld(tmpCorner).project(camera);
      if (Math.abs(tmpCorner.x) > 0.92 || Math.abs(tmpCorner.y) > 0.95)
        issues.push(`sprite-cropped ${c.who} ${tmpCorner.x.toFixed(2)},${tmpCorner.y.toFixed(2)}`);
    }
  }
  // Thrown loaves: swept analytic trajectory must never pass through a wall/prop solid.
  for (const th of THROWS) {
    if (th.set !== shot.set) continue;
    const p = throwPose(th, sec);
    if (!p || sec > th.t0 + th.dur + 0.45) continue;
    const b = new THREE.Box3(
      new THREE.Vector3(p.pos[0] - 0.26, p.pos[1] - 0.11, p.pos[2] - 0.16),
      new THREE.Vector3(p.pos[0] + 0.26, p.pos[1] + 0.11, p.pos[2] + 0.16),
    );
    for (const { b: sb, c: sc } of solids) {
      // Ignore flat ground / flagstones and sub-12cm debris (crumbs, straw, pebbles).
      if (sb.max.y <= 0.08 || (sc.x < 0.12 && sc.y < 0.12 && sc.z < 0.12)) continue;
      const ix = Math.min(b.max.x, sb.max.x) - Math.max(b.min.x, sb.min.x);
      const iy = Math.min(b.max.y, sb.max.y) - Math.max(b.min.y, sb.min.y);
      const iz = Math.min(b.max.z, sb.max.z) - Math.max(b.min.z, sb.min.z);
      if (ix > 0.025 && iy > 0.025 && iz > 0.025) {
        issues.push(`loaf-through-solid t=${sec.toFixed(2)} solid@${sc.toArray().map(v => v.toFixed(2)).join(',')} loaf@${p.pos.map(v => v.toFixed(2)).join(',')}`);
        break;
      }
    }
  }
  // Script fidelity: the final shot is «пустой амбар» — no bread may be visible there.
  if (shot.set === 'emptyGranary') {
    let bread = 0;
    sets.emptyGranary.traverse(o => { if (o.isMesh && o.visible && o.material === RM.bread) bread++; });
    if (bread) issues.push(`empty-granary-has-${bread}-bread`);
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
  applyLight(s.light || 'dusk', s.look, s.shadowExtent);
  updateThrows(sec);
  animateFlames(s.set, sec);
  placeActors(s, sec, frameNo, camera.position);
  renderer.setRenderTarget(null);
  renderer.clear(true, true, true);
  renderer.render(scene, camera);
  outG.clearRect(0, 0, W, H);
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
  applyLight(s.light || 'dusk', s.look, s.shadowExtent);
  updateThrows(sec);
  animateFlames(s.set, sec);
  placeActors(s, sec, f, camera.position);
  return { shot: s.set, frame: f, sec, issues: audit(s, sec) };
};
window.__DBG__ = { scene, renderer, camera, sets, CAPS, WORDS, SHOTS, rig, fix, castOverflow, THROWS, CAP_SIZE, CAP_STROKE,
  capFits: () => {
    outG.font = CAP_FONT;
    return CAPS.map(c => {
      const maxW = W * 0.90, lines = [[]];
      for (let i = 0; i < c.wi.length; i++) {
        const line = lines[lines.length - 1], trial = line.concat(c.text.split(' ')[i]);
        if (line.length && outG.measureText(trial.join(' ')).width > maxW) lines.push([trial[trial.length - 1]]);
        else lines[lines.length - 1] = trial;
      }
      return { text: c.text, lines: lines.length, fit: Math.min(1, maxW / Math.max(...lines.map(l => outG.measureText(l.join(' ')).width))) };
    });
  },
  fontLoaded: () => document.fonts.check(`900 ${CAP_SIZE}px Montserrat`, 'Осаждённые римляне') };
// Explicitly load the exact Black (wght 900) Cyrillic instance before frame 0 so the
// canvas never falls back to a different font mid-video.
Promise.all([
  document.fonts.load(`900 ${CAP_SIZE}px Montserrat`, 'Осаждённые римляне выбрасывали хлеб «Съешь» ёж'),
  document.fonts.ready,
]).then(() => { window.__READY__ = true; });
