'use client';
/* eslint-disable react-hooks/immutability -- three.js objects are mutable by design and are updated every frame */
// Light on/off and Room view for the 3D lamp viewer.
// The room is a pair of pre-rendered images (lamp off / lamp on) made with exactly the camera below,
// so a pendant whose origin is the top of its shade hangs at its true size above the table.
import { createPortal, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import * as THREE from 'three';

const ROOM = {
  off: '/rooms/dining-off.webp', on: '/rooms/dining-on.webp',
  fov: 2 * THREE.MathUtils.radToDeg(Math.atan(0.65 / 2.6)), distance: 2.6, eye: -0.28, // metres from the top of the shade
};
const WARM = new THREE.Color(1, 0.85, 0.64);

export type Glow = { uniforms: { uOn: { value: number }; uBulb: { value: THREE.Vector3 }; uReach: { value: number } }; centre: THREE.Vector3; bulbs: THREE.MeshStandardMaterial[] };
export type ViewerApi = { reset: () => void; rotate: (azimuth: number, polar: number) => void; zoom: (factor: number) => void };

/** Makes the shade material glow as if lit from the bulb: brighter close to it and where the wall faces it. */
export function buildGlow(scene: THREE.Object3D, shades: THREE.MeshPhysicalMaterial[]): Glow {
  const shadeBox = new THREE.Box3(), bulbBox = new THREE.Box3(), bulbs: THREE.MeshStandardMaterial[] = [];
  scene.updateMatrixWorld(true);
  scene.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || Array.isArray(mesh.material)) return;
    if (shades.includes(mesh.material as THREE.MeshPhysicalMaterial)) shadeBox.expandByObject(mesh);
    if (mesh.material.name === 'bulb') {
      bulbBox.expandByObject(mesh);
      const m = (mesh.material as THREE.MeshStandardMaterial).clone(); mesh.material = m; mesh.castShadow = false; bulbs.push(m);
    }
  });
  const centre = (bulbBox.isEmpty() ? shadeBox : bulbBox).getCenter(new THREE.Vector3());
  const size = shadeBox.getSize(new THREE.Vector3());
  const uniforms = { uOn: { value: 0 }, uBulb: { value: centre.clone() }, uReach: { value: Math.max(0.02, (size.x + size.z) / 4) } };
  for (const m of shades) {
    m.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vGlowPos;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvGlowPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vGlowPos;\nuniform float uOn;\nuniform vec3 uBulb;\nuniform float uReach;')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          vec3 toBulb = uBulb - vGlowPos;
          float reach = length(toBulb) / uReach;
          float facing = abs(dot(inverseTransformDirection(normal, viewMatrix), normalize(toBulb)));
          float peak = max(max(diffuseColor.r, diffuseColor.g), max(diffuseColor.b, 0.01));
          vec3 lit = pow(diffuseColor.rgb / peak, vec3(1.35)) * pow(peak, 0.75) * vec3(${WARM.r.toFixed(3)}, ${WARM.g.toFixed(3)}, ${WARM.b.toFixed(3)});
          totalEmissiveRadiance += uOn * lit * (0.2 + 0.8 * facing * facing) * 1.3 / (0.45 + 0.55 * reach * reach);`);
    };
    m.customProgramCacheKey = () => 'lumarq-glow';
    m.needsUpdate = true;
  }
  return { uniforms, centre, bulbs };
}

/** Fades the lamp between off and on, and keeps the glow centred on the bulb while the lamp turns. */
export function LampGlow({ glow, on, reduced, children }: { glow: Glow | null; on: boolean; reduced: boolean; children: ReactNode }) {
  const group = useRef<THREE.Group>(null);
  const scene = useThree((s) => s.scene);
  const level = useRef(0);
  const halo = useRef<THREE.Sprite>(null);
  const texture = useMemo(() => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d')!; const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,214,160,.75)'); g.addColorStop(0.35, 'rgba(255,205,145,.28)'); g.addColorStop(1, 'rgba(255,200,140,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }, []);
  useEffect(() => () => texture.dispose(), [texture]);
  useEffect(() => () => glow?.bulbs.forEach((m) => m.dispose()), [glow]);
  useFrame((s, dt) => {
    if (!glow || !group.current) return;
    level.current = reduced ? Number(on) : THREE.MathUtils.damp(level.current, Number(on), 6, dt);
    const l = level.current;
    glow.uniforms.uOn.value = l;
    glow.uniforms.uBulb.value.copy(glow.centre);
    group.current.localToWorld(glow.uniforms.uBulb.value);
    for (const m of glow.bulbs) { m.emissive.setRGB(1, 0.85, 0.62); m.emissiveIntensity = 0.02 + 5 * l; }
    if (halo.current) { const b = glow.uniforms.uBulb.value; halo.current.position.copy(b).sub(s.camera.position).setLength(glow.uniforms.uReach.value * 1.6).add(b); halo.current.visible = l > 0.01; (halo.current.material as THREE.SpriteMaterial).opacity = 0.6 * l; }
  });
  const spread = glow ? glow.uniforms.uReach.value * 8 : 1;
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
export function RoomStage({ apiRef, turn, spin, children }: { apiRef: React.RefObject<ViewerApi | null>; turn: React.RefObject<number>; spin: boolean; children: ReactNode }) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  const group = useRef<THREE.Group>(null);
  useEffect(() => {
    camera.position.set(0, ROOM.eye, ROOM.distance); camera.lookAt(0, ROOM.eye, 0);
    camera.fov = ROOM.fov; camera.updateProjectionMatrix();
  }, [camera, size]);
  useEffect(() => {
    apiRef.current = { reset: () => { turn.current = 0; }, rotate: (a) => { turn.current -= a; }, zoom: () => undefined };
  }, [apiRef, turn]);
  useFrame((_, dt) => {
    if (spin) turn.current += dt * 0.25;
    if (group.current) group.current.rotation.y = THREE.MathUtils.damp(group.current.rotation.y, turn.current, 9, dt);
  });
  return <group ref={group}>{children}</group>;
}

/** The two room images, cross-fading with the lamp, plus a light tint of the shade colour on the wall. */
export function RoomBackdrop({ on, colour }: { on: boolean; colour: string }) {
  const img = 'absolute inset-0 h-full w-full object-cover transition-opacity duration-500 motion-reduce:transition-none';
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <img src={ROOM.off} alt="" draggable={false} className={img} />
      <img src={ROOM.on} alt="" draggable={false} className={`${img} ${on ? 'opacity-100' : 'opacity-0'}`} />
      <div className={`${img} ${on ? 'opacity-100' : 'opacity-0'}`} style={{ mixBlendMode: 'multiply', background: `radial-gradient(circle at 50% 37%, color-mix(in srgb, ${colour} 38%, #fff) 0%, #fff 62%)` }} />
    </div>
  );
}
