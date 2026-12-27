// 2048px procedural PBR materials for ancient Rome — albedo + true geometric height
// (mortar recesses, plank seams, bread scoring, roof tiles, cloth weave, pebbles),
// Sobel normals and cavity-aware roughness maps. Deterministic, no external files.
import * as THREE from './lib/three.module.js';
import { rng, cv, pair } from './roman_base.js';

// QA mode halves texture memory for constrained local software GL; cloud renders use full 2048px.
const QA = typeof location !== 'undefined' && new URLSearchParams(location.search).has('qa');
function makeMaps(painter, seed, rx, ry, rough, strength = 0.5, size = 2048) {
  const S = QA ? Math.min(size, 1024) : size;
  const HS = QA ? 512 : 1024;
  const [ac, ag] = cv(S, S), [hc, hg] = cv(HS, HS);
  painter(ag, hg, rng(seed));
  return pair(ac, seed, strength, rx, ry, rough, hc, S);
}
const pbr = (maps, extra = {}) => new THREE.MeshStandardMaterial({
  ...maps, roughness: 1.0, metalness: 0.0, ...extra,
});

// ---------- ashlar limestone with deep mortar joints, tooling, weathering ----------
function ashlar(g, h, r, warm = 1, tint = 0) {
  g.fillStyle = '#6c604d'; g.fillRect(0, 0, 512, 512);   // recessed mortar
  h.fillStyle = '#242424'; h.fillRect(0, 0, 512, 512);   // mortar = deep
  const rows = 8, bh = 512 / rows;
  for (let row = 0; row < rows; row++) {
    const bw = 128 + (row % 3) * 24;
    const off = (row % 2) ? -bw * 0.47 : ((row % 3 === 2) ? -bw * 0.18 : 0);
    for (let col = -1; col < 6; col++) {
      const x = col * bw + off, y = row * bh;
      const l = (44 + r() * 15 + tint) * warm;
      g.fillStyle = `hsl(${30 + r() * 11},${13 + r() * 9}%,${l}%)`;
      g.fillRect(x + 2.5, y + 2.5, bw - 5, bh - 5);
      const hv = 165 + Math.floor(r() * 50);
      h.fillStyle = `rgb(${hv},${hv},${hv})`;
      h.fillRect(x + 2.5, y + 2.5, bw - 5, bh - 5);
      // chisel tooling: fine diagonal strokes
      for (let k = 0; k < 110; k++) {
        const px = x + 4 + r() * (bw - 8), py = y + 4 + r() * (bh - 8);
        const light = r() > 0.5;
        g.fillStyle = light ? `rgba(255,246,224,${0.03 + r() * 0.08})` : `rgba(42,34,24,${0.04 + r() * 0.10})`;
        g.fillRect(px, py, 1 + r() * 8, 0.8 + r() * 2);
        const dv = hv + (light ? 12 : -14);
        h.fillStyle = `rgb(${dv},${dv},${dv})`;
        h.fillRect(px, py, 1 + r() * 8, 1 + r() * 2);
      }
      // stone pitting
      for (let p = 0; p < 28; p++) {
        const px = x + 4 + r() * (bw - 8), py = y + 4 + r() * (bh - 8), rad = 0.7 + r() * 2.2;
        g.fillStyle = `rgba(40,32,22,${0.10 + r() * 0.18})`;
        g.beginPath(); g.arc(px, py, rad, 0, 7); g.fill();
        h.fillStyle = `rgba(40,40,40,0.5)`;
        h.beginPath(); h.arc(px, py, rad, 0, 7); h.fill();
      }
      // bevel highlight / lower shadow, mirrored in height
      g.fillStyle = 'rgba(255,248,230,0.16)'; g.fillRect(x + 3, y + 3, bw - 6, 3);
      g.fillStyle = 'rgba(30,24,18,0.24)'; g.fillRect(x + 3, y + bh - 6, bw - 6, 3);
      h.fillStyle = 'rgba(255,255,255,0.30)'; h.fillRect(x + 3, y + 3, bw - 6, 3);
      h.fillStyle = 'rgba(30,30,30,0.35)'; h.fillRect(x + 3, y + bh - 6, bw - 6, 3);
      // hairline fractures
      if (r() > 0.55) {
        let sx = x + 10 + r() * (bw - 20), sy = y + 5;
        g.strokeStyle = `rgba(44,36,26,${0.16 + r() * 0.18})`; g.lineWidth = 1;
        h.strokeStyle = 'rgba(30,30,30,0.7)'; h.lineWidth = 1;
        g.beginPath(); h.beginPath(); g.moveTo(sx, sy); h.moveTo(sx, sy);
        for (let s = 0; s < 6; s++) {
          sx += (r() - 0.5) * 22; sy += 4 + r() * 5;
          g.lineTo(sx, sy); h.lineTo(sx, sy);
        }
        g.stroke(); h.stroke();
      }
    }
  }
  // damp lichen / mineral streaks from joints
  for (let i = 0; i < 36; i++) {
    const x = r() * 512, y = r() * 340;
    g.fillStyle = `rgba(48,58,34,${0.03 + r() * 0.08})`;
    g.fillRect(x, y, 2 + r() * 10, 40 + r() * 170);
  }
}

