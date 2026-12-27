// Procedural PBR material library for «Алькатрас · 1962».
// Every surface has colour + micro-relief (bump/roughness), realistic roughness/metalness,
// and receives soft IBL from a painted equirectangular environment. Deterministic seeds only.
import * as THREE from './lib/three.module.js';

export const rng = (seed) => { let s = (seed >>> 0) || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };
// 1024px master textures; all painter routines draw in a 512-unit logical space and scale up.
export const cv = (w = 1024, h = 1024) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.scale(w / 512, h / 512);
  return [c, g];
};
const tex = (c, rx = 1, ry = 1, srgb = true) => {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8; return t;
};
// Height field from the albedo luminance + deterministic micro-grain.
const grey = (canvas, seed, strength = 0.5) => {
  const c = document.createElement('canvas'); c.width = canvas.width; c.height = canvas.height;
  const g = c.getContext('2d'); g.drawImage(canvas, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height), a = d.data, r = rng(seed);
  for (let i = 0; i < a.length; i += 4) {
    const v = Math.max(0, Math.min(255, a[i] * 0.3 + a[i + 1] * 0.59 + a[i + 2] * 0.11 + (r() - 0.5) * 110 * strength));
    a[i] = a[i + 1] = a[i + 2] = v;
  }
  g.putImageData(d, 0, 0);
  return c;
};
// Sobel-derived tangent-space normal map from a height canvas (sharp micro-relief).
const normalFrom = (heightCanvas, strength = 2.2) => {
  const w = heightCanvas.width, h = heightCanvas.height;
  const src = heightCanvas.getContext('2d').getImageData(0, 0, w, h).data;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); const out = g.createImageData(w, h), dst = out.data;
  const H = (x, y) => src[((((y % h) + h) % h) * w + (((x % w) + w) % w)) * 4] / 255;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (H(x + 1, y - 1) + 2 * H(x + 1, y) + H(x + 1, y + 1))
             - (H(x - 1, y - 1) + 2 * H(x - 1, y) + H(x - 1, y + 1));
    const dy = (H(x - 1, y + 1) + 2 * H(x, y + 1) + H(x + 1, y + 1))
             - (H(x - 1, y - 1) + 2 * H(x, y - 1) + H(x + 1, y - 1));
    let nx = -dx * strength, ny = -dy * strength, nz = 1;
    const inv = 1 / Math.hypot(nx, ny, nz);
    nx *= inv; ny *= inv; nz *= inv;
    const i = (y * w + x) * 4;
    dst[i] = (nx * 0.5 + 0.5) * 255; dst[i + 1] = (ny * 0.5 + 0.5) * 255;
    dst[i + 2] = (nz * 0.5 + 0.5) * 255; dst[i + 3] = 255;
  }
  g.putImageData(out, 0, 0);
  return c;
};
// Roughness variation: worn/smooth high spots vs dirty/gritty crevices.
const roughFrom = (heightCanvas, seed, floor = 0.62, span = 0.36) => {
  const w = heightCanvas.width, h = heightCanvas.height;
  const src = heightCanvas.getContext('2d').getImageData(0, 0, w, h).data;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); const out = g.createImageData(w, h), dst = out.data, r = rng(seed);
  for (let i = 0; i < src.length; i += 4) {
    const lum = src[i] / 255;
    const v = Math.max(0, Math.min(1, floor + (1 - lum) * span + (r() - 0.5) * 0.12)) * 255;
    dst[i] = dst[i + 1] = dst[i + 2] = v; dst[i + 3] = 255;
  }
  g.putImageData(out, 0, 0);
  return c;
};
const rawCv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
export const pair = (canvas, seed, strength = 0.5, rx = 1, ry = 1, rough = 0.85) => {
  const h = grey(canvas, seed + 991, strength);
  return {
    map: tex(canvas, rx, ry, true),
    normalMap: tex(normalFrom(h, 1.5 + strength * 1.4), rx, ry, false),
    roughnessMap: tex(roughFrom(h, seed + 4271, Math.max(0.08, rough - 0.16), 0.30), rx, ry, false),
  };
};

