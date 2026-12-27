// High-detail procedural 3D assets for «Хлеб Капитолия» (2D doodle cast, rich 3D Rome).
// Every surface uses 1024-2048px PBR maps with true geometric height relief; fine repeated
// detail uses instancing so SwiftShader stays fast. All randomness is seeded/deterministic.
import * as THREE from './lib/three.module.js';
import { rng, cv } from './roman_base.js';
import { RM } from './roman_materials.js';
import { MB, grp, place, box, cyl, sph, torus, pipe, cone, lathe, flagstones } from './roman_helpers.js';

const v = (x, y, z) => new THREE.Vector3(x, y, z);
export const D6 = new THREE.DodecahedronGeometry(1, 0);
export const ICO = new THREE.IcosahedronGeometry(1, 0);

function instanced(geo, mat, items) {
  const im = new THREE.InstancedMesh(geo, mat, items.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3();
  items.forEach((it, i) => {
    const [p, rot, s] = it;
    e.set(rot[0], rot[1], rot[2]); q.setFromEuler(e);
    sc.set(s[0], s[1], s[2]);
    m4.compose(v(p[0], p[1], p[2]), q, sc);
    im.setMatrixAt(i, m4);
  });
  im.castShadow = true; im.receiveShadow = true;
  return im;
}

// ---------- ground / terrain ----------
export function mkGround(w = 40, d = 40, seed = 7) {
  const g = grp(), r = rng(seed);
  const geo = new THREE.PlaneGeometry(w, d, 64, 64);
  geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    p.setY(i, Math.sin(x * 0.31) * Math.cos(z * 0.27) * 0.035
      + Math.sin(x * 1.7 + z * 0.9) * 0.012 + (r() - 0.5) * 0.018);
  }
  geo.computeVertexNormals();
  const floor = new THREE.Mesh(geo, RM.ground);
  floor.receiveShadow = true;
  g.add(floor);
  const stones = [], pebbles = [], tufts = [], stalks = [];
  for (let i = 0; i < 210; i++) {
    const x = (r() - 0.5) * w * 0.9, z = (r() - 0.5) * d * 0.9, s = 0.035 + r() * 0.10;
    stones.push([[x, s * 0.45, z], [r() * 3, r() * 7, r() * 3], [s * (0.9 + r()), s * (0.5 + r() * 0.5), s * (0.8 + r())]]);
  }
  for (let i = 0; i < 260; i++) {
    const x = (r() - 0.5) * w * 0.9, z = (r() - 0.5) * d * 0.9, s = 0.015 + r() * 0.04;
    pebbles.push([[x, s * 0.5, z], [r() * 3, r() * 7, r() * 3], [s * 1.3, s * 0.7, s]]);
  }
  for (let i = 0; i < 190; i++) {
    const x = (r() - 0.5) * w * 0.9, z = (r() - 0.5) * d * 0.9, h = 0.12 + r() * 0.20;
    tufts.push([[x, h * 0.45, z], [(r() - 0.5) * 0.4, r() * 7, (r() - 0.5) * 0.4], [0.7 + r() * 0.7, h / 0.22, 0.7 + r() * 0.7]]);
  }
  for (let i = 0; i < 110; i++) {
    const x = (r() - 0.5) * w * 0.88, z = (r() - 0.5) * d * 0.88;
    stalks.push([[x, 0.18, z], [(r() - 0.5) * 0.35, r() * 7, (r() - 0.5) * 0.35], [0.7, 0.8 + r() * 0.8, 0.7]]);
  }
  const grassBlade = new THREE.ConeGeometry(0.035, 0.22, 4);
  g.add(instanced(D6, RM.stoneDark, stones));
  g.add(instanced(ICO, RM.stoneStep, pebbles));
  g.add(instanced(grassBlade, MB.grass, tufts));
  g.add(instanced(new THREE.CylinderGeometry(0.006, 0.009, 0.28, 4), RM.straw, stalks));
  return g;
}

export function mkFlagstoneFloor(w, d, seed = 5, slab = 0.76) {
  return flagstones(w, d, seed, slab, RM.stoneStep);
}

// ---------- forged iron wall torch with brazier basket, embers & layered flame ----------
export function mkTorch() {
  const g = grp();
  g.add(place(box(0.14, 0.22, 0.035, RM.iron, 0.008), 0, -0.42, -0.10));
  for (const sx of [-0.045, 0.045]) g.add(place(sph(0.018, 8, 6, RM.bronze), sx, -0.42, -0.075));
  g.add(pipe([[0, -0.40, -0.08], [0, -0.30, 0.08], [0, -0.02, 0.11]], 0.022, RM.iron, 8));
  g.add(place(cyl(0.075, 0.045, 0.055, 12, RM.iron), 0, 0.02, 0.11));
  g.add(place(torus(0.095, 0.012, RM.iron, 6, 14), 0, 0.12, 0.11, Math.PI / 2, 0, 0));
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2;
    g.add(place(cyl(0.008, 0.008, 0.17, 5, RM.iron), Math.cos(a) * 0.085, 0.055, 0.11 + Math.sin(a) * 0.085,
      Math.sin(a) * 0.18, 0, -Math.cos(a) * 0.18));
  }
  g.add(place(cyl(0.032, 0.036, 0.20, 8, MB.charcoal), 0, 0.10, 0.11, 0.15, 0, 0.12));
  g.add(place(cone(0.075, 0.30, 10, RM.flame), 0, 0.27, 0.11));
  g.add(place(cone(0.042, 0.19, 8, RM.flameCore), 0, 0.23, 0.11));
  const sparks = [];
  for (let i = 0; i < 6; i++) sparks.push([[Math.sin(i * 2.3) * 0.06, 0.36 + i * 0.045, 0.11], [0, 0, 0], [0.010, 0.010, 0.010]]);
  g.add(instanced(ICO, RM.ember, sparks));
  return g;
}

