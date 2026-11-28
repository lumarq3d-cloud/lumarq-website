'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { marked } from 'marked';
import type { Field } from '@/lib/admin/resources';
import { ingestImage } from '@/app/admin/(dash)/media-actions';
import { acceptFor, btnSm, Help, inputCls, uploadToStaging, useToast } from './ui';

export type Options = Record<string, { value: string; label: string }[]>;
const slugify = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);

export function FieldInput({ field: f, value, onChange, options, values }: {
  field: Field; value: unknown; onChange: (v: unknown) => void; options?: Options; values?: Record<string, unknown>;
}) {
  const id = `f-${f.name}`;
  const label = <label htmlFor={id} className="text-sm font-semibold">{f.label}{f.required && <span className="text-[#7a2a2a]"> *</span>}</label>;
  const str = value == null ? '' : String(value);
  const opts = f.options || (f.optionsFrom ? options?.[f.optionsFrom] : []) || [];
  switch (f.type) {
    case 'readonly':
      return <div><p className="text-sm font-semibold">{f.label}</p><p className="mt-1 whitespace-pre-wrap text-sm">{str || '—'}</p></div>;
    case 'checkbox':
      return (
        <div>
          <label className="flex min-h-[44px] cursor-pointer items-center gap-3 text-sm"><input id={id} type="checkbox" className="h-5 w-5 accent-[var(--lq-ink)]" checked={Boolean(value)} onChange={(e) => onChange(e.target.checked)} />{f.label}</label>
          {f.help && <Help>{f.help}</Help>}
        </div>
      );
    case 'textarea':
      return <div>{label}<textarea id={id} rows={3} maxLength={f.max} className={`${inputCls} h-auto py-2`} value={str} onChange={(e) => onChange(e.target.value)} />{f.help && <Help>{f.help}</Help>}</div>;
    case 'markdown':
      return <div>{label}<MarkdownEditor id={id} value={str} onChange={onChange} />{f.help && <Help>{f.help}</Help>}</div>;
    case 'number':
      return <div>{label}<input id={id} type="number" inputMode="decimal" step={f.step ?? 'any'} min={f.min} max={f.max} className={inputCls} value={str} onChange={(e) => onChange(e.target.value)} />{f.help && <Help>{f.help}</Help>}</div>;
    case 'select':
      return (
        <div>{label}
          <select id={id} className={inputCls} value={str} onChange={(e) => onChange(e.target.value)}>
            {!f.required && <option value="">— None —</option>}
            {opts.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>{f.help && <Help>{f.help}</Help>}
        </div>
      );
    case 'colour':
      return (
        <div>{label}
          <div className="mt-1 flex items-center gap-2">
            <input aria-label={`${f.label} picker`} type="color" className="h-11 w-14 cursor-pointer border border-stone bg-white p-1" value={/^#[0-9a-f]{6}$/i.test(str) ? str : '#ffffff'} onChange={(e) => onChange(e.target.value.toUpperCase())} />
            <input id={id} className={`${inputCls} mt-0 font-mono uppercase`} value={str} placeholder="#C9AE83" maxLength={7} onChange={(e) => onChange(e.target.value)} />
          </div>{f.help && <Help>{f.help}</Help>}
        </div>
      );
    case 'slug':
      return (
        <div>{label}
          <div className="mt-1 flex gap-2">
            <input id={id} className={`${inputCls} mt-0 font-mono`} value={str} onChange={(e) => onChange(slugify(e.target.value))} placeholder="auto-generated" />
            {f.slugFrom && <button type="button" className={btnSm} onClick={() => onChange(slugify(String(values?.[f.slugFrom!] || '')))}>From title</button>}
          </div>{f.help && <Help>{f.help}</Help>}
        </div>
      );
    case 'image':
      return <div>{label}<ImageField id={id} value={str} onChange={onChange} />{f.help && <Help>{f.help}</Help>}</div>;
    case 'multiselect':
      return <div>{label}<MultiSelect id={id} value={Array.isArray(value) ? (value as string[]) : []} options={opts} onChange={onChange} />{f.help && <Help>{f.help}</Help>}</div>;
    case 'datetime':
      return <div>{label}<input id={id} type="datetime-local" className={inputCls} value={str ? new Date(str).toISOString().slice(0, 16) : ''} onChange={(e) => onChange(e.target.value ? new Date(e.target.value).toISOString() : '')} />{f.help && <Help>{f.help}</Help>}</div>;
    default:
      return <div>{label}<input id={id} type={f.type === 'url' ? 'text' : 'text'} maxLength={f.max} placeholder={f.placeholder} className={inputCls} value={str} onChange={(e) => onChange(e.target.value)} />{f.help && <Help>{f.help}</Help>}</div>;
  }
}

export function ImageField({ id, value, onChange, folder = 'library' }: { id?: string; value: string; onChange: (v: string) => void; folder?: string }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const pick = async (file?: File) => {
    if (!file) return;
    setBusy(true);
    try {
      const path = await uploadToStaging(file, ['image']);
      const r = await ingestImage(path, folder);
      if (!r.ok) throw new Error(r.error);
      onChange(r.url!); toast('ok', 'Image uploaded.');
    } catch (e) { toast('error', (e as Error).message); } finally { setBusy(false); if (input.current) input.current.value = ''; }
  };
  return (
    <div className="mt-1 flex items-start gap-3">
      <div className="relative h-20 w-20 shrink-0 overflow-hidden border border-stone bg-linen">{value && <img src={value} alt="" className="h-full w-full object-cover" />}</div>
      <div className="flex-1 space-y-2">
        <div className="flex flex-wrap gap-2">
          <button type="button" className={btnSm} onClick={() => input.current?.click()} disabled={busy}>{busy ? 'Uploading…' : value ? 'Replace' : 'Upload image'}</button>
          {value && <button type="button" className={btnSm} onClick={() => onChange('')}>Remove</button>}
        </div>
        <input id={id} className={`${inputCls} mt-0 text-xs`} value={value} placeholder="or paste an image link" onChange={(e) => onChange(e.target.value)} />
        <input ref={input} type="file" hidden accept={acceptFor(['image'])} onChange={(e) => pick(e.target.files?.[0])} />
      </div>
    </div>
  );
}

function MultiSelect({ id, value, options, onChange }: { id: string; value: string[]; options: { value: string; label: string }[]; onChange: (v: string[]) => void }) {
  const [q, setQ] = useState('');
  const filtered = options.filter((o) => o.label.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="mt-1 border border-stone bg-white">
      {value.length > 0 && (
        <ul className="flex flex-wrap gap-1.5 border-b border-stone/60 p-2">
          {value.map((v, i) => (
            <li key={v} className="flex items-center gap-1 bg-linen px-2 py-1 text-xs">
              {options.find((o) => o.value === v)?.label || 'Unknown'}
              {i > 0 && <button type="button" aria-label="Move earlier" onClick={() => { const n = [...value]; [n[i - 1], n[i]] = [n[i], n[i - 1]]; onChange(n); }}>←</button>}
              <button type="button" aria-label="Remove" onClick={() => onChange(value.filter((x) => x !== v))}>✕</button>
            </li>
          ))}
        </ul>
      )}
      <input id={id} className="h-10 w-full px-3 text-sm" placeholder="Search to add…" value={q} onChange={(e) => setQ(e.target.value)} />
      <ul className="max-h-44 overflow-y-auto">
        {filtered.filter((o) => !value.includes(o.value)).slice(0, 50).map((o) => (
          <li key={o.value}><button type="button" className="w-full px-3 py-2 text-left text-sm hover:bg-linen" onClick={() => onChange([...value, o.value])}>+ {o.label}</button></li>
        ))}
      </ul>
    </div>
  );
}

export function MarkdownEditor({ id, value, onChange }: { id: string; value: string; onChange: (v: string) => void }) {
  const [tab, setTab] = useState<'write' | 'preview'>('write');
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const ta = useRef<HTMLTextAreaElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const html = useMemo(() => (tab === 'preview' ? (marked.parse(value || '', { async: false }) as string).replace(/<script[\s\S]*?<\/script>/gi, '') : ''), [tab, value]);
  const insert = (before: string, after = '') => {
    const el = ta.current; if (!el) return;
    const s = el.selectionStart, e = el.selectionEnd;
    const next = value.slice(0, s) + before + value.slice(s, e) + after + value.slice(e);
    onChange(next);
    requestAnimationFrame(() => { el.focus(); el.selectionStart = s + before.length; el.selectionEnd = e + before.length; });
  };
  const addImage = async (f?: File) => {
    if (!f) return; setBusy(true);
    try { const p = await uploadToStaging(f, ['image']); const r = await ingestImage(p, 'journal'); if (!r.ok) throw new Error(r.error); insert(`\n\n![${f.name.replace(/\.[^.]+$/, '')}](${r.url})\n\n`); }
    catch (e) { toast('error', (e as Error).message); } finally { setBusy(false); }
  };
  useEffect(() => { if (ta.current) { ta.current.style.height = 'auto'; ta.current.style.height = Math.min(700, Math.max(220, ta.current.scrollHeight)) + 'px'; } }, [value, tab]);
  return (
    <div className="mt-1 border border-stone bg-white">
      <div className="flex flex-wrap items-center gap-1 border-b border-stone/60 p-1.5">
        <button type="button" className={`px-3 py-1.5 text-xs ${tab === 'write' ? 'bg-ink text-ivory' : ''}`} onClick={() => setTab('write')}>Write</button>
        <button type="button" className={`px-3 py-1.5 text-xs ${tab === 'preview' ? 'bg-ink text-ivory' : ''}`} onClick={() => setTab('preview')}>Preview</button>
        {tab === 'write' && <>
          <span className="mx-1 h-5 w-px bg-stone" />
          <button type="button" className="px-2 py-1.5 text-xs font-bold" onClick={() => insert('**', '**')} title="Bold">B</button>
          <button type="button" className="px-2 py-1.5 text-xs italic" onClick={() => insert('*', '*')} title="Italic">I</button>
          <button type="button" className="px-2 py-1.5 text-xs" onClick={() => insert('\n## ')} title="Heading">H2</button>
          <button type="button" className="px-2 py-1.5 text-xs" onClick={() => insert('\n- ')} title="List">• List</button>
          <button type="button" className="px-2 py-1.5 text-xs" onClick={() => insert('[', '](https://)')} title="Link">Link</button>
          <button type="button" className="px-2 py-1.5 text-xs" onClick={() => insert('\n> ')} title="Quote">Quote</button>
          <button type="button" className="px-2 py-1.5 text-xs" onClick={() => file.current?.click()} disabled={busy}>{busy ? 'Uploading…' : '+ Photo'}</button>
          <input ref={file} type="file" hidden accept={acceptFor(['image'])} onChange={(e) => addImage(e.target.files?.[0])} />
        </>}
      </div>
      {tab === 'write'
        ? <textarea ref={ta} id={id} value={value} onChange={(e) => onChange(e.target.value)} className="block min-h-[220px] w-full resize-y p-3 font-mono text-sm leading-relaxed outline-none" />
        : <div className="prose-lq min-h-[220px] p-4 text-sm" dangerouslySetInnerHTML={{ __html: html }} />}
    </div>
  );
}

export function FieldsForm({ fields, values, setValues, options }: { fields: Field[]; values: Record<string, unknown>; setValues: (v: Record<string, unknown>) => void; options?: Options }) {
  return (
    <div className="grid gap-5 md:grid-cols-2">
      {fields.map((f) => (
        <div key={f.name} className={f.wide || f.type === 'markdown' || f.type === 'image' || f.type === 'multiselect' ? 'md:col-span-2' : ''}>
          <FieldInput field={f} value={values[f.name]} values={values} options={options} onChange={(v) => setValues({ ...values, [f.name]: v })} />
        </div>
      ))}
    </div>
  );
}