function concreteCv(seed = 10, tint = 210, l = 58) {
  const [c, g] = cv(), r = rng(seed);
  g.fillStyle = `hsl(${tint},8%,${l}%)`; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 190; i++) {
    const x = r() * 512, y = r() * 512, rad = 15 + r() * 80;
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    const d = r() > 0.48;
    gr.addColorStop(0, d ? `hsla(${tint},9%,${l - 24}%,${0.025 + r() * 0.08})` : `hsla(${tint},8%,${l + 20}%,${0.02 + r() * 0.06})`);
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill();
  }
  for (let i = 0; i < 7000; i++) {
    const v = 28 + r() * 45;
    g.fillStyle = `hsla(${tint},6%,${v}%,${0.05 + r() * 0.16})`;
    g.fillRect(r() * 512, r() * 512, 1 + r() * 3, 1 + r() * 3);
  }
  for (let y = 128; y < 512; y += 128) {
    g.strokeStyle = 'rgba(24,28,34,0.18)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke();
  }
  for (let i = 0; i < 16; i++) {
    let x = r() * 512, y = r() * 512;
    g.strokeStyle = `rgba(25,28,32,${0.08 + r() * 0.14})`; g.lineWidth = 0.7 + r() * 1.2;
    g.beginPath(); g.moveTo(x, y);
    for (let j = 0; j < 6; j++) { x += (r() - 0.5) * 44; y += r() * 30; g.lineTo(x, y); }
    g.stroke();
  }
  // vertical rain / damp streaks
  for (let i = 0; i < 28; i++) {
    const x = r() * 512, y = r() * 320;
    g.fillStyle = `rgba(20,26,30,${0.02 + r() * 0.05})`;
    g.fillRect(x, y, 2 + r() * 8, 60 + r() * 190);
  }
  return c;
}
function rockCv(seed = 30) {
  const [c, g] = cv(), r = rng(seed);
  g.fillStyle = '#7d8286'; g.fillRect(0, 0, 512, 512);
  // sediment strata
  for (let y = 0; y < 512; y += 14 + r() * 26) {
    const h = 6 + r() * 18, l = 38 + r() * 26;
    g.fillStyle = `hsl(${20 + r() * 18},${5 + r() * 9}%,${l}%)`;
    g.beginPath(); g.moveTo(0, y);
    for (let x = 0; x <= 512; x += 32) g.lineTo(x, y + Math.sin(x * 0.02 + y) * 5 + (r() - 0.5) * 6);
    g.lineTo(512, y + h); g.lineTo(0, y + h); g.closePath(); g.fill();
  }
  for (let i = 0; i < 5000; i++) {
    g.fillStyle = r() > 0.5 ? `rgba(230,225,210,${0.04 + r() * 0.12})` : `rgba(20,24,26,${0.06 + r() * 0.16})`;
    g.fillRect(r() * 512, r() * 512, 1 + r() * 6, 1 + r() * 4);
  }
  // fractured seams
  for (let i = 0; i < 24; i++) {
    g.strokeStyle = `rgba(18,20,22,${0.15 + r() * 0.25})`; g.lineWidth = 0.8 + r() * 2;
    let x = r() * 512, y = r() * 512;
    g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 5; k++) { x += (r() - 0.5) * 70; y += (r() - 0.5) * 50; g.lineTo(x, y); }
    g.stroke();
  }
  return c;
}
function brickCv(seed = 70) {
  const [c, g] = cv(), r = rng(seed);
  g.fillStyle = '#9c9486'; g.fillRect(0, 0, 512, 512);
  const bh = 36, bw = 104;
  for (let row = 0; row < 15; row++) for (let col = -1; col < 6; col++) {
    const x = col * bw + (row % 2 ? bw / 2 : 0), y = row * bh;
    const l = 34 + r() * 18;
    g.fillStyle = `hsl(${16 + r() * 14},${16 + r() * 12}%,${l}%)`;
    g.fillRect(x + 2.5, y + 2.5, bw - 5, bh - 5);
    for (let k = 0; k < 30; k++) {
      g.fillStyle = `rgba(20,18,16,${0.04 + r() * 0.13})`;
      g.fillRect(x + r() * bw, y + r() * bh, 1 + r() * 5, 1 + r() * 3);
    }
    g.fillStyle = 'rgba(240,230,210,0.07)'; g.fillRect(x + 3, y + 3, bw - 6, 3);
  }
  return c;
}
function metalCv(seed = 44, base = '#8e959c', rustAmt = 0.5) {
  const [c, g] = cv(), r = rng(seed);
  g.fillStyle = base; g.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 2) {
    const v = 118 + (r() * 60 | 0);
    g.fillStyle = `rgba(${v},${v + 4},${v + 8},0.13)`; g.fillRect(0, y, 512, 1);
  }
  for (let i = 0; i < 260 * rustAmt; i++) {
    const x = r() * 512, y = r() * 512, rad = 3 + r() * 22;
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, `rgba(112,58,32,${0.16 + r() * 0.34})`);
    gr.addColorStop(1, 'rgba(112,58,32,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill();
  }
  for (let y = 32; y < 512; y += 96) for (let x = 32; x < 512; x += 96) {
    g.fillStyle = 'rgba(40,46,50,0.45)'; g.beginPath(); g.arc(x, y, 3.5, 0, 7); g.fill();
    g.fillStyle = 'rgba(240,245,250,0.35)'; g.beginPath(); g.arc(x - 1, y - 1, 1.5, 0, 7); g.fill();
  }
  return c;
}
function woodCv(seed = 55, dark = false) {
  const [c, g] = cv(), r = rng(seed);
  g.fillStyle = dark ? '#5e422a' : '#8a6542'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 140; i++) {
    g.strokeStyle = `rgba(42,26,14,${0.07 + r() * 0.22})`; g.lineWidth = 0.8 + r() * 4;
    const y = r() * 512;
    g.beginPath(); g.moveTo(0, y);
    g.bezierCurveTo(170, y + r() * 26 - 13, 340, y + r() * 26 - 13, 512, y + r() * 14 - 7); g.stroke();
  }
  for (let p = 0; p < 4; p++) {
    g.strokeStyle = 'rgba(25,16,10,0.42)'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(0, p * 128); g.lineTo(512, p * 128); g.stroke();
    g.fillStyle = 'rgba(255,225,180,0.08)'; g.fillRect(0, p * 128 + 3, 512, 3);
  }
  for (let k = 0; k < 5; k++) {
    const x = r() * 512, y = r() * 512;
    g.strokeStyle = 'rgba(40,24,12,0.4)'; g.lineWidth = 2;
    g.beginPath(); g.ellipse(x, y, 6 + r() * 10, 3 + r() * 5, 0, 0, 7); g.stroke();
  }
  return c;
}
function tileCv(seed = 77) {
  const [c, g] = cv(), r = rng(seed);
  g.fillStyle = '#5b5e5c'; g.fillRect(0, 0, 512, 512);
  const n = 4, s = 512 / n;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const l = 42 + r() * 14;
    g.fillStyle = `hsl(${30 + r() * 20},6%,${l}%)`;
    g.fillRect(x * s + 3, y * s + 3, s - 6, s - 6);
    for (let k = 0; k < 80; k++) {
      g.fillStyle = `rgba(20,20,18,${0.03 + r() * 0.1})`;
      g.fillRect(x * s + 3 + r() * (s - 6), y * s + 3 + r() * (s - 6), 1 + r() * 4, 1 + r() * 4);
    }
    g.fillStyle = 'rgba(255,250,235,0.06)'; g.fillRect(x * s + 3, y * s + 3, s - 6, 3);
  }
  return c;
}
function fabricCv(seed = 81, col = '#3e4650') {
  const [c, g] = cv(), r = rng(seed);
  g.fillStyle = col; g.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 3) { g.fillStyle = `rgba(255,255,255,${0.02 + r() * 0.05})`; g.fillRect(0, y, 512, 1); }
  for (let x = 0; x < 512; x += 3) { g.fillStyle = `rgba(0,0,0,${0.02 + r() * 0.05})`; g.fillRect(x, 0, 1, 512); }
  for (let i = 0; i < 44; i++) {
    g.strokeStyle = `rgba(0,0,0,${0.04 + r() * 0.1})`; g.lineWidth = 3 + r() * 10;
    const x = r() * 512;
    g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + 40, 170, x - 40, 340, x + 16, 512); g.stroke();
  }
  return c;
}

const pbr = (canvas, opts = {}, rx = 1, ry = 1, bump = 0.035, seed = 1) => {
  const { roughness = 0.86, ...rest } = opts;
  return new THREE.MeshStandardMaterial({
    ...pair(canvas, seed, 0.6, rx, ry, roughness),
    roughness: 1.0, // roughnessMap supplies per-pixel variation around `roughness`
    normalScale: new THREE.Vector2(0.7 + bump * 12, 0.7 + bump * 12),
    metalness: 0.04, ...rest,
  });
};

const concreteCv1 = concreteCv(10, 210, 60), concreteCv2 = concreteCv(11, 205, 49);
const rockCv1 = rockCv(30), brickCv1 = brickCv(70);
const metalCv1 = metalCv(44), metalCv2 = metalCv(45, '#5b626b', 0.85), rustCv1 = metalCv(46, '#7b482e', 1.6);
const woodCv1 = woodCv(55), woodCv2 = woodCv(56, true), tileCv1 = tileCv(77);
const fabricCv1 = fabricCv(81, '#3e4650'), coatCv1 = fabricCv(82, '#31383f');

export const M = {
  concrete:  pbr(concreteCv1, { roughness: 0.91, bumpScale: 0.05 }, 2, 2, 0.05, 10),
  concreteDark: pbr(concreteCv2, { roughness: 0.93, color: '#c6c9c8', bumpScale: 0.06 }, 2, 2, 0.06, 11),
  cellWall:  pbr(concreteCv(12, 200, 66), { roughness: 0.88, color: '#e0e1dc', bumpScale: 0.04 }, 1, 2, 0.04, 12),
  rock:      pbr(rockCv1, { roughness: 0.95, bumpScale: 0.09 }, 2, 2, 0.09, 30),
  rockWet:   pbr(rockCv(31), { roughness: 0.55, color: '#8e969a', bumpScale: 0.08 }, 2, 2, 0.08, 31),
  brick:     pbr(brickCv1, { roughness: 0.9, bumpScale: 0.06 }, 2, 2, 0.06, 70),
  floor:     pbr(concreteCv2, { roughness: 0.82, color: '#aaa59b', bumpScale: 0.03 }, 3, 3, 0.03, 13),
  tile:      pbr(tileCv1, { roughness: 0.72, bumpScale: 0.02 }, 3, 3, 0.02, 77),
  metal:     pbr(metalCv1, { roughness: 0.42, metalness: 0.28, bumpScale: 0.025 }, 1, 1, 0.025, 44),
  metalDark: pbr(metalCv2, { roughness: 0.49, metalness: 0.25, bumpScale: 0.03 }, 1, 1, 0.03, 45),
  rust:      pbr(rustCv1, { roughness: 0.86, metalness: 0.18, bumpScale: 0.05 }, 1, 1, 0.05, 46),
  brass:     new THREE.MeshStandardMaterial({ color: '#c8a34e', roughness: 0.34, metalness: 0.35 }),
  chrome:    new THREE.MeshStandardMaterial({ color: '#cfd6dc', roughness: 0.22, metalness: 0.30 }),
  wood:      pbr(woodCv1, { roughness: 0.76, bumpScale: 0.03 }, 1, 1, 0.03, 55),
  woodDark:  pbr(woodCv2, { roughness: 0.8, bumpScale: 0.035 }, 1, 1, 0.035, 56),
  fabric:    pbr(fabricCv1, { roughness: 0.93, bumpScale: 0.02 }, 2, 2, 0.02, 81),
  raincoat:  pbr(coatCv1, { roughness: 0.44, metalness: 0.05, bumpScale: 0.03 }, 2, 2, 0.03, 82),
  blanket:   pbr(fabricCv(83, '#5e6e66'), { roughness: 0.94 }, 2, 2, 0.02, 83),
  pillow:    pbr(fabricCv(84, '#ded9cc'), { roughness: 0.95 }, 1, 1, 0.015, 84),
  soap:      new THREE.MeshStandardMaterial({ color: '#e2d9c4', roughness: 0.48, metalness: 0.0 }),
  paper:     new THREE.MeshStandardMaterial({ color: '#efe9d9', roughness: 0.93, metalness: 0.0 }),
  cardboard: pbr(fabricCv(85, '#b38d5c'), { roughness: 0.92 }, 1, 1, 0.02, 85),
  rope:      pbr(fabricCv(86, '#a89468'), { roughness: 0.96 }, 2, 2, 0.025, 86),
  white:     new THREE.MeshStandardMaterial({ color: '#ecece4', roughness: 0.68, metalness: 0.04 }),
  black:     new THREE.MeshStandardMaterial({ color: '#1c1e21', roughness: 0.62, metalness: 0.08 }),
  blue:      new THREE.MeshStandardMaterial({ color: '#3c6fa3', roughness: 0.55 }),
  darkBlue:  new THREE.MeshStandardMaterial({ color: '#1b2c43', roughness: 0.62, metalness: 0.12 }),
  red:       new THREE.MeshStandardMaterial({ color: '#b23a34', roughness: 0.58 }),
  yellow:    new THREE.MeshStandardMaterial({ color: '#dfb648', roughness: 0.55 }),
  green:     new THREE.MeshStandardMaterial({ color: '#2f6b4b', roughness: 0.64 }),
  gold:      new THREE.MeshStandardMaterial({ color: '#d5aa50', roughness: 0.36, metalness: 0.35 }),
  navy:      new THREE.MeshStandardMaterial({ color: '#263b56', roughness: 0.72 }),
  grass:     new THREE.MeshStandardMaterial({ color: '#5d6a49', roughness: 0.98 }),
  glass:     new THREE.MeshPhysicalMaterial({ color: '#9fbcd0', roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.38, depthWrite: false }),
  lampWarm:  new THREE.MeshBasicMaterial({ color: '#ffe2a0', toneMapped: false }),
  lampCool:  new THREE.MeshBasicMaterial({ color: '#b8dcff', toneMapped: false }),
  lampRed:   new THREE.MeshBasicMaterial({ color: '#ff5044', toneMapped: false }),
  lampGreen: new THREE.MeshBasicMaterial({ color: '#4cff88', toneMapped: false }),
  beam: new THREE.MeshBasicMaterial({
    color: '#fff3c4', transparent: true, opacity: 0.11, depthWrite: false,
    side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false,
  }),
};