// ---------- ashlar fortification wall ----------
export function mkFortWall(len = 14, h = 4.2, thick = 1.0, seed = 11, gate = false) {
  const g = grp(), r = rng(seed);
  const rows = 8, bh = h / rows, bw = 1.18;
  const n = Math.ceil(len / bw);
  for (let row = 0; row < rows; row++) {
    for (let col = -1; col <= n; col++) {
      const x = -len / 2 + col * bw + bw / 2 + (row % 2 ? bw * 0.5 : 0);
      if (x - bw / 2 > len / 2 - 0.02 || x + bw / 2 < -len / 2 + 0.02) continue;
      if (gate && Math.abs(x) < 1.20 && row < 5) continue;
      const w = Math.min(bw - 0.025, len / 2 - x + bw / 2 - 0.02, x + bw / 2 - (-len / 2) - 0.02);
      const td = thick + (r() - 0.5) * 0.07 + (row === 0 ? 0.09 : 0);
      const blk = box(Math.max(0.25, w), bh - 0.022, td,
        r() > 0.72 ? RM.stoneStep : (r() > 0.42 ? RM.stone : RM.stoneDark), 0.018);
      place(blk, x, bh * (row + 0.5), (r() - 0.5) * 0.012);
      g.add(blk);
      // iron cramp clamps on selected course joints
      if (r() > 0.9 && row > 0) g.add(place(box(0.16, 0.035, 0.025, RM.iron), x + w * 0.42, bh * (row + 0.5), thick / 2 + 0.012));
    }
  }
  // dentil cornice under the walkway
  g.add(place(box(len + 0.10, 0.11, thick + 0.22, RM.marble, 0.01), 0, h - 0.10, 0));
  const dentils = [];
  for (let x = -len / 2 + 0.15; x < len / 2 - 0.1; x += 0.42)
    dentils.push([[x, h - 0.19, thick / 2 + 0.08], [0, 0, 0], [0.20, 0.14, 0.14]]);
  g.add(instanced(new THREE.BoxGeometry(1, 1, 1), RM.stoneStep, dentils));
  // walkway flagstones + parapet with beveled merlons and capstones
  g.add(place(flagstones(len, thick + 0.32, seed + 3, 0.72), 0, h + 0.02, 0.06));
  g.add(place(box(len, 1.08, 0.58, RM.stone, 0.015), 0, h + 0.56, -thick / 2 - 0.06));
  g.add(place(box(len + 0.08, 0.11, 0.72, RM.marble, 0.012), 0, h + 1.16, -thick / 2 - 0.06));
  for (let x = -len / 2 + 0.60; x < len / 2 - 0.25; x += 1.35) {
    g.add(place(box(0.84, 0.68, 0.62, RM.stone, 0.02), x, h + 1.52, -thick / 2 - 0.06));
    g.add(place(box(0.94, 0.11, 0.72, RM.stoneStep, 0.012), x, h + 1.90, -thick / 2 - 0.06));
    // narrow arrow slit carved into each merlon face
    g.add(place(box(0.075, 0.40, 0.05, MB.darkVoid), x, h + 1.52, -thick / 2 - 0.38));
  }
  // sloped buttresses with corbel cap and drainage spouts
  for (const x of [-len / 2 + 0.45, -len * 0.22, len * 0.22, len / 2 - 0.45]) {
    g.add(place(box(0.66, h * 0.92, 0.64, RM.stoneDark, 0.02), x, h * 0.46, -thick / 2 - 0.28));
    g.add(place(box(0.80, 0.13, 0.78, RM.stoneStep, 0.015), x, h * 0.92, -thick / 2 - 0.28));
    g.add(place(pipe([[x, h + 0.05, -thick / 2 - 0.05], [x, h - 0.04, -thick / 2 - 0.46]], 0.045, RM.stoneStep, 8)));
  }
  // iron wall torches
  for (const x of [-len * 0.35, 0, len * 0.35]) {
    if (gate && Math.abs(x) < 1.6) continue;
    g.add(place(mkTorch(), x, 2.65, thick / 2 + 0.16, -0.28, 0, 0));
  }
  if (gate) {
    // deep stone arch: voussoirs, keystone, recessed archivolt
    for (let i = 0; i <= 14; i++) {
      const a = Math.PI * (i / 14);
      const st = box(0.30, 0.46, thick + 0.22, i === 7 ? RM.marble : RM.stoneStep, 0.018);
      place(st, Math.cos(a) * 1.28, bh * 5 + Math.sin(a) * 1.15, 0, 0, 0, a - Math.PI / 2);
      g.add(st);
    }
    g.add(place(box(4.8, 0.16, thick + 0.34, RM.marble, 0.015), 0, bh * 5 + 1.46, 0));
    // portcullis: iron grille raised above the doorway
    const bars = [];
    for (let x = -1.05; x <= 1.05; x += 0.30) bars.push([[x, 3.55, thick / 2 - 0.10], [0, 0, 0], [0.032, 0.95, 0.032]]);
    for (const yy of [3.15, 3.55, 3.95]) bars.push([[0, yy, thick / 2 - 0.10], [0, 0, 0], [2.15, 0.035, 0.032]]);
    g.add(instanced(new THREE.BoxGeometry(1, 1, 1), RM.iron, bars));
    // heavy timber double doors with planks, iron straps, rivets and bronze ring pulls
    for (const s of [-1, 1]) {
      const door = grp();
      for (let k = -2; k <= 2; k++) door.add(place(box(0.205, 2.62, 0.13, k % 2 ? MB.wood : MB.woodDark, 0.008), k * 0.21, 0, 0));
      for (const yy of [-0.95, -0.25, 0.45, 1.05]) {
        door.add(place(box(1.04, 0.09, 0.16, RM.iron), 0, yy, 0));
        for (const xx of [-0.42, -0.14, 0.14, 0.42]) door.add(place(sph(0.022, 6, 5, RM.bronze), xx, yy, 0.09));
      }
      door.add(place(box(1.08, 0.10, 0.15, MB.woodDark), 0, 0, 0.02, 0, 0, s * 0.45));
      door.add(place(torus(0.085, 0.016, RM.bronze, 8, 16), s * 0.30, -0.10, 0.11));
      place(door, s * 0.54, 1.31, -0.08);
      g.add(door);
    }
    g.add(place(flagstones(4.6, 1.4, seed + 17, 0.62), 0, 0.01, 0.15));
  }
  return g;
}

// ---------- round sentinel tower ----------
export function mkTower(r = 1.35, h = 6.0) {
  const g = grp();
  g.add(place(cyl(r * 1.12, r * 1.20, 0.65, 20, RM.stoneDark), 0, 0.325, 0));
  g.add(place(cyl(r, r * 1.10, h - 0.65, 20, RM.stone), 0, 0.65 + (h - 0.65) / 2, 0));
  for (const yy of [1.4, 2.9, 4.3, h - 0.25]) g.add(place(torus(r * 1.01, 0.045, RM.stoneStep, 6, 22), 0, yy, 0, Math.PI / 2, 0, 0));
  // machicolation corbel ring + overhanging parapet
  const corbels = [];
  for (let i = 0; i < 16; i++) {
    const a = i / 16 * Math.PI * 2;
    corbels.push([[Math.cos(a) * (r + 0.09), h - 0.18, Math.sin(a) * (r + 0.09)], [0, -a, 0], [0.20, 0.30, 0.22]]);
  }
  g.add(instanced(new THREE.BoxGeometry(1, 1, 1), RM.stoneStep, corbels));
  g.add(place(cyl(r * 1.18, r * 1.18, 0.18, 20, RM.stoneStep), 0, h + 0.09, 0));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    g.add(place(box(0.44, 0.62, 0.30, RM.stone, 0.02),
      Math.cos(a) * (r * 0.99), h + 0.48, Math.sin(a) * (r * 0.99), 0, -a, 0));
    g.add(place(box(0.52, 0.09, 0.36, RM.stoneStep, 0.01),
      Math.cos(a) * (r * 0.99), h + 0.82, Math.sin(a) * (r * 0.99), 0, -a, 0));
  }
  // arrow slits with stone jambs and dark depth
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    g.add(place(box(0.16, 0.90, 0.10, MB.darkVoid), Math.cos(a) * (r + 0.005), h * 0.62, Math.sin(a) * (r + 0.005), 0, -a, 0));
    g.add(place(box(0.34, 0.10, 0.16, RM.stoneStep), Math.cos(a) * (r + 0.03), h * 0.62 + 0.48, Math.sin(a) * (r + 0.03), 0, -a, 0));
    g.add(place(box(0.34, 0.08, 0.16, RM.stoneStep), Math.cos(a) * (r + 0.03), h * 0.62 - 0.48, Math.sin(a) * (r + 0.03), 0, -a, 0));
  }
  g.add(place(mkTorch(), 0, h * 0.72, r + 0.14, -0.2, 0, 0));
  return g;
}

