// Blender-grade procedural 3D assets for «Алькатрас · 1962».
// Lofted hulls, beveled cabinetry, tubular railings, stratified rock, physically
// oriented volumetric beam cones (apex at the lens, widening along +Z).
import * as THREE from './lib/three.module.js';
import { M, rng } from './materials.js';

export const grp = (...ch) => { const g = new THREE.Group(); ch.forEach(c => c && g.add(c)); return g; };
export const place = (o, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
  o.position.set(x, y, z); o.rotation.set(rx, ry, rz); return o;
};
export const box = (w, h, d, m = M.concrete, bevel = 0) => {
  if (bevel > 0) {
    const s = new THREE.Shape(), r = Math.min(bevel, w * 0.4, h * 0.4), hw = w / 2, hh = h / 2;
    s.moveTo(-hw + r, -hh); s.lineTo(hw - r, -hh); s.quadraticCurveTo(hw, -hh, hw, -hh + r);
    s.lineTo(hw, hh - r); s.quadraticCurveTo(hw, hh, hw - r, hh);
    s.lineTo(-hw + r, hh); s.quadraticCurveTo(-hw, hh, -hw, hh - r);
    s.lineTo(-hw, -hh + r); s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
    const dIn = Math.max(0.002, d - 2 * bevel);
    const g = new THREE.ExtrudeGeometry(s, { depth: dIn, bevelEnabled: true, bevelThickness: bevel,
      bevelSize: bevel * 0.55, bevelSegments: 3, curveSegments: 6 });
    g.translate(0, 0, -dIn / 2); g.computeVertexNormals();
    const o = new THREE.Mesh(g, m); o.castShadow = true; o.receiveShadow = true; return o;
  }
  const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  o.castShadow = true; o.receiveShadow = true; return o;
};
export const cyl = (rt, rb, h, s = 24, m = M.metal, open = false) => {
  const o = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, s, 1, open), m);
  o.castShadow = true; o.receiveShadow = true; return o;
};
export const sph = (r, w = 24, h = 16, m = M.soap) => {
  const o = new THREE.Mesh(new THREE.SphereGeometry(r, w, h), m);
  o.castShadow = true; o.receiveShadow = true; return o;
};
export const torus = (r, tube, m = M.metal, radial = 12, tubular = 36) => {
  const o = new THREE.Mesh(new THREE.TorusGeometry(r, tube, radial, tubular), m);
  o.castShadow = true; o.receiveShadow = true; return o;
};
export const pipe = (pts, r = 0.02, m = M.metalDark, seg = 10) => {
  const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)));
  const o = new THREE.Mesh(new THREE.TubeGeometry(curve, Math.max(12, pts.length * 6), r, seg, false), m);
  o.castShadow = true; o.receiveShadow = true; return o;
};
export const cone = (r, h, s = 24, m = M.metal, open = false) => {
  const o = new THREE.Mesh(new THREE.ConeGeometry(r, h, s, 1, open), m);
  o.castShadow = true; o.receiveShadow = true; return o;
};
export const sphereLamp = (r, m) => { const o = sph(r, 10, 8, m); o.castShadow = false; return o; };

// Cone of light with apex at z=0 widening along +Z. Always call with its origin at the lamp lens.
export function beamCone(length, endRadius, m = M.beam, startRadius = 0.045) {
  const g = new THREE.CylinderGeometry(endRadius, startRadius, length, 18, 1, true);
  g.rotateX(Math.PI / 2);   // cylinder +Y -> +Z; top (endRadius) -> +Z
  g.translate(0, 0, length / 2);
  const o = new THREE.Mesh(g, m);
  o.castShadow = false; o.receiveShadow = false; o.renderOrder = 6;
  return o;
}
export function addSpot(g, origin, target, color = '#ffe6ad', intensity = 4, angle = 0.36, range = 8) {
  const s = new THREE.SpotLight(color, intensity, range, angle, 0.55, 1.4);
  s.position.set(...origin);
  s.target.position.set(...target);
  s.castShadow = false;
  g.add(s, s.target);
  return s;
}