// ---------- bread crust: blistered baked dome, flour, scored slashes with crumb ----------
function bread(g, h, r) {
  const gr = g.createLinearGradient(0, 0, 0, 512);
  gr.addColorStop(0, '#d3944c'); gr.addColorStop(0.42, '#b87430'); gr.addColorStop(1, '#7e4a1e');
  g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
  h.fillStyle = '#b0b0b0'; h.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 6500; i++) {
    const px = r() * 512, py = r() * 512, rad = 0.7 + r() * 4.0;
    const dark = r() > 0.46;
    g.fillStyle = dark ? `rgba(74,38,13,${0.05 + r() * 0.22})` : `rgba(250,222,170,${0.04 + r() * 0.16})`;
    g.beginPath(); g.arc(px, py, rad, 0, 7); g.fill();
    const hv = dark ? 130 + Math.floor(r() * 40) : 205 + Math.floor(r() * 45);
    h.fillStyle = `rgba(${hv},${hv},${hv},0.6)`;
    h.beginPath(); h.arc(px, py, rad, 0, 7); h.fill();
  }
  // diagonal baker's scores: dark charred lip + pale open crumb + deep groove in height
  for (let k = 0; k < 4; k++) {
    const x = 70 + k * 120;
    for (const [obj, w, col] of [[g, 26, 'rgba(62,28,10,0.55)'], [h, 26, 'rgb(40,40,40)'],
                                 [g, 16, '#e3bd80'], [h, 14, 'rgb(235,235,235)'],
                                 [g, 8, '#f0dcae'], [h, 6, 'rgb(200,200,200)']]) {
      obj.save(); obj.translate(x, 256); obj.rotate(-0.34);
      obj.fillStyle = col; obj.beginPath(); obj.roundRect(-w / 2, -96, w, 192, w * 0.45); obj.fill();
      obj.restore();
    }
  }
  // flour dusting
  for (let i = 0; i < 1400; i++) {
    g.fillStyle = `rgba(248,240,218,${0.04 + r() * 0.20})`;
    g.fillRect(r() * 512, r() * 512, 1 + r() * 6, 1 + r() * 4);
  }
}

