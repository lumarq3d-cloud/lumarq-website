'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { acceptFor, btnDark, btnSm, PageHeader, uploadToStaging, useAction, useConfirm, useToast } from '@/components/admin/ui';
import { addVideo, deleteMedia, ingestImage, updateMediaAlt } from '../media-actions';
/* eslint-disable @typescript-eslint/no-explicit-any */
export function MediaLibrary({ items, folders, current }: { items: any[]; folders: string[]; current: string }) {
  const router = useRouter(); const toast = useToast(); const { run } = useAction(); const { ask, dialog } = useConfirm();
  const input = useRef<HTMLInputElement>(null); const [busy, setBusy] = useState('');
  const upload = async (files: File[]) => {
    for (const [i, f] of files.entries()) {
      setBusy(`Uploading ${i + 1} of ${files.length}…`);
      try { const isVideo = /\.(mp4|webm)$/i.test(f.name); const p = await uploadToStaging(f, isVideo ? ['video'] : ['image']); const r = isVideo ? await addVideo(p) : await ingestImage(p, 'library'); if (!r.ok) toast('error', r.error); }
      catch (e) { toast('error', (e as Error).message); }
    }
    setBusy(''); toast('ok', 'Upload finished.'); router.refresh();
  };
  return (
    <div>
      <PageHeader title="Media Library" intro="Every uploaded image and video. Images are optimised to WebP automatically; originals are kept privately. Copy a link to use an image anywhere in the dashboard.">
        <button type="button" className={btnDark} onClick={() => input.current?.click()} disabled={!!busy}>{busy || 'Upload'}</button>
        <input ref={input} type="file" multiple hidden accept={acceptFor(['image', 'video'])} onChange={(e) => { upload(Array.from(e.target.files || [])); e.target.value = ''; }} />
      </PageHeader>
      <nav className="mb-4 flex flex-wrap gap-2 text-xs" aria-label="Folders">
        <Link href="/admin/media" className={`px-3 py-1.5 ${!current ? 'bg-ink text-ivory' : 'bg-white'}`}>All</Link>
        {folders.map((f) => <Link key={f} href={`/admin/media?folder=${f}`} className={`px-3 py-1.5 ${current === f ? 'bg-ink text-ivory' : 'bg-white'}`}>{f}</Link>)}
      </nav>
      {!items.length ? <p className="border border-dashed border-stone bg-white p-10 text-center text-sm text-graphite">No media yet.</p> : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {items.map((m) => (
            <li key={m.id} className="border border-stone/60 bg-white p-2">
              <div className="aspect-square bg-linen">{m.mime_type?.startsWith('video') ? <video src={m.url} className="h-full w-full object-cover" muted /> : <img src={m.thumb_url || m.url} alt={m.alt || ''} className="h-full w-full object-cover" loading="lazy" />}</div>
              <input aria-label="Alt text" defaultValue={m.alt || ''} placeholder="Alt text" className="mt-2 h-9 w-full border border-stone px-2 text-xs" onBlur={(e) => e.target.value !== (m.alt || '') && run(() => updateMediaAlt(m.id, e.target.value))} />
              <p className="mt-1 truncate text-[0.65rem] text-graphite">{m.width ? `${m.width}×${m.height} · ` : ''}{m.size_bytes ? `${Math.round(m.size_bytes / 1024)} KB` : ''}</p>
              <div className="mt-1 flex gap-1">
                <button type="button" className={`${btnSm} flex-1 px-1`} onClick={() => { navigator.clipboard.writeText(m.url); toast('ok', 'Link copied.'); }}>Copy link</button>
                <button type="button" className={`${btnSm} px-2`} aria-label="Delete" onClick={async () => { if (await ask('Delete this file?', 'Anything still linking to it will show a missing image.')) { const r = await run(() => deleteMedia(m.id)); if (r.ok) router.refresh(); } }}>✕</button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {dialog}
    </div>
  );
}
