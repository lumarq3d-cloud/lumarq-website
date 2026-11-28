// STL → optimised GLB conversion. Runs on the server (Node) and in scripts.
//
// What it does, in order:
//  1. Validates the file (size, binary/ASCII structure, triangle count, finite coordinates).
//  2. Parses the triangles with Three.js's STLLoader.
//  3. Computes normals with a crease angle, so curved surfaces look smooth while sharp
//     edges (rims, cut-outs) stay crisp.
//  4. Welds duplicate vertices (STL stores every triangle separately), which typically cuts
//     the vertex count by ~80% and makes the browser download much smaller.
//  5. Writes a standards-compliant glTF 2.0 binary (GLB) with one recolourable material
//     named "lumarq_body".
// The vertex coordinates are copied exactly: proportions are never changed. Real-world size
// is expressed with a node scale (STL millimetres → glTF metres) and the usual 3D-printing
// Z-up orientation is turned to glTF's Y-up with a node rotation.
import { BufferAttribute, BufferGeometry } from 'three';
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js';
import { mergeVertices, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const STL_LIMITS = { maxBytes: 100 * 1024 * 1024, maxTriangles: 2_000_000, minTriangles: 4 };
export const RECOLOUR_MATERIAL = 'lumarq_body';

export class ModelConversionError extends Error {}

export type ConvertOptions = {
  upAxis?: 'z' | 'y';         // axis that points "up" in the STL (3D-printing files are usually Z-up)
  unit?: 'mm' | 'cm' | 'm' | 'in';
  creaseAngleDeg?: number;
};

export type ConversionResult = {
  glb: Uint8Array;
  stats: {
    format: 'binary' | 'ascii';
    sourceTriangles: number;
    vertices: number;
    triangles: number;
    bbox: { min: number[]; max: number[]; size: number[] }; // in source units, source orientation
    unit: string;
  };
};

function isBinaryStl(buf: ArrayBuffer) {
  if (buf.byteLength < 84) return false;
  const dv = new DataView(buf);
  const n = dv.getUint32(80, true);
  return 84 + n * 50 === buf.byteLength;
}

export function validateStl(buf: ArrayBuffer): { format: 'binary' | 'ascii'; triangles: number } {
  if (buf.byteLength === 0) throw new ModelConversionError('The file is empty.');
  if (buf.byteLength > STL_LIMITS.maxBytes) throw new ModelConversionError('The file is larger than 100 MB.');
  if (isBinaryStl(buf)) {
    const n = new DataView(buf).getUint32(80, true);
    if (n < STL_LIMITS.minTriangles) throw new ModelConversionError('The STL contains too few triangles to be a model.');
    if (n > STL_LIMITS.maxTriangles) throw new ModelConversionError(`The STL has ${n.toLocaleString()} triangles; the limit is 2,000,000. Reduce detail (decimate) in your slicer or CAD tool.`);
    return { format: 'binary', triangles: n };
  }
  const head = new TextDecoder().decode(new Uint8Array(buf, 0, Math.min(buf.byteLength, 2048))).trimStart().toLowerCase();
  if (!head.startsWith('solid')) throw new ModelConversionError('This is not a valid STL file (neither binary nor ASCII STL structure).');
  const text = new TextDecoder().decode(buf);
  const facets = (text.match(/\bfacet\b/gi) || []).length;
  if (facets < STL_LIMITS.minTriangles) throw new ModelConversionError('The ASCII STL contains no readable triangles.');
  if (facets > STL_LIMITS.maxTriangles) throw new ModelConversionError('The STL has more than 2,000,000 triangles.');
  return { format: 'ascii', triangles: facets };
}

const UNIT_TO_METRES: Record<string, number> = { mm: 0.001, cm: 0.01, m: 1, in: 0.0254 };

export function convertStlToGlb(input: ArrayBuffer, opts: ConvertOptions = {}): ConversionResult {
  const { format, triangles: sourceTriangles } = validateStl(input);
  const unit = opts.unit || 'mm';
  let geom: BufferGeometry;
  try {
    geom = new STLLoader().parse(input) as BufferGeometry;
  } catch (e) {
    throw new ModelConversionError(`Could not read the STL geometry: ${(e as Error).message}`);
  }
  const pos = geom.getAttribute('position') as BufferAttribute | undefined;
  if (!pos || pos.count < 3) throw new ModelConversionError('The STL contains no geometry.');
  const arr = pos.array as Float32Array;
  for (let i = 0; i < arr.length; i++) {
    if (!Number.isFinite(arr[i])) throw new ModelConversionError('The STL contains invalid (non-numeric) coordinates.');
  }
  geom.computeBoundingBox();
  const bb = geom.boundingBox!;
  const size = [bb.max.x - bb.min.x, bb.max.y - bb.min.y, bb.max.z - bb.min.z];
  if (size.some((s) => s <= 0)) throw new ModelConversionError('The model is flat or empty (zero size along an axis).');

  // Keep only positions (drop STL per-face colours / normals), compute creased normals, weld.
  const clean = new BufferGeometry();
  clean.setAttribute('position', pos);
  const creased = toCreasedNormals(clean, ((opts.creaseAngleDeg ?? 35) * Math.PI) / 180);
  const welded = mergeVertices(creased, 1e-4);
  const p = welded.getAttribute('position') as BufferAttribute;
  const n = welded.getAttribute('normal') as BufferAttribute;
  const index = welded.getIndex();
  if (!index) throw new ModelConversionError('Vertex welding failed.');

  const positions = new Float32Array(p.count * 3);
  const normals = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    positions.set([p.getX(i), p.getY(i), p.getZ(i)], i * 3);
    const nx = n.getX(i), ny = n.getY(i), nz = n.getZ(i);
    const len = Math.hypot(nx, ny, nz) || 1;
    normals.set([nx / len, ny / len, nz / len], i * 3);
  }
  const idx = p.count < 65536 ? Uint16Array.from(index.array as ArrayLike<number>) : Uint32Array.from(index.array as ArrayLike<number>);

  const glb = writeGlb({
    positions, normals, indices: idx,
    min: [bb.min.x, bb.min.y, bb.min.z], max: [bb.max.x, bb.max.y, bb.max.z],
    scale: UNIT_TO_METRES[unit] ?? 0.001,
    upAxis: opts.upAxis || 'z',
  });
  return {
    glb,
    stats: {
      format, sourceTriangles, vertices: p.count, triangles: idx.length / 3,
      bbox: { min: [bb.min.x, bb.min.y, bb.min.z], max: [bb.max.x, bb.max.y, bb.max.z], size }, unit,
    },
  };
}