// ---------- aged oak planks with grain, knots, seams and iron nails ----------
function wood(g, h, r, dark = false) {
  g.fillStyle = dark ? '#4b3522' : '#86613d'; g.fillRect(0, 0, 512, 512);
  h.fillStyle = '#b4b4b4'; h.fillRect(0, 0, 512, 512);
  const planks = 6, pw = 512 / planks;
  for (let i = 0; i < planks; i++) {
    const x = i * pw;
    const base = dark ? 32 + r() * 10 : 44 + r() * 12;
    g.fillStyle = `hsl(${28 + r() * 8},${32 + r() * 10}%,${base}%)`;
    g.fillRect(x + 1.5, 0, pw - 3, 512);
    const hv = 175 + Math.floor(r() * 34);
    h.fillStyle = `rgb(${hv},${hv},${hv})`; h.fillRect(x + 1.5, 0, pw - 3, 512);
    // seam recess
    g.fillStyle = 'rgba(20,12,6,0.75)'; g.fillRect(x, 0, 2.5, 512);
    h.fillStyle = '#2c2c2c'; h.fillRect(x, 0, 2.5, 512);
    // longitudinal grain
    for (let k = 0; k < 95; k++) {
      const gx = x + 3 + r() * (pw - 6);
      g.strokeStyle = r() > 0.45 ? `rgba(40,24,12,${0.06 + r() * 0.18})` : `rgba(225,190,140,${0.04 + r() * 0.10})`;
      g.lineWidth = 0.7 + r() * 1.6;
      g.beginPath(); g.moveTo(gx, 0);
      for (let y = 0; y <= 512; y += 32) g.lineTo(gx + Math.sin(y * 0.025 + k) * 2.2, y);
      g.stroke();
      const dv = hv + (r() > 0.5 ? 9 : -11);
      h.strokeStyle = `rgba(${dv},${dv},${dv},0.55)`; h.lineWidth = 1; h.stroke();
    }
    // knot
    if (r() > 0.35) {
      const kx = x + pw * (0.3 + r() * 0.4), ky = 60 + r() * 390;
      for (let q = 5; q >= 1; q--) {
        g.strokeStyle = `rgba(35,20,10,${0.18 + q * 0.04})`; g.lineWidth = 1.5;
        g.beginPath(); g.ellipse(kx, ky, q * 2.4, q * 4.6, 0, 0, 7); g.stroke();
        const dv = 150 - q * 12;
        h.strokeStyle = `rgb(${dv},${dv},${dv})`; h.stroke();
      }
    }
    // square-headed iron nails
    for (const ny of [14, 498]) {
      g.fillStyle = '#3c3834'; g.fillRect(x + pw / 2 - 2.5, ny - 2.5, 5, 5);
      h.fillStyle = '#f0f0f0'; h.fillRect(x + pw / 2 - 2.5, ny - 2.5, 5, 5);
    }
  }
}

// ---------- overlapping Roman terracotta roof tiles (tegulae + imbrices) ----------
function roof(g, h, r) {
  g.fillStyle = '#603320'; g.fillRect(0, 0, 512, 512);
  h.fillStyle = '#303030'; h.fillRect(0, 0, 512, 512);
  const rows = 8, rh = 512 / rows, cols = 8, cw = 512 / cols;
  for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
    const x = col * cw + (row % 2) * cw * 0.5, y = row * rh;
    const l = 34 + r() * 12;
    g.fillStyle = `hsl(${15 + r() * 9},${42 + r() * 12}%,${l}%)`;
    g.fillRect(x + 1, y + 1, cw - 2, rh - 1);
    const hv = 150 + Math.floor(r() * 40);
    h.fillStyle = `rgb(${hv},${hv},${hv})`; h.fillRect(x + 1, y + 1, cw - 2, rh - 1);
    // curved imbrex ridge along each tile edge
    g.fillStyle = 'rgba(255,205,160,0.14)'; g.fillRect(x + 1, y + 2, 7, rh - 2);
    g.fillStyle = 'rgba(30,14,8,0.34)'; g.fillRect(x + cw - 8, y + 1, 7, rh - 1);
    h.fillStyle = 'rgba(255,255,255,0.45)'; h.fillRect(x + 1, y + 2, 7, rh - 2);
    h.fillStyle = 'rgba(40,40,40,0.45)'; h.fillRect(x + cw - 8, y + 1, 7, rh - 1);
    g.fillStyle = 'rgba(22,12,8,0.35)'; g.fillRect(x + 1, y + rh - 4, cw - 2, 4);
    h.fillStyle = 'rgba(20,20,20,0.55)'; h.fillRect(x + 1, y + rh - 4, cw - 2, 4);
  }
  for (let i = 0; i < 2200; i++) {
    g.fillStyle = r() > 0.5 ? `rgba(240,180,130,${0.02 + r() * 0.07})` : `rgba(30,16,10,${0.03 + r() * 0.10})`;
    g.fillRect(r() * 512, r() * 512, 1 + r() * 4, 1 + r() * 4);
  }
}