// ---------- bread: organic high-poly loaves with real scoring, blisters & crumb ----------
export function mkLoaf(s = 1, variant = 'oblong') {
  const g = grp(), seed = Math.round(s * 97 + (variant === 'boule' ? 13 : variant === 'roll' ? 29 : 0));
  const segW = 36, segH = 24;
  const geo = new THREE.SphereGeometry(0.21 * s, segW, segH);
  const p = geo.attributes.position;
  const sx = variant === 'boule' ? 1.08 : 1.55, sz = variant === 'boule' ? 1.02 : 0.92;
  const sy = variant === 'roll' ? 0.62 : 0.72;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i) * sx, y = p.getY(i) * sy, z = p.getZ(i) * sz;
    const u = x / (0.21 * s), w = z / (0.21 * s);
    // organic baked asymmetry + crust blisters
    const bump = (Math.sin(u * 7.3 + seed) * Math.cos(w * 6.1 - seed) * 0.0045
      + Math.sin(u * 13.1 - w * 11.7 + seed) * 0.0022) * s;
    if (y > -0.05 * s) y += bump;
    if (y < -0.08 * s) y = -0.08 * s + (y + 0.08 * s) * 0.30; // flat hearth-baked bottom
    // three diagonal baker's slashes: recessed groove + raised lip
    if (y > 0.035 * s) {
      const stripes = variant === 'boule' ? [-0.10, 0, 0.10] : [-0.12, 0, 0.12];
      for (const cx of stripes) {
        const d = (x - cx * s) + z * 0.34;
        const ad = Math.abs(d);
        if (ad < 0.024 * s) y -= 0.022 * s * (1 - ad / (0.024 * s));
        else if (ad < 0.036 * s) y += 0.008 * s * (1 - (ad - 0.024 * s) / (0.012 * s));
      }
    }
    p.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  const loaf = new THREE.Mesh(geo, RM.bread);
  loaf.castShadow = true; loaf.receiveShadow = true;
  g.add(loaf);
  // pale crumb visible inside the three scored slashes
  for (const cx of (variant === 'boule' ? [-0.10, 0, 0.10] : [-0.12, 0, 0.12])) {
    const crumb = box(0.018 * s, 0.006 * s, 0.19 * s, RM.crumb, 0.002 * s);
    place(crumb, cx * s - 0.02 * s, 0.135 * s, 0, 0, 0, 0);
    crumb.rotation.y = -0.34;
    g.add(crumb);
  }
  // coarse salt / flour flakes on the crust
  const r = rng(seed + 41), flakes = [];
  for (let i = 0; i < 12; i++) {
    const a = r() * Math.PI * 2, rad = r() * 0.16 * s;
    flakes.push([[Math.cos(a) * rad, 0.10 * s + r() * 0.04 * s, Math.sin(a) * rad * 0.8],
      [r() * 3, r() * 3, r() * 3], [0.006 * s, 0.003 * s, 0.005 * s]]);
  }
  g.add(instanced(ICO, RM.crumb, flakes));
  return g;
}

export function mkBrokenLoaf(s = 1) {
  const g = grp();
  const half = mkLoaf(s, 'oblong');
  half.scale.x = 0.58;
  half.position.x = -0.07 * s;
  g.add(half);
  // exposed crumb face with porous texture
  const face = box(0.025 * s, 0.15 * s, 0.22 * s, RM.crumb, 0.008 * s);
  place(face, 0.035 * s, 0.045 * s, 0, 0, 0, 0.05);
  g.add(face);
  return g;
}

export function mkCrumbScatter(s = 1, seed = 3, count = 14) {
  const r = rng(seed), items = [];
  for (let i = 0; i < count; i++) {
    const a = r() * Math.PI * 2, rad = (0.12 + r() * 0.30) * s, sz = (0.010 + r() * 0.018) * s;
    items.push([[Math.cos(a) * rad, sz * 0.6, Math.sin(a) * rad], [r() * 3, r() * 3, r() * 3], [sz, sz * 0.7, sz]]);
  }
  return instanced(ICO, RM.crumb, items);
}

// ---------- amphora / sack / basket / crate ----------
export function mkAmphora(s = 1, withWine = false) {
  const pts = [
    [0.001, 0], [0.075, 0.008], [0.10, 0.025], [0.145, 0.075], [0.185, 0.17],
    [0.205, 0.28], [0.202, 0.37], [0.175, 0.47], [0.125, 0.56], [0.082, 0.62],
    [0.074, 0.70], [0.095, 0.755], [0.105, 0.785], [0.092, 0.805], [0.075, 0.805],
  ].map(([r, y]) => [r * s, y * s]);
  const g = grp();
  g.add(place(box(0.15 * s, 0.03 * s, 0.15 * s, RM.straw), 0, 0.015 * s, 0, 0, Math.PI / 4, 0));
  g.add(lathe(pts, 28, RM.terra));
  for (const yy of [0.20, 0.32, 0.44]) g.add(place(torus(0.195 * s * (yy === 0.44 ? 0.92 : 1), 0.008 * s, RM.terraDark, 6, 26), 0, yy * s, 0, Math.PI / 2, 0, 0));
  for (const side of [-1, 1]) {
    g.add(pipe([[side * 0.085 * s, 0.73 * s, 0], [side * 0.20 * s, 0.69 * s, 0],
      [side * 0.235 * s, 0.52 * s, 0], [side * 0.19 * s, 0.42 * s, 0]], 0.020 * s, RM.terra, 8));
    g.add(place(sph(0.028 * s, 8, 6, RM.terraDark), side * 0.20 * s, 0.70 * s, 0));
  }
  g.add(place(torus(0.096 * s, 0.015 * s, RM.terraDark, 8, 20), 0, 0.78 * s, 0, Math.PI / 2, 0, 0));
  g.add(place(cyl(0.062 * s, 0.070 * s, 0.035 * s, 14, withWine ? MB.red : RM.terraDark), 0, 0.80 * s, 0));
  if (withWine) g.add(place(torus(0.076 * s, 0.012 * s, MB.rope, 6, 16), 0, 0.70 * s, 0, Math.PI / 2, 0, 0));
  return g;
}

export function mkSack(s = 1) {
  const g = grp();
  const geo = new THREE.SphereGeometry(0.30 * s, 20, 14);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const pleat = 1 + 0.045 * Math.sin(Math.atan2(z, x) * 9 + y * 5);
    x *= 1.15 * pleat; z *= 0.88 * pleat;
    if (y > 0.14 * s) y = 0.14 * s + (y - 0.14 * s) * 0.55;
    if (y < -0.18 * s) y = -0.18 * s + (y + 0.18 * s) * 0.28;
    p.setXYZ(i, x, y + 0.20 * s, z);
  }
  geo.computeVertexNormals();
  const body = new THREE.Mesh(geo, RM.canvas);
  body.castShadow = true; body.receiveShadow = true;
  g.add(body);
  g.add(place(cyl(0.10 * s, 0.13 * s, 0.10 * s, 12, RM.canvas), 0, 0.42 * s, 0));
  g.add(place(torus(0.105 * s, 0.016 * s, MB.rope, 6, 16), 0, 0.40 * s, 0, Math.PI / 2, 0, 0));
  g.add(place(cone(0.11 * s, 0.12 * s, 10, RM.canvas), 0, 0.49 * s, 0, Math.PI, 0, 0));
  return g;
}

