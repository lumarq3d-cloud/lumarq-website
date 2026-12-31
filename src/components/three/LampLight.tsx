'use client';
/* eslint-disable react-hooks/immutability -- three.js objects are mutable by design and are updated every frame */
// Light on/off and Room view for the 3D lamp viewer.
// Each room is a pair of pre-rendered images (lamp off / lamp on) made with exactly the camera below, and placeLamp
// puts any lamp file at the right spot and true size: hanging, on the table, on the floor or on the wall.
import { createPortal, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows } from '@react-three/drei';
import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import * as THREE from 'three';

// Metres. `half` = half the height the camera sees at the lamp; `eye` = camera height above the lamp's origin;
// `mid` = where the light sits in the picture. Origin: top of the shade (pendant) or the bottom of the lamp.
const ROOMS = {
  pendant: { name: 'dining', half: 0.65, distance: 2.6, eye: -0.28, mid: 37, maxHeight: 0.72, maxWidth: 1.5, base: 0 },
  table: { name: 'table', half: 0.4, distance: 1.6, eye: 0.2, mid: 58, maxHeight: 0.5, maxWidth: 0.62, base: 0 },
  floor: { name: 'living', half: 1.3, distance: 5.2, eye: 0.68, mid: 45, maxHeight: 1.65, maxWidth: 1.3, base: 0.012 },
  wall: { name: 'wall', half: 0.4, distance: 1.6, eye: 0, mid: 50, maxHeight: 0.5, maxWidth: 0.62, base: 0 },
};
export type Room = keyof typeof ROOMS;
export const isRoom = (kind: string): kind is Room => kind in ROOMS;
const CEILING = 0.42; // top of the ceiling cup above the shade; just outside the picture in Room view
const WARM = new THREE.Color(1, 0.85, 0.64);

export type Glow = { spots: { uBulb: { value: THREE.Vector3 } }[]; centres: THREE.Vector3[]; on: { value: number }; centre: THREE.Vector3; reach: number; bulbs: { m: THREE.MeshStandardMaterial; power: number }[] };
export type ViewerApi = { reset: () => void; rotate: (azimuth: number, polar: number) => void; zoom: (factor: number) => void };

/**
 * Puts the lamp at its spot: pendants hang from the origin (top of the shade), wall lamps are centred on it, other lamps stand on it.
 * Files without their own cable get the standard LUMARQ black cable, ceiling cup, holder and bulb.
 */
export function placeLamp(model: THREE.Object3D, kind: Room, realSize?: number | null): THREE.Group {
  const root = new THREE.Group(); root.add(model);
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model), size = box.getSize(new THREE.Vector3());
  const names: string[] = [];
  model.traverse((o) => { names.push(o.name); const m = (o as THREE.Mesh).material; for (const x of Array.isArray(m) ? m : m ? [m] : []) names.push(x.name); });
  const room = ROOMS[kind], largest = Math.max(size.x, size.y, size.z) || 1;
  const wired = kind === 'pendant' && names.some((n) => /cable|cord|rope|wire|canopy/i.test(n));
  // Files made in millimetres (or without a real scale) are brought to the product's own size.
  const off = realSize ? largest / realSize : 1;
  let scale = largest > 4 || largest < 0.03 || off > 8 || off < 0.125 ? (realSize || 0.3) / largest : 1;
  if (!wired) scale *= Math.min(1, room.maxHeight / (size.y * scale));
  scale *= Math.min(1, room.maxWidth / (Math.max(size.x, size.z) * scale));
  const readyMade = wired && scale === 1 && box.max.y > 0.37 && box.max.y < 0.5 && box.min.y < 0; // already hangs from the origin
  if (!readyMade) {
    const c = box.getCenter(new THREE.Vector3()).multiplyScalar(scale);
    model.scale.multiplyScalar(scale); model.position.multiplyScalar(scale);
    model.position.add(new THREE.Vector3(-c.x, wired ? CEILING - box.max.y * scale : kind === 'pendant' ? -box.max.y * scale : kind === 'wall' ? -c.y : -box.min.y * scale, -c.z));
  }
  if (kind === 'pendant' && !wired) {
    const black = new THREE.MeshStandardMaterial({ name: 'cable', color: '#1b1a19', roughness: 0.45 });
    const part = (g: THREE.BufferGeometry, y: number, m: THREE.Material) => { const o = new THREE.Mesh(g, m); o.position.y = y; root.add(o); };
    part(new THREE.CylinderGeometry(0.0034, 0.0034, CEILING - 0.05, 16), (CEILING + 0.03) / 2, black);
    part(new THREE.CylinderGeometry(0.006, 0.0185, 0.042, 32), 0.02, black);
    part(new THREE.CylinderGeometry(0.046, 0.05, 0.028, 64), CEILING - 0.014, black);
    if (size.y * scale > 0.1 && !names.some((n) => /bulb|glow|glass|diffus/i.test(n))) {
      part(new THREE.CylinderGeometry(0.0185, 0.0185, 0.04, 32), -0.021, black);
      part(new THREE.SphereGeometry(0.028, 32, 24), -0.066, new THREE.MeshStandardMaterial({ name: 'bulb', color: '#ffdba8', roughness: 0.4 }));
    }
  }
  return root;
}