// Loft a smooth closed hull / fuselage from cross-section stations along X.
// stations: [{x, halfWidth, bottom, top}] ; builds a watertight shell + deck cap.
export function loft(stations, material, capTop = false, capBottom = true) {
  const N = 10; // points around each cross-section (semicircle bottom + sheer top)
  const verts = [], uvs = [], idx = [];
  for (let s = 0; s < stations.length; s++) {
    const st = stations[s], mid = (st.bottom + st.top) / 2, hh = (st.top - st.bottom) / 2;
    for (let i = 0; i <= N; i++) {
      const a = -Math.PI + (i / N) * Math.PI; // bottom semicircle: left -> right
      const y = mid + Math.sin(a) * hh;
      const z = Math.cos(a) * st.halfWidth;
      verts.push(st.x, y, z); uvs.push(s / (stations.length - 1), i / N);
    }
    // upper sheer rim from right to left at deck level
    for (let i = 0; i <= N; i++) {
      const t = i / N, z = st.halfWidth * (1 - 2 * t);
      const y = st.top + Math.sin(t * Math.PI) * 0.015;
      verts.push(st.x, y, z); uvs.push(s / (stations.length - 1), 1 + i / N);
    }
  }
  const row = 2 * (N + 1);
  for (let s = 0; s < stations.length - 1; s++) for (let i = 0; i < row - 1; i++) {
    const a = s * row + i, b = (s + 1) * row + i;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  if (capBottom) {
    // close deck top (y = top) with quads across the width
    for (let s = 0; s < stations.length - 1; s++) {
      const a = s * row + (N + 1), b = (s + 1) * row + (N + 1);
      idx.push(a, a + N, b, b, a + N, b + N);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx); geo.computeVertexNormals();
  const o = new THREE.Mesh(geo, material);
  o.castShadow = true; o.receiveShadow = true;
  return o;
}

// ---------- exterior hero assets ----------

// Stratified coastal cliff: layered rock shelves, granite outcrops, wet base, grassy crest.
export function mkCliff(seed = 3, radius = 3.0, height = 2.6) {
  const r = rng(seed), g = grp();
  const layers = 10;
  for (let L = 0; L < layers; L++) {
    const rad = radius * (1 - L * 0.075) * (0.88 + r() * 0.20);
    const h = height / layers * (0.88 + r() * 0.34);
    const geo = new THREE.CylinderGeometry(rad * 0.88, rad, h, 32 + (L % 3) * 6, 5);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const n = 0.84 + 0.28 * Math.sin(Math.atan2(z, x) * (3 + L) + seed)
        + 0.12 * Math.sin(Math.atan2(z, x) * (7 + L * 2) - seed) + (r() - 0.5) * 0.10;
      pos.setXYZ(i, x * n, y + (r() - 0.5) * 0.09, z * n);
    }
    geo.computeVertexNormals();
    const m = place(new THREE.Mesh(geo, L <= 1 ? M.rockWet : M.rock),
      0, h * (L + 0.5) * 0.94 - height * 0.04, 0, 0, r() * 6.28, 0);
    m.castShadow = true; m.receiveShadow = true; g.add(m);
    // thin dark sediment seam between strata
    if (L > 0 && L < layers - 1) {
      const seam = place(torus(rad * 0.94, 0.016 + r() * 0.012, M.metalDark, 5, 24),
        0, h * L * 0.94 - height * 0.04, 0, Math.PI / 2, 0, 0);
      seam.scale.set(0.97, 0.94 + r() * 0.08, 1); g.add(seam);
    }
  }
  // vertical fracture ribs & crevice boulders
  for (let i = 0; i < 18; i++) {
    const a = i / 18 * 6.28 + r() * 0.22;
    const d = radius * (0.86 + r() * 0.12), hh = height * (0.28 + r() * 0.45);
    const rib = place(box(0.10 + r() * 0.14, hh, 0.22 + r() * 0.22, i % 3 ? M.rock : M.rockWet, 0.02),
      Math.cos(a) * d, hh * 0.5, Math.sin(a) * d, 0, -a, (r() - 0.5) * 0.22);
    rib.castShadow = true; rib.receiveShadow = true; g.add(rib);
  }
  for (let i = 0; i < 22; i++) {
    const a = r() * 6.28, d = radius * (0.62 + r() * 0.62);
    const b = sph(0.16 + r() * 0.38, 18, 12, i % 3 === 0 ? M.rockWet : M.rock);
    b.scale.set(1.2 + r() * 0.5, 0.50 + r() * 0.35, 1.0 + r() * 0.4);
    place(b, Math.cos(a) * d, 0.10 + r() * 0.12, Math.sin(a) * d, 0, r() * 6.28, 0); g.add(b);
  }
  // barnacle / kelp clusters & scattered talus on lower tide line
  for (let i = 0; i < 24; i++) {
    const a = r() * 6.28, d = radius * (0.90 + r() * 0.14);
    const b = sph(0.035 + r() * 0.055, 10, 8, i % 4 === 0 ? M.grass : M.rockWet);
    b.scale.set(1.3, 0.55, 1.0);
    place(b, Math.cos(a) * d, 0.04 + r() * 0.22, Math.sin(a) * d, 0, r() * 6.28, 0); g.add(b);
  }
  // wet waterline foam collar + grassy crest with tufts
  g.add(place(torus(radius * 0.98, 0.045, M.paper, 8, 48), 0, 0.04, 0, Math.PI / 2, 0, 0));
  const cap = cyl(radius * 0.72, radius * 0.78, 0.16, 32, M.grass);
  place(cap, 0, height * 0.88, 0); g.add(cap);
  for (let i = 0; i < 16; i++) {
    const a = r() * 6.28, d = radius * (0.18 + r() * 0.46);
    g.add(place(cone(0.06 + r() * 0.05, 0.16 + r() * 0.14, 10, M.grass),
      Math.cos(a) * d, height * 0.88 + 0.13, Math.sin(a) * d, 0, r() * 6.28, (r() - 0.5) * 0.3));
  }
  g.userData.isCliff = { r: radius * 0.94, top: height * 0.94 };
  return g;
}

// Alcatraz cellhouse: masonry courses, pilasters, recessed barred windows, cornice, roof hatch.
export function mkCellhouse(w = 11, h = 4.8, d = 3.2) {
  const g = grp();
  g.add(place(box(w, h, d, M.concrete, 0.04), 0, h / 2, -d / 2));
  // stone plinth + cornice + parapet
  g.add(place(box(w + 0.3, 0.55, d + 0.3, M.rock), 0, 0.275, -d / 2));
  g.add(place(box(w + 0.45, 0.32, d + 0.45, M.concreteDark, 0.03), 0, h + 0.08, -d / 2));
  g.add(place(box(w + 0.2, 0.55, 0.30, M.concreteDark), 0, h + 0.45, -0.22));
  // carved cornice dentils & roof parapet coping
  for (let x = -w / 2 + 0.2; x <= w / 2 - 0.2; x += 0.52)
    g.add(place(box(0.20, 0.14, 0.14, M.concrete), x, h - 0.04, 0.20));
  for (let x = -w / 2 + 0.4; x <= w / 2 - 0.4; x += 0.9)
    g.add(place(box(0.36, 0.10, 0.36, M.concreteDark, 0.015), x, h + 0.76, -0.22));
  // vertical pilasters
  for (let x = -w / 2 + 0.25; x <= w / 2 - 0.2; x += 2.2)
    g.add(place(box(0.42, h, 0.28, M.concreteDark, 0.02), x, h / 2, -0.10));
  // recessed window bays with frames, sill, glass & bars
  for (let row = 0; row < 3; row++) for (let col = -2; col <= 2; col++) {
    const x = col * 2.05 + 0.1, y = 1.45 + row * 1.22;
    if (row === 0 && col === 0) continue;
    g.add(place(box(0.90, 0.95, 0.12, M.black), x, y, -0.02));
    g.add(place(box(1.04, 0.10, 0.26, M.concreteDark), x, y - 0.53, 0.02));
    g.add(place(box(1.02, 0.09, 0.24, M.concreteDark), x, y + 0.53, 0.02));
    for (const sx of [-0.47, 0.47]) g.add(place(box(0.08, 1.05, 0.22, M.concreteDark), x + sx, y, 0.02));
    for (let b = -2; b <= 2; b++) g.add(place(cyl(0.018, 0.018, 0.92, 8, M.metalDark), x + b * 0.18, y, 0.06));
    g.add(place(box(0.92, 0.035, 0.045, M.metalDark), x, y, 0.07));
    if ((row + col + 8) % 3 === 0) g.add(place(box(0.36, 0.42, 0.01, M.lampWarm), x, y, -0.06));
  }
  // central arched entrance + heavy iron door
  g.add(place(box(1.55, 2.55, 0.24, M.concreteDark, 0.04), 0, 1.28, 0.0));
  g.add(place(box(1.26, 2.28, 0.12, M.black), 0, 1.14, 0.13));
  for (let i = 0; i < 5; i++) g.add(place(cyl(0.022, 0.022, 2.2, 8, M.metal), -0.48 + i * 0.24, 1.14, 0.20));
  g.add(place(box(1.3, 0.12, 0.16, M.metalDark), 0, 2.35, 0.16));
  // rooftop water tank + ventilation stacks
  g.add(place(cyl(0.65, 0.65, 1.2, 16, M.woodDark), 3.6, h + 1.05, -1.6));
  for (const sx of [-0.45, 0.45]) for (const sz of [-0.45, 0.45])
    g.add(place(box(0.10, 0.6, 0.10, M.metalDark), 3.6 + sx, h + 0.3, -1.6 + sz));
  g.add(place(box(0.8, 0.12, 0.8, M.wood), 3.6, h + 1.7, -1.6));
  for (const x of [-3.2, -1.2, 1.4]) g.add(place(cyl(0.14, 0.16, 0.9, 10, M.metalDark), x, h + 0.65, -1.8));
  // horizontal stone coursing & pilaster capitals
  for (let y = 0.62; y < h; y += 0.42)
    g.add(place(box(w - 0.06, 0.018, 0.04, M.concreteDark, 0, 0), 0, y, 0.01));
  for (let x = -w / 2 + 0.25; x <= w / 2 - 0.2; x += 2.2)
    g.add(place(box(0.54, 0.14, 0.36, M.concreteDark, 0.01), x, h - 0.10, -0.09));
  // window mullions, lintels, rusted sill drips & interior light spill
  for (let row = 0; row < 3; row++) for (let col = -2; col <= 2; col++) {
    const x = col * 2.05 + 0.1, y = 1.45 + row * 1.22;
    if (row === 0 && col === 0) continue;
    g.add(place(box(0.035, 0.92, 0.06, M.metalDark), x, y, 0.04));
    g.add(place(box(0.96, 0.032, 0.06, M.metalDark), x, y, 0.04));
    g.add(place(box(1.14, 0.12, 0.30, M.concreteDark), x, y + 0.58, 0.02));
    for (const sx of [-0.42, 0.42])
      g.add(place(box(0.05, 0.16, 0.03, M.rust), x + sx, y - 0.60, 0.16));
  }
  // heavy iron door hardware: hinges, lock plate, barred transom
  for (const sy of [-0.8, 0, 0.8])
    g.add(place(box(0.14, 0.08, 0.06, M.metal), -0.60, 1.14 + sy, 0.19));
  g.add(place(box(0.12, 0.22, 0.04, M.brass), 0.44, 1.12, 0.20));
  g.add(place(box(1.2, 0.22, 0.05, M.black), 0, 2.10, 0.16));
  for (let i = -2; i <= 2; i++) g.add(place(cyl(0.014, 0.014, 0.20, 6, M.metal), i * 0.22, 2.10, 0.19));
  // rainwater downpipes, wall lamps and roof service ladder
  for (const sx of [-w / 2 + 0.55, w / 2 - 0.55]) {
    g.add(place(cyl(0.055, 0.055, h, 10, M.rust), sx, h / 2, 0.14));
    for (let y = 0.7; y < h; y += 1.1)
      g.add(place(torus(0.07, 0.014, M.metalDark, 6, 12), sx, y, 0.14, Math.PI / 2, 0, 0));
  }
  for (const sx of [-2.9, 2.9]) {
    g.add(place(box(0.14, 0.22, 0.18, M.metalDark), sx, 2.65, 0.16));
    g.add(place(sphereLamp(0.07, M.lampWarm), sx, 2.55, 0.24));
  }
  // barbed wire fence along front parapet
  for (let x = -w / 2 + 0.5; x < w / 2; x += 1.4) {
    g.add(place(cyl(0.03, 0.03, 1.0, 6, M.metalDark), x, h + 0.95, 0.1));
    g.add(place(torus(0.28, 0.018, M.metalDark, 5, 12), x, h + 1.25, 0.1, Math.PI / 2.6, 0, 0));
    for (const dy of [-0.06, 0.06])
      g.add(place(torus(0.27, 0.012, M.metalDark, 5, 12), x, h + 1.25 + dy, 0.1, Math.PI / 2.6, 0, 0));
  }
  return g;
}

export function mkLighthouse() {
  const g = grp();
  // tapered masonry tower with red bands
  const pts = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12; pts.push(new THREE.Vector2(0.86 - 0.36 * t, t * 6.4));
  }
  const tower = new THREE.Mesh(new THREE.LatheGeometry(pts, 36), M.white);
  tower.castShadow = true; tower.receiveShadow = true; g.add(tower);
  for (const y of [1.5, 3.6]) g.add(place(cyl(0.82 - y * 0.05, 0.85 - y * 0.05, 0.55, 24, M.red), 0, y, 0));
  g.add(place(box(0.55, 1.25, 0.12, M.metalDark, 0.02), 0, 0.63, 0.78));
  // gallery deck + railing
  g.add(place(cyl(0.72, 0.68, 0.18, 24, M.metalDark), 0, 6.45, 0));
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * 6.283;
    g.add(place(cyl(0.018, 0.018, 0.65, 6, M.metal), Math.cos(a) * 0.66, 6.84, Math.sin(a) * 0.66));
  }
  g.add(place(torus(0.66, 0.022, M.metal, 6, 24), 0, 7.14, 0, Math.PI / 2, 0, 0));
  // lantern room + glass + rotating dual beams
  g.add(place(cyl(0.42, 0.42, 0.95, 16, M.glass), 0, 7.0, 0));
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * 6.283;
    g.add(place(box(0.03, 0.95, 0.03, M.metalDark), Math.cos(a) * 0.42, 7.0, Math.sin(a) * 0.42));
  }
  // masonry rings, narrow stair slits, iron entry door & riveted band seams
  for (let y = 0.35; y < 6.4; y += 0.42) {
    const rr = 0.86 - 0.36 * (y / 6.4);
    g.add(place(torus(rr + 0.01, 0.012, M.concreteDark, 5, 24), 0, y, 0, Math.PI / 2, 0, 0));
  }
  for (let i = 0; i < 5; i++) {
    const y = 1.2 + i * 1.05, rr = 0.86 - 0.36 * (y / 6.4);
    g.add(place(box(0.11, 0.34, 0.05, M.black), 0, y, rr + 0.015));
    g.add(place(box(0.17, 0.06, 0.08, M.concreteDark), 0, y + 0.20, rr + 0.03));
  }
  g.add(place(box(0.36, 0.95, 0.06, M.metalDark, 0.01), 0, 0.52, 0.84));
  g.add(place(box(0.06, 0.12, 0.04, M.brass), 0.11, 0.52, 0.88));
  // second gallery rail tier + Fresnel lens ribs
  g.add(place(torus(0.66, 0.018, M.metal, 6, 24), 0, 6.80, 0, Math.PI / 2, 0, 0));
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * 6.283;
    g.add(place(box(0.025, 0.85, 0.03, M.glass), Math.cos(a) * 0.30, 7.0, Math.sin(a) * 0.30, 0, -a, 0));
  }
  g.add(place(sphereLamp(0.28, M.lampWarm), 0, 7.0, 0));
  g.add(place(cone(0.56, 0.55, 18, M.metalDark), 0, 7.75, 0));
  g.add(place(cyl(0.012, 0.012, 0.45, 6, M.metal), 0, 8.30, 0));
  g.add(place(sph(0.06, 8, 6, M.brass), 0, 8.08, 0));
  const pivot = grp();
  pivot.position.y = 7.0;
  pivot.add(place(beamCone(16, 1.9, M.beam, 0.08), 0, 0, 0.28));
  const back = place(beamCone(16, 1.9, M.beam, 0.08), 0, 0, -0.28, 0, Math.PI, 0);
  pivot.add(back);
  g.add(pivot); g.userData.pivot = pivot;
  return g;
}

