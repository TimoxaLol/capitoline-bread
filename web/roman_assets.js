// Detailed procedural 3D assets for «Хлеб Капитолия» (2D doodle cast, Blender-grade 3D world).
import * as THREE from './lib/three.module.js';
import { rng } from './roman_base.js';
import { RM } from './roman_materials.js';
import { MB, grp, place, box, cyl, sph, torus, pipe, cone } from './roman_helpers.js';

const v = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------- ground / terrain ----------
export function mkGround(w = 40, d = 40, seed = 7) {
  const g = new THREE.Group();
  const geo = new THREE.PlaneGeometry(w, d, 48, 48);
  geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position, r = rng(seed);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    const h = Math.sin(x * 0.31) * Math.cos(z * 0.27) * 0.035 + (r() - 0.5) * 0.02;
    p.setY(i, h);
  }
  geo.computeVertexNormals();
  const floor = new THREE.Mesh(geo, RM.ground);
  floor.receiveShadow = true;
  g.add(floor);
  // scattered stones and dry grass tufts (instanced, cheap)
  const stones = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.06, 0), RM.stoneDark, 90);
  const tufts = new THREE.InstancedMesh(new THREE.ConeGeometry(0.05, 0.22, 5), MB.grass, 130);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
  for (let i = 0; i < 90; i++) {
    sc.set(0.5 + r() * 1.6, 0.35 + r() * 0.7, 0.5 + r() * 1.6);
    q.setFromAxisAngle(v(0, 1, 0), r() * 7);
    m4.compose(v((r() - 0.5) * w * 0.85, 0.02, (r() - 0.5) * d * 0.85), q, sc);
    stones.setMatrixAt(i, m4);
  }
  for (let i = 0; i < 130; i++) {
    sc.set(0.6 + r() * 0.9, 0.5 + r() * 1.2, 0.6 + r() * 0.9);
    q.setFromAxisAngle(v(0, 1, 0), r() * 7);
    m4.compose(v((r() - 0.5) * w * 0.9, 0.10, (r() - 0.5) * d * 0.9), q, sc);
    tufts.setMatrixAt(i, m4);
  }
  stones.receiveShadow = true; tufts.receiveShadow = true;
  g.add(stones, tufts);
  return g;
}

// ---------- ashlar stone wall with crenellations, gate, torches ----------
export function mkFortWall(len = 14, h = 4.2, thick = 1.0, seed = 11, gate = false) {
  const g = grp(), r = rng(seed);
  const rows = 7, bh = h / rows, bw = 1.25;
  const n = Math.ceil(len / bw);
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < n; col++) {
      const x = -len / 2 + col * bw + bw / 2 + (row % 2 ? bw * 0.5 : 0);
      if (x > len / 2 - 0.1) continue;
      // leave arched gate opening in central 2.2m of lower 4 rows
      if (gate && Math.abs(x) < 1.15 && row < 4) continue;
      const blk = box(bw - 0.025, bh - 0.02, thick + (r() - 0.5) * 0.05,
        r() > 0.5 ? RM.stone : RM.stoneDark, 0.014);
      place(blk, x, bh * (row + 0.5), 0);
      g.add(blk);
    }
  }
  // parapet walkway + merlons
  g.add(place(box(len, 0.16, thick + 0.34, RM.stoneStep, 0.02), 0, h + 0.08, 0.06));
  for (let x = -len / 2 + 0.6; x < len / 2 - 0.3; x += 1.35) {
    g.add(place(box(0.86, 0.72, thick + 0.16, RM.stone, 0.02), x, h + 0.52, 0.02));
    g.add(place(box(0.96, 0.10, thick + 0.22, RM.stoneStep, 0.01), x, h + 0.92, 0.02));
  }
  // buttresses
  for (const x of [-len / 2 + 0.45, -len * 0.22, len * 0.22, len / 2 - 0.45]) {
    g.add(place(box(0.62, h * 0.92, 0.60, RM.stoneDark, 0.02), x, h * 0.46, -thick / 2 - 0.24));
  }
  // cornice moldings
  g.add(place(box(len + 0.1, 0.10, thick + 0.18, RM.marble, 0.015), 0, h - 0.06, 0));
  if (gate) {
    // stone arch voussoirs
    for (let i = 0; i <= 10; i++) {
      const a = Math.PI * (i / 10);
      const st = box(0.36, 0.42, thick + 0.16, RM.stoneStep, 0.02);
      place(st, Math.cos(a) * 1.25, bh * 4 + Math.sin(a) * 1.12, 0, 0, 0, a - Math.PI / 2);
      g.add(st);
    }
    // heavy timber double doors with iron straps and bronze studs
    for (const s of [-1, 1]) {
      const door = grp();
      door.add(box(1.06, 2.55, 0.16, MB.woodDark, 0.02));
      for (const yy of [-0.85, 0, 0.85]) door.add(place(box(1.04, 0.11, 0.19, RM.iron), 0, yy, 0));
      for (const xx of [-0.36, 0, 0.36]) for (const yy of [-1.0, -0.35, 0.35, 1.0])
        door.add(place(sph(0.035, 8, 6, RM.bronze), xx, yy, 0.10));
      place(door, s * 0.54, 1.28, -0.06);
      g.add(door);
    }
    g.add(place(box(4.6, 0.12, thick + 0.3, RM.marble), 0, bh * 4 + 1.34, 0));
  }
  // iron wall torches on front face (y ~2.5), never pointing at camera
  for (const x of [-len * 0.35, 0, len * 0.35]) {
    if (gate && Math.abs(x) < 1.5) continue;
    g.add(place(mkTorch(), x, 2.55, thick / 2 + 0.18, -0.28, 0, 0));
  }
  return g;
}

