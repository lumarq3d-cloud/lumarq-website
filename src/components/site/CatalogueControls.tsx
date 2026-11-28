'use client';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState, useTransition } from 'react';
import type { FacetGroup } from '@/lib/catalogue';

export function CatalogueControls({ facets, total, children }: { facets: FacetGroup[]; total: number; children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState(sp.get('q') || '');
  const drawerRef = useRef<HTMLDivElement>(null);

  const selected = (key: string) => (sp.get(key) || '').split(',').filter(Boolean);
  const push = (next: URLSearchParams) => {
    next.delete('page');
    const qs = next.toString();
    start(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  };
  const toggle = (key: string, value: string) => {
    const next = new URLSearchParams(sp.toString());
    const cur = selected(key);
    const vals = cur.includes(value) ? cur.filter((v) => v !== value) : [...cur, value];
    if (vals.length) next.set(key, vals.join(',')); else next.delete(key);
    push(next);
  };
  const setParam = (key: string, value: string) => { const next = new URLSearchParams(sp.toString()); if (value) next.set(key, value); else next.delete(key); push(next); };
  const clearAll = () => { setQ(''); start(() => router.replace(pathname, { scroll: false })); };

  useEffect(() => { const t = setTimeout(() => { if ((sp.get('q') || '') !== q) setParam('q', q.trim()); }, 350); return () => clearTimeout(t); }, [q]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (open) drawerRef.current?.querySelector<HTMLElement>('button, input')?.focus(); document.body.style.overflow = open ? 'hidden' : ''; }, [open]);

  const active = facets.flatMap((g) => g.options.filter((o) => selected(g.key).includes(o.value)).map((o) => ({ key: g.key, value: o.value, label: o.label })));
  const panel = (
    <div className="space-y-8">
      {facets.map((g) => (
        <fieldset key={g.key}>
          <legend className="eyebrow mb-3 text-graphite">{g.label}</legend>
          <ul className={g.key === 'colour' ? 'flex flex-wrap gap-2' : 'space-y-1'}>
            {g.options.map((o) => {
              const on = selected(g.key).includes(o.value);
              if (g.key === 'colour') return (
                <li key={o.value}>
                  <button type="button" onClick={() => toggle(g.key, o.value)} aria-pressed={on} title={`${o.label} (${o.count})`}
                    className={`flex h-11 items-center gap-2 border px-3 text-sm ${on ? 'border-ink' : 'hairline'}`}>
                    <span className="h-4 w-4 rounded-full ring-1 ring-stone" style={{ background: o.swatch }} />{o.label}
                  </button>
                </li>
              );
              return (
                <li key={o.value}>
                  <label className="flex min-h-[40px] cursor-pointer items-center gap-3 text-sm">
                    <input type="checkbox" className="h-4 w-4 accent-[var(--lq-ink)]" checked={on} onChange={() => toggle(g.key, o.value)} />
                    <span className="flex-1">{o.label}</span><span className="text-xs text-graphite tabular">{o.count}</span>
                  </label>
                </li>
              );
            })}
          </ul>
        </fieldset>
      ))}
    </div>
  );

  return (
    <div className="mt-10 lg:grid lg:grid-cols-[260px_1fr] lg:gap-12">
      <aside className="hidden lg:block" aria-label="Filters">{panel}</aside>
      <div>
        <div className="flex flex-wrap items-center gap-3 border-y hairline py-3">
          <button type="button" className="btn btn-ghost min-h-[44px] px-4 lg:hidden" onClick={() => setOpen(true)} aria-expanded={open} aria-controls="filter-drawer">
            Filters{active.length ? ` (${active.length})` : ''}
          </button>
          <label className="relative min-w-[180px] flex-1">
            <span className="sr-only">Search in this collection</span>
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search lamps" className="h-11 w-full border-0 bg-transparent px-0 text-sm placeholder:text-graphite focus:outline-none focus-visible:outline-none" />
          </label>
          <p className="text-sm text-graphite tabular" aria-live="polite">{pending ? 'Updating…' : `${total} ${total === 1 ? 'lamp' : 'lamps'}`}</p>
          <label className="flex items-center gap-2 text-sm">
            <span className="text-graphite">Sort</span>
            <select value={sp.get('sort') || 'featured'} onChange={(e) => setParam('sort', e.target.value === 'featured' ? '' : e.target.value)} className="h-11 border hairline bg-transparent px-2 text-sm">
              <option value="featured">Featured</option><option value="newest">Newest</option><option value="name">Name A–Z</option>
            </select>
          </label>
        </div>
        {(active.length > 0 || sp.get('q')) && (
          <ul className="mt-4 flex flex-wrap items-center gap-2" aria-label="Active filters">
            {active.map((a) => (
              <li key={a.key + a.value}>
                <button type="button" onClick={() => toggle(a.key, a.value)} className="flex min-h-[36px] items-center gap-2 bg-linen px-3 text-xs" aria-label={`Remove filter ${a.label}`}>{a.label}<span aria-hidden>×</span></button>
              </li>
            ))}
            {sp.get('q') && <li><button type="button" onClick={() => { setQ(''); setParam('q', ''); }} className="flex min-h-[36px] items-center gap-2 bg-linen px-3 text-xs">“{sp.get('q')}”<span aria-hidden>×</span></button></li>}
            <li><button type="button" onClick={clearAll} className="link-underline min-h-[36px] px-2 text-xs font-semibold uppercase tracking-[0.14em]">Clear all</button></li>
          </ul>
        )}
        <div className={`mt-8 transition-opacity duration-300 ${pending ? 'opacity-50' : ''}`} aria-busy={pending}>{children}</div>
      </div>
      {open && (
        <div className="fixed inset-0 z-[70] lg:hidden" role="dialog" aria-modal="true" aria-label="Filters" id="filter-drawer" onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}>
          <div className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <div ref={drawerRef} className="absolute inset-y-0 right-0 flex w-[88vw] max-w-sm flex-col bg-ivory">
            <div className="flex h-16 items-center justify-between border-b hairline px-5">
              <p className="eyebrow">Filters</p>
              <button type="button" onClick={() => setOpen(false)} className="h-11 w-11" aria-label="Close filters">✕</button>
            </div>
            <div className="flex-1 overflow-y-auto px-5 py-6">{panel}</div>
            <div className="flex gap-3 border-t hairline p-4">
              <button type="button" onClick={clearAll} className="btn btn-ghost flex-1">Clear</button>
              <button type="button" onClick={() => setOpen(false)} className="btn btn-primary flex-1">Show {total}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