// ---------- wheel-thrown terracotta with slip bands ----------
function terra(g, h, r) {
  g.fillStyle = '#a55c38'; g.fillRect(0, 0, 512, 512);
  h.fillStyle = '#b6b6b6'; h.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 5) {
    const l = 34 + r() * 10;
    g.fillStyle = `hsla(${15 + r() * 8},${44 + r() * 10}%,${l}%,0.6)`;
    g.fillRect(0, y, 512, 5);
    const hv = 165 + Math.floor(Math.sin(y * 0.12) * 22 + r() * 14);
    h.fillStyle = `rgb(${hv},${hv},${hv})`; h.fillRect(0, y, 512, 5);
  }
  // painted black/ochre bands
  for (const by of [120, 132, 310, 322]) {
    g.fillStyle = by % 20 === 0 ? 'rgba(46,32,26,0.55)' : 'rgba(226,186,126,0.30)';
    g.fillRect(0, by, 512, 6);
  }
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = r() > 0.5 ? `rgba(236,184,136,${0.02 + r() * 0.08})` : `rgba(36,18,10,${0.03 + r() * 0.12})`;
    g.fillRect(r() * 512, r() * 512, 1 + r() * 4, 1 + r() * 3);
  }
}

// ---------- packed earth with gravel, ruts & cracks ----------
function dirt(g, h, r) {
  g.fillStyle = '#7c6a4c'; g.fillRect(0, 0, 512, 512);
  h.fillStyle = '#a8a8a8'; h.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 260; i++) {
    const x = r() * 512, y = r() * 512, rad = 12 + r() * 65;
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, r() > 0.5 ? `rgba(58,66,38,${0.08 + r() * 0.12})` : `rgba(164,140,98,${0.08 + r() * 0.15})`);
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill();
  }
  for (let i = 0; i < 7000; i++) {
    const x = r() * 512, y = r() * 512, v = r();
    g.fillStyle = v > 0.86 ? `rgba(178,168,146,${0.14 + r() * 0.28})` : `rgba(40,34,22,${0.06 + r() * 0.22})`;
    g.fillRect(x, y, 1 + r() * 5, 1 + r() * 4);
    const hv = v > 0.86 ? 210 : 130;
    h.fillStyle = `rgba(${hv},${hv},${hv},0.5)`; h.fillRect(x, y, 1 + r() * 5, 1 + r() * 4);
  }
  // pebbles with real height
  for (let i = 0; i < 220; i++) {
    const x = r() * 512, y = r() * 512, rad = 2 + r() * 6;
    g.fillStyle = `hsl(${32 + r() * 15},${10 + r() * 10}%,${40 + r() * 22}%)`;
    g.beginPath(); g.ellipse(x, y, rad, rad * 0.72, r() * 3, 0, 7); g.fill();
    h.fillStyle = '#ededed'; h.beginPath(); h.ellipse(x, y, rad, rad * 0.72, 0, 0, 7); g.fill();
  }
  // dry cracks
  for (let i = 0; i < 90; i++) {
    let x = r() * 512, y = r() * 512;
    g.strokeStyle = `rgba(46,36,22,${0.14 + r() * 0.22})`; g.lineWidth = 1;
    h.strokeStyle = 'rgba(40,40,40,0.6)'; h.lineWidth = 1;
    g.beginPath(); h.beginPath(); g.moveTo(x, y); h.moveTo(x, y);
    for (let s = 0; s < 5; s++) { x += (r() - 0.5) * 20; y += (r() - 0.5) * 20; g.lineTo(x, y); h.lineTo(x, y); }
    g.stroke(); h.stroke();
  }
}