export function mkGuardTower() {
  const g = grp();
  for (const sx of [-0.9, 0.9]) for (const sz of [-0.9, 0.9])
    g.add(place(box(0.14, 5.0, 0.14, M.woodDark), sx, 2.5, sz));
  // diagonal cross bracing
  for (const sy of [1.4, 3.3]) {
    g.add(pipe([[-0.9, sy - 0.8, -0.9], [0.9, sy + 0.8, -0.9]], 0.035, M.woodDark));
    g.add(pipe([[-0.9, sy + 0.8, 0.9], [0.9, sy - 0.8, 0.9]], 0.035, M.woodDark));
  }
  g.add(place(box(2.3, 0.18, 2.3, M.wood), 0, 5.05, 0, 0, 0, 0));
  for (const sx of [-1, 1]) for (const sz of [-1, 1])
    g.add(place(box(0.09, 1.05, 0.09, M.metalDark), sx * 1.02, 5.62, sz * 1.02));
  g.add(pipe([[-1.02, 6.12, -1.02], [1.02, 6.12, -1.02], [1.02, 6.12, 1.02], [-1.02, 6.12, 1.02], [-1.02, 6.12, -1.02]], 0.025, M.metal));
  g.add(place(box(1.9, 0.92, 1.7, M.concreteDark, 0.02), 0, 5.60, 0));
  g.add(place(box(1.35, 0.42, 0.04, M.glass), 0, 5.68, 0.87));
  g.add(place(box(2.5, 0.16, 2.5, M.metalDark, 0.02), 0, 6.20, 0));
  // ladder
  for (const sx of [-0.25, 0.25]) g.add(place(cyl(0.022, 0.022, 5.1, 6, M.metal), sx, 2.55, 1.05));
  for (let y = 0.35; y < 5.0; y += 0.33) g.add(place(cyl(0.014, 0.014, 0.5, 6, M.metal), 0, y, 1.05, 0, 0, Math.PI / 2));
  return g;
}