export function mkBasket(s = 1, filled = true) {
  const g = grp();
  g.add(lathe([[0.001, 0], [0.22 * s, 0], [0.25 * s, 0.06 * s], [0.29 * s, 0.34 * s],
    [0.30 * s, 0.36 * s], [0.275 * s, 0.36 * s], [0.25 * s, 0.07 * s]], 20, RM.canvas));
  for (const yy of [0.07, 0.15, 0.23, 0.31]) g.add(place(torus(0.25 * s + yy * 0.12 * s, 0.012 * s, MB.rope, 5, 20), 0, yy * s, 0, Math.PI / 2, 0, 0));
  for (let i = 0; i < 14; i++) {
    const a = i / 14 * Math.PI * 2;
    g.add(place(box(0.012 * s, 0.32 * s, 0.012 * s, RM.straw), Math.cos(a) * 0.27 * s, 0.18 * s, Math.sin(a) * 0.27 * s, 0, -a, 0.08));
  }
  g.add(place(torus(0.285 * s, 0.020 * s, MB.rope, 6, 22), 0, 0.36 * s, 0, Math.PI / 2, 0, 0));
  g.add(pipe([[-0.28 * s, 0.34 * s, 0], [0, 0.60 * s, 0], [0.28 * s, 0.34 * s, 0]], 0.014 * s, MB.rope, 6));
  if (filled) {
    g.add(place(mkLoaf(0.78 * s, 'boule'), -0.07 * s, 0.28 * s, 0.02 * s, 0, 0.3, 0.18));
    g.add(place(mkLoaf(0.74 * s, 'roll'), 0.10 * s, 0.29 * s, -0.05 * s, 0, -0.6, -0.2));
  }
  return g;
}

export function mkCrate(s = 1, filled = true) {
  const g = grp();
  const w = 1.0 * s, d = 0.66 * s, h = 0.46 * s;
  for (const sx of [-1, 1]) for (const sz of [-1, 1])
    g.add(place(box(0.07 * s, h, 0.07 * s, MB.woodDark, 0.006 * s), sx * (w / 2 - 0.035 * s), h / 2, sz * (d / 2 - 0.035 * s)));
  for (let k = 0; k < 4; k++) {
    const y = (0.075 + k * 0.105) * s;
    for (const sz of [-1, 1]) g.add(place(box(w, 0.085 * s, 0.032 * s, k % 2 ? MB.wood : MB.woodDark, 0.005 * s), 0, y, sz * d / 2));
    for (const sx of [-1, 1]) g.add(place(box(0.032 * s, 0.085 * s, d, k % 2 ? MB.wood : MB.woodDark, 0.005 * s), sx * w / 2, y, 0));
  }
  for (let k = -1; k <= 1; k++) g.add(place(box(w * 0.30, 0.032 * s, d - 0.06 * s, MB.wood, 0.005 * s), k * w * 0.32, 0.035 * s, 0));
  for (const sx of [-1, 1]) for (const sy of [0.08, 0.38])
    g.add(place(box(0.04 * s, 0.05 * s, 0.012 * s, RM.iron), sx * (w / 2 - 0.035 * s), sy * s, d / 2 + 0.006 * s));
  if (filled) {
    g.add(place(mkLoaf(0.92 * s), -0.24 * s, 0.28 * s, 0.02 * s, 0, 0.3, 0));
    g.add(place(mkLoaf(0.92 * s), 0.22 * s, 0.28 * s, -0.04 * s, 0, -0.5, 0));
    g.add(place(mkLoaf(0.86 * s, 'boule'), 0.0 * s, 0.47 * s, 0.02 * s, 0, 0.9, 0.15));
  }
  return g;
}

export function mkTable(w = 1.8, d = 0.85, h = 0.78) {
  const g = grp();
  const planks = 5;
  for (let i = 0; i < planks; i++)
    g.add(place(box(w, 0.065, d / planks - 0.010, i % 2 ? MB.wood : MB.woodDark, 0.008), 0, h - 0.032,
      -d / 2 + (i + 0.5) * (d / planks)));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    g.add(place(box(0.09, h - 0.06, 0.09, MB.woodDark, 0.01), sx * (w / 2 - 0.12), (h - 0.06) / 2, sz * (d / 2 - 0.11)));
    g.add(place(box(0.11, 0.07, 0.11, RM.iron), sx * (w / 2 - 0.12), 0.035, sz * (d / 2 - 0.11)));
  }
  g.add(place(box(w - 0.24, 0.08, 0.07, MB.woodDark, 0.008), 0, h - 0.22, 0));
  g.add(place(box(0.07, 0.07, d - 0.22, MB.woodDark, 0.008), 0, h - 0.22, 0));
  for (const sx of [-1, 1]) g.add(place(box(0.065, 0.07, d - 0.22, MB.woodDark, 0.006), sx * (w / 2 - 0.12), 0.16, 0));
  return g;
}

export function mkShelf(w = 2.4, h = 2.2, d = 0.48) {
  const g = grp();
  for (const sx of [-1, 1]) for (const sz of [-1, 1])
    g.add(place(box(0.095, h, 0.095, MB.woodDark, 0.01), sx * (w / 2 - 0.05), h / 2, sz * (d / 2 - 0.05)));
  for (const y of [0.22, 0.86, 1.50, 2.10]) {
    for (let k = 0; k < 3; k++)
      g.add(place(box(w, 0.055, d / 3 - 0.008, k % 2 ? MB.wood : MB.woodDark, 0.006), 0, y, -d / 2 + (k + 0.5) * d / 3));
    for (const sx of [-1, 1]) g.add(place(box(0.06, 0.16, d - 0.06, MB.woodDark, 0.006), sx * (w / 2 - 0.14), y - 0.10, 0, 0, 0, sx * 0.45));
  }
  g.add(place(box(w, h, 0.035, MB.woodDark), 0, h / 2, -d / 2 + 0.02));
  return g;
}

