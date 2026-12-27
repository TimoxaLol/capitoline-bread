// 1024px procedural PBR materials for ancient Rome (ashlar limestone, travertine,
// terracotta, bread crust, packed earth, wool, bronze). Deterministic, no external files.
import * as THREE from './lib/three.module.js';
import { rng, cv, pair } from './roman_base.js';

const pbr = (canvas, opts = {}, rx = 1, ry = 1, bump = 0.035, seed = 1) => {
  const { roughness = 0.86, ...rest } = opts;
  return new THREE.MeshStandardMaterial({
    ...pair(canvas, seed, 0.6, rx, ry, roughness),
    roughness: 1.0,
    normalScale: new THREE.Vector2(0.7 + bump * 12, 0.7 + bump * 12),
    metalness: 0.03, ...rest,
  });
};

function ashlarCv(seed = 101, warm = 1) {
  const [c, g] = cv(), r = rng(seed);
  g.fillStyle = '#9b8c72'; g.fillRect(0, 0, 512, 512); // mortar
  const rows = 8, bh = 512 / rows;
  for (let row = 0; row < rows; row++) {
    const bw = 128 + (row % 2) * 16;
    const off = (row % 2) ? -bw * 0.45 : 0;
    for (let col = -1; col < 6; col++) {
      const x = col * bw + off, y = row * bh;
      const l = (42 + r() * 14) * warm;
      g.fillStyle = `hsl(${32 + r() * 12},${16 + r() * 10}%,${l}%)`;
      g.fillRect(x + 2.5, y + 2.5, bw - 5, bh - 5);
      // chisel tooling & weathering per block
      for (let k = 0; k < 46; k++) {
        g.fillStyle = r() > 0.5 ? `rgba(255,246,224,${0.03 + r() * 0.09})` : `rgba(42,34,24,${0.04 + r() * 0.12})`;
        g.fillRect(x + 3 + r() * (bw - 6), y + 3 + r() * (bh - 6), 1 + r() * 7, 1 + r() * 3);
      }
      // top bevel highlight + bottom shadow
      g.fillStyle = 'rgba(255,248,230,0.13)'; g.fillRect(x + 3, y + 3, bw - 6, 3);
      g.fillStyle = 'rgba(30,24,18,0.20)'; g.fillRect(x + 3, y + bh - 6, bw - 6, 3);
      if (r() > 0.6) {
        g.strokeStyle = `rgba(50,40,28,${0.12 + r() * 0.16})`; g.lineWidth = 1;
        let sx = x + 10 + r() * (bw - 20), sy = y + 5;
        g.beginPath(); g.moveTo(sx, sy);
        for (let s = 0; s < 5; s++) { sx += (r() - 0.5) * 20; sy += 4 + r() * 4; g.lineTo(sx, sy); }
        g.stroke();
      }
    }
  }
  // mossy damp streaks
  for (let i = 0; i < 26; i++) {
    const x = r() * 512, y = r() * 340;
    g.fillStyle = `rgba(48,58,34,${0.03 + r() * 0.07})`;
    g.fillRect(x, y, 2 + r() * 8, 50 + r() * 160);
  }
  return c;
}

function breadCv(seed = 201) {
  const [c, g] = cv(), r = rng(seed);
  const gr = g.createLinearGradient(0, 0, 0, 512);
  gr.addColorStop(0, '#c98a45'); gr.addColorStop(0.45, '#b97532'); gr.addColorStop(1, '#865022');
  g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 4200; i++) {
    const dark = r() > 0.45;
    g.fillStyle = dark ? `rgba(74,40,16,${0.05 + r() * 0.19})` : `rgba(247,220,168,${0.04 + r() * 0.14})`;
    g.beginPath(); g.arc(r() * 512, r() * 512, 0.6 + r() * 3.4, 0, 7); g.fill();
  }
  // baker's scoring slashes with pale inner crumb
  for (let k = 0; k < 4; k++) {
    const x = 70 + k * 120;
    g.save(); g.translate(x, 256); g.rotate(-0.36);
    g.fillStyle = 'rgba(75,38,14,0.42)'; g.beginPath(); g.roundRect(-11, -110, 22, 220, 9); g.fill();
    g.fillStyle = '#e8c78b'; g.beginPath(); g.roundRect(-6, -100, 12, 200, 5); g.fill();
    g.restore();
  }
  // flour dusting
  for (let i = 0; i < 600; i++) {
    g.fillStyle = `rgba(246,238,216,${0.03 + r() * 0.14})`;
    g.fillRect(r() * 512, r() * 512, 1 + r() * 5, 1 + r() * 3);
  }
  return c;
}

