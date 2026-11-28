/* eslint-disable @typescript-eslint/no-explicit-any */
import { writeFileSync } from 'node:fs';
import { DEMO_LAMPS, toBinaryStl } from '/home/claude/lumarq/scripts/lib/demo-lamps';
import { convertStlToGlb, ModelConversionError } from '/home/claude/lumarq/src/lib/three/stl-to-glb';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
for (const l of DEMO_LAMPS) {
  const stl = toBinaryStl(l.build());
  const ab = stl.buffer.slice(stl.byteOffset, stl.byteOffset + stl.byteLength);
  const t0 = Date.now();
  const r = convertStlToGlb(ab as ArrayBuffer);
  writeFileSync(`/tmp/lq/${l.key}.stl`, stl); writeFileSync(`/tmp/lq/${l.key}.glb`, r.glb);
  await new Promise<void>((res, rej) => new GLTFLoader().parse(r.glb.buffer as ArrayBuffer, '', (g) => {
    let mats = 0; g.scene.traverse((o: any) => { if (o.isMesh) mats++; }); 
    console.log(l.key, 'stl', (stl.length/1024).toFixed(0)+'KB', 'glb', (r.glb.length/1024).toFixed(0)+'KB', 'tris', r.stats.sourceTriangles, '->', r.stats.triangles, 'verts', r.stats.vertices, 'size mm', r.stats.bbox.size.map(n=>n.toFixed(0)).join('x'), 'meshes', mats, Date.now()-t0+'ms'); res(); }, rej));
}
for (const bad of [new ArrayBuffer(0), new TextEncoder().encode('hello world not an stl').buffer, new ArrayBuffer(84)]) {
  try { convertStlToGlb(bad as ArrayBuffer); console.log('NO ERROR?!'); } catch (e) { console.log('rejected:', e instanceof ModelConversionError, (e as Error).message); }
}