// ---------- coarse woven linen / wool with visible warp & weft ----------
function fabric(g, h, r, col = '#c6b08c') {
  g.fillStyle = col; g.fillRect(0, 0, 512, 512);
  h.fillStyle = '#a6a6a6'; h.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 4) {
    g.fillStyle = `rgba(255,250,238,${0.03 + r() * 0.06})`; g.fillRect(0, y, 512, 1.5);
    h.fillStyle = 'rgba(230,230,230,0.45)'; h.fillRect(0, y, 512, 1.5);
    g.fillStyle = 'rgba(60,44,26,0.06)'; g.fillRect(0, y + 2, 512, 1.5);
  }
  for (let x = 0; x < 512; x += 4) {
    g.fillStyle = `rgba(40,30,18,${0.03 + r() * 0.06})`; g.fillRect(x, 0, 1.5, 512);
    h.fillStyle = 'rgba(70,70,70,0.35)'; h.fillRect(x, 0, 1.5, 512);
  }
  for (let i = 0; i < 55; i++) {
    g.strokeStyle = `rgba(80,62,40,${0.04 + r() * 0.10})`; g.lineWidth = 3 + r() * 9;
    const x = r() * 512;
    g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + 30, 170, x - 30, 340, x + 12, 512); g.stroke();
  }
}

// ---------- hammered bronze / iron with patina or rust ----------
function metal(g, h, r, col, rust) {
  g.fillStyle = col; g.fillRect(0, 0, 512, 512);
  h.fillStyle = '#b4b4b4'; h.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 1400; i++) {
    const x = r() * 512, y = r() * 512, rad = 2 + r() * 9;
    g.fillStyle = r() > 0.5 ? 'rgba(255,244,212,0.06)' : 'rgba(30,26,22,0.10)';
    g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill();
    const hv = r() > 0.5 ? 205 : 140;
    h.fillStyle = `rgba(${hv},${hv},${hv},0.4)`;
    h.beginPath(); h.arc(x, y, rad, 0, 7); h.fill();
  }
  for (let i = 0; i < 320; i++) {
    const x = r() * 512, y = r() * 512, rad = 1 + r() * 14;
    g.fillStyle = rust;
    g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill();
  }
}

// ---------- travertine / marble with veins ----------
function marble(g, h, r) {
  g.fillStyle = '#d1c4a8'; g.fillRect(0, 0, 512, 512);
  h.fillStyle = '#c4c4c4'; h.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 45; i++) {
    let x = r() * 512, y = 0;
    g.strokeStyle = `rgba(120,105,82,${0.06 + r() * 0.14})`; g.lineWidth = 1 + r() * 4;
    h.strokeStyle = 'rgba(90,90,90,0.35)'; h.lineWidth = 1;
    g.beginPath(); h.beginPath(); g.moveTo(x, y); h.moveTo(x, y);
    while (y < 512) { x += (r() - 0.5) * 18; y += 18; g.lineTo(x, y); h.lineTo(x, y); }
    g.stroke(); h.stroke();
  }
  for (let i = 0; i < 1200; i++) {
    const px = r() * 512, py = r() * 512;
    g.fillStyle = 'rgba(90,76,56,0.14)'; g.fillRect(px, py, 1 + r() * 4, 1 + r() * 2);
    h.fillStyle = 'rgba(70,70,70,0.4)'; h.fillRect(px, py, 1 + r() * 4, 1 + r() * 2);
  }
}

