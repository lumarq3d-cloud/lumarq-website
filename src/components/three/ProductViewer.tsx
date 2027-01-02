'use client';
// Interactive 3D lamp viewer (React Three Fiber).
// Colour and finish changes act on the lamp's real material: on load, each recolourable
// material is replaced by a *copy* (MeshPhysicalMaterial) whose colour, roughness, metalness and
// clearcoat follow the customer's selection. The model file itself is never modified.
import { Canvas, useThree } from '@react-three/fiber';
import { Bounds, ContactShadows, Environment, Lightformer, OrbitControls, useBounds, useGLTF } from '@react-three/drei';
import { Component, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import type { ModelSettings } from '@/lib/types';
import type { RoomKind } from '@/lib/rooms';
import { Ambient, buildGlow, isRoom, LampGlow, placeLamp, preloadRoom, RoomBackdrop, RoomStage, type ViewerApi } from './LampLight';

export type FinishParams = { roughness: number; metalness: number; clearcoat: number };
type Props = {
  url: string; colour: string; finish: FinishParams; recolourMaterials?: string[];
  /** Second colour for the parts listed as `name:2` in the recolourable materials (e.g. the shade). Empty = keep the model's own colour. */
  accentColour?: string | null;
  /** Where the lamp belongs (lib/rooms.ts) and its largest real measurement in metres. */
  kind?: RoomKind; realSize?: number | null;
  settings?: ModelSettings; fallbackImage?: string | null; label: string; onReady?: () => void;
};

function applyFinish(m: THREE.MeshPhysicalMaterial, colour: string, f: FinishParams) {
  m.color.set(colour);
  if (m.transparent) { m.roughness = 0.22; m.metalness = 0; m.envMapIntensity = 1.1; return; } // see-through shades stay clear in every finish
  m.roughness = f.roughness;
  m.metalness = f.metalness;
  m.clearcoat = f.clearcoat;
  m.clearcoatRoughness = 0.15;
  m.envMapIntensity = 1.1;
}

/**
 * Which materials follow the customer's colour. If the saved names are not in this file (a new 3D file with other
 * part names was uploaded), the shade is found by name instead, so the colour buttons always work.
 */
function colourNames(scene: THREE.Object3D, saved: string[]): Set<string> {
  const all = new Set<string>();
  scene.traverse((o) => { const m = (o as THREE.Mesh).material; if (m) for (const x of Array.isArray(m) ? m : [m]) all.add(x.name); });
  const list = [...all], found = list.filter((n) => saved.includes(n));
  if (!saved.length) return all; // nothing saved: the whole lamp is recoloured
  if (found.length) return new Set(found);
  const shade = list.filter((n) => /shade|body/i.test(n));
  const parts = shade.length ? shade : list.filter((n) => !/bulb|cable|cord|wire|rope|fitting|socket|metal/i.test(n));
  return new Set(parts.length ? parts : list);
}

function LampModel({ url, colour, accentColour, finish, recolourMaterials, settings, kind = 'light', realSize, lightOn, reduced }: Pick<Props, 'url' | 'colour' | 'accentColour' | 'finish' | 'recolourMaterials' | 'settings' | 'kind' | 'realSize'> & { lightOn: boolean; reduced: boolean }) {
  const gltf = useGLTF(url);
  // Primitive keys so the clone is rebuilt only when these values really change.
  const recolourKey = (recolourMaterials || []).join('|');
  const rotationKey = (settings?.rotation || []).join(',');
  const scaleValue = settings?.scale;
  const glowKey = (settings?.glow || []).join('|');
  const { scene, materials, glow, accents } = useMemo(() => {
    const scene = gltf.scene.clone(true);
    const saved = recolourKey ? recolourKey.split('|') : [];
    const accentNames = new Set(saved.filter((n) => n.endsWith(':2')).map((n) => n.slice(0, -2)));
    const primary = saved.filter((n) => !n.endsWith(':2'));
    const base = accentNames.size && !primary.length ? new Set<string>() : colourNames(scene, primary);
    const names = new Set<string>([...base].filter((n) => !accentNames.has(n)));
    accentNames.forEach((n) => names.add(n));
    const accents = new Set<THREE.MeshPhysicalMaterial>();
    const materials: THREE.MeshPhysicalMaterial[] = [];
    const cache = new Map<THREE.Material, THREE.MeshPhysicalMaterial>();
    scene.traverse((o) => {
      if ((o as THREE.Light).isLight) o.visible = false; // the site has its own light switch
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = true; mesh.receiveShadow = false; // self-shadowing on thin printed shells causes banding
      const swap = (src: THREE.Material) => {
        if (!names.has(src.name)) return src;
        if (!cache.has(src)) {
          const s = src as THREE.MeshStandardMaterial;
          const m = new THREE.MeshPhysicalMaterial({ name: src.name, side: THREE.DoubleSide, map: s.map ?? null, normalMap: s.normalMap ?? null, aoMap: s.aoMap ?? null });
          // Clear parts keep letting you see inside: a tinted, see-through wall (also right in front of the room picture).
          if ((src as THREE.MeshPhysicalMaterial).transmission > 0) { m.transparent = true; m.opacity = 0.6; m.depthWrite = false; }
          m.userData.origColour = `#${(s.color ?? new THREE.Color('#ffffff')).getHexString()}`;
          if (accentNames.has(src.name)) accents.add(m);
          cache.set(src, m); materials.push(m);
        }
        return cache.get(src)!;
      };
      mesh.material = Array.isArray(mesh.material) ? mesh.material.map(swap) : swap(mesh.material);
    });
    if (rotationKey) scene.rotation.set(...(rotationKey.split(',').map((d) => (Number(d) * Math.PI) / 180) as [number, number, number]));
    if (scaleValue && scaleValue > 0) scene.scale.multiplyScalar(scaleValue);
    const lamp = isRoom(kind) ? placeLamp(scene, kind, realSize) : scene;
    return { scene: lamp, materials, accents, glow: kind !== 'off' ? buildGlow(lamp, materials, glowKey ? glowKey.split('|') : undefined) : null };
  }, [gltf, recolourKey, rotationKey, scaleValue, kind, realSize, glowKey]);

  useEffect(() => {
    // Three.js materials are mutable GPU objects: updating them in place is the intended API.
    for (const m of materials) applyFinish(m, accents.has(m) ? (accentColour || (m.userData.origColour as string)) : colour, finish);
  }, [materials, accents, colour, accentColour, finish.roughness, finish.metalness, finish.clearcoat]);

  useEffect(() => () => materials.forEach((m) => m.dispose()), [materials]);
  return <LampGlow glow={glow} on={lightOn} reduced={reduced}><primitive object={scene} /></LampGlow>;
}

function Studio({ preset }: { preset: ModelSettings['environment'] }) {
  const warm = preset === 'warm' || preset === 'night';
  return (
    <Environment resolution={256} frames={1}>
      <Lightformer form="rect" intensity={preset === 'night' ? 1.2 : 2.2} color={warm ? '#ffe7c4' : '#ffffff'} position={[0, 5, -2]} scale={[10, 3, 1]} />
      <Lightformer form="rect" intensity={1.4} color="#ffffff" position={[-5, 1, 2]} rotation-y={Math.PI / 2} scale={[6, 4, 1]} />
      <Lightformer form="rect" intensity={warm ? 1.6 : 1} color={warm ? '#e6b878' : '#f4f0e8'} position={[5, 1, 1]} rotation-y={-Math.PI / 2} scale={[6, 4, 1]} />
      <Lightformer form="ring" intensity={1.2} color="#ffffff" position={[0, 2, 5]} scale={3} />
    </Environment>
  );
}

// Exposes camera controls to the toolbar (reset, keyboard rotate/zoom).
function ControlsBridge({ apiRef }: { apiRef: React.RefObject<ViewerApi | null> }) {
  const bounds = useBounds();
  const { camera, controls } = useThree();
  useEffect(() => {
    apiRef.current = {
      reset: () => bounds.refresh().clip().fit(),
      rotate: (azimuth, polar) => {
        const c = controls as unknown as OrbitControlsImpl | null; if (!c) return;
        const offset = camera.position.clone().sub(c.target);
        const s = new THREE.Spherical().setFromVector3(offset);
        s.theta += azimuth; s.phi = THREE.MathUtils.clamp(s.phi + polar, c.minPolarAngle + 0.01, c.maxPolarAngle - 0.01);
        camera.position.copy(c.target).add(new THREE.Vector3().setFromSpherical(s));
        c.update();
      },
      zoom: (factor) => {
        const c = controls as unknown as OrbitControlsImpl | null; if (!c) return;
        const offset = camera.position.clone().sub(c.target).multiplyScalar(factor);
        const d = THREE.MathUtils.clamp(offset.length(), c.minDistance, c.maxDistance);
        camera.position.copy(c.target).add(offset.setLength(d)); c.update();
      },
    };
  }, [apiRef, bounds, camera, controls]);
  return null;
}

class ViewerBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

function hasWebGL() {
  try { const c = document.createElement('canvas'); return Boolean(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}

export default function ProductViewer({ url, colour, accentColour, finish, recolourMaterials, settings = {}, kind = 'light', realSize, fallbackImage, label, onReady }: Props) {
  const wrap = useRef<HTMLDivElement>(null);
  const api = useRef<ViewerApi | null>(null);
  // This component only renders in the browser (loaded with ssr: false), so these can be read once.
  const [webgl] = useState(() => hasWebGL());
  const [reduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [spin, setSpin] = useState(() => Boolean(settings.autoRotate) && !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [full, setFull] = useState(false);
  const extras = kind !== 'off';
  const [roomOn, setRoom] = useState(false);
  const [lightOn, setLight] = useState(false);
  const place = isRoom(kind) ? kind : null;
  const room = roomOn ? place : null, light = extras && lightOn;
  const long = place === 'pendant' && (realSize ?? 0) > 1; // e.g. a linear light over a table
  const early = useRef<HTMLImageElement[]>([]);
  useEffect(() => { if (place) early.current = preloadRoom(place); }, [place]);
  const turn = useRef(0); // lamp angle in Room view
  const dragX = useRef<number | null>(null);
  useEffect(() => {
    const onFs = () => setFull(document.fullscreenElement === wrap.current);
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  const fallback = (
    <div className="absolute inset-0 grid place-items-center bg-linen text-center">
      {fallbackImage ? <img src={fallbackImage} alt={label} className="h-full w-full object-cover" /> : null}
      <p className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-ivory/90 px-3 py-2 text-xs">3D view isn’t available on this device — showing a photograph.</p>
    </div>
  );
  if (webgl === false) return <div className="relative h-full w-full">{fallback}</div>;

  const onKey = (e: React.KeyboardEvent) => {
    const a = api.current; if (!a) return;
    const step = 0.18;
    if (e.key === 'ArrowLeft') a.rotate(step, 0); else if (e.key === 'ArrowRight') a.rotate(-step, 0);
    else if (e.key === 'ArrowUp') a.rotate(0, -step); else if (e.key === 'ArrowDown') a.rotate(0, step);
    else if (e.key === '+' || e.key === '=') a.zoom(0.85); else if (e.key === '-') a.zoom(1.18);
    else if (e.key === '0' || e.key.toLowerCase() === 'r') a.reset(); else return;
    e.preventDefault();
  };
  const toggleFull = async () => {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await wrap.current?.requestFullscreen?.().catch(() => undefined);
  };
  const bg = settings.background && /^#[0-9a-f]{6}$/i.test(settings.background) ? settings.background : '#20211F';

  const lamp = <LampModel url={url} colour={colour} accentColour={accentColour} finish={finish} recolourMaterials={recolourMaterials} settings={settings} kind={kind} realSize={realSize} lightOn={light} reduced={reduced} />;
  const drag = room ? {
    onPointerDown: (e: React.PointerEvent) => { if (!(e.target as HTMLElement).closest('button')) dragX.current = e.clientX; },
    onPointerMove: (e: React.PointerEvent) => { if (dragX.current === null) return; turn.current += (e.clientX - dragX.current) * 0.01; dragX.current = e.clientX; },
    onPointerUp: () => { dragX.current = null; }, onPointerLeave: () => { dragX.current = null; }, onPointerCancel: () => { dragX.current = null; },
  } : {};

  return (
    <div ref={wrap} {...drag} className={`on-dark relative overflow-hidden h-full w-full select-none ${room ? 'touch-pan-y' : 'touch-none'}`} style={{ containerType: 'size', background: `radial-gradient(circle at 50% 40%, color-mix(in srgb, ${bg} 82%, #fff) 0%, ${bg} 70%)` }}
      tabIndex={0} role="application" aria-roledescription="3D viewer" onKeyDown={onKey} data-cursor="ROTATE"
      aria-label={`${label}, 3D view. Drag or use arrow keys to rotate${room ? '' : ', plus and minus to zoom'}, R to reset.`}>
      {/* The room images are 3:2. In a wider box the room fills the width and loses a little at the top and bottom (up to 1.25x).
          Long pendants need a frame at least 1.2 times as wide as it is tall, so on phones their ends are not cut off. */}
      <div className={room ? `absolute left-1/2 top-1/2 ${long ? 'h-[min(83.33cqw,max(100cqh,min(66.67cqw,125cqh)))]' : 'h-[max(100cqh,min(66.67cqw,125cqh))]'} w-full max-w-[187.5cqh] -translate-x-1/2 -translate-y-1/2` : 'absolute inset-0'}>
      {room && <RoomBackdrop kind={room} on={light} colour={colour} />}
      <ViewerBoundary fallback={fallback}>
        <Canvas key={room ? 'room' : 'plain'} shadows dpr={[1, 2]} camera={{ position: settings.camera || [0.6, 0.35, 0.9], fov: 35, near: 0.01, far: 100 }}
          gl={{ antialias: true, preserveDrawingBuffer: false, toneMapping: THREE.ACESFilmicToneMapping, outputColorSpace: THREE.SRGBColorSpace }}
          onCreated={() => onReady?.()}>
          <Suspense fallback={null}>
            <Studio preset={settings.environment} />
            <Ambient level={light ? 0.45 : room ? 0.7 : 1} reduced={reduced}>
              <ambientLight intensity={0.15} />
              <directionalLight position={room ? [-3, 2, 2] : [2, 4, 3]} intensity={room ? 0.5 : 1.2} castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.03} />
            </Ambient>
            {room ? <RoomStage kind={room} apiRef={api} turn={turn} spin={spin}>{lamp}</RoomStage> : (
              <Bounds fit clip observe margin={1.6}>
                {lamp}
                <ControlsBridge apiRef={api} />
              </Bounds>
            )}
            {!room && place !== 'pendant' && place !== 'wall' && <ContactShadows position={[0, -0.001, 0]} opacity={0.45} scale={4} blur={2.6} far={2} frames={reduced ? 1 : Infinity} />}
          </Suspense>
          {!room && <OrbitControls makeDefault enableDamping={!reduced} autoRotate={spin} autoRotateSpeed={1.2}
            minDistance={settings.minDistance ?? 0.05} maxDistance={settings.maxDistance ?? 20}
            minPolarAngle={((settings.minPolarAngle ?? 10) * Math.PI) / 180} maxPolarAngle={((settings.maxPolarAngle ?? 150) * Math.PI) / 180} />}
        </Canvas>
      </ViewerBoundary>
      </div>
      {extras && (
        <div data-cursor="" className="absolute left-3 right-3 top-3 flex justify-between gap-2 text-ivory">
          {place && <div role="group" aria-label="Background" className="flex bg-black/55 p-1 backdrop-blur">
            <TextButton pressed={!room} onClick={() => setRoom(false)}>Plain</TextButton>
            <TextButton pressed={Boolean(room)} onClick={() => setRoom(true)}>Room</TextButton>
          </div>}
          <div className="ml-auto bg-black/55 p-1 backdrop-blur"><TextButton pressed={light} onClick={() => setLight((v) => !v)}>
            <span aria-hidden className={`mr-2 inline-block h-2.5 w-2.5 rounded-full border border-current ${light ? 'bg-current' : ''}`} />Light {light ? 'on' : 'off'}
          </TextButton></div>
        </div>
      )}
      <div data-cursor="" className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-1 bg-black/45 p-1 text-ivory backdrop-blur">
        <ToolButton label="Rotate left" onClick={() => api.current?.rotate(0.35, 0)}>⟲</ToolButton>
        {!room && <ToolButton label="Zoom in" onClick={() => api.current?.zoom(0.8)}>+</ToolButton>}
        {!room && <ToolButton label="Zoom out" onClick={() => api.current?.zoom(1.25)}>−</ToolButton>}
        <ToolButton label="Reset view" onClick={() => api.current?.reset()}>⌂</ToolButton>
        {!reduced && <ToolButton label={spin ? 'Stop rotation' : 'Rotate automatically'} pressed={spin} onClick={() => setSpin((s) => !s)}>↻</ToolButton>}
        <ToolButton label={full ? 'Exit full screen' : 'Full screen'} onClick={toggleFull}>{full ? '⤡' : '⤢'}</ToolButton>
      </div>
    </div>
  );
}

function TextButton({ onClick, pressed, children }: { onClick: () => void; pressed: boolean; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={pressed}
      className={`h-10 px-4 text-xs font-semibold uppercase tracking-[0.12em] transition ${pressed ? 'bg-ivory text-ink' : 'hover:bg-white/15'}`}>{children}</button>
  );
}

function ToolButton({ label, onClick, pressed, children }: { label: string; onClick: () => void; pressed?: boolean; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} title={label} aria-pressed={pressed}
      className={`grid h-10 w-10 place-items-center text-lg leading-none transition hover:bg-white/15 ${pressed ? 'bg-white/20' : ''}`}>{children}</button>
  );
}