// Searchlight on a pedestal; head pivots in yaw, beam apex at lens widening forward (+Z).
export function mkSearchlight(power = 1) {
  const g = grp();
  g.add(place(cyl(0.42, 0.50, 0.16, 16, M.metalDark), 0, 0.08, 0));
  g.add(place(cyl(0.22, 0.27, 0.55, 14, M.metalDark), 0, 0.40, 0));
  g.add(place(box(0.68, 0.06, 0.12, M.metal), 0, 0.68, 0));
  for (const sx of [-0.30, 0.30]) g.add(place(box(0.06, 0.34, 0.12, M.metal), sx, 0.86, 0));
  const head = grp(); head.position.y = 0.92;
  head.add(place(cyl(0.23, 0.20, 0.44, 18, M.metalDark), 0, 0, 0, Math.PI / 2, 0, 0));
  head.add(place(cyl(0.26, 0.23, 0.09, 18, M.brass), 0, 0, 0.24, Math.PI / 2, 0, 0));
  head.add(place(cyl(0.22, 0.22, 0.015, 18, M.lampWarm), 0, 0, 0.29, Math.PI / 2, 0, 0));
  head.add(place(box(0.12, 0.06, 0.18, M.metal), 0, -0.24, -0.06));
  head.add(place(beamCone(10 * power, 1.5 * power, M.beam, 0.10), 0, 0, 0.30));
  g.add(head); g.userData.head = head;
  return g;
}

