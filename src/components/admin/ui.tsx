'use client';
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { browserClient } from '@/lib/supabase/browser';

/* ---------- Toasts ---------- */
type Toast = { id: number; kind: 'ok' | 'error'; text: string };
const ToastCtx = createContext<(kind: Toast['kind'], text: string) => void>(() => {});
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const push = useCallback((kind: Toast['kind'], text: string) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, kind, text }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === 'error' ? 8000 : 3500);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="fixed bottom-4 right-4 z-[100] flex w-[min(92vw,380px)] flex-col gap-2" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} role={t.kind === 'error' ? 'alert' : 'status'} className={`flex items-start gap-3 px-4 py-3 text-sm shadow-lg ${t.kind === 'error' ? 'bg-[#7a2a2a] text-white' : 'bg-ink text-ivory'}`}>
            <span aria-hidden>{t.kind === 'error' ? '!' : '✓'}</span><span className="flex-1">{t.text}</span>
            <button type="button" onClick={() => setToasts((x) => x.filter((y) => y.id !== t.id))} aria-label="Dismiss">✕</button>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
export const useToast = () => useContext(ToastCtx);

/* Runs a server action and reports the result as a toast. */
export function useAction() {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const run = useCallback(async <T extends { ok: boolean; error?: string; message?: string }>(fn: () => Promise<T>) => {
    setBusy(true);
    try {
      const r = await fn();
      if (r.ok) { if (r.message) toast('ok', r.message); } else toast('error', r.error || 'Something went wrong.');
      return r;
    } catch (e) { toast('error', (e as Error).message || 'Something went wrong.'); return { ok: false } as T; }
    finally { setBusy(false); }
  }, [toast]);
  return { run, busy };
}

/* ---------- Confirm dialog ---------- */
export function useConfirm() {
  const [state, setState] = useState<{ title: string; body?: string; confirm: string; resolve: (v: boolean) => void } | null>(null);
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (state && !ref.current?.open) ref.current?.showModal(); }, [state]);
  const ask = (title: string, body?: string, confirm = 'Delete') => new Promise<boolean>((resolve) => setState({ title, body, confirm, resolve }));
  const close = (v: boolean) => { state?.resolve(v); ref.current?.close(); setState(null); };
  const dialog = state ? (
    <dialog ref={ref} onCancel={() => close(false)} className="m-auto w-[min(92vw,420px)] bg-ivory p-6 text-ink backdrop:bg-black/50">
      <h2 className="text-lg font-semibold">{state.title}</h2>
      {state.body && <p className="mt-2 text-sm text-graphite">{state.body}</p>}
      <div className="mt-6 flex justify-end gap-2">
        <button type="button" className="btn btn-ghost min-h-[42px]" onClick={() => close(false)} autoFocus>Cancel</button>
        <button type="button" className="btn min-h-[42px] bg-[#7a2a2a] text-white" onClick={() => close(true)}>{state.confirm}</button>
      </div>
    </dialog>
  ) : null;
  return { ask, dialog };
}

/* ---------- Direct-to-storage upload ---------- */
export type UploadKind = 'image' | 'video' | 'stl' | 'glb' | 'pdf';
const RULES: Record<UploadKind, { ext: string[]; max: number }> = {
  image: { ext: ['jpg', 'jpeg', 'png', 'webp', 'avif'], max: 25 }, video: { ext: ['mp4', 'webm'], max: 50 },
  stl: { ext: ['stl'], max: 100 }, glb: { ext: ['glb'], max: 50 }, pdf: { ext: ['pdf'], max: 25 },
};
export function acceptFor(kinds: UploadKind[]) { return kinds.flatMap((k) => RULES[k].ext.map((e) => `.${e}`)).join(','); }
function safeName(name: string) {
  const ext = (name.split('.').pop() || '').toLowerCase();
  const base = name.replace(/\.[^.]+$/, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'file';
  return `${base}.${ext}`;
}
// Files go straight from the browser to private storage (admin-only), so large photos and STL files
// never pass through the website server. The server then validates and processes them.
export async function uploadToStaging(file: File, kinds: UploadKind[], onProgress?: (msg: string) => void): Promise<string> {
  const ext = (file.name.split('.').pop() || '').toLowerCase();
  const kind = kinds.find((k) => RULES[k].ext.includes(ext));
  if (!kind) throw new Error(`${file.name}: unsupported file type. Allowed: ${kinds.flatMap((k) => RULES[k].ext).join(', ')}`);
  if (file.size > RULES[kind].max * 1048576) throw new Error(`${file.name} is larger than ${RULES[kind].max} MB.`);
  onProgress?.(`Uploading ${file.name}…`);
  const path = `uploads/${crypto.randomUUID()}/${safeName(file.name)}`;
  // The private upload area does not list video types, and a File keeps its own type, so videos are
  // sent as plain bytes. The server gives them the right video type when it publishes them.
  const body = kind === 'video' ? file.slice(0, file.size, 'application/octet-stream') : file;
  const { error } = await browserClient().storage.from('private-originals').upload(path, body, { contentType: body.type || 'application/octet-stream', upsert: false });
  if (error) throw new Error(`${file.name}: ${error.message}`);
  return path;
}

/* ---------- Small building blocks ---------- */
export function PageHeader({ title, intro, children }: { title: string; intro?: string; children?: React.ReactNode }) {
  return (
    <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div><h1 className="font-display text-4xl md:text-5xl">{title}</h1>{intro && <p className="mt-2 max-w-2xl text-sm text-graphite">{intro}</p>}</div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  );
}
export function Card({ title, children, actions, className = '' }: { title?: string; children: React.ReactNode; actions?: React.ReactNode; className?: string }) {
  return (
    <section className={`border border-stone/60 bg-white p-5 md:p-6 ${className}`}>
      {(title || actions) && <div className="mb-4 flex items-center justify-between gap-3">{title && <h2 className="text-sm font-semibold uppercase tracking-[0.14em]">{title}</h2>}{actions}</div>}
      {children}
    </section>
  );
}
export function Help({ children }: { children: React.ReactNode }) {
  return <p className="mt-1 text-xs text-graphite">{children}</p>;
}
export const inputCls = 'mt-1 h-11 w-full border border-stone bg-white px-3 text-sm focus:border-ink';
export const btnSm = 'inline-flex min-h-[38px] items-center justify-center gap-2 border border-stone bg-white px-3 text-xs font-semibold uppercase tracking-[0.1em] hover:border-ink disabled:opacity-50';
export const btnDark = 'inline-flex min-h-[42px] items-center justify-center gap-2 bg-ink px-4 text-xs font-semibold uppercase tracking-[0.12em] text-ivory hover:bg-ink/85 disabled:opacity-50';