export function mkTorch() {
  const g = grp();
  g.add(place(cyl(0.025, 0.035, 0.55, 10, MB.woodDark), 0, -0.25, 0));
  g.add(place(cyl(0.095, 0.045, 0.16, 12, RM.iron), 0, 0.06, 0));
  g.add(place(cone(0.085, 0.28, 10, RM.flame), 0, 0.26, 0));
  g.add(place(cone(0.045, 0.16, 8, RM.flameCore), 0, 0.23, 0));
  return g;
}

export function mkTower(r = 1.35, h = 6.0) {
  const g = grp();
  g.add(place(cyl(r, r * 1.08, h, 14, RM.stone), 0, h / 2, 0));
  g.add(place(cyl(r * 1.14, r * 1.14, 0.18, 14, RM.stoneStep), 0, h + 0.09, 0));
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    g.add(place(box(0.48, 0.62, 0.32, RM.stone, 0.02),
      Math.cos(a) * (r * 0.92), h + 0.48, Math.sin(a) * (r * 0.92), 0, -a, 0));
  }
  // arrow slits
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    g.add(place(box(0.14, 0.85, 0.12, RM.iron), Math.cos(a) * (r + 0.01), h * 0.62, Math.sin(a) * (r + 0.01), 0, -a, 0));
  }
  g.add(place(mkTorch(), 0, h * 0.72, r + 0.15, -0.2, 0, 0));
  return g;
}

// ---------- bread, amphora, table, storage ----------
export function mkLoaf(s = 1) {
  const g = grp();
  const geo = new THREE.SphereGeometry(0.21 * s, 22, 14);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    x *= 1.55; z *= 0.92; y *= 0.68;
    if (y < -0.08 * s) y = -0.08 * s + (y + 0.08 * s) * 0.35; // flat baked bottom
    // three carved scoring slashes on the top crust
    if (y > 0.05 * s) {
      for (const sx of [-0.12, 0, 0.12]) {
        const d = Math.abs((x - sx * s) + z * 0.35);
        if (d < 0.022 * s) y -= 0.018 * s * (1 - d / (0.022 * s));
      }
    }
    p.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  const loaf = new THREE.Mesh(geo, RM.bread);
  loaf.castShadow = true; loaf.receiveShadow = true;
  g.add(loaf);
  return g;
}

export function mkAmphora(s = 1, withWine = false) {
  const pts = [
    [0.001, 0], [0.10, 0.01], [0.15, 0.07], [0.20, 0.22], [0.21, 0.36],
    [0.17, 0.50], [0.09, 0.61], [0.075, 0.72], [0.105, 0.77], [0.095, 0.80],
  ].map(([r, y]) => new THREE.Vector2(r * s, y * s));
  const g = grp();
  const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 20), RM.terra);
  body.castShadow = true; body.receiveShadow = true;
  g.add(body);
  for (const side of [-1, 1]) {
    const h = pipe([[side * 0.09 * s, 0.70 * s, 0], [side * 0.22 * s, 0.66 * s, 0],
      [side * 0.23 * s, 0.48 * s, 0], [side * 0.17 * s, 0.42 * s, 0]], 0.018 * s, RM.terra, 7);
    g.add(h);
  }
  g.add(place(torus(0.10 * s, 0.014 * s, RM.terraDark, 8, 18), 0, 0.78 * s, 0, Math.PI / 2, 0, 0));
  if (withWine) g.add(place(cyl(0.06 * s, 0.06 * s, 0.02 * s, 12, MB.red), 0, 0.78 * s, 0));
  return g;
}

