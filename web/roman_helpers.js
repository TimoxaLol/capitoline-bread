// Geometry helpers for «Хлеб Капитолия».
import * as THREE from './lib/three.module.js';
// Slim untextured utility materials (wood, iron, canvas) — no extra GPU textures.
export const MB = {
  wood: new THREE.MeshStandardMaterial({ color: '#8a6845', roughness: 0.82 }),
  woodDark: new THREE.MeshStandardMaterial({ color: '#5b4229', roughness: 0.86 }),
  iron: new THREE.MeshStandardMaterial({ color: '#4a4642', roughness: 0.55, metalness: 0.55 }),
  canvas: new THREE.MeshStandardMaterial({ color: '#c9b494', roughness: 0.94 }),
  grass: new THREE.MeshStandardMaterial({ color: '#5d6a49', roughness: 0.98 }),
  red: new THREE.MeshStandardMaterial({ color: '#b23a34', roughness: 0.65 }),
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