// Painted equirectangular lighting environment, projected to spherical harmonics (LightProbe).
// Texture-free at render time: avoids PMREM/CubeUV shaders, which SwiftShader's WebGL2 fails to validate.
export function makeEnvironment(mode = 'night') {
  const palettes = {
    night: ['#061024', '#102746', '#2b4c6c', '#0c1826', '#d9e6ff', 0.9],
    dawn:  ['#1e3458', '#9b6f79', '#f0b37c', '#3a3b48', '#fff0c8', 1.2],
    cell:  ['#141e2b', '#3a454f', '#6d6a60', '#2a2622', '#ffe0aa', 0.8],
  };
  const [top, mid, hor, ground, sunCol, sunI] = palettes[mode] || palettes.night;
  const [c, g] = rawCv(256, 128), r = rng(17);
  const gr = g.createLinearGradient(0, 0, 0, 128);
  gr.addColorStop(0, top); gr.addColorStop(0.36, mid); gr.addColorStop(0.50, hor); gr.addColorStop(0.52, ground); gr.addColorStop(1, '#090e17');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 128);
  const sx = 175, sy = 48, halo = g.createRadialGradient(sx, sy, 1, sx, sy, 30);
  halo.addColorStop(0, sunCol); halo.addColorStop(0.25, 'rgba(255,230,180,0.24)'); halo.addColorStop(1, 'rgba(255,230,180,0)');
  g.fillStyle = halo; g.beginPath(); g.arc(sx, sy, 30, 0, 7); g.fill();
  for (let i = 0; i < 18; i++) {
    const x = r() * 256, y = 28 + r() * 35, w = 15 + r() * 45, h = 2 + r() * 5;
    g.fillStyle = `rgba(255,235,210,${0.03 + r() * 0.08})`;
    g.beginPath(); g.ellipse(x, y, w, h, 0, 0, 7); g.fill();
  }
  // Project incident radiance onto three.js's exact SH basis (SphericalHarmonics3.getBasisAt).
  const dat = g.getImageData(0, 0, 256, 128).data;
  const sh = new THREE.SphericalHarmonics3();
  const basis = new Array(9);
  const srgbToLinear = (v) => v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  const acc = new Float32Array(27); // 9 SH bands x RGB
  for (let py = 0; py < 128; py++) {
    const phi = (py + 0.5) / 128 * Math.PI;
    const sp = Math.sin(phi), cp = Math.cos(phi);
    for (let px = 0; px < 256; px++) {
      const th = (px + 0.5) / 256 * Math.PI * 2;
      const x = sp * Math.cos(th), y = cp, z = sp * Math.sin(th);
      THREE.SphericalHarmonics3.getBasisAt({ x, y, z }, basis);
      const i = (py * 256 + px) * 4;
      const rr = srgbToLinear(dat[i] / 255), gg = srgbToLinear(dat[i + 1] / 255), bb = srgbToLinear(dat[i + 2] / 255);
      const w = sp * (Math.PI * 2 / 256) * (Math.PI / 128);
      for (let n = 0; n < 9; n++) {
        const b = basis[n] * w;
        acc[n * 3] += rr * b; acc[n * 3 + 1] += gg * b; acc[n * 3 + 2] += bb * b;
      }
    }
  }
  // Three.js shGetIrradianceAt applies the cosine-convolution kernel (π, 2π/3, π/4)
  // itself, so LightProbe coefficients are the raw SH projection ∫L(ω)Y_n(ω)dω.
  // sunI scales the painted sky to Blender-like soft indirect illumination.
  const co = sh.coefficients, boost = sunI * 8.0;
  for (let n = 0; n < 9; n++) {
    co[n].set(acc[n * 3] * boost, acc[n * 3 + 1] * boost, acc[n * 3 + 2] * boost);
  }
  return sh;
}