export function mkGranaryRoom(w = 7.6, d = 6.4, h = 3.5, empty = false) {
  const g = grp();
  // solid shell + individual flagstone paving
  g.add(place(box(w + 0.4, 0.24, d + 0.4, RM.stoneDark), 0, -0.12, 0));
  g.add(place(flagstones(w, d, 55, 0.72), 0, 0.01, 0));
  g.add(place(box(w + 0.4, 0.18, d + 0.4, MB.woodDark), 0, h + 0.09, 0));
  g.add(place(box(0.32, h, d + 0.4, RM.stoneDark), -w / 2 - 0.16, h / 2, 0));
  g.add(place(box(0.32, h, d + 0.4, RM.stoneDark),  w / 2 + 0.16, h / 2, 0));
  g.add(place(box(w + 0.4, h, 0.32, RM.stone), 0, h / 2, -d / 2 - 0.16));
  g.add(place(box(w + 0.4, h, 0.32, RM.stoneDark), 0, h / 2, d / 2 + 0.16));
  // exposed ceiling joists and plank boarding
  for (let x = -w / 2 + 0.6; x < w / 2; x += 1.15)
    g.add(place(box(0.15, 0.22, d, MB.woodDark, 0.01), x, h - 0.13, 0));
  for (let z = -d / 2 + 0.4; z < d / 2; z += 0.62)
    g.add(place(box(w, 0.055, 0.56, MB.wood, 0.006), 0, h - 0.015, z));
  // pilasters with molded capitals, cornice, arched wall niches
  for (const x of [-w / 2 + 0.55, 0, w / 2 - 0.55]) {
    g.add(place(box(0.30, h - 0.25, 0.22, RM.stoneStep, 0.015), x, (h - 0.25) / 2, -d / 2 + 0.10));
    g.add(place(box(0.40, 0.12, 0.30, RM.marble, 0.01), x, h - 0.22, -d / 2 + 0.12));
    g.add(place(box(0.42, 0.10, 0.30, RM.stoneStep, 0.01), x, 0.05, -d / 2 + 0.12));
  }
  g.add(place(box(w, 0.12, 0.26, RM.marble, 0.01), 0, h - 0.16, -d / 2 + 0.12));
  for (const x of [-1.45, 1.45]) {
    g.add(place(box(0.60, 0.85, 0.08, MB.darkVoid), x, 1.85, -d / 2 + 0.19));
    g.add(place(box(0.76, 0.10, 0.20, RM.stoneStep, 0.01), x, 2.32, -d / 2 + 0.19));
  }
  g.add(place(mkTorch(), -1.9, 2.25, -d / 2 + 0.34, -0.15, 0, 0));
  g.add(place(mkTorch(),  1.9, 2.25, -d / 2 + 0.34, -0.15, 0, 0));
  // Spilled grain & straw: rich scatter when stores are nearly gone, almost none
  // in the final «пустой амбар» shot (only the sparse chaff added by the caller).
  if (!empty) {
    const r = rng(88), grains = [], strawBits = [];
    for (let i = 0; i < 240; i++) {
      const x = (r() - 0.5) * (w - 0.9), z = (r() - 0.5) * (d - 0.9), gsz = 0.010 + r() * 0.010;
      grains.push([[x, 0.065, z], [r() * 3, r() * 3, r() * 3], [gsz, gsz * 0.6, gsz]]);
    }
    for (let i = 0; i < 90; i++) {
      const x = (r() - 0.5) * (w - 0.8), z = (r() - 0.5) * (d - 0.8);
      strawBits.push([[x, 0.07, z], [0, r() * 7, (r() - 0.5) * 0.4], [0.008, 0.008, 0.16 + r() * 0.16]]);
    }
    g.add(instanced(ICO, RM.straw, grains));
    g.add(instanced(new THREE.BoxGeometry(1, 1, 1), RM.straw, strawBits));
  }
  return g;
}

// ---------- granary props: scraped-empty grain bin, broom, balance, dry chaff ----------
export function mkGrainBin(w = 1.5, h = 0.55, d = 0.75) {
  const g = grp();
  // Heavy mortised oak frame with open slats — visibly empty down to the bare floor.
  for (const sx of [-1, 1]) for (const sz of [-1, 1])
    g.add(place(box(0.075, h, 0.075, MB.woodDark, 0.008), sx * (w / 2 - 0.04), h / 2, sz * (d / 2 - 0.04)));
  for (let k = 0; k < 4; k++) {
    const y = (0.08 + k * 0.135);
    for (const sz of [-1, 1]) g.add(place(box(w, 0.095, 0.032, k % 2 ? MB.wood : MB.woodDark, 0.006), 0, y, sz * d / 2));
    for (const sx of [-1, 1]) g.add(place(box(0.032, 0.095, d, k % 2 ? MB.wood : MB.woodDark, 0.006), sx * w / 2, y, 0));
  }
  for (let k = -1; k <= 1; k++)
    g.add(place(box(w * 0.29, 0.032, d - 0.08, MB.wood, 0.006), k * w * 0.31, 0.022, 0));
  for (const sx of [-1, 1]) for (const sy of [0.12, 0.42])
    g.add(place(box(0.045, 0.055, 0.014, RM.iron), sx * (w / 2 - 0.04), sy, d / 2 + 0.008));
  return g;
}

export function mkBroom() {
  const g = grp();
  g.add(place(cyl(0.020, 0.024, 1.35, 10, MB.woodDark), 0, 0.68, 0));
  g.add(place(cyl(0.044, 0.044, 0.07, 12, MB.rope), 0, 0.34, 0));
  const r = rng(177), bristles = [];
  for (let i = 0; i < 44; i++) {
    const a = r() * Math.PI * 2, rad = 0.015 + r() * 0.055;
    bristles.push([[Math.cos(a) * rad, 0.14 + r() * 0.03, Math.sin(a) * rad],
      [(r() - 0.5) * 0.12, 0, (r() - 0.5) * 0.12], [0.008, 0.28 + r() * 0.08, 0.008]]);
  }
  g.add(instanced(new THREE.BoxGeometry(1, 1, 1), RM.straw, bristles));
  return g;
}

export function mkBalance() {
  const g = grp();
  g.add(place(cyl(0.15, 0.19, 0.07, 16, RM.bronze), 0, 0.035, 0));
  g.add(place(cyl(0.030, 0.038, 1.12, 12, RM.bronze), 0, 0.60, 0));
  g.add(place(sph(0.055, 12, 8, RM.bronze), 0, 1.17, 0));
  g.add(place(box(0.78, 0.028, 0.028, RM.bronze, 0.005), 0, 1.13, 0, 0, 0, 0.04));
  for (const sx of [-1, 1]) {
    const px = sx * 0.38, py = 1.13 + sx * 0.015;
    g.add(pipe([[px, py, 0], [px - 0.10, py - 0.38, 0]], 0.005, MB.rope, 4));
    g.add(pipe([[px, py, 0], [px + 0.10, py - 0.38, 0]], 0.005, MB.rope, 4));
    g.add(place(cyl(0.11, 0.085, 0.035, 14, RM.bronze), px, py - 0.39, 0));
  }
  return g;
}

export function mkChaffPatch(w = 2.4, d = 2.0, seed = 99, count = 60) {
  const r = rng(seed), grains = [], strawBits = [];
  for (let i = 0; i < count; i++) {
    const x = (r() - 0.5) * w, z = (r() - 0.5) * d, sz = 0.006 + r() * 0.008;
    grains.push([[x, 0.055, z], [r() * 3, r() * 3, r() * 3], [sz, sz * 0.6, sz]]);
  }
  for (let i = 0; i < Math.round(count * 0.35); i++) {
    const x = (r() - 0.5) * w, z = (r() - 0.5) * d;
    strawBits.push([[x, 0.058, z], [0, r() * 7, (r() - 0.5) * 0.5], [0.006, 0.006, 0.10 + r() * 0.14]]);
  }
  const g = grp();
  g.add(instanced(ICO, RM.straw, grains));
  if (strawBits.length) g.add(instanced(new THREE.BoxGeometry(1, 1, 1), RM.straw, strawBits));
  return g;
}