// Patrol boat: lofted V-hull, planked deck, gunwales, wheelhouse, mast, life ring, searchlight.
export function mkBoat(scale = 1) {
  const g = grp();
  const stations = [
    { x: -2.7, halfWidth: 0.85, bottom: -0.55, top: 0.30 },
    { x: -2.0, halfWidth: 1.02, bottom: -0.68, top: 0.34 },
    { x: -0.8, halfWidth: 1.10, bottom: -0.72, top: 0.38 },
    { x:  0.6, halfWidth: 1.04, bottom: -0.66, top: 0.44 },
    { x:  1.8, halfWidth: 0.74, bottom: -0.48, top: 0.52 },
    { x:  2.65, halfWidth: 0.12, bottom: -0.12, top: 0.62 },
    { x:  2.85, halfWidth: 0.02, bottom:  0.08, top: 0.64 },
  ];
  g.add(loft(stations, M.metalDark, false, true));
  // gunwale / rub rail following sheer
  for (const side of [-1, 1]) {
    g.add(pipe(stations.map(s => [s.x, s.top + 0.02, side * s.halfWidth]), 0.045, M.rust));
    // stanchions + life line
    const rail = [];
    for (const s of stations.slice(0, -1)) rail.push([s.x, s.top + 0.42, side * (s.halfWidth - 0.05)]);
    g.add(pipe(rail, 0.016, M.chrome));
    for (const s of stations.slice(0, -1))
      g.add(place(cyl(0.016, 0.016, 0.42, 6, M.chrome), s.x, s.top + 0.22, side * (s.halfWidth - 0.05)));
  }
  // deck planks
  for (let i = -10; i <= 9; i++) g.add(place(box(0.26, 0.03, 1.7, M.wood), i * 0.25, 0.40, 0));
  // wheelhouse with beveled body & framed glass
  const cab = grp();
  cab.add(place(box(1.65, 1.25, 1.25, M.white, 0.04), 0, 1.05, 0));
  for (const sz of [-0.64, 0.64]) {
    cab.add(place(box(1.20, 0.55, 0.025, M.glass), 0, 1.32, sz));
    for (const sx of [-0.62, 0, 0.62]) cab.add(place(box(0.045, 0.62, 0.05, M.metalDark), sx, 1.32, sz));
  }
  cab.add(place(box(0.025, 0.55, 0.95, M.glass), -0.84, 1.32, 0));
  cab.add(place(box(1.85, 0.10, 1.45, M.metalDark, 0.02), 0, 1.73, 0));
  cab.add(place(box(0.55, 0.42, 0.42, M.metalDark), -0.45, 2.0, 0));
  g.add(place(cab, -0.35, 0.02, 0));
  // mast, radar, antenna
  g.add(place(cyl(0.035, 0.045, 1.75, 8, M.chrome), 0.15, 2.45, 0));
  g.add(place(box(0.55, 0.06, 0.14, M.white), 0.15, 3.05, 0, 0, 0.4, 0));
  g.add(place(cyl(0.008, 0.008, 0.9, 6, M.metal), 0.15, 3.25, 0));
  // exhaust stack, life ring, cleats, navigation lights
  g.add(place(cyl(0.09, 0.10, 0.75, 10, M.rust), -1.5, 0.82, -0.35));
  g.add(place(torus(0.22, 0.055, M.red, 8, 20), -1.4, 0.75, 0.55, 0, 0.2, 0));
  g.add(place(sphereLamp(0.055, M.lampRed), 1.35, 0.80, 0.72));
  g.add(place(sphereLamp(0.055, M.lampGreen), 1.35, 0.80, -0.72));
  // hull strakes, sheer rivets, deck hatches, cleats, fenders & coiled rope
  for (const side of [-1, 1]) {
    for (let k = 0; k < 3; k++) {
      const pts = stations.map(s => [s.x, s.top - 0.18 - k * 0.16, side * s.halfWidth * (0.98 - k * 0.05)]);
      g.add(pipe(pts, 0.012, k === 1 ? M.rust : M.metalDark, 5));
    }
    for (let i = -3; i <= 3; i++)
      g.add(place(cyl(0.018, 0.018, 0.03, 6, M.chrome), i * 0.65, stations[2].top + 0.02, side * (stations[2].halfWidth + 0.045), Math.PI / 2, 0, 0));
    for (const sx of [-1.3, 1.1])
      g.add(place(cyl(0.075, 0.075, 0.36, 10, M.rubber || M.black), sx, 0.02, side * 1.06));
    for (const sx of [-2.1, 2.0])
      g.add(place(box(0.16, 0.06, 0.07, M.metal, 0.01), sx, 0.47, side * 0.62));
  }
  for (const sx of [-1.55, 1.85]) {
    g.add(place(box(0.55, 0.04, 0.72, M.metalDark, 0.01), sx, 0.43, 0));
    g.add(place(box(0.45, 0.02, 0.62, M.wood), sx, 0.46, 0));
    g.add(place(cyl(0.022, 0.022, 0.05, 8, M.brass), sx + 0.22, 0.49, 0));
  }
  g.add(place(torus(0.18, 0.028, M.rope, 6, 18), -1.85, 0.45, -0.35, Math.PI / 2, 0, 0));
  g.add(place(torus(0.13, 0.024, M.rope, 6, 16), -1.85, 0.48, -0.35, Math.PI / 2, 0, 0));
  // anchor hung at the bow + bow bollard
  g.add(place(cyl(0.035, 0.035, 0.42, 8, M.metalDark), 2.35, -0.05, 0.38));
  g.add(place(box(0.42, 0.05, 0.05, M.metalDark), 2.35, -0.22, 0.38, 0, 0, 0.35));
  g.add(place(cyl(0.06, 0.07, 0.16, 10, M.metalDark), 2.35, 0.56, 0));
  // wheelhouse console, helm wheel, wipers, roof vents & radio aerial
  g.add(place(box(0.42, 0.22, 0.95, M.woodDark, 0.01), -1.02, 0.90, 0));
  for (const sx of [-1.20, -0.84]) g.add(place(cyl(0.025, 0.025, 0.10, 8, M.brass), sx, 1.03, 0.18));
  const wheel = place(torus(0.17, 0.018, M.brass, 6, 18), -0.95, 1.15, 0.22, 0.35, 0, 0);
  g.add(wheel);
  for (let i = 0; i < 4; i++) g.add(place(box(0.015, 0.34, 0.015, M.brass), -0.95, 1.15, 0.22, 0.35, i * Math.PI / 4, 0));
  for (const sz of [-0.64, 0.64]) g.add(place(box(0.018, 0.34, 0.02, M.black), 0.10, 1.34, sz, 0, 0, -0.45));
  for (const sx of [-0.9, 0.2]) g.add(place(box(0.24, 0.10, 0.24, M.metalDark, 0.01), sx, 1.82, -0.25));
  // stern outboard motor & wake spray fittings
  g.add(place(box(0.22, 0.42, 0.26, M.metalDark, 0.02), -2.72, 0.28, 0));
  g.add(place(cyl(0.045, 0.045, 0.38, 8, M.metal), -2.78, -0.05, 0));
  const sl = place(mkSearchlight(0.6), 1.65, 0.40, 0, 0, 0, 0);
  sl.scale.setScalar(0.45); g.add(sl); g.userData.sl = sl;
  g.scale.setScalar(scale);
  return g;
}