export function mkTable(w = 1.8, d = 0.85, h = 0.78) {
  const g = grp();
  g.add(place(box(w, 0.08, d, MB.wood, 0.015), 0, h - 0.04, 0));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const leg = place(cyl(0.045, 0.055, h - 0.08, 8, MB.woodDark), sx * (w / 2 - 0.13), (h - 0.08) / 2, sz * (d / 2 - 0.12));
    g.add(leg);
  }
  g.add(place(box(w - 0.22, 0.09, 0.06, MB.woodDark), 0, h - 0.22, 0));
  return g;
}

export function mkShelf(w = 2.4, h = 2.2, d = 0.48) {
  const g = grp();
  for (const sx of [-1, 1]) for (const sz of [-1, 1])
    g.add(place(box(0.09, h, 0.09, MB.woodDark), sx * (w / 2 - 0.05), h / 2, sz * (d / 2 - 0.05)));
  for (const y of [0.22, 0.86, 1.50, 2.10]) g.add(place(box(w, 0.07, d, MB.wood, 0.01), 0, y, 0));
  g.add(place(box(w, h, 0.04, MB.woodDark), 0, h / 2, -d / 2 + 0.02));
  return g;
}

export function mkGranaryRoom(w = 7.6, d = 6.4, h = 3.5) {
  const g = grp();
  // continuous solid shell — camera can never see through floor or walls
  g.add(place(box(w + 0.4, 0.24, d + 0.4, RM.stoneStep), 0, -0.12, 0));
  g.add(place(box(w + 0.4, 0.18, d + 0.4, MB.woodDark), 0, h + 0.09, 0));
  g.add(place(box(0.32, h, d + 0.4, RM.stoneDark), -w / 2 - 0.16, h / 2, 0));
  g.add(place(box(0.32, h, d + 0.4, RM.stoneDark),  w / 2 + 0.16, h / 2, 0));
  g.add(place(box(w + 0.4, h, 0.32, RM.stone), 0, h / 2, -d / 2 - 0.16));
  g.add(place(box(w + 0.4, h, 0.32, RM.stoneDark), 0, h / 2, d / 2 + 0.16));
  // ceiling oak beams
  for (let x = -w / 2 + 0.7; x < w / 2; x += 1.4)
    g.add(place(box(0.16, 0.22, d, MB.woodDark), x, h - 0.11, 0));
  // pilasters and wall torch sconces
  for (const x of [-w / 2 + 0.55, 0, w / 2 - 0.55])
    g.add(place(box(0.30, h, 0.22, RM.stoneStep), x, h / 2, -d / 2 + 0.10));
  g.add(place(mkTorch(), -1.9, 2.2, -d / 2 + 0.32, -0.15, 0, 0));
  g.add(place(mkTorch(),  1.9, 2.2, -d / 2 + 0.32, -0.15, 0, 0));
  return g;
}

// ---------- Gaul camp ----------
export function mkTent(col = '#c9b494', w = 2.6, h = 2.0, d = 2.4) {
  const g = grp();
  const mat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.94, side: THREE.DoubleSide });
  const roof = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 4), mat);
  roof.scale.set(w * 0.78, h, d * 0.78);
  roof.rotation.y = Math.PI / 4;
  roof.position.y = h * 0.5;
  roof.castShadow = true; roof.receiveShadow = true;
  g.add(roof);
  g.add(place(cyl(0.05, 0.06, h + 0.35, 8, MB.woodDark), 0, (h + 0.35) / 2, 0));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    g.add(place(cyl(0.03, 0.03, 0.35, 6, MB.woodDark), sx * w * 0.55, 0.17, sz * d * 0.55));
    g.add(pipe([[sx * w * 0.24, h * 0.9, sz * d * 0.24], [sx * w * 0.55, 0.30, sz * d * 0.55]], 0.008, RM.canvas, 5));
  }
  return g;
}

export function mkCampFire() {
  const g = grp();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    g.add(place(sph(0.12, 8, 6, RM.stoneDark), Math.cos(a) * 0.50, 0.09, Math.sin(a) * 0.50));
  }
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI;
    g.add(place(cyl(0.06, 0.07, 0.85, 7, MB.woodDark), 0, 0.11, 0, 0.3 * Math.cos(a), a, Math.PI / 2 - 0.25));
  }
  g.add(place(cone(0.24, 0.65, 9, RM.flame), 0, 0.38, 0));
  g.add(place(cone(0.13, 0.36, 8, RM.flameCore), 0, 0.30, 0));
  return g;
}