// ---------- Gaul camp: sewn canvas tents with guy lines, stakes & leather patches ----------
export function mkTent(col = '#c9b494', w = 2.6, h = 2.0, d = 2.4) {
  const g = grp();
  const r = rng(Math.round(w * 100 + h * 31));
  const cloth = new THREE.MeshStandardMaterial({ map: RM.canvas.map, normalMap: RM.canvas.normalMap,
    roughnessMap: RM.canvas.roughnessMap, roughness: 1, color: col, side: THREE.DoubleSide });
  // segmented tent canopy with real cloth sag between seams
  const panels = 8;
  for (let i = 0; i < panels; i++) {
    const a0 = i / panels * Math.PI * 2, a1 = (i + 1) / panels * Math.PI * 2;
    const verts = [], uvs = [], idx = [];
    const N = 6;
    for (let j = 0; j <= N; j++) {
      const u = j / N, a = a0 + (a1 - a0) * u;
      const sag = 1 - 0.055 * Math.sin(u * Math.PI);
      const bx = Math.cos(a) * w * 0.62, bz = Math.sin(a) * d * 0.62;
      verts.push(0, h, 0, bx, 0.02, bz, bx * sag, h * 0.5 * sag, bz * sag);
      uvs.push(u, 1, u, 0, u, 0.5);
    }
    for (let j = 0; j < N; j++) {
      const k = j * 3;
      idx.push(k, k + 1, k + 2, k + 2, k + 1, k + 4, k + 2, k + 4, k + 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(idx); geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, cloth);
    mesh.castShadow = true; mesh.receiveShadow = true;
    g.add(mesh);
    // seam cord along each rib
    g.add(pipe([[0, h, 0], [Math.cos(a0) * w * 0.58, h * 0.48, Math.sin(a0) * d * 0.58],
      [Math.cos(a0) * w * 0.62, 0.02, Math.sin(a0) * d * 0.62]], 0.012, MB.rope, 5));
    // guy line & wooden stake
    const gx = Math.cos(a0) * (w * 0.62 + 0.32), gz = Math.sin(a0) * (d * 0.62 + 0.32);
    g.add(pipe([[Math.cos(a0) * w * 0.62, 0.04, Math.sin(a0) * d * 0.62], [gx, 0.02, gz]], 0.008, MB.rope, 4));
    g.add(place(cyl(0.022, 0.012, 0.26, 6, MB.woodDark), gx, 0.11, gz, 0.15, 0, -0.12));
  }
  // dark triangular doorway + folded flaps tied with cords
  g.add(place(box(w * 0.46, h * 0.76, 0.05, MB.darkVoid), 0, h * 0.38, d * 0.56));
  for (const s of [-1, 1]) {
    const flap = place(box(w * 0.22, h * 0.72, 0.035, cloth, 0.008), s * w * 0.23, h * 0.36, d * 0.59, 0, s * 0.45, 0);
    g.add(flap);
    g.add(place(torus(0.045, 0.008, MB.rope, 5, 10), s * w * 0.20, h * 0.36, d * 0.63, Math.PI / 2, 0, 0));
  }
  // center pole with bronze finial + sewn leather repair patches
  g.add(place(cyl(0.045, 0.055, h + 0.34, 10, MB.woodDark), 0, (h + 0.34) / 2, 0));
  g.add(place(sph(0.07, 10, 8, RM.bronze), 0, h + 0.36, 0));
  for (let i = 0; i < 3; i++) {
    const a = r() * Math.PI * 2, rad = 0.34 + r() * 0.34;
    g.add(place(box(0.18 + r() * 0.10, 0.16 + r() * 0.10, 0.014, MB.leather),
      Math.cos(a) * rad, h * (0.45 + r() * 0.2), Math.sin(a) * rad * 0.9, 0.6, -a, 0));
  }
  return g;
}

export function mkCampFire() {
  const g = grp(), r = rng(63);
  // irregular stone hearth ring
  const stones = [];
  for (let i = 0; i < 14; i++) {
    const a = i / 14 * Math.PI * 2, rad = 0.48 + (r() - 0.5) * 0.07, sz = 0.10 + r() * 0.07;
    stones.push([[Math.cos(a) * rad, sz * 0.6, Math.sin(a) * rad], [r(), r() * 6, r()], [sz * 1.4, sz, sz * 1.1]]);
  }
  g.add(instanced(D6, RM.stoneDark, stones));
  g.add(place(cyl(0.44, 0.44, 0.025, 16, MB.ash), 0, 0.012, 0));
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI;
    g.add(place(cyl(0.055, 0.065, 0.85, 8, MB.charcoal), 0, 0.14, 0, 0.30 * Math.cos(a), a, Math.PI / 2 - 0.24));
    g.add(place(sph(0.055, 8, 6, RM.ember), Math.cos(a) * 0.22, 0.08, Math.sin(a) * 0.22));
  }
  g.add(place(cone(0.26, 0.70, 10, RM.flame), 0, 0.40, 0));
  g.add(place(cone(0.15, 0.42, 8, RM.flameCore), 0, 0.32, 0));
  g.add(place(cone(0.11, 0.32, 7, RM.flame), 0.10, 0.34, 0.06));
  const sparks = [];
  for (let i = 0; i < 10; i++) sparks.push([[Math.sin(i * 2.7) * 0.24, 0.62 + r() * 0.55, Math.cos(i * 2.1) * 0.18], [0, 0, 0], [0.011, 0.011, 0.011]]);
  g.add(instanced(ICO, RM.ember, sparks));
  // iron cooking tripod + hanging bronze cauldron
  for (let i = 0; i < 3; i++) {
    const a = i / 3 * Math.PI * 2 + 0.4;
    g.add(pipe([[Math.cos(a) * 0.60, 0.02, Math.sin(a) * 0.60], [0, 1.15, 0]], 0.018, RM.iron, 6));
  }
  g.add(place(torus(0.10, 0.012, RM.iron, 6, 12), 0, 1.14, 0, Math.PI / 2, 0, 0));
  g.add(pipe([[0, 1.14, 0], [0, 0.80, 0]], 0.010, RM.iron, 5));
  g.add(lathe([[0.001, 0.42], [0.13, 0.44], [0.21, 0.55], [0.20, 0.70], [0.23, 0.74], [0.20, 0.75]], 16, RM.bronze));
  return g;
}

export function mkRam() {
  const g = grp();
  g.add(place(cyl(0.18, 0.20, 4.4, 18, MB.woodDark), 0, 0.76, 0, 0, 0, Math.PI / 2));
  for (const x of [-1.9, -1.0, 0, 1.0, 1.9]) g.add(place(torus(0.195, 0.018, RM.iron, 6, 18), x, 0.76, 0, 0, Math.PI / 2, 0));
  // sculpted bronze ram head with curled horns
  g.add(place(cone(0.25, 0.66, 14, RM.bronze), 2.44, 0.76, 0, 0, 0, -Math.PI / 2));
  for (const s of [-1, 1]) g.add(pipe([[2.30, 0.76, s * 0.16], [2.16, 0.92, s * 0.30], [2.02, 0.78, s * 0.34], [2.10, 0.66, s * 0.24]], 0.035, RM.bronze, 6));
  g.add(place(sph(0.045, 8, 6, RM.iron), 2.42, 0.88, 0.12));
  // carriage with spoked wheels
  for (const sx of [-1.35, 1.35]) {
    g.add(place(box(0.14, 0.14, 1.10, MB.woodDark, 0.01), sx, 0.48, 0));
    for (const sz of [-0.50, 0.50]) {
      g.add(place(torus(0.30, 0.045, MB.woodDark, 6, 16), sx, 0.30, sz, 0, Math.PI / 2, 0));
      g.add(place(torus(0.31, 0.012, RM.iron, 5, 16), sx, 0.30, sz, 0, Math.PI / 2, 0));
      g.add(place(cyl(0.065, 0.065, 0.11, 10, RM.iron), sx, 0.30, sz, 0, 0, Math.PI / 2));
      for (let k = 0; k < 6; k++) {
        const a = k / 6 * Math.PI * 2;
        g.add(place(box(0.05, 0.56, 0.035, MB.wood), sx, 0.30 + Math.cos(a) * 0.14, sz + Math.sin(a) * 0.14, a, 0, 0));
      }
    }
  }
  // sloped plank shelter roof, rope slings, iron roof brackets
  for (const sz of [-1, 1]) {
    for (let k = 0; k < 4; k++)
      g.add(place(box(3.7, 0.30, 0.055, k % 2 ? MB.wood : MB.woodDark, 0.006), 0, 1.10 + k * 0.24, sz * (0.58 - k * 0.13), sz * 0.30, 0, 0));
  }
  g.add(place(box(3.75, 0.08, 0.70, MB.woodDark, 0.01), 0, 2.02, 0));
  for (const x of [-1.0, 1.0]) g.add(pipe([[x, 1.98, 0], [x, 0.94, 0]], 0.018, MB.rope, 5));
  return g;
}

// Painted curved Roman scutum with bronze edging, boss & rivets
function shieldTexture(col = '#8f2824', emblem = 'X') {
  const [c, g] = cv(512, 512), r = rng(emblem.charCodeAt(0) * 7);
  g.fillStyle = col; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 500; i++) {
    g.fillStyle = r() > 0.5 ? 'rgba(255,230,190,0.05)' : 'rgba(24,12,8,0.07)';
    g.fillRect(r() * 512, r() * 512, 2 + r() * 18, 1 + r() * 3);
  }
  g.strokeStyle = '#d8b45f'; g.lineWidth = 16; g.strokeRect(26, 26, 460, 460);
  g.strokeStyle = 'rgba(240,215,154,0.65)'; g.lineWidth = 5; g.strokeRect(48, 48, 416, 416);
  // wings / lightning motif
  g.fillStyle = '#e6c87a';
  for (const s of [-1, 1]) {
    g.beginPath(); g.moveTo(256, 256); g.lineTo(256 + s * 150, 150); g.lineTo(256 + s * 120, 230);
    g.lineTo(256 + s * 185, 250); g.lineTo(256 + s * 120, 280); g.lineTo(256 + s * 150, 360);
    g.closePath(); g.fill();
  }
  g.beginPath(); g.arc(256, 256, 48, 0, 7); g.fill();
  g.fillStyle = col; g.font = '900 58px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(emblem, 256, 260);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
export function mkShield(emblem = 'X') {
  const g = grp();
  const mat = new THREE.MeshStandardMaterial({ map: shieldTexture('#8f2824', emblem), roughness: 0.72, metalness: 0.08 });
  const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.37, 0.05, 28, 1, false, -0.72, 1.44), mat);
  sh.rotation.x = Math.PI / 2; sh.castShadow = true; sh.receiveShadow = true;
  g.add(sh);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.365, 0.022, 8, 28, 1.44), RM.bronze);
  rim.rotation.x = Math.PI / 2; rim.rotation.z = -0.72 + Math.PI / 2;
  g.add(place(rim, 0, 0, 0.025));
  g.add(place(sph(0.085, 12, 8, RM.bronze), 0, 0, 0.055));
  g.add(place(torus(0.075, 0.012, RM.bronze, 6, 14), 0, 0, 0.065));
  const rivets = [];
  for (let i = 0; i < 10; i++) {
    const a = -0.65 + i / 9 * 1.30;
    rivets.push([[Math.cos(a) * 0.33, Math.sin(a) * 0.33, 0.045], [0, 0, 0], [0.016, 0.016, 0.016]]);
  }
  g.add(instanced(ICO, RM.bronze, rivets));
  return g;
}

export function mkSpear(h = 2.2) {
  const g = grp();
  g.add(place(cyl(0.017, 0.022, h, 10, MB.woodDark), 0, h / 2, 0));
  for (let i = 0; i < 6; i++) g.add(place(torus(0.022, 0.004, MB.leather, 5, 10), 0, h * 0.56 + i * 0.032, 0, Math.PI / 2, 0, 0));
  g.add(place(cyl(0.028, 0.018, 0.14, 8, RM.iron), 0, h + 0.02, 0));
  const blade = cone(0.055, 0.30, 8, RM.iron);
  blade.scale.z = 0.35;
  g.add(place(blade, 0, h + 0.22, 0));
  g.add(place(cone(0.028, 0.12, 8, RM.iron), 0, -0.05, 0, Math.PI, 0, 0));
  return g;
}

export function mkBanner(letter = 'SPQR', col = RM.bannerRed) {
  const [c, g2] = cv(512, 768), r = rng(letter.charCodeAt(0));
  const bg = col === RM.bannerRed ? '#8f2824' : '#2c4d7a';
  g2.fillStyle = bg; g2.fillRect(0, 0, 512, 768);
  for (let y = 0; y < 768; y += 4) {
    g2.fillStyle = 'rgba(255,240,210,0.04)'; g2.fillRect(0, y, 512, 1.5);
    g2.fillStyle = 'rgba(20,10,6,0.05)'; g2.fillRect(0, y + 2, 512, 1.5);
  }
  for (let i = 0; i < 220; i++) {
    g2.fillStyle = r() > 0.5 ? 'rgba(255,220,180,0.05)' : 'rgba(30,14,8,0.08)';
    g2.fillRect(r() * 512, r() * 768, 2 + r() * 12, 2 + r() * 8);
  }
  g2.strokeStyle = '#d9b45c'; g2.lineWidth = 18; g2.strokeRect(22, 22, 468, 724);
  g2.strokeStyle = 'rgba(240,215,154,0.6)'; g2.lineWidth = 6; g2.strokeRect(46, 46, 420, 676);
  // laurel wreath around legion emblem
  g2.strokeStyle = '#e6c87a'; g2.lineWidth = 10;
  for (const s of [-1, 1]) {
    g2.beginPath(); g2.arc(256, 400, 130, s > 0 ? -1.2 : Math.PI + 0.3, s > 0 ? 1.2 : Math.PI + 2.7, s < 0); g2.stroke();
  }
  g2.fillStyle = '#f0d79a'; g2.font = '900 92px Georgia, serif'; g2.textAlign = 'center'; g2.textBaseline = 'middle';
  g2.fillText(letter, 256, 240);
  g2.fillStyle = '#d9b45c'; g2.beginPath(); g2.arc(256, 400, 68, 0, 7); g2.fill();
  g2.fillStyle = bg; g2.font = '900 76px Georgia, serif'; g2.fillText('X', 256, 406);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;

  const g = grp();
  g.add(place(box(0.16, 0.10, 0.16, RM.stoneStep, 0.01), 0, 0.05, 0));
  g.add(place(cyl(0.027, 0.034, 3.15, 12, MB.woodDark), 0, 1.58, 0));
  g.add(place(sph(0.075, 12, 8, RM.bronze), 0, 3.18, 0));
  g.add(place(torus(0.045, 0.008, RM.bronze, 5, 12), 0, 3.09, 0, Math.PI / 2, 0, 0));
  g.add(place(cyl(0.018, 0.018, 0.82, 8, MB.woodDark), 0, 2.98, 0, 0, 0, Math.PI / 2));
  for (const sx of [-0.36, 0.36]) g.add(place(sph(0.036, 8, 6, RM.bronze), sx, 2.98, 0));
  // wavy cloth geometry (natural hanging folds, static so no flicker)
  const cgeo = new THREE.PlaneGeometry(0.74, 1.16, 10, 12);
  const cp = cgeo.attributes.position;
  for (let i = 0; i < cp.count; i++) {
    const x = cp.getX(i), y = cp.getY(i);
    cp.setZ(i, Math.sin(x * 9 + y * 1.5) * 0.028 + Math.sin(y * 6) * 0.012);
  }
  cgeo.computeVertexNormals();
  const cloth = new THREE.Mesh(cgeo, new THREE.MeshStandardMaterial({ map: t, roughness: 0.88, side: THREE.DoubleSide }));
  cloth.castShadow = true; cloth.receiveShadow = true;
  place(cloth, 0.38, 2.39, 0.01);
  g.add(cloth);
  for (const yy of [2.92, 2.55]) g.add(pipe([[0.03, yy, 0], [0.06, yy - 0.04, 0.02]], 0.007, MB.rope, 5));
  return g;
}