const stone1 = makeMaps((g, h, r) => ashlar(g, h, r, 1.0, 0), 101, 1, 1, 0.90, 0.48, 2048);
const stone2 = makeMaps((g, h, r) => ashlar(g, h, r, 0.90, -2), 102, 1, 1, 0.92, 0.48, 2048);
const stone3 = makeMaps((g, h, r) => ashlar(g, h, r, 1.08, 3), 103, 2, 1, 0.88, 0.45, 2048);
const marble1 = makeMaps(marble, 104, 2, 2, 0.58, 0.30, 1024);
const terra1 = makeMaps(terra, 301, 1, 1, 0.78, 0.36, 1024);
const terra2 = makeMaps((g, h, r) => terra(g, h, r), 302, 2, 2, 0.84, 0.36, 1024);
const bread1 = makeMaps(bread, 201, 1, 1, 0.82, 0.48, 2048);
const dirt1 = makeMaps(dirt, 401, 6, 6, 0.96, 0.52, 2048);
const wood1 = makeMaps((g, h, r) => wood(g, h, r, false), 501, 2, 2, 0.82, 0.44, 2048);
const wood2 = makeMaps((g, h, r) => wood(g, h, r, true), 502, 2, 2, 0.86, 0.44, 2048);
const roof1 = makeMaps(roof, 601, 2, 2, 0.78, 0.50, 2048);
const cloth1 = makeMaps((g, h, r) => fabric(g, h, r, '#c6b08c'), 701, 2, 2, 0.94, 0.32, 1024);
const bronze1 = makeMaps((g, h, r) => metal(g, h, r, '#a9803c', 'rgba(64,110,88,0.22)'), 801, 1, 1, 0.38, 0.28, 1024);
const iron1 = makeMaps((g, h, r) => metal(g, h, r, '#444746', 'rgba(114,58,28,0.26)'), 802, 1, 1, 0.50, 0.28, 1024);

export const RM = {
  stone:      pbr(stone1, { metalness: 0.01, normalScale: new THREE.Vector2(1.15, 1.15) }),
  stoneDark:  pbr(stone2, { metalness: 0.01, normalScale: new THREE.Vector2(1.15, 1.15) }),
  stoneStep:  pbr(stone3, { metalness: 0.01, normalScale: new THREE.Vector2(1.05, 1.05) }),
  marble:     pbr(marble1, { metalness: 0.02, normalScale: new THREE.Vector2(0.75, 0.75) }),
  terra:      pbr(terra1, { metalness: 0.01, normalScale: new THREE.Vector2(0.95, 0.95) }),
  terraDark:  pbr(terra2, { metalness: 0.01, normalScale: new THREE.Vector2(0.95, 0.95) }),
  roof:       pbr(roof1, { metalness: 0.01, normalScale: new THREE.Vector2(1.25, 1.25) }),
  bread:      pbr(bread1, { metalness: 0.00, normalScale: new THREE.Vector2(1.20, 1.20) }),
  ground:     pbr(dirt1, { metalness: 0.00, normalScale: new THREE.Vector2(1.20, 1.20) }),
  wood:       pbr(wood1, { metalness: 0.00, normalScale: new THREE.Vector2(1.05, 1.05) }),
  woodDark:   pbr(wood2, { metalness: 0.00, normalScale: new THREE.Vector2(1.05, 1.05) }),
  canvas:     pbr(cloth1, { metalness: 0.00, normalScale: new THREE.Vector2(0.85, 0.85), side: THREE.DoubleSide }),
  bronze:     pbr(bronze1, { metalness: 0.68, normalScale: new THREE.Vector2(0.65, 0.65) }),
  iron:       pbr(iron1, { metalness: 0.72, normalScale: new THREE.Vector2(0.65, 0.65) }),
  flame:      new THREE.MeshBasicMaterial({ color: '#ffc45a', toneMapped: false }),
  flameCore:  new THREE.MeshBasicMaterial({ color: '#fff0b0', toneMapped: false }),
  ember:      new THREE.MeshBasicMaterial({ color: '#ff6b22', toneMapped: false }),
  bannerRed:  new THREE.MeshStandardMaterial({ color: '#8f2824', roughness: 0.86, side: THREE.DoubleSide }),
  bannerBlue: new THREE.MeshStandardMaterial({ color: '#2c4d7a', roughness: 0.88, side: THREE.DoubleSide }),
  dark:       new THREE.MeshStandardMaterial({ color: '#211a14', roughness: 0.96 }),
  straw:      new THREE.MeshStandardMaterial({ color: '#cfae65', roughness: 0.96 }),
  crumb:      new THREE.MeshStandardMaterial({ color: '#e6c487', roughness: 0.90 }),
};