function terracottaCv(seed = 301) {
  const [c, g] = cv(), r = rng(seed);
  g.fillStyle = '#a85c3a'; g.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 64) for (let x = 0; x < 512; x += 64) {
    const l = 34 + r() * 14;
    g.fillStyle = `hsl(${14 + r() * 10},${42 + r() * 12}%,${l}%)`;
    g.beginPath(); g.roundRect(x + 2, y + 2, 60, 60, 8); g.fill();
    g.fillStyle = 'rgba(30,16,10,0.22)'; g.fillRect(x + 2, y + 54, 60, 7);
    g.fillStyle = 'rgba(255,210,170,0.09)'; g.fillRect(x + 4, y + 4, 56, 4);
  }
  for (let i = 0; i < 3000; i++) {
    g.fillStyle = r() > 0.5 ? `rgba(240,190,140,${0.03 + r() * 0.08})` : `rgba(40,20,12,${0.04 + r() * 0.12})`;
    g.fillRect(r() * 512, r() * 512, 1 + r() * 4, 1 + r() * 4);
  }
  return c;
}

function dirtCv(seed = 401) {
  const [c, g] = cv(), r = rng(seed);
  g.fillStyle = '#7d6c4e'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 180; i++) {
    const x = r() * 512, y = r() * 512, rad = 10 + r() * 60;
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, r() > 0.5 ? `rgba(58,66,38,${0.08 + r() * 0.12})` : `rgba(158,136,96,${0.08 + r() * 0.14})`);
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill();
  }
  for (let i = 0; i < 5200; i++) {
    const v = r();
    g.fillStyle = v > 0.85 ? `rgba(176,168,146,${0.12 + r() * 0.25})` : `rgba(40,34,22,${0.06 + r() * 0.20})`;
    g.fillRect(r() * 512, r() * 512, 1 + r() * 5, 1 + r() * 4);
  }
  for (let i = 0; i < 420; i++) {
    g.strokeStyle = `rgba(96,104,56,${0.12 + r() * 0.28})`; g.lineWidth = 1;
    const x = r() * 512, y = r() * 512;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 14, y - 4 - r() * 12); g.stroke();
  }
  return c;
}

const ashlar1 = ashlarCv(101, 1.0), ashlar2 = ashlarCv(102, 0.90);
const bread1 = breadCv(201), terra1 = terracottaCv(301), dirt1 = dirtCv(401);

export const RM = {
  stone:      pbr(ashlar1, { roughness: 0.90, bumpScale: 0.06 }, 1, 1, 0.055, 101),
  stoneDark:  pbr(ashlar2, { roughness: 0.92, bumpScale: 0.06 }, 1, 1, 0.055, 102),
  stoneStep:  pbr(ashlarCv(103, 1.08), { roughness: 0.88, bumpScale: 0.05 }, 2, 1, 0.045, 103),
  marble:     pbr(ashlarCv(104, 1.16), { roughness: 0.62, bumpScale: 0.02 }, 2, 2, 0.02, 104),
  terra:      pbr(terra1, { roughness: 0.78, bumpScale: 0.035 }, 1, 1, 0.035, 301),
  terraDark:  pbr(terracottaCv(302), { roughness: 0.84, bumpScale: 0.04 }, 2, 2, 0.04, 302),
  bread:      pbr(bread1, { roughness: 0.82, bumpScale: 0.04 }, 1, 1, 0.04, 201),
  ground:     pbr(dirt1, { roughness: 0.96, bumpScale: 0.05 }, 6, 6, 0.05, 401),
  canvas:     pbr(require_fabric(), { roughness: 0.94 }, 2, 2, 0.02, 501),
  bronze:     new THREE.MeshStandardMaterial({ color: '#a9803c', roughness: 0.36, metalness: 0.62 }),
  iron:       new THREE.MeshStandardMaterial({ color: '#3b3e40', roughness: 0.48, metalness: 0.68 }),
  flame:      new THREE.MeshBasicMaterial({ color: '#ffc45a', toneMapped: false }),
  flameCore:  new THREE.MeshBasicMaterial({ color: '#fff0b0', toneMapped: false }),
  bannerRed:  new THREE.MeshStandardMaterial({ color: '#8f2824', roughness: 0.86, side: THREE.DoubleSide }),
  bannerBlue: new THREE.MeshStandardMaterial({ color: '#2c4d7a', roughness: 0.88, side: THREE.DoubleSide }),
};

function require_fabric() {
  // coarse wool canvas texture built locally
  const [c, g] = cv(), r = rng(501);
  g.fillStyle = '#c9b494'; g.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 3) { g.fillStyle = `rgba(255,255,255,${0.02 + r() * 0.05})`; g.fillRect(0, y, 512, 1); }
  for (let x = 0; x < 512; x += 3) { g.fillStyle = `rgba(0,0,0,${0.02 + r() * 0.05})`; g.fillRect(x, 0, 1, 512); }
  for (let i = 0; i < 50; i++) {
    g.strokeStyle = `rgba(80,62,40,${0.04 + r() * 0.10})`; g.lineWidth = 3 + r() * 8;
    const x = r() * 512;
    g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + 30, 170, x - 30, 340, x + 12, 512); g.stroke();
  }
  return c;
}
