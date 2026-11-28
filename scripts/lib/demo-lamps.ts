// Procedurally generated DEMONSTRATION lamp models (not real LUMARQ products).
// Each is exported as a binary STL in millimetres, Z-up — the same kind of file a 3D printer
// workflow produces — so the demo exercises the real STL → GLB pipeline.
import {
  BufferGeometry, CylinderGeometry, LatheGeometry, Matrix4, SphereGeometry, TorusGeometry, Vector2,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const V = (x: number, y: number) => new Vector2(x, y);

function shell(outer: Vector2[], thickness: number, segments = 96) {
  // Closed profile: up the outside, back down the inside offset by `thickness`.
  const inner = [...outer].reverse().map((p) => V(Math.max(p.x - thickness, 0.5), p.y));
  return new LatheGeometry([...outer, ...inner, outer[0]], segments);
}

function solidLathe(profile: Vector2[], segments = 96) {
  return new LatheGeometry([V(0, profile[0].y), ...profile, V(0, profile[profile.length - 1].y)], segments);
}

function curve(n: number, f: (t: number) => [number, number]) {
  return Array.from({ length: n + 1 }, (_, i) => { const [x, y] = f(i / n); return V(x, y); });
}

function at(g: BufferGeometry, x = 0, y = 0, z = 0) { g.applyMatrix4(new Matrix4().makeTranslation(x, y, z)); return g; }
function rotX(g: BufferGeometry, a: number) { g.applyMatrix4(new Matrix4().makeRotationX(a)); return g; }

function merge(parts: BufferGeometry[]) {
  const clean = parts.map((p) => { const g = (p.index ? p.toNonIndexed() : p); const o = new BufferGeometry(); o.setAttribute('position', g.getAttribute('position')); return o; });
  return mergeGeometries(clean)!;
}

function pleat(g: BufferGeometry, folds: number, depth: number) {
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i); const r = Math.hypot(x, z); if (r < 1) continue;
    const th = Math.atan2(z, x); const k = 1 + depth * Math.cos(folds * th);
    p.setXYZ(i, x * k, p.getY(i), z * k);
  }
  return g;
}

export type DemoLamp = {
  key: string; name: string; code: string; category: string; subcategory?: string;
  short: string; long: string; installation: string; material: string;
  build: () => BufferGeometry; cameraHeight: number; lightAt: [number, number, number];
  sizes: { label: string; scale: number }[];
};