// Coast Guard / prison helicopter: lofted fuselage, glass canopy, skids, rotors, searchlight.
export function mkHeli(scale = 1) {
  const g = grp();
  const stations = [
    { x: -2.4, halfWidth: 0.10, bottom: -0.08, top: 0.14 },
    { x: -1.5, halfWidth: 0.24, bottom: -0.30, top: 0.38 },
    { x: -0.6, halfWidth: 0.62, bottom: -0.62, top: 0.62 },
    { x:  0.4, halfWidth: 0.70, bottom: -0.68, top: 0.68 },
    { x:  1.25, halfWidth: 0.58, bottom: -0.55, top: 0.55 },
    { x:  1.95, halfWidth: 0.30, bottom: -0.25, top: 0.24 },
    { x:  2.25, halfWidth: 0.06, bottom: -0.04, top: 0.04 },
  ];
  g.add(loft(stations, M.navy, true, true));
  // cockpit glazing with mullions
  g.add(place(box(0.95, 0.48, 0.92, M.glass, 0.06), 1.05, 0.16, 0, 0, 0, -0.30));
  for (const sz of [-0.48, 0.48]) g.add(place(box(0.75, 0.42, 0.025, M.glass), 0.45, 0.18, sz, 0, 0, -0.14));
  for (const sz of [-0.63, 0.63]) g.add(place(box(0.03, 0.04, 1.0, M.metalDark), 0.2, -0.42, sz * 0.92));
  // tail boom + stabilizers + tail rotor
  g.add(place(cyl(0.10, 0.20, 2.1, 12, M.navy), -2.55, 0.12, 0, 0, 0, Math.PI / 2));
  g.add(place(box(0.45, 0.06, 1.15, M.metalDark), -3.25, 0.12, 0));
  g.add(place(box(0.55, 0.85, 0.06, M.navy, 0.02), -3.52, 0.48, 0));
  const tailRotor = grp(place(box(0.03, 0.78, 0.05, M.black), 0, 0, 0), place(box(0.03, 0.05, 0.78, M.black), 0, 0, 0));
  place(tailRotor, -3.52, 0.55, 0.10); g.add(tailRotor); g.userData.tailRotor = tailRotor;
  // main rotor mast, hub, 4 blades + motion-blur disc
  g.add(place(cyl(0.055, 0.075, 0.46, 10, M.metalDark), 0.05, 0.86, 0));
  const rotor = grp();
  rotor.position.set(0.05, 1.12, 0);
  rotor.add(place(cyl(0.13, 0.13, 0.10, 12, M.metalDark), 0, 0, 0));
  for (let i = 0; i < 4; i++)
    rotor.add(place(box(3.2, 0.025, 0.15, M.black), 1.6, 0, 0, 0, i * Math.PI / 2, 0));
  const disc = new THREE.Mesh(new THREE.CircleGeometry(3.15, 32),
    new THREE.MeshBasicMaterial({ color: '#28323c', transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide }));
  disc.rotation.x = -Math.PI / 2; disc.position.y = 0.02; rotor.add(disc);
  g.add(rotor); g.userData.rotor = rotor;
  // landing skids + struts
  for (const sz of [-0.78, 0.78]) {
    g.add(pipe([[-1.2, -1.02, sz], [0, -1.02, sz], [1.45, -1.02, sz], [1.68, -0.90, sz]], 0.042, M.metalDark));
    for (const sx of [-0.7, 0.7]) g.add(pipe([[sx, -0.55, sz * 0.68], [sx, -1.00, sz]], 0.03, M.metal));
  }
  // nose searchlight + nav lights
  g.add(place(cyl(0.13, 0.11, 0.22, 12, M.metalDark), 1.52, -0.42, 0, 0, 0, -0.6));
  g.add(place(beamCone(8, 1.1, M.beam, 0.05), 1.62, -0.58, 0, 1.2, 0, 0));
  g.add(place(sphereLamp(0.045, M.lampRed), -0.2, 0.10, -0.72));
  g.add(place(sphereLamp(0.045, M.lampGreen), -0.2, 0.10, 0.72));
  g.add(place(sphereLamp(0.05, M.lampRed), -3.52, 0.9, 0));
  // panel seams, rivet rows, engine cowling vents, door handles & rescue hoist
  for (const sz of [-0.66, 0.66]) {
    for (let x = -0.8; x <= 1.0; x += 0.45)
      g.add(place(box(0.014, 0.72, 0.02, M.metalDark), x, 0.02, sz));
    for (let x = -0.9; x <= 1.1; x += 0.22)
      for (const sy of [-0.32, 0.34])
        g.add(place(sph(0.011, 6, 5, M.chrome), x, sy, sz + 0.012));
    g.add(place(box(0.16, 0.035, 0.03, M.chrome, 0.005), 0.05, -0.05, sz + 0.03));
  }
  for (let i = 0; i < 5; i++)
    g.add(place(box(0.06, 0.18, 0.03, M.black), -0.75 + i * 0.14, 0.68, 0.34));
  for (let i = 0; i < 4; i++)
    g.add(place(box(0.10, 0.03, 0.03, M.metal), 1.08 + i * 0.12, 0.46, 0.05, 0, 0, -0.62));
  g.add(place(cyl(0.055, 0.055, 0.35, 8, M.metalDark), 0.95, 0.38, -0.74, 0, 0, Math.PI / 2));
  // rescue hoist drum + cable
  g.add(place(cyl(0.12, 0.12, 0.18, 12, M.metalDark), 1.25, 0.68, -0.76));
  g.add(place(cyl(0.006, 0.006, 0.85, 6, M.chrome), 1.25, 0.22, -0.76));
  g.add(place(sph(0.04, 8, 6, M.yellow), 1.25, -0.22, -0.76));
  // tail boom stiffeners + horizontal stabilizer endplates
  for (let x = -3.1; x <= -1.8; x += 0.35)
    g.add(place(torus(0.12, 0.012, M.metalDark, 5, 12), x, 0.12, 0, 0, 0, Math.PI / 2));
  for (const sz of [-0.58, 0.58]) g.add(place(box(0.12, 0.20, 0.03, M.navy), -3.25, 0.12, sz));
  // rotor blade tip stripes & skid foot pads
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2;
    rotor.add(place(box(0.24, 0.027, 0.155, M.yellow), Math.cos(a) * 3.0, 0, Math.sin(a) * 3.0, 0, -a, 0));
  }
  for (const sz of [-0.78, 0.78]) for (const sx of [-1.1, 1.4])
    g.add(place(box(0.14, 0.03, 0.12, M.rust), sx, -1.04, sz));
  g.scale.setScalar(scale);
  return g;
}

