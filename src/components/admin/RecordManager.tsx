'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { RESOURCES } from '@/lib/admin/resources';
import { deleteResource, reorderResource, saveResource, type ActionResult } from '@/app/admin/(dash)/actions';
import { FieldsForm, type Options } from './Fields';
import { btnDark, btnSm, PageHeader, useAction, useConfirm } from './ui';

type Row = Record<string, unknown> & { id: string };
export type RowAction = { label: string; href?: string; external?: boolean; run?: (id: string) => Promise<ActionResult>; show?: 'always' | 'published' | 'draft' };

export function RecordManager({ resourceKey, rows, options, defaults = {}, rowActions = {}, headerExtra }: {
  resourceKey: string; rows: Row[]; options?: Options; defaults?: Record<string, unknown>;
  rowActions?: Record<string, RowAction[]>; headerExtra?: React.ReactNode;
}) {
  const res = RESOURCES[resourceKey];
  const router = useRouter();
  const { run, busy } = useAction();
  const { ask, dialog } = useConfirm();
  const [editing, setEditing] = useState<Row | 'new' | null>(null);
  const [values, setValues] = useState<Record<string, unknown>>({});
  const [q, setQ] = useState('');
  const [list, setList] = useState(rows);
  const [dragId, setDragId] = useState<string | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [lastRows, setLastRows] = useState(rows);
  if (lastRows !== rows) { setLastRows(rows); setList(rows); }
  useEffect(() => { if (editing) panel.current?.querySelector<HTMLElement>('input,select,textarea')?.focus(); }, [editing]);

  const open = (row: Row | 'new') => {
    setEditing(row);
    setValues(row === 'new' ? { ...defaults } : Object.fromEntries(res.fields.map((f) => [f.name, row[f.name]])));
  };
  const save = async () => {
    const id = editing === 'new' ? null : (editing as Row).id;
    const r = await run(() => saveResource(resourceKey, id, values));
    if (r.ok) { setEditing(null); router.refresh(); }
  };
  const remove = async (row: Row) => {
    const name = String(row.name || row.title || row.label || row.draft_title || 'this item');
    if (!(await ask(`Delete “${name}”?`, res.deleteWarning || 'This cannot be undone.'))) return;
    const r = await run(() => deleteResource(resourceKey, row.id));
    if (r.ok) { setEditing(null); router.refresh(); }
  };
  const move = async (from: number, to: number) => {
    if (to < 0 || to >= list.length) return;
    const next = [...list]; const [x] = next.splice(from, 1); next.splice(to, 0, x); setList(next);
    const r = await run(() => reorderResource(resourceKey, next.map((n) => n.id)));
    if (r.ok) router.refresh();
  };

  const filtered = useMemo(() => {
    if (!q) return list;
    const s = q.toLowerCase();
    return list.filter((r) => (res.searchable || ['name', 'title', 'label']).some((k) => String(r[k] ?? '').toLowerCase().includes(s)));
  }, [list, q, res.searchable]);

  const cell = (row: Row, c: (typeof res.columns)[number]) => {
    const v = row[c.name];
    if (c.kind === 'bool') return v ? <span aria-label="Yes">●</span> : <span className="text-stone" aria-label="No">○</span>;
    if (c.kind === 'swatch') return <span className="block h-6 w-6 rounded-full ring-1 ring-stone" style={{ background: String(v) }} />;
    if (c.kind === 'image') return <span className="block h-10 w-10 overflow-hidden bg-linen">{v ? <img src={String(v)} alt="" className="h-full w-full object-cover" /> : null}</span>;
    if (c.kind === 'date') return v ? new Date(String(v)).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' }) : '—';
    if (c.kind === 'status') return <span className={`px-2 py-0.5 text-xs ${v === 'published' || v === 'closed' ? 'bg-linen' : v === 'new' ? 'bg-champagne' : 'bg-stone/40'}`}>{String(v).replace('_', ' ')}</span>;
    return <span className="line-clamp-2">{v == null || v === '' ? '—' : String(v)}</span>;
  };

  return (
    <div>
      <PageHeader title={res.title} intro={res.intro}>
        {headerExtra}
        {res.canCreate !== false && <button type="button" className={btnDark} onClick={() => open('new')}>+ Add {res.singular}</button>}
      </PageHeader>
      {list.length > 6 && <input type="search" placeholder={`Search ${res.title.toLowerCase()}…`} value={q} onChange={(e) => setQ(e.target.value)} className="mb-4 h-11 w-full max-w-sm border border-stone bg-white px-3 text-sm" aria-label="Search" />}
      {filtered.length === 0 ? (
        <div className="border border-dashed border-stone bg-white p-10 text-center text-sm text-graphite">Nothing here yet.{res.canCreate !== false && <> <button type="button" className="underline" onClick={() => open('new')}>Add the first {res.singular}</button>.</>}</div>
      ) : (
        <div className="overflow-x-auto border border-stone/60 bg-white">
          <table className="w-full text-sm">
            <thead className="bg-linen/60 text-left text-xs uppercase tracking-[0.1em] text-graphite">
              <tr>{res.orderable && !q && <th className="w-16 px-3 py-2"><span className="sr-only">Order</span></th>}{res.columns.map((c, i) => <th key={c.name + i} className="px-3 py-2 font-semibold">{c.label}</th>)}<th className="px-3 py-2 text-right"><span className="sr-only">Actions</span></th></tr>
            </thead>
            <tbody>
              {filtered.map((row, idx) => (
                <tr key={row.id} className={`border-t border-stone/40 ${dragId === row.id ? 'opacity-40' : ''}`}
                  draggable={res.orderable && !q} onDragStart={() => setDragId(row.id)} onDragEnd={() => setDragId(null)}
                  onDragOver={(e) => e.preventDefault()} onDrop={() => { if (dragId) move(list.findIndex((r) => r.id === dragId), idx); }}>
                  {res.orderable && !q && (
                    <td className="px-2 py-2 whitespace-nowrap">
                      <span className="cursor-grab px-1 text-graphite" aria-hidden title="Drag to reorder">⠿</span>
                      <button type="button" className="px-1" onClick={() => move(idx, idx - 1)} aria-label="Move up" disabled={idx === 0}>↑</button>
                      <button type="button" className="px-1" onClick={() => move(idx, idx + 1)} aria-label="Move down" disabled={idx === filtered.length - 1}>↓</button>
                    </td>
                  )}
                  {res.columns.map((c, i) => <td key={c.name + i} className="max-w-[320px] px-3 py-2">{i === (res.columns[0].kind ? 1 : 0) ? <button type="button" className="text-left font-medium underline-offset-2 hover:underline" onClick={() => open(row)}>{cell(row, c)}</button> : cell(row, c)}</td>)}
                  <td className="whitespace-nowrap px-3 py-2 text-right">
                    <div className="flex justify-end gap-1.5">
                      {(rowActions[row.id] || []).map((a) => a.href
                        ? <a key={a.label} className={btnSm} href={a.href} target={a.external ? '_blank' : undefined} rel="noopener noreferrer">{a.label}</a>
                        : <button key={a.label} type="button" className={btnSm} disabled={busy} onClick={async () => { const r = await run(() => a.run!(row.id)); if (r.ok) router.refresh(); }}>{a.label}</button>)}
                      <button type="button" className={btnSm} onClick={() => open(row)}>Edit</button>
                      {res.canDelete !== false && <button type="button" className={btnSm} onClick={() => remove(row)} aria-label={`Delete ${String(row.name || row.title || row.label || '')}`}>Delete</button>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editing && (
        <div className="fixed inset-0 z-[80]" role="dialog" aria-modal="true" aria-label={editing === 'new' ? `Add ${res.singular}` : `Edit ${res.singular}`} onKeyDown={(e) => e.key === 'Escape' && setEditing(null)}>
          <div className="absolute inset-0 bg-black/40" onClick={() => setEditing(null)} />
          <div ref={panel} className="absolute inset-y-0 right-0 flex w-full max-w-2xl flex-col bg-ivory">
            <div className="flex items-center justify-between border-b border-stone/60 px-6 py-4">
              <h2 className="text-lg font-semibold">{editing === 'new' ? `Add ${res.singular}` : `Edit ${res.singular}`}</h2>
              <button type="button" onClick={() => setEditing(null)} className="h-10 w-10" aria-label="Close">✕</button>
            </div>
            <form className="flex-1 overflow-y-auto px-6 py-6" onSubmit={(e) => { e.preventDefault(); save(); }} id="record-form">
              <FieldsForm fields={res.fields} values={values} setValues={setValues} options={options} />
            </form>
            <div className="flex items-center justify-between gap-2 border-t border-stone/60 px-6 py-4">
              {editing !== 'new' && res.canDelete !== false ? <button type="button" className={btnSm} onClick={() => remove(editing as Row)}>Delete</button> : <span />}
              <div className="flex gap-2">
                <button type="button" className={btnSm} onClick={() => setEditing(null)}>Cancel</button>
                <button type="submit" form="record-form" className={btnDark} disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
              </div>
            </div>
          </div>
        </div>
      )}
      {dialog}
    </div>
  );
}
