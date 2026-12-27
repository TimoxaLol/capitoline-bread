// Lightweight PBR + environment helpers for «Хлеб Капитолия» (512px textures, low GPU memory).
// Procedural PBR material library for «Алькатрас · 1962».
// Every surface has colour + micro-relief (bump/roughness), realistic roughness/metalness,
// and receives soft IBL from a painted equirectangular environment. Deterministic seeds only.
import * as THREE from './lib/three.module.js';

export const rng = (seed) => { let s = (seed >>> 0) || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };
// 512px master textures; all painter routines draw in a 512-unit logical space and scale up.
export const cv = (w = 512, h = 512) => {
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