// Inflated raincoat raft: tied sleeves with fabric folds, wooden slats, rope lashings.
export function mkRaincoatRaft() {
  const g = grp();
  const r = rng(412);
  for (let i = 0; i < 6; i++) {
    const z = (i - 2.5) * 0.44;
    const roll = cyl(0.23, 0.23, 1.62, 14, i % 2 ? M.raincoat : M.fabric);
    roll.rotation.z = Math.PI / 2;
    // fabric creases
    const pos = roll.geometry.attributes.position;
    for (let k = 0; k < pos.count; k++) {
      const x = pos.getX(k), y = pos.getY(k), zz = pos.getZ(k);
      const d = 1 + 0.045 * Math.sin(x * 13 + i) + 0.03 * Math.sin(zz * 18 + i * 2);
      pos.setXYZ(k, x, y * d, zz * d);
    }
    roll.geometry.computeVertexNormals();
    place(roll, 0, 0.02, z); g.add(roll);
    for (const sx of [-0.68, 0.68]) {
      g.add(place(torus(0.215, 0.022, M.rope, 6, 14), sx, 0.02, z, 0, Math.PI / 2, 0));
    }
  }
  for (const sx of [-1, 1]) g.add(place(cyl(0.032, 0.032, 2.75, 8, M.rope), 0, 0.24, sx * 1.02, Math.PI / 2, 0, 0));
  for (const sz of [-1, 1]) g.add(place(cyl(0.032, 0.032, 2.75, 8, M.rope), 0, 0.24, sz * 1.02, 0, 0, Math.PI / 2));
  for (const sx of [-0.52, 0.52]) for (const sz of [-0.85, 0, 0.85])
    g.add(place(box(0.24, 0.045, 0.68, M.woodDark, 0.01), sx, 0.255, sz, 0, (r() - 0.5) * 0.08, 0));
  return g;
}