// ---------- architecture for the Roman skyline ----------
function mkColumn(h = 2.2, r = 0.13, m = RM.marble) {
  const g = grp();
  g.add(place(box(r * 3, 0.10, r * 3, m, 0.015), 0, 0.05, 0));
  g.add(place(cyl(r * 0.88, r, h - 0.28, 14, m), 0, 0.10 + (h - 0.28) / 2, 0));
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2;
    g.add(place(box(0.018, h - 0.34, 0.018, m), Math.cos(a) * r * 0.94, 0.10 + (h - 0.28) / 2, Math.sin(a) * r * 0.94));
  }
  g.add(place(box(r * 2.9, 0.10, r * 2.9, m, 0.012), 0, h - 0.16, 0));
  g.add(place(box(r * 3.3, 0.08, r * 3.3, RM.stoneStep, 0.012), 0, h - 0.04, 0));
  return g;
}
function mkCypress(h = 3.2) {
  const g = grp();
  g.add(place(cyl(0.08, 0.11, h * 0.24, 8, MB.woodDark), 0, h * 0.12, 0));
  for (let i = 0; i < 4; i++) {
    const c = cone(0.48 - i * 0.09, h * (0.42 - i * 0.04), 10,
      new THREE.MeshStandardMaterial({ color: i % 2 ? '#344a32' : '#2b402a', roughness: 0.96 }));
    place(c, 0, h * (0.32 + i * 0.16), 0);
    g.add(c);
  }
  return g;
}
function mkInsula(w, h, d, r) {
  const g = grp();
  g.add(place(box(w, h, d, r() > 0.5 ? RM.stone : RM.stoneDark, 0.02), 0, h / 2, 0));
  // ground-floor arcaded portico with columns & arches
  const bays = Math.max(2, Math.round(w / 1.4));
  for (let i = 0; i <= bays; i++) {
    const x = -w / 2 + i * (w / bays);
    g.add(place(mkColumn(1.45, 0.11), x, 0, d / 2 + 0.14));
    if (i < bays) {
      const arch = place(torus(w / bays * 0.44, 0.09, RM.stoneStep, 5, 14, Math.PI), x + w / bays / 2, 1.45, d / 2 + 0.14);
      g.add(arch);
      g.add(place(box(w / bays - 0.36, 1.15, 0.06, MB.darkVoid), x + w / bays / 2, 0.60, d / 2 + 0.02));
    }
  }
  for (const yy of [1.60, h * 0.68, h - 0.12]) g.add(place(box(w + 0.24, 0.12, d + 0.24, RM.marble, 0.01), 0, yy, 0));
  // recessed upper windows with timber shutters & sills
  const floors = Math.max(1, Math.floor((h - 2.0) / 1.35));
  for (let fl = 0; fl < floors; fl++) for (let i = 0; i < bays; i++) {
    const x = -w / 2 + (i + 0.5) * (w / bays), y = 2.25 + fl * 1.35;
    if (y > h - 0.45) continue;
    g.add(place(box(0.46, 0.66, 0.08, MB.darkVoid), x, y, d / 2 + 0.02));
    g.add(place(box(0.10, 0.62, 0.04, MB.woodDark), x - 0.27, y, d / 2 + 0.05));
    g.add(place(box(0.10, 0.62, 0.04, MB.woodDark), x + 0.27, y, d / 2 + 0.05));
    g.add(place(box(0.56, 0.08, 0.16, RM.stoneStep), x, y - 0.37, d / 2 + 0.07));
  }
  // pitched terracotta roof with ridge & eaves
  const roof = place(cone(Math.max(w, d) * 0.76, 1.0, 4, RM.roof), 0, h + 0.50, 0, 0, Math.PI / 4, 0);
  roof.scale.z = d / w;
  g.add(roof);
  g.add(place(box(w + 0.3, 0.10, 0.20, RM.terraDark), 0, h + 0.06, d / 2 + 0.10));
  return g;
}

export function mkDistantRome(seed = 9) {
  const g = grp(), r = rng(seed);
  // terraced hills (solid, crisp)
  for (let i = 0; i < 6; i++) {
    const hill = new THREE.Mesh(new THREE.SphereGeometry(7 + r() * 4, 16, 10), RM.ground);
    hill.scale.set(1.55, 0.34 + r() * 0.10, 0.7);
    place(hill, -28 + i * 11, -1.6, -34 - r() * 6);
    g.add(hill);
    g.add(place(box(9 + r() * 4, 0.9, 0.6, RM.stoneDark), -28 + i * 11, -0.6, -30 - r() * 3));
  }
  // insulae and domus along the ridge
  for (let i = 0; i < 9; i++) {
    const x = -22 + i * 5.2 + (r() - 0.5) * 1.2, hh = 2.6 + r() * 2.6, z = -18 - r() * 4;
    g.add(place(mkInsula(3.4 + r() * 1.8, hh, 2.6, r), x, 0, z, 0, (r() - 0.5) * 0.12, 0));
  }
  // temple with portico and triangular pediment on the acropolis
  const temple = grp();
  temple.add(place(box(5.4, 0.65, 3.8, RM.stoneStep), 0, 0.325, 0));
  temple.add(place(box(4.6, 2.9, 2.9, RM.marble), 0, 2.10, -0.35));
  for (let i = 0; i < 6; i++) temple.add(place(mkColumn(2.6, 0.16), -2.0 + i * 0.80, 0.65, 1.45));
  temple.add(place(box(5.0, 0.22, 3.6, RM.marble, 0.015), 0, 3.35, 0.10));
  const ped = new THREE.Shape();
  ped.moveTo(-2.5, 0); ped.lineTo(2.5, 0); ped.lineTo(0, 1.15); ped.closePath();
  const pedGeo = new THREE.ExtrudeGeometry(ped, { depth: 3.2, bevelEnabled: false });
  pedGeo.translate(0, 0, -1.6);
  const pedMesh = new THREE.Mesh(pedGeo, RM.marble); pedMesh.castShadow = true;
  temple.add(place(pedMesh, 0, 3.47, 0.10));
  g.add(place(temple, 1.5, 0.4, -24.5));
  // aqueduct arcade across the far valley
  for (let i = 0; i < 8; i++) {
    const x = -24 + i * 4.0;
    g.add(place(box(0.6, 5.0, 0.6, RM.stoneStep), x, 2.5, -31));
    if (i < 7) g.add(place(torus(1.75, 0.28, RM.stone, 5, 14, Math.PI), x + 2.0, 3.0, -31));
  }
  g.add(place(box(32, 0.5, 0.9, RM.stoneStep), -4, 5.25, -31));
  // cypress groves
  for (let i = 0; i < 12; i++) g.add(place(mkCypress(2.8 + r() * 2.0), -24 + r() * 48, -0.2, -16 - r() * 9));
  return g;
}
