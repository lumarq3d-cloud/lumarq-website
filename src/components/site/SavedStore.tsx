'use client';
import { useSyncExternalStore } from 'react';

// Wishlist, comparison list and recently viewed products live only in the visitor's browser.
type Key = 'saved' | 'compare' | 'recent';
const LIMIT: Record<Key, number> = { saved: 60, compare: 4, recent: 12 };
const listeners = new Set<() => void>();
const cacheMap = new Map<string, string[]>();

function read(key: Key): string[] {
  const storageKey = `lumarq:${key}`;
  try {
    const raw = window.localStorage.getItem(storageKey) || '[]';
    const prev = cacheMap.get(storageKey);
    if (prev && JSON.stringify(prev) === raw) return prev;
    const parsed = JSON.parse(raw);
    const val = Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
    cacheMap.set(storageKey, val);
    return val;
  } catch { return []; }
}
function write(key: Key, ids: string[]) {
  try { window.localStorage.setItem(`lumarq:${key}`, JSON.stringify(ids.slice(0, LIMIT[key]))); } catch { /* storage unavailable */ }
  listeners.forEach((l) => l());
}
const EMPTY: string[] = [];
export function useList(key: Key) {
  return useSyncExternalStore(
    (cb) => { listeners.add(cb); const onStorage = () => cb(); window.addEventListener('storage', onStorage); return () => { listeners.delete(cb); window.removeEventListener('storage', onStorage); }; },
    () => read(key),
    () => EMPTY,
  );
}
export const lists = {
  toggle(key: Key, id: string) { const cur = read(key); write(key, cur.includes(id) ? cur.filter((x) => x !== id) : [id, ...cur]); },
  remove(key: Key, id: string) { write(key, read(key).filter((x) => x !== id)); },
  pushRecent(id: string) { write('recent', [id, ...read('recent').filter((x) => x !== id)]); },
  clear(key: Key) { write(key, []); },
  isFull(key: Key) { return read(key).length >= LIMIT[key]; },
};

export function SaveButton({ id, name, variant = 'icon' }: { id: string; name: string; variant?: 'icon' | 'text' }) {
  const saved = useList('saved').includes(id);
  if (variant === 'text') {
    return (
      <button type="button" onClick={() => lists.toggle('saved', id)} aria-pressed={saved} className="btn btn-ghost w-full">
        <Heart filled={saved} /> {saved ? 'Saved' : 'Save'}
      </button>
    );
  }
  return (
    <button type="button" onClick={() => lists.toggle('saved', id)} aria-pressed={saved}
      aria-label={saved ? `Remove ${name} from saved` : `Save ${name}`}
      className="grid h-10 w-10 place-items-center rounded-full bg-ivory/80 text-ink backdrop-blur transition hover:bg-ivory">
      <Heart filled={saved} />
    </button>
  );
}
function Heart({ filled }: { filled: boolean }) {
  return <svg width="18" height="18" viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.4" aria-hidden><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z" /></svg>;
}