export function mkRam() {
  const g = grp();
  g.add(place(cyl(0.18, 0.18, 4.4, 14, MB.woodDark), 0, 0.72, 0, 0, 0, Math.PI / 2));
  g.add(place(cone(0.24, 0.62, 12, RM.bronze), 2.42, 0.72, 0, 0, 0, -Math.PI / 2));
  for (const sx of [-1.3, 1.3]) for (const sz of [-0.45, 0.45]) {
    g.add(place(cyl(0.30, 0.30, 0.12, 12, MB.woodDark), sx, 0.30, sz, 0, 0, Math.PI / 2));
    g.add(place(box(0.10, 0.55, 0.10, MB.woodDark), sx, 0.55, sz));
  }
  // sloped plank roof over the ram
  for (const sz of [-1, 1]) {
    g.add(place(box(3.6, 1.15, 0.08, MB.wood), 0, 1.28, sz * 0.56, sz * 0.22, 0, 0));
  }
  g.add(place(box(3.6, 0.08, 1.28, MB.woodDark), 0, 1.86, 0));
  return g;
}

export function mkShield() {
  const g = grp();
  const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.045, 20), RM.bannerRed);
  sh.rotation.x = Math.PI / 2; sh.castShadow = true; sh.receiveShadow = true;
  g.add(sh);
  g.add(place(sph(0.075, 10, 8, RM.bronze), 0, 0, 0.035));
  g.add(place(torus(0.33, 0.022, RM.bronze, 8, 20), 0, 0, 0.025));
  return g;
}

export function mkSpear(h = 2.2) {
  const g = grp();
  g.add(place(cyl(0.018, 0.022, h, 8, MB.woodDark), 0, h / 2, 0));
  g.add(place(cone(0.045, 0.24, 8, RM.iron), 0, h + 0.12, 0));
  return g;
}

export function mkBanner(letter = 'SPQR', col = RM.bannerRed) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 384;
  const g2 = c.getContext('2d');
  g2.fillStyle = col === RM.bannerRed ? '#8f2824' : '#2c4d7a'; g2.fillRect(0, 0, 256, 384);
  g2.strokeStyle = '#d9b45c'; g2.lineWidth = 10; g2.strokeRect(12, 12, 232, 360);
  g2.fillStyle = '#f0d79a'; g2.font = '900 62px Georgia, serif'; g2.textAlign = 'center';
  g2.fillText(letter, 128, 160);
  g2.fillStyle = '#d9b45c'; g2.beginPath(); g2.arc(128, 260, 38, 0, 7); g2.fill();
  g2.fillStyle = '#8f2824'; g2.font = '900 34px Georgia, serif'; g2.fillText('X', 128, 272);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const g = grp();
  g.add(place(cyl(0.025, 0.03, 3.1, 8, MB.woodDark), 0, 1.55, 0));
  g.add(place(sph(0.06, 8, 6, RM.bronze), 0, 3.12, 0));
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 1.15), new THREE.MeshStandardMaterial({ map: t, roughness: 0.9, side: THREE.DoubleSide }));
  cloth.castShadow = true;
  place(cloth, 0.38, 2.40, 0, 0, 0, 0);
  g.add(cloth);
  g.add(place(cyl(0.018, 0.018, 0.78, 6, MB.woodDark), 0, 2.95, 0, 0, 0, Math.PI / 2));
  return g;
}

// Distant Roman skyline & hills for depth (solid, crisp, no haze)
export function mkDistantRome(seed = 9) {
  const g = grp(), r = rng(seed);
  for (let i = 0; i < 9; i++) {
    const x = -22 + i * 5.2 + (r() - 0.5) * 1.5;
    const hh = 1.2 + r() * 2.2;
    const b = box(3.2 + r() * 2.0, hh, 2.2, i % 2 ? RM.stoneDark : RM.terraDark, 0.03);
    place(b, x, hh / 2, -18 - r() * 5);
    g.add(b);
    const roof = cone(2.1, 0.9, 4, RM.terra);
    place(roof, x, hh + 0.45, -18 - r() * 5, 0, Math.PI / 4, 0);
    g.add(roof);
  }
  // hill silhouette
  for (let i = 0; i < 5; i++) {
    const hill = new THREE.Mesh(new THREE.SphereGeometry(7 + r() * 4, 12, 8), RM.ground);
    hill.scale.set(1.5, 0.34, 0.7);
    place(hill, -25 + i * 12, -1.4, -32 - r() * 6);
    g.add(hill);
  }
  return g;
}