type GlbInput = {
  positions: Float32Array; normals: Float32Array; indices: Uint16Array | Uint32Array;
  min: number[]; max: number[]; scale: number; upAxis: 'z' | 'y';
};

const pad4 = (n: number) => (n + 3) & ~3;

// Minimal, dependency-free glTF 2.0 binary writer (one mesh, one primitive, one material).
export function writeGlb(g: GlbInput): Uint8Array {
  const posBytes = g.positions.byteLength;
  const nrmBytes = g.normals.byteLength;
  const idxBytes = g.indices.byteLength;
  const posOff = 0;
  const nrmOff = pad4(posOff + posBytes);
  const idxOff = pad4(nrmOff + nrmBytes);
  const binLen = pad4(idxOff + idxBytes);
  const bin = new Uint8Array(binLen);
  bin.set(new Uint8Array(g.positions.buffer, g.positions.byteOffset, posBytes), posOff);
  bin.set(new Uint8Array(g.normals.buffer, g.normals.byteOffset, nrmBytes), nrmOff);
  bin.set(new Uint8Array(g.indices.buffer, g.indices.byteOffset, idxBytes), idxOff);

  const s = Math.SQRT1_2;
  const node: Record<string, unknown> = { name: 'lamp', mesh: 0, scale: [g.scale, g.scale, g.scale] };
  if (g.upAxis === 'z') node.rotation = [-s, 0, 0, s]; // −90° about X: Z-up → Y-up

  const json = {
    asset: { version: '2.0', generator: 'LUMARQ STL converter' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [node],
    meshes: [{ name: 'lamp', primitives: [{ attributes: { POSITION: 0, NORMAL: 1 }, indices: 2, material: 0, mode: 4 }] }],
    materials: [{
      name: RECOLOUR_MATERIAL,
      pbrMetallicRoughness: { baseColorFactor: [0.957, 0.949, 0.925, 1], metallicFactor: 0, roughnessFactor: 0.85 },
      doubleSided: true,
    }],
    buffers: [{ byteLength: binLen }],
    bufferViews: [
      { buffer: 0, byteOffset: posOff, byteLength: posBytes, byteStride: 12, target: 34962 },
      { buffer: 0, byteOffset: nrmOff, byteLength: nrmBytes, byteStride: 12, target: 34962 },
      { buffer: 0, byteOffset: idxOff, byteLength: idxBytes, target: 34963 },
    ],
    accessors: [
      { bufferView: 0, componentType: 5126, count: g.positions.length / 3, type: 'VEC3', min: g.min, max: g.max },
      { bufferView: 1, componentType: 5126, count: g.normals.length / 3, type: 'VEC3' },
      { bufferView: 2, componentType: g.indices instanceof Uint16Array ? 5123 : 5125, count: g.indices.length, type: 'SCALAR' },
    ],
  };
  const jsonBytes = new TextEncoder().encode(JSON.stringify(json));
  const jsonLen = pad4(jsonBytes.length);
  const total = 12 + 8 + jsonLen + 8 + binLen;
  const out = new Uint8Array(total);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, 0x46546c67, true); // 'glTF'
  dv.setUint32(4, 2, true);
  dv.setUint32(8, total, true);
  dv.setUint32(12, jsonLen, true);
  dv.setUint32(16, 0x4e4f534a, true); // 'JSON'
  out.set(jsonBytes, 20);
  for (let i = 20 + jsonBytes.length; i < 20 + jsonLen; i++) out[i] = 0x20;
  const binStart = 20 + jsonLen;
  dv.setUint32(binStart, binLen, true);
  dv.setUint32(binStart + 4, 0x004e4942, true); // 'BIN\0'
  out.set(bin, binStart + 8);
  return out;
}
