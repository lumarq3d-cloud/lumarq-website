import type { Theme } from '@/lib/types';
const HEX = /^#[0-9a-fA-F]{6}$/;
// Converts admin-editable theme tokens to CSS variables (only valid HEX values pass through).
export function themeStyle(theme: Partial<Theme>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(theme)) if (typeof v === 'string' && HEX.test(v)) out[`--lq-${k}`] = v;
  return out;
}
