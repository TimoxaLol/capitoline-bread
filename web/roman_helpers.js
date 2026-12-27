// Geometry helpers for «Хлеб Капитолия» — all utility wood/cloth/metal now use
// the detailed 2048px PBR maps from roman_materials.js (no flat untextured planks).
import * as THREE from './lib/three.module.js';
import { RM } from './roman_materials.js';

export const MB = {
  wood: RM.wood,
  woodDark: RM.woodDark,
  iron: RM.iron,
  canvas: RM.canvas,
  bronze: RM.bronze,
  stone: RM.stone,
  stoneDark: RM.stoneDark,
  grass: new THREE.MeshStandardMaterial({ color: '#5d6a49', roughness: 0.98 }),
  red: new THREE.MeshStandardMaterial({ color: '#b23a34', roughness: 0.65 }),
  darkVoid: new THREE.MeshStandardMaterial({ color: '#17120f', roughness: 1.0 }),
  rope: new THREE.MeshStandardMaterial({ color: '#b49a68', roughness: 0.98 }),
  ash: new THREE.MeshStandardMaterial({ color: '#3b3632', roughness: 1.0 }),
  charcoal: new THREE.MeshStandardMaterial({ color: '#211b18', roughness: 0.98 }),
  leather: new THREE.MeshStandardMaterial({ color: '#5c3a24', roughness: 0.86 }),
};

export const grp = (...ch) => { const g = new THREE.Group(); ch.forEach(c => c && g.add(c)); return g; };
export const place = (o, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
  o.position.set(x, y, z); o.rotation.set(rx, ry, rz); return o;
};
export const box = (w, h, d, m = MB.wood, bevel = 0) => {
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
export const cyl = (rt, rb, h, s = 24, m = MB.iron, open = false) => {
  const o = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, s, 1, open), m);
  o.castShadow = true; o.receiveShadow = true; return o;
};
export const sph = (r, w = 24, h = 16, m = MB.canvas) => {
  const o = new THREE.Mesh(new THREE.SphereGeometry(r, w, h), m);
  o.castShadow = true; o.receiveShadow = true; return o;
};
export const torus = (r, tube, m = MB.iron, radial = 12, tubular = 36) => {
  const o = new THREE.Mesh(new THREE.TorusGeometry(r, tube, radial, tubular), m);
  o.castShadow = true; o.receiveShadow = true; return o;
};
export const pipe = (pts, r = 0.02, m = MB.iron, seg = 10) => {
  const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)));
  const o = new THREE.Mesh(new THREE.TubeGeometry(curve, Math.max(12, pts.length * 6), r, seg, false), m);
  o.castShadow = true; o.receiveShadow = true; return o;
};
export const cone = (r, h, s = 24, m = MB.iron, open = false) => {
  const o = new THREE.Mesh(new THREE.ConeGeometry(r, h, s, 1, open), m);
  o.castShadow = true; o.receiveShadow = true; return o;
};
// Lathe from [radius, y] profile pairs.
export const lathe = (pts, seg = 28, m = RM.terra) => {
  const o = new THREE.Mesh(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg), m);
  o.castShadow = true; o.receiveShadow = true; return o;
};
// Staggered flagstone / ashlar slab paving with real mortar gaps and height jitter.
export function flagstones(w, d, seed = 5, slab = 0.78, m = RM.stoneStep) {
  const g = grp(), r = rngLocal(seed);
  const rows = Math.ceil(d / slab);
  for (let row = 0; row < rows; row++) {
    const z = -d / 2 + (row + 0.5) * (d / rows);
    const off = (row % 2) * slab * 0.5;
    const count = Math.ceil(w / slab) + 1;
    for (let col = -1; col < count; col++) {
      const sw = slab * (0.78 + r() * 0.38), sd = (d / rows) * (0.80 + r() * 0.16);
      const x = -w / 2 + (col + 0.5) * slab + off;
      if (x - sw / 2 > w / 2 || x + sw / 2 < -w / 2) continue;
      const s = box(Math.min(sw, w / 2 - x + sw / 2), 0.055 + r() * 0.025, sd,
        r() > 0.72 ? RM.stone : m, 0.012);
      place(s, x, 0.005 + r() * 0.012, z, 0, (r() - 0.5) * 0.03, 0);
      g.add(s);
    }
  }
  // solid subfloor so no gap ever shows through to the void
  g.add(place(box(w + 0.06, 0.12, d + 0.06, RM.stoneDark), 0, -0.06, 0));
  return g;
}
const rngLocal = (seed) => { let s = (seed >>> 0) || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };
