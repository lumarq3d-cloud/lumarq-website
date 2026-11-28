'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { SECTION_TYPES, flatten } from '@/lib/admin/sections';
import { FieldsForm, type Options } from '@/components/admin/Fields';
import { btnDark, btnSm, inputCls, PageHeader, useAction, useConfirm } from '@/components/admin/ui';
import { addSection, deleteSection, discardDrafts, publishHomepage, reorderSections, saveSectionDraft, toggleSection } from './actions';

/* eslint-disable @typescript-eslint/no-explicit-any */
export function HomepageStudio({ sections, options }: { sections: any[]; options: Options }) {
  const router = useRouter();
  const { run, busy } = useAction();
  const { ask, dialog } = useConfirm();
  const [list, setList] = useState(sections);
  const [open, setOpen] = useState<string | null>(null);
  const [values, setValues] = useState<Record<string, unknown>>({});
  const [title, setTitle] = useState('');
  const [newType, setNewType] = useState('rich_text');
  const [lastSections, setLastSections] = useState(sections);
  if (lastSections !== sections) { setLastSections(sections); setList(sections); }
  const drafts = list.filter((s) => s.draft_content).length;
  const edit = (s: any) => { setOpen(s.id); setTitle(s.title); setValues(flatten(s.draft_content || s.content)); };
  const move = async (i: number, j: number) => { if (j < 0 || j >= list.length) return; const n = [...list]; [n[i], n[j]] = [n[j], n[i]]; setList(n); await run(() => reorderSections(n.map((x) => x.id))); router.refresh(); };
  return (
    <div>
      <PageHeader title="Homepage Studio" intro="Show, hide and reorder sections instantly. Content edits are saved as drafts — preview them, then publish.">
        <a href="/admin/preview/home" target="_blank" rel="noopener" className={btnSm}>Preview drafts</a>
        {drafts > 0 && <button type="button" className={btnSm} onClick={async () => { if (await ask('Discard all unpublished changes?', undefined, 'Discard')) { await run(() => discardDrafts()); router.refresh(); } }}>Discard drafts</button>}
        <button type="button" className={btnDark} disabled={busy} onClick={async () => { const r = await run(() => publishHomepage()); if (r.ok) router.refresh(); }}>Publish{drafts ? ` ${drafts} change${drafts > 1 ? 's' : ''}` : ''}</button>
      </PageHeader>
      <ol className="space-y-3">
        {list.map((s, i) => (
          <li key={s.id} className={`border bg-white ${s.is_enabled ? 'border-stone/60' : 'border-dashed border-stone opacity-75'}`}>
            <div className="flex flex-wrap items-center gap-3 p-4">
              <span className="w-6 text-center text-sm text-graphite tabular">{i + 1}</span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{s.title}</p>
                <p className="text-xs text-graphite">{SECTION_TYPES[s.section_type]?.label}{s.draft_content ? ' · Unpublished changes' : ''}{!s.is_enabled ? ' · Hidden' : ''}</p>
              </div>
              <button type="button" className={btnSm} onClick={() => move(i, i - 1)} disabled={i === 0} aria-label="Move up">↑</button>
              <button type="button" className={btnSm} onClick={() => move(i, i + 1)} disabled={i === list.length - 1} aria-label="Move down">↓</button>
              <button type="button" className={btnSm} onClick={async () => { await run(() => toggleSection(s.id, !s.is_enabled)); router.refresh(); }}>{s.is_enabled ? 'Hide' : 'Show'}</button>
              <button type="button" className={btnSm} onClick={() => (open === s.id ? setOpen(null) : edit(s))} aria-expanded={open === s.id}>{open === s.id ? 'Close' : 'Edit'}</button>
            </div>
            {open === s.id && (
              <form className="border-t border-stone/40 p-4 md:p-6" onSubmit={async (e) => { e.preventDefault(); const r = await run(() => saveSectionDraft(s.id, values, title)); if (r.ok) router.refresh(); }}>
                {SECTION_TYPES[s.section_type]?.help && <p className="mb-4 text-xs text-graphite">{SECTION_TYPES[s.section_type].help}</p>}
                <label className="mb-5 block text-sm font-semibold">Name in this list<input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} /></label>
                <FieldsForm fields={SECTION_TYPES[s.section_type].fields} values={values} setValues={setValues} options={options} />
                <div className="mt-6 flex flex-wrap justify-between gap-2">
                  <button type="button" className={btnSm} onClick={async () => { if (await ask(`Delete the “${s.title}” section?`)) { await run(() => deleteSection(s.id)); setOpen(null); router.refresh(); } }}>Delete section</button>
                  <button className={btnDark} disabled={busy}>Save draft</button>
                </div>
              </form>
            )}
          </li>
        ))}
      </ol>
      <div className="mt-6 flex flex-wrap items-end gap-2 border border-dashed border-stone bg-white p-4">
        <label className="text-sm font-semibold">Add a section<select className={`${inputCls} w-64`} value={newType} onChange={(e) => setNewType(e.target.value)}>{Object.entries(SECTION_TYPES).map(([k, t]) => <option key={k} value={k}>{t.label}</option>)}</select></label>
        <button type="button" className={btnDark} onClick={async () => { const r = await run(() => addSection(newType)); if (r.ok) router.refresh(); }}>Add</button>
      </div>
      {dialog}
    </div>
  );
}