export const DEMO_LAMPS: DemoLamp[] = [
  {
    key: 'aurel', name: 'Aurel Pendant', code: 'DEMO-PL-01', category: 'pendant-lighting', subcategory: 'modern-pendant-lamps',
    short: 'A soft dome that spills warm light downward.',
    long: 'Demonstration product. A generous dome shade with a gently rolled rim, suspended on a fine cable. Replace this with a real LUMARQ product.',
    installation: 'Ceiling suspended', material: 'PLA (demo)', cameraHeight: 0.15, lightAt: [0, 0.05, 0],
    sizes: [{ label: 'Ø 300 mm', scale: 0.75 }, { label: 'Ø 400 mm', scale: 1 }, { label: 'Ø 500 mm', scale: 1.25 }],
    build: () => merge([
      shell(curve(40, (t) => [200 - 170 * Math.sin((t * Math.PI) / 2) ** 1.4, 175 * Math.sin((t * Math.PI) / 2) ** 0.8]), 3),
      at(new CylinderGeometry(3, 3, 600, 16), 0, 175 + 300),
      at(new CylinderGeometry(55, 60, 22, 64), 0, 775 + 11),
      at(new CylinderGeometry(22, 22, 40, 32), 0, 175 - 20),
    ]),
  },
  {
    key: 'tessel', name: 'Tessel Pendant', code: 'DEMO-PL-02', category: 'pendant-lighting', subcategory: 'sculptural-pendant-lamps',
    short: 'Ten crisp facets that catch light on every plane.',
    long: 'Demonstration product. A faceted cone whose ten planes read differently from every angle. Replace this with a real LUMARQ product.',
    installation: 'Ceiling suspended', material: 'PLA (demo)', cameraHeight: 0.18, lightAt: [0, 0.06, 0],
    sizes: [{ label: 'Ø 360 mm', scale: 0.82 }, { label: 'Ø 440 mm', scale: 1 }],
    build: () => merge([
      shell([V(220, 0), V(200, 40), V(120, 190), V(40, 260)], 3, 10),
      at(new CylinderGeometry(3, 3, 500, 16), 0, 260 + 250),
      at(new CylinderGeometry(50, 50, 20, 48), 0, 760 + 10),
    ]),
  },
  {
    key: 'halo', name: 'Halo Wall Light', code: 'DEMO-WL-01', category: 'wall-lighting', subcategory: 'modern-wall-lamps',
    short: 'A floating ring that washes the wall behind it.',
    long: 'Demonstration product. A slim ring held off the wall by a short arm, designed for an even halo of indirect light. Replace this with a real LUMARQ product.',
    installation: 'Wall mounted', material: 'PLA (demo)', cameraHeight: 0, lightAt: [0, 0, 0.02],
    sizes: [{ label: 'Ø 300 mm', scale: 1 }, { label: 'Ø 450 mm', scale: 1.5 }],
    build: () => merge([
      rotX(at(new CylinderGeometry(70, 70, 18, 64), 0, 9, 0), Math.PI / 2),
      rotX(at(new CylinderGeometry(10, 10, 60, 24), 0, 30, 0), Math.PI / 2),
      at(new TorusGeometry(150, 14, 32, 160), 0, 0, 70),
    ]),
  },
  {
    key: 'pleat', name: 'Pleat Table Lamp', code: 'DEMO-TL-01', category: 'table-lighting',
    short: 'Twenty-four soft folds around a slender stem.',
    long: 'Demonstration product. A pleated shade over a fine stem and weighted base, sized for consoles and bedsides. Replace this with a real LUMARQ product.',
    installation: 'Freestanding', material: 'PLA (demo)', cameraHeight: 0.25, lightAt: [0, 0.33, 0],
    sizes: [{ label: 'H 450 mm', scale: 1 }, { label: 'H 560 mm', scale: 1.24 }],
    build: () => merge([
      solidLathe([V(75, 0), V(78, 6), V(72, 22), V(12, 26)], 96),
      at(new CylinderGeometry(7, 7, 280, 24), 0, 26 + 140),
      at(pleat(shell([V(150, 0), V(110, 190)], 2.5, 240), 24, 0.06), 0, 260),
    ]),
  },
  {
    key: 'obelisk', name: 'Obelisk Floor Lamp', code: 'DEMO-FL-01', category: 'floor-lighting',
    short: 'A tall column of light for a quiet corner.',
    long: 'Demonstration product. A slender stem rising from a stone-like disc to a cylindrical diffuser. Replace this with a real LUMARQ product.',
    installation: 'Freestanding', material: 'PLA (demo)', cameraHeight: 0.8, lightAt: [0, 1.45, 0],
    sizes: [{ label: 'H 1,610 mm', scale: 1 }],
    build: () => merge([
      solidLathe([V(160, 0), V(162, 8), V(150, 26), V(14, 30)], 96),
      at(new CylinderGeometry(10, 12, 1320, 24), 0, 30 + 660),
      at(shell([V(120, 0), V(120, 260)], 3, 120), 0, 1350),
    ]),
  },
  {
    key: 'cirro', name: 'Cirro Ceiling Light', code: 'DEMO-CL-01', category: 'ceiling-lighting',
    short: 'A low, ribbed disc for calm, even light.',
    long: 'Demonstration product. A flush disc with concentric ribs that soften and spread the light. Replace this with a real LUMARQ product.',
    installation: 'Ceiling flush mount', material: 'PLA (demo)', cameraHeight: -0.35, lightAt: [0, -0.02, 0],
    sizes: [{ label: 'Ø 400 mm', scale: 0.8 }, { label: 'Ø 500 mm', scale: 1 }],
    build: () => merge([
      solidLathe(curve(32, (t) => [250 * Math.cos((t * Math.PI) / 2), -60 * Math.sin((t * Math.PI) / 2)]), 128),
      rotX(new TorusGeometry(80, 5, 16, 128), Math.PI / 2).translate(0, -59, 0),
      rotX(new TorusGeometry(150, 5, 16, 160), Math.PI / 2).translate(0, -50, 0),
      rotX(new TorusGeometry(210, 5, 16, 180), Math.PI / 2).translate(0, -35, 0),
      at(new SphereGeometry(30, 32, 16), 0, -60, 0),
    ]),
  },
];

// Y-up (Three.js) → Z-up binary STL in millimetres
export function toBinaryStl(geom: BufferGeometry): Buffer {
  const g = geom.index ? geom.toNonIndexed() : geom;
  g.applyMatrix4(new Matrix4().makeRotationX(Math.PI / 2));
  const pos = g.getAttribute('position');
  const tris = pos.count / 3;
  const buf = Buffer.alloc(84 + tris * 50);
  buf.write('LUMARQ demonstration model (not a real product)', 0, 'ascii');
  buf.writeUInt32LE(tris, 80);
  let o = 84;
  for (let t = 0; t < tris; t++) {
    const a = [pos.getX(t * 3), pos.getY(t * 3), pos.getZ(t * 3)];
    const b = [pos.getX(t * 3 + 1), pos.getY(t * 3 + 1), pos.getZ(t * 3 + 1)];
    const c = [pos.getX(t * 3 + 2), pos.getY(t * 3 + 2), pos.getZ(t * 3 + 2)];
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const l = Math.hypot(...n) || 1;
    for (const x of [n[0] / l, n[1] / l, n[2] / l, ...a, ...b, ...c]) { buf.writeFloatLE(x, o); o += 4; }
    buf.writeUInt16LE(0, o); o += 2;
  }
  return buf;
}
