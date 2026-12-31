import type { ModelSettings } from './types';

/** How a lamp is shown in the 3D view: which room it stands or hangs in, or only the light switch, or neither. */
export type RoomKind = 'pendant' | 'table' | 'floor' | 'wall' | 'light' | 'off';

type LampInfo = {
  category?: { slug?: string | null; name?: string | null } | null;
  subcategory?: { slug?: string | null; name?: string | null } | null;
  installation_type?: string | null; name?: string | null;
};

const RULES: [RegExp, RoomKind][] = [
  [/wall|sconce/, 'wall'], [/floor|standing/, 'floor'], [/table|desk|bedside/, 'table'], [/pendant|chandelier|ceiling|hang|suspen/, 'pendant'],
];

/** Every lamp gets the light switch and a room by default. The room follows its category, unless 3D settings say otherwise. */
export function roomFor(lamp: LampInfo, settings?: ModelSettings | null): RoomKind {
  if (settings?.room && settings.room !== 'auto') return settings.room;
  const texts = [lamp.category, lamp.subcategory].map((c) => `${c?.slug || ''} ${c?.name || ''}`).concat(lamp.installation_type || '', lamp.name || '');
  for (const text of texts) for (const [rule, kind] of RULES) if (rule.test(text.toLowerCase())) return kind;
  return 'light';
}
/** The product's largest measurement in metres, used to bring 3D files without a real scale to true size. */
export function largestMetres(p: { height?: number | null; width?: number | null; depth?: number | null; diameter?: number | null; dimension_unit?: string | null }) {
  const n = Math.max(...[p.height, p.width, p.depth, p.diameter].map((v) => Number(v) || 0));
  return n > 0 ? n * ({ mm: 0.001, cm: 0.01, in: 0.0254 }[p.dimension_unit || 'mm'] ?? 0.001) : null;
}