/** Which materials light up: the ones named in 3D settings, else by name (shade, glass, opal…), else the recoloured ones. */
function litNames(meshes: THREE.Mesh[], recoloured: THREE.Material[], chosen?: string[]) {
  const all = new Set(meshes.map((m) => (m.material as THREE.Material).name));
  const pick = (test: (n: string) => boolean) => new Set([...all].filter((n) => !/bulb/i.test(n) && test(n)));
  const byChoice = pick((n) => Boolean(chosen?.includes(n))); if (byChoice.size) return byChoice;
  const byName = pick((n) => /shade|glow|glass|opal|diffus|globe|frost|moon/i.test(n)); if (byName.size) return byName;
  return new Set(recoloured.map((m) => m.name));
}

/** Makes the shade glow as if lit from the bulb: brighter close to it and where the wall faces it. */
export function buildGlow(scene: THREE.Object3D, recoloured: THREE.MeshPhysicalMaterial[], chosen?: string[]): Glow {
  scene.updateMatrixWorld(true);
  const meshes: THREE.Mesh[] = [], bulbs: Glow['bulbs'] = [], bulbBoxes: THREE.Box3[] = [];
  scene.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && !Array.isArray(m.material)) meshes.push(m); });
  const lit = litNames(meshes, recoloured, chosen);
  for (const mesh of meshes) if (/bulb/i.test((mesh.material as THREE.Material).name)) {
    bulbBoxes.push(new THREE.Box3().setFromObject(mesh));
    const m = (mesh.material as THREE.MeshStandardMaterial).clone(); mesh.material = m; mesh.castShadow = false; bulbs.push({ m, power: 5 });
  }
  const shades = meshes.filter((m) => lit.has((m.material as THREE.Material).name));
  const boxes = shades.map((m) => new THREE.Box3().setFromObject(m));
  const total = (list: THREE.Box3[]) => list.reduce((a, b) => a.union(b), new THREE.Box3());
  const middle = (list: THREE.Box3[]) => total(list).getCenter(new THREE.Vector3());
  const glow: Glow = { spots: [], centres: [], on: { value: 0 }, centre: boxes.length ? middle(bulbBoxes.length ? bulbBoxes : boxes) : new THREE.Vector3(), reach: 0.1, bulbs };
  const several = bulbBoxes.length > 1 && shades.length > 1; // e.g. three pendants in one file: each is lit by its own bulb
  const all = total(boxes).getSize(new THREE.Vector3());
  if (boxes.length) glow.reach = THREE.MathUtils.clamp((all.x + all.z) / 4, 0.03, 0.25);
  const done = new Map<THREE.Material, THREE.Material>();
  shades.forEach((mesh, i) => {
    const src = mesh.material as THREE.MeshPhysicalMaterial;
    if (!several && done.has(src)) { mesh.material = done.get(src)!; return; }
    const shared = recoloured.includes(src);
    let m = src;
    if (!shared || several) { m = src.clone(); mesh.material = m; if (shared) recoloured.push(m); } // never change the cached file
    done.set(src, m);
    if (m.emissiveMap) { // a printed picture that shines (e.g. a moon): plain picture when off, shining when on
      m.map = m.emissiveMap; m.color.set('#b9b2a4'); bulbs.push({ m, power: m.emissiveIntensity }); return;
    }
    m.emissive.set(0);
    if (m.transmission > 0) { m.transmission = 0; m.transparent = true; m.opacity = 0.8; } // clear shades: lighter to draw, and right in front of the room picture
    const own = several ? bulbBoxes.filter((b) => b.intersectsBox(boxes[i])) : [];
    const size = several ? boxes[i].getSize(new THREE.Vector3()) : all;
    const reach = Math.max(0.02, (size.x + size.z) / 4);
    const spot = { uBulb: { value: new THREE.Vector3() } };
    glow.spots.push(spot); glow.centres.push(own.length ? middle(own) : several ? middle([boxes[i]]) : glow.centre);
    // A lamp file can carry its own light colour (e.g. 3000 K) on a material; otherwise the standard warm one.
    const own3d = (m.userData as { lightColour?: string }).lightColour;
    const uniforms = { ...spot, uTint: { value: own3d ? new THREE.Color(own3d) : WARM }, uOn: glow.on, uReach: { value: reach }, uTall: { value: Math.min(1, reach / (size.y / 2 || 1)) } };
    m.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vGlowPos;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvGlowPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vGlowPos;\nuniform float uOn;\nuniform vec3 uBulb;\nuniform float uReach;\nuniform float uTall;\nuniform vec3 uTint;')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          vec3 toBulb = (uBulb - vGlowPos) * vec3(1.0, uTall, 1.0); // tall lamps are lit along their whole height
          float reach = length(toBulb) / uReach;
          float facing = abs(dot(inverseTransformDirection(normal, viewMatrix), normalize(toBulb)));
          float peak = max(max(diffuseColor.r, diffuseColor.g), max(diffuseColor.b, 0.01));
          vec3 lit = pow(diffuseColor.rgb / peak, vec3(1.35)) * pow(peak, 0.75) * uTint;
          totalEmissiveRadiance += uOn * lit * (0.2 + 0.8 * facing * facing) * 1.3 / (0.45 + 0.55 * reach * reach);`);
    };
    m.customProgramCacheKey = () => 'lumarq-glow';
    m.needsUpdate = true;
  });
  return glow;
}
/** Fades the lamp between off and on, and keeps the glow centred on the bulb while the lamp turns. */
export function LampGlow({ glow, on, reduced, children }: { glow: Glow | null; on: boolean; reduced: boolean; children: ReactNode }) {
  const group = useRef<THREE.Group>(null);
  const scene = useThree((s) => s.scene);
  const level = useRef(0);
  const halo = useRef<THREE.Sprite>(null);
  const at = useMemo(() => new THREE.Vector3(), []);
  const texture = useMemo(() => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d')!; const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,214,160,.75)'); g.addColorStop(0.35, 'rgba(255,205,145,.28)'); g.addColorStop(1, 'rgba(255,200,140,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }, []);
  useEffect(() => () => texture.dispose(), [texture]);
  useEffect(() => () => glow?.bulbs.forEach(({ m }) => m.dispose()), [glow]);
  useFrame((s, dt) => {
    if (!glow || !group.current) return;
    level.current = reduced ? Number(on) : THREE.MathUtils.damp(level.current, Number(on), 6, dt);
    const l = level.current;
    glow.on.value = l;
    glow.spots.forEach((s, i) => group.current!.localToWorld(s.uBulb.value.copy(glow.centres[i])));
    for (const { m, power } of glow.bulbs) { if (!m.emissiveMap) m.emissive.setRGB(1, 0.85, 0.62); m.emissiveIntensity = (m.emissiveMap ? 0 : 0.02) + power * l; }
    if (halo.current) { const b = group.current.localToWorld(at.copy(glow.centre)); halo.current.position.copy(b).sub(s.camera.position).setLength(glow.reach * 1.6).add(b); halo.current.visible = l > 0.01; (halo.current.material as THREE.SpriteMaterial).opacity = 0.6 * l; }
  });
  const spread = glow ? glow.reach * 8 : 1;
  return (
    <group ref={group}>
      {children}
      {/* Outside the lamp group, so the soft halo doesn't change how the lamp is framed. */}
      {glow && createPortal(<sprite ref={halo} scale={[spread, spread, 1]} renderOrder={-1} visible={false}>
        <spriteMaterial map={texture} transparent depthWrite={false} toneMapped={false} opacity={0} />
      </sprite>, scene)}
    </group>
  );
}

/** Dims the studio lights a little when the lamp is on, so its glow can be seen. */
export function Ambient({ level, reduced, children }: { level: number; reduced: boolean; children: ReactNode }) {
  const scene = useThree((s) => s.scene);
  const lights = useRef<THREE.Group>(null);
  const now = useRef(level);
  const base = useRef(new Map<THREE.Light, number>());
  useFrame((_, dt) => {
    now.current = reduced ? level : THREE.MathUtils.damp(now.current, level, 6, dt);
    scene.environmentIntensity = now.current;
    lights.current?.traverse((o) => {
      const l = o as THREE.Light; if (!l.isLight) return;
      if (!base.current.has(l)) base.current.set(l, l.intensity);
      l.intensity = base.current.get(l)! * now.current;
    });
  });
  return <group ref={lights}>{children}</group>;
}

/** Fixed camera that matches the room images. The lamp turns instead of the camera. */
export function RoomStage({ kind, apiRef, turn, spin, children }: { kind: Room; apiRef: React.RefObject<ViewerApi | null>; turn: React.RefObject<number>; spin: boolean; children: ReactNode }) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  const group = useRef<THREE.Group>(null);
  useEffect(() => {
    const { eye, distance, half } = ROOMS[kind];
    camera.position.set(0, eye, distance); camera.lookAt(0, eye, 0);
    camera.fov = 2 * THREE.MathUtils.radToDeg(Math.atan(half / distance)); camera.updateProjectionMatrix();
  }, [camera, size, kind]);
  useEffect(() => {
    apiRef.current = { reset: () => { turn.current = 0; }, rotate: (a) => { turn.current -= a; }, zoom: () => undefined };
  }, [apiRef, turn]);
  useFrame((_, dt) => {
    if (spin) turn.current += dt * 0.25;
    if (group.current) group.current.rotation.y = THREE.MathUtils.damp(group.current.rotation.y, turn.current, 9, dt);
  });
  const base = ROOMS[kind].base;
  return (
    <>
      <group ref={group} position-y={base}>{children}</group>
      {kind !== 'pendant' && kind !== 'wall' && <ContactShadows position={[0, base + 0.001, 0]} opacity={0.55} scale={ROOMS[kind].half * 1.6} blur={1.6} far={ROOMS[kind].half * 0.6} />}
      {/* On the wall the soft shadow falls behind the lamp, a little below it. */}
      {kind === 'wall' && <ContactShadows position={[0, -0.014, -0.06]} rotation={[Math.PI, 0, 0]} opacity={0.5} scale={ROOMS.wall.half * 1.6} blur={2.2} far={0.2} />}
    </>
  );
}

/** Fetch the room images early, so Room view opens at once. */
export function preloadRoom(kind: Room) {
  return ['off', 'on'].map((s) => { const i = new Image(); i.src = `/rooms/${ROOMS[kind].name}-${s}.webp`; return i; });
}

/** The two room images, cross-fading with the lamp, plus a light tint of the shade colour on the wall. */
export function RoomBackdrop({ kind, on, colour }: { kind: Room; on: boolean; colour: string }) {
  const { name, mid } = ROOMS[kind];
  const img = 'absolute inset-0 h-full w-full object-cover transition-opacity duration-500 motion-reduce:transition-none';
  return (
    // Wall colour underneath, so a slow connection never shows a white or black gap.
    <div aria-hidden className="pointer-events-none absolute inset-0 isolate overflow-hidden" style={{ background: on ? '#B0977A' : '#6B6153' }}>
      <img src={`/rooms/${name}-off.webp`} alt="" draggable={false} className={img} />
      <img src={`/rooms/${name}-on.webp`} alt="" draggable={false} className={`${img} ${on ? 'opacity-100' : 'opacity-0'}`} />
      <div className={`${img} ${on ? 'opacity-100' : 'opacity-0'}`} style={{ mixBlendMode: 'multiply', background: `radial-gradient(circle at 50% ${mid}%, color-mix(in srgb, ${colour} 38%, #fff) 0%, #fff 62%)` }} />
    </div>
  );
}
