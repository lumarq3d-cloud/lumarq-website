'use client';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useRef, useState } from 'react';
import { acceptFor, btnDark, btnSm, Card, Help, inputCls, uploadToStaging, useAction, useConfirm, useToast } from '@/components/admin/ui';
import { MarkdownEditor } from '@/components/admin/Fields';
import { addProductFile, addProductImages, addProductModel, originalDownloadUrl, reconvertModel } from '../../media-actions';
import {
  activateModel, deleteFile, deleteImage, deleteModel, deleteProduct, saveColoursAndFinishes, saveImages, saveModelSettings,
  saveProduct, saveRelated, saveSpecs, saveVariants, setFilePublic, setProductStatus,
} from '../actions';
import { largestMetres, roomFor } from '@/lib/rooms';
import type { ModelSettings } from '@/lib/types';

const ProductViewer = dynamic(() => import('@/components/three/ProductViewer'), { ssr: false, loading: () => <div className="grid h-full place-items-center bg-charcoal text-sm text-stone">Loading 3D preview…</div> });

/* eslint-disable @typescript-eslint/no-explicit-any */
type Any = Record<string, any>;
const TABS = ['Details', 'Photos & video', '3D model', 'Colours & finishes', 'Options & sizes', 'Specifications', 'Documents', 'Related'] as const;
type Tab = (typeof TABS)[number];

export function ProductEditor({ product, categories, colours, finishes, products, initialTab }: { product: Any; categories: Any[]; colours: Any[]; finishes: Any[]; products: { value: string; label: string }[]; initialTab?: string }) {
  const [tab, setTab] = useState<Tab>(initialTab === '3d' ? '3D model' : initialTab === 'photos' ? 'Photos & video' : 'Details');
  const router = useRouter();
  const { run, busy } = useAction();
  const { ask, dialog } = useConfirm();
  const live = product.status === 'published';
  return (
    <div>
      <Link href="/admin/products" className="text-sm underline">← All products</Link>
      <div className="mt-3 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="font-display text-4xl md:text-5xl">{product.name}</h1>
          <p className="mt-2 text-sm text-graphite">
            <span className={`mr-2 px-2 py-0.5 text-xs uppercase ${live ? 'bg-[#dfe9df]' : 'bg-stone/40'}`}>{live ? 'Published' : 'Draft'}</span>
            {product.is_demo && <span className="mr-2 bg-champagne px-2 py-0.5 text-xs uppercase">Demo</span>}
            /products/{product.slug}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a className={btnSm} href={live ? `/products/${product.slug}` : `/admin/preview/product/${product.id}`} target="_blank" rel="noopener">{live ? 'View live' : 'Preview'}</a>
          <button type="button" className={btnSm} disabled={busy} onClick={async () => { if (await ask(`Delete “${product.name}”?`, 'Its photographs, 3D files and documents are deleted too. This cannot be undone.')) { const r = await run(() => deleteProduct(product.id)); if (r.ok) router.push('/admin/products'); } }}>Delete</button>
          <button type="button" className={btnDark} disabled={busy} data-testid="publish-toggle" onClick={async () => { const r = await run(() => setProductStatus(product.id, live ? 'draft' : 'published')); if (r.ok) router.refresh(); }}>{live ? 'Unpublish' : 'Publish'}</button>
        </div>
      </div>
      <div role="tablist" aria-label="Product sections" className="mt-8 flex gap-1 overflow-x-auto border-b border-stone/60">
        {TABS.map((t) => (
          <button key={t} role="tab" type="button" aria-selected={tab === t} onClick={() => setTab(t)}
            className={`shrink-0 border-b-2 px-4 py-3 text-sm ${tab === t ? 'border-ink font-semibold' : 'border-transparent text-graphite hover:text-ink'}`}>{t}</button>
        ))}
      </div>
      <div className="mt-6" role="tabpanel">
        {tab === 'Details' && <DetailsTab product={product} categories={categories} />}
        {tab === 'Photos & video' && <PhotosTab product={product} colours={colours} />}
        {tab === '3D model' && <ModelTab key={(product.product_models || []).find((m: Any) => m.role === 'display' && m.is_active)?.id || 'none'} product={product} categories={categories} colours={colours} finishes={finishes} />}
        {tab === 'Colours & finishes' && <ColoursTab product={product} colours={colours} finishes={finishes} />}
        {tab === 'Options & sizes' && <VariantsTab product={product} />}
        {tab === 'Specifications' && <SpecsTab product={product} />}
        {tab === 'Documents' && <FilesTab product={product} />}
        {tab === 'Related' && <RelatedTab product={product} products={products} />}
      </div>
      {dialog}
    </div>
  );
}

function L({ label, children, help, wide }: { label: string; children: React.ReactNode; help?: string; wide?: boolean }) {
  return <label className={`block text-sm font-semibold ${wide ? 'md:col-span-2' : ''}`}>{label}{children}{help && <Help>{help}</Help>}</label>;
}

function DetailsTab({ product, categories }: { product: Any; categories: Any[] }) {
  const router = useRouter();
  const { run, busy } = useAction();
  const [v, setV] = useState<Any>({ ...product, tags: (product.tags || []).join(', '), custom_dimensions: product.custom_dimensions || [] });
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setV({ ...v, [k]: e.target.type === 'checkbox' ? (e.target as HTMLInputElement).checked : e.target.value });
  const top = categories.filter((c) => !c.parent_id);
  const subs = categories.filter((c) => c.parent_id && c.parent_id === v.category_id);
  const save = async () => { const r = await run(() => saveProduct(product.id, { ...v, show_price: !!v.show_price, is_featured: !!v.is_featured, is_new_arrival: !!v.is_new_arrival })); if (r.ok) router.refresh(); };
  const dims = v.custom_dimensions as { label: string; value: string }[];
  return (
    <form onSubmit={(e) => { e.preventDefault(); save(); }} className="space-y-6">
      <Card title="Basic information">
        <div className="grid gap-5 md:grid-cols-2">
          <L label="Product name *"><input required className={inputCls} value={v.name || ''} onChange={set('name')} /></L>
          <L label="Web address (slug) *" help="Lowercase letters, numbers and hyphens."><input className={`${inputCls} font-mono`} value={v.slug || ''} onChange={set('slug')} /></L>
          <L label="Product code / reference"><input className={inputCls} value={v.code || ''} onChange={set('code')} placeholder="e.g. LQ-PL-014" /></L>
          <L label="Product ID"><input className={`${inputCls} bg-linen font-mono text-xs`} value={product.id} readOnly /></L>
          <L label="Main category"><select className={inputCls} value={v.category_id || ''} onChange={(e) => setV({ ...v, category_id: e.target.value, subcategory_id: '' })}><option value="">— Choose —</option>{top.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></L>
          <L label="Subcategory"><select className={inputCls} value={v.subcategory_id || ''} onChange={set('subcategory_id')} disabled={!subs.length}><option value="">— None —</option>{subs.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></L>
          <L label="Short description" wide help="One or two sentences shown under the name."><textarea rows={2} maxLength={400} className={`${inputCls} h-auto py-2`} value={v.short_description || ''} onChange={set('short_description')} /></L>
          <div className="md:col-span-2"><p className="text-sm font-semibold">Long description</p><MarkdownEditor id="long" value={v.long_description || ''} onChange={(x) => setV({ ...v, long_description: x })} /></div>
          <L label="Tags" help="Comma separated, used by search."><input className={inputCls} value={v.tags} onChange={set('tags')} /></L>
          <L label="Availability"><select className={inputCls} value={v.availability} onChange={set('availability')}>
            <option value="in_stock">In stock</option><option value="made_to_order">Made to order</option><option value="limited">Limited availability</option><option value="out_of_stock">Currently unavailable</option><option value="discontinued">Discontinued</option></select></L>
          <div className="flex flex-wrap gap-6 md:col-span-2">
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-5 w-5" checked={!!v.is_featured} onChange={set('is_featured')} />Signature / featured</label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-5 w-5" checked={!!v.is_new_arrival} onChange={set('is_new_arrival')} />New arrival</label>
          </div>
        </div>
      </Card>
      <Card title="Price (optional)">
        <div className="grid gap-5 md:grid-cols-3">
          <L label="Price"><input type="number" min={0} step="1" className={inputCls} value={v.price ?? ''} onChange={set('price')} /></L>
          <L label="Currency"><select className={inputCls} value={v.price_currency} onChange={set('price_currency')}><option>INR</option><option>USD</option><option>EUR</option><option>GBP</option><option>AED</option></select></L>
          <label className="flex items-end gap-2 pb-3 text-sm"><input type="checkbox" className="h-5 w-5" checked={!!v.show_price} onChange={set('show_price')} />Show price on the website</label>
        </div>
        <Help>Prices stay hidden unless “Show price” is ticked.</Help>
      </Card>
      <Card title="Dimensions">
        <div className="grid gap-5 md:grid-cols-4">
          <L label="Unit"><select className={inputCls} value={v.dimension_unit} onChange={set('dimension_unit')}><option value="mm">Millimetres</option><option value="cm">Centimetres</option><option value="in">Inches</option></select></L>
          {['height', 'width', 'depth', 'diameter', 'cable_length'].map((k) => <L key={k} label={k.replace('_', ' ').replace(/^./, (c) => c.toUpperCase())}><input type="number" min={0} step="any" className={inputCls} value={v[k] ?? ''} onChange={set(k)} /></L>)}
          <L label="Weight (kg)"><input type="number" min={0} step="any" className={inputCls} value={v.weight_kg ?? ''} onChange={set('weight_kg')} /></L>
        </div>
        <p className="mt-6 text-sm font-semibold">Custom measurements</p>
        <ul className="mt-2 space-y-2">
          {dims.map((d, i) => (
            <li key={i} className="flex gap-2">
              <input aria-label="Measurement name" className={`${inputCls} mt-0`} value={d.label} placeholder="e.g. Canopy diameter" onChange={(e) => { const n = [...dims]; n[i] = { ...d, label: e.target.value }; setV({ ...v, custom_dimensions: n }); }} />
              <input aria-label="Measurement value" className={`${inputCls} mt-0`} value={d.value} placeholder="e.g. 120 mm" onChange={(e) => { const n = [...dims]; n[i] = { ...d, value: e.target.value }; setV({ ...v, custom_dimensions: n }); }} />
              <button type="button" className={btnSm} onClick={() => setV({ ...v, custom_dimensions: dims.filter((_, j) => j !== i) })} aria-label="Remove measurement">✕</button>
            </li>
          ))}
        </ul>
        <button type="button" className={`${btnSm} mt-2`} onClick={() => setV({ ...v, custom_dimensions: [...dims, { label: '', value: '' }] })}>+ Add measurement</button>
      </Card>
      <Card title="Materials & installation">
        <div className="grid gap-5 md:grid-cols-2">
          <L label="Main material"><input className={inputCls} value={v.material_summary || ''} onChange={set('material_summary')} placeholder="e.g. PLA, brass" /></L>
          <L label="Installation type"><input className={inputCls} value={v.installation_type || ''} onChange={set('installation_type')} placeholder="e.g. Ceiling suspended" /></L>
          <L label="WhatsApp number to use" help="Which number the Enquire button uses (set numbers in WhatsApp Contacts)."><select className={inputCls} value={v.enquiry_type} onChange={set('enquiry_type')}><option value="product">Product enquiries</option><option value="general">General</option><option value="international">International</option><option value="custom">Custom</option></select></L>
        </div>
      </Card>
      <Card title="Search engines">
        <div className="grid gap-5 md:grid-cols-2">
          <L label="SEO title" help="Leave empty to use the product name."><input maxLength={70} className={inputCls} value={v.seo_title || ''} onChange={set('seo_title')} /></L>
          <L label="SEO description"><textarea maxLength={170} rows={2} className={`${inputCls} h-auto py-2`} value={v.seo_description || ''} onChange={set('seo_description')} /></L>
        </div>
      </Card>
      <div className="sticky bottom-0 -mx-4 flex justify-end border-t border-stone/60 bg-[#F7F5F0]/95 px-4 py-3 backdrop-blur md:-mx-8 md:px-8"><button className={btnDark} disabled={busy}>{busy ? 'Saving…' : 'Save details'}</button></div>
    </form>
  );
}

function Dropzone({ kinds, multiple, onFiles, label, help }: { kinds: Parameters<typeof acceptFor>[0]; multiple?: boolean; onFiles: (f: File[]) => void; label: string; help: string }) {
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  return (
    <div onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); onFiles(Array.from(e.dataTransfer.files)); }}
      className={`border-2 border-dashed p-8 text-center ${over ? 'border-ink bg-linen' : 'border-stone bg-white'}`}>
      <p className="font-semibold">{label}</p><p className="mt-1 text-xs text-graphite">{help}</p>
      <button type="button" className={`${btnSm} mt-4`} onClick={() => input.current?.click()}>Choose files</button>
      <input ref={input} type="file" hidden multiple={multiple} accept={acceptFor(kinds)} data-testid={`upload-${kinds.join('-')}`} onChange={(e) => { onFiles(Array.from(e.target.files || [])); e.target.value = ''; }} />
    </div>
  );
}

function PhotosTab({ product, colours }: { product: Any; colours: Any[] }) {
  const router = useRouter();
  const toast = useToast();
  const { run, busy } = useAction();
  const { ask, dialog } = useConfirm();
  const sorted = useMemo(() => [...(product.product_images || [])].sort((a, b) => a.sort_order - b.sort_order), [product.product_images]);
  const [imgs, setImgs] = useState<Any[]>(sorted);
  const [progress, setProgress] = useState('');
  const [drag, setDrag] = useState<number | null>(null);
  const assigned = new Set((product.product_colours || []).map((c: Any) => c.colour_id));
  const upload = async (files: File[]) => {
    if (!files.length) return;
    const paths: string[] = [];
    try {
      for (const [i, f] of files.entries()) { setProgress(`Uploading ${i + 1} of ${files.length}…`); paths.push(await uploadToStaging(f, ['image', 'video'])); }
      setProgress('Optimising photographs…');
      const r = await run(() => addProductImages(product.id, paths));
      if (r.ok || r.error?.includes('uploaded')) router.refresh();
    } catch (e) { toast('error', (e as Error).message); } finally { setProgress(''); }
  };
  const move = (from: number, to: number) => { if (to < 0 || to >= imgs.length) return; const n = [...imgs]; const [x] = n.splice(from, 1); n.splice(to, 0, x); setImgs(n); };
  const save = async () => { const r = await run(() => saveImages(product.id, imgs.map((i) => ({ id: i.id, alt: i.alt, caption: i.caption, colour_id: i.colour_id, is_main: i.is_main })))); if (r.ok) router.refresh(); };
  return (
    <div className="space-y-6">
      <Dropzone kinds={['image', 'video']} multiple onFiles={upload} label={progress || 'Drag photographs or videos here'} help="JPG, PNG, WebP or AVIF up to 25 MB; MP4/WebM up to 50 MB. Up to 30 per product. Photos are resized and converted to WebP automatically; your originals are kept privately." />
      {imgs.length > 0 && (
        <Card title={`${imgs.length} photographs`} actions={<button type="button" className={btnDark} onClick={save} disabled={busy}>Save order & details</button>}>
          <p className="mb-4 text-xs text-graphite">Drag to reorder. The main photograph appears first and on product cards. Assign a colour to show that photograph when a customer picks the colour.</p>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" data-testid="image-list">
            {imgs.map((im, i) => (
              <li key={im.id} draggable onDragStart={() => setDrag(i)} onDragOver={(e) => e.preventDefault()} onDrop={() => { if (drag !== null) move(drag, i); setDrag(null); }}
                className={`border bg-white p-3 ${im.is_main ? 'border-ink' : 'border-stone/60'}`}>
                <div className="relative aspect-[4/5] cursor-grab bg-linen">
                  {im.media_type === 'video' ? <video src={im.url} className="h-full w-full object-cover" muted /> : <img src={im.thumb_url || im.url} alt="" className="h-full w-full object-cover" />}
                  <span className="absolute left-2 top-2 bg-ivory/90 px-1.5 text-xs">{i + 1}</span>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <button type="button" className={btnSm} onClick={() => move(i, i - 1)} aria-label="Move earlier">←</button>
                  <button type="button" className={btnSm} onClick={() => move(i, i + 1)} aria-label="Move later">→</button>
                  <button type="button" className={btnSm} aria-pressed={im.is_main} onClick={() => setImgs(imgs.map((x) => ({ ...x, is_main: x.id === im.id })))}>{im.is_main ? '★ Main' : 'Make main'}</button>
                  <button type="button" className={btnSm} onClick={async () => { if (await ask('Delete this photograph?')) { const r = await run(() => deleteImage(im.id)); if (r.ok) { setImgs(imgs.filter((x) => x.id !== im.id)); router.refresh(); } } }}>Delete</button>
                </div>
                <input aria-label="Alt text" className={`${inputCls} text-xs`} placeholder="Alt text (describe the image)" value={im.alt || ''} onChange={(e) => setImgs(imgs.map((x) => (x.id === im.id ? { ...x, alt: e.target.value } : x)))} />
                <input aria-label="Caption" className={`${inputCls} text-xs`} placeholder="Caption (optional)" value={im.caption || ''} onChange={(e) => setImgs(imgs.map((x) => (x.id === im.id ? { ...x, caption: e.target.value } : x)))} />
                <select aria-label="Colour" className={`${inputCls} text-xs`} value={im.colour_id || ''} onChange={(e) => setImgs(imgs.map((x) => (x.id === im.id ? { ...x, colour_id: e.target.value || null } : x)))}>
                  <option value="">Any colour</option>{colours.filter((c) => assigned.has(c.id) || c.id === im.colour_id).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-xs text-graphite">To replace a photograph, upload the new one, move it into place, then delete the old one.</p>
        </Card>
      )}
      {dialog}
    </div>
  );
}

const ROOM_LABEL = { pendant: 'Hanging in the dining room', table: 'On a table', floor: 'On the living room floor', wall: 'Hung on the wall', light: 'Light switch only', off: 'No buttons' };

function ModelTab({ product, categories, colours, finishes }: { product: Any; categories: Any[]; colours: Any[]; finishes: Any[] }) {
  const router = useRouter();
  const toast = useToast();
  const { run, busy } = useAction();
  const { ask, dialog } = useConfirm();
  const models: Any[] = [...(product.product_models || [])].sort((a, b) => b.created_at.localeCompare(a.created_at));
  const display = models.find((m) => m.role === 'display' && m.is_active && m.status === 'ready');
  const originals = models.filter((m) => m.role === 'original');
  const converted = Boolean(display?.recolour_materials?.includes('lumarq_body')); // made from an STL: one material
  const [progress, setProgress] = useState('');
  const [axis, setAxis] = useState<'z' | 'y'>('z');
  const [unit, setUnit] = useState<'mm' | 'cm' | 'm' | 'in'>('mm');
  const [s, setS] = useState<ModelSettings>({ environment: 'warm', ...(product.model_settings || {}) });
  const lamp = { ...product, category: categories.find((c) => c.id === product.category_id), subcategory: categories.find((c) => c.id === product.subcategory_id) };
  const [glow, setGlow] = useState<string>((s.glow || []).join(', '));
  const settings = { ...s, glow: glow.split(',').map((x) => x.trim()).filter(Boolean) };
  const [recolour, setRecolour] = useState<string>((display?.recolour_materials || []).join(', '));
  const assignedColours = colours.filter((c) => (product.product_colours || []).some((pc: Any) => pc.colour_id === c.id));
  const previewColours = assignedColours.length ? assignedColours : colours.slice(0, 5);
  const [colour, setColour] = useState(previewColours[0]?.hex || '#F4F2EC');
  const [finishId, setFinishId] = useState(finishes[0]?.id);
  const finish = finishes.find((f) => f.id === finishId) || { roughness: 0.85, metalness: 0, clearcoat: 0 };

  const upload = async (files: File[]) => {
    const f = files[0]; if (!f) return;
    try {
      const path = await uploadToStaging(f, ['stl', 'glb'], setProgress);
      setProgress(f.name.toLowerCase().endsWith('.stl') ? 'Converting STL to an optimised 3D model…' : 'Checking GLB…');
      const r = await run(() => addProductModel(product.id, path, { upAxis: axis, unit }));
      if (r.ok) router.refresh();
    } catch (e) { toast('error', (e as Error).message); } finally { setProgress(''); }
  };
  const vec = (k: 'rotation' | 'camera', i: number, val: string) => { const cur = [...(s[k] || [0, 0, 0])] as [number, number, number]; cur[i] = Number(val); setS({ ...s, [k]: cur }); };
  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <div className="space-y-6">
        <Card title="Upload a 3D model">
          <div className="mb-4 space-y-2 text-sm text-graphite">
            <p><strong className="text-ink">STL</strong> is the file your 3D printer or CAD software exports. It describes only the shape. LUMARQ keeps your STL privately, checks it, smooths its surfaces, and creates an optimised <strong className="text-ink">GLB</strong> model that customers can rotate and recolour in their browser.</p>
            <p>Already have a GLB (for example from Blender)? Upload it directly — it is used as-is.</p>
          </div>
          <div className="mb-4 grid gap-4 sm:grid-cols-2">
            <L label="Which way is up in your STL?" help="3D-printing files are usually Z-up."><select className={inputCls} value={axis} onChange={(e) => setAxis(e.target.value as 'z' | 'y')}><option value="z">Z axis (most slicers & CAD)</option><option value="y">Y axis</option></select></L>
            <L label="Units of the STL"><select className={inputCls} value={unit} onChange={(e) => setUnit(e.target.value as typeof unit)}><option value="mm">Millimetres</option><option value="cm">Centimetres</option><option value="m">Metres</option><option value="in">Inches</option></select></L>
          </div>
          <Dropzone kinds={['stl', 'glb']} onFiles={upload} label={progress || 'Drag an STL or GLB file here'} help="STL up to 100 MB (2 million triangles); GLB up to 50 MB." />
        </Card>
        <Card title="Files">
          {!models.length ? <p className="text-sm text-graphite">No 3D files yet. Customers will see photographs only.</p> : (
            <ul className="divide-y divide-stone/40 text-sm">
              {models.map((m) => (
                <li key={m.id} className="flex flex-wrap items-center gap-2 py-3">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{m.file_name}</span>
                    <span className="block text-xs text-graphite">
                      {m.role === 'original' ? 'Original (private)' : m.is_active ? 'Shown to customers' : 'Previous version'} · {m.format.toUpperCase()} · {m.size_bytes ? `${(m.size_bytes / 1048576).toFixed(1)} MB` : ''}
                      {m.triangle_count ? ` · ${Number(m.triangle_count).toLocaleString()} triangles` : ''}
                      {m.bbox?.size ? ` · ${m.bbox.size.map((n: number) => Math.round(n)).join(' × ')}` : ''}
                    </span>
                    <span className={`text-xs ${m.status === 'failed' ? 'text-[#7a2a2a]' : 'text-graphite'}`}>{m.status === 'failed' ? `Failed: ${m.error}` : m.status}</span>
                  </span>
                  {m.role === 'original' && m.format === 'stl' && <button type="button" className={btnSm} disabled={busy} onClick={async () => { setProgress('Converting…'); const r = await run(() => reconvertModel(m.id, { upAxis: axis, unit })); setProgress(''); if (r.ok) router.refresh(); }}>Re-convert</button>}
                  {m.role === 'original' && <button type="button" className={btnSm} onClick={async () => { const r = await originalDownloadUrl(m.id); if (r.ok && r.url) window.location.href = r.url; }}>Download</button>}
                  {m.role === 'display' && !m.is_active && m.status === 'ready' && <button type="button" className={btnSm} onClick={async () => { const r = await run(() => activateModel(m.id)); if (r.ok) router.refresh(); }}>Use this</button>}
                  <button type="button" className={btnSm} onClick={async () => { if (await ask('Delete this 3D file?', m.role === 'original' ? 'Models converted from it are deleted too.' : undefined)) { const r = await run(() => deleteModel(m.id)); if (r.ok) router.refresh(); } }}>Delete</button>
                </li>
              ))}
            </ul>
          )}
          {originals.some((o) => o.status === 'failed') && <Help>If conversion keeps failing, re-export the STL from your slicer or CAD tool as a binary STL and check that it is a closed solid.</Help>}
        </Card>
        <Card title="Viewer settings" actions={<button type="button" className={btnDark} disabled={busy} onClick={async () => { const r = await run(() => saveModelSettings(product.id, settings, display?.id ?? null, recolour.split(',').map((x) => x.trim()).filter(Boolean))); if (r.ok) router.refresh(); }}>Save 3D settings</button>}>
          <div className="grid gap-4 sm:grid-cols-2">
            <L label="Lighting"><select className={inputCls} value={s.environment || 'warm'} onChange={(e) => setS({ ...s, environment: e.target.value as ModelSettings['environment'] })}><option value="warm">Warm interior</option><option value="studio">Neutral studio</option><option value="night">Night</option></select></L>
            <L label="Background"><input type="color" className="mt-1 h-11 w-full border border-stone" value={s.background || '#20211F'} onChange={(e) => setS({ ...s, background: e.target.value.toUpperCase() })} /></L>
            <L label="Scale" help="1 = real size. Only change if the model looks wrong."><input type="number" step="0.1" min="0.1" className={inputCls} value={s.scale ?? 1} onChange={(e) => setS({ ...s, scale: Number(e.target.value) })} /></L>
            <label className="flex items-end gap-2 pb-3 text-sm"><input type="checkbox" className="h-5 w-5" checked={!!s.autoRotate} onChange={(e) => setS({ ...s, autoRotate: e.target.checked })} />Rotate automatically</label>
            <L label="Light and Room view" help={`Automatic follows the lamp's category. Now: ${ROOM_LABEL[roomFor(lamp, { ...s, room: 'auto' })]}.`}><select className={inputCls} value={s.room || 'auto'} onChange={(e) => setS({ ...s, room: e.target.value as ModelSettings['room'] })}><option value="auto">Automatic (recommended)</option>{Object.entries(ROOM_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></L>
            <L label="Parts that light up" help="Material names from your GLB, with commas. Leave empty to find them automatically."><input className={inputCls} value={glow} onChange={(e) => setGlow(e.target.value)} /></L>
            <div className="sm:col-span-2"><p className="text-sm font-semibold">Initial rotation (degrees X, Y, Z)</p><div className="flex gap-2">{[0, 1, 2].map((i) => <input key={i} aria-label={`Rotation ${'XYZ'[i]}`} type="number" className={inputCls} value={(s.rotation || [0, 0, 0])[i]} onChange={(e) => vec('rotation', i, e.target.value)} />)}</div></div>
            <div className="sm:col-span-2"><p className="text-sm font-semibold">Initial camera position (metres X, Y, Z)</p><div className="flex gap-2">{[0, 1, 2].map((i) => <input key={i} aria-label={`Camera ${'XYZ'[i]}`} type="number" step="0.05" className={inputCls} value={(s.camera || [0.6, 0.35, 0.9])[i]} onChange={(e) => vec('camera', i, e.target.value)} />)}</div><Help>The viewer also frames the lamp automatically.</Help></div>
            <L label="Closest zoom (m)"><input type="number" step="0.05" min="0" className={inputCls} value={s.minDistance ?? ''} placeholder="0.05" onChange={(e) => setS({ ...s, minDistance: e.target.value === '' ? undefined : Number(e.target.value) })} /></L>
            <L label="Furthest zoom (m)"><input type="number" step="0.1" min="0" className={inputCls} value={s.maxDistance ?? ''} placeholder="20" onChange={(e) => setS({ ...s, maxDistance: e.target.value === '' ? undefined : Number(e.target.value) })} /></L>
            <L label="Highest view angle (°)" help="0 = from directly above"><input type="number" min="0" max="180" className={inputCls} value={s.minPolarAngle ?? ''} placeholder="10" onChange={(e) => setS({ ...s, minPolarAngle: e.target.value === '' ? undefined : Number(e.target.value) })} /></L>
            <L label="Lowest view angle (°)" help="180 = from directly below"><input type="number" min="0" max="180" className={inputCls} value={s.maxPolarAngle ?? ''} placeholder="150" onChange={(e) => setS({ ...s, maxPolarAngle: e.target.value === '' ? undefined : Number(e.target.value) })} /></L>
            {display && converted && <p className="text-xs text-graphite sm:col-span-2">Converted STL models have one recolourable material, so every colour applies to the whole lamp.</p>}
            {display && !converted && <L wide label="Recolourable materials" help="Comma-separated material names from your GLB. Leave empty to recolour every material."><input className={inputCls} value={recolour} onChange={(e) => setRecolour(e.target.value)} /></L>}
          </div>
        </Card>
      </div>
      <div className="xl:sticky xl:top-6 xl:self-start">
        <Card title="Preview">
          {display?.url ? (
            <>
              <div className="aspect-square w-full" data-testid="admin-3d-preview">
                <ProductViewer url={display.url} colour={colour} finish={{ roughness: Number(finish.roughness), metalness: Number(finish.metalness), clearcoat: Number(finish.clearcoat) }}
                  recolourMaterials={recolour.split(',').map((x) => x.trim()).filter(Boolean)} settings={settings} kind={roomFor(lamp, s)} realSize={largestMetres(product)} label={product.name} />
              </div>
              <div className="mt-4 flex flex-wrap gap-2">{previewColours.map((c) => <button key={c.id} type="button" title={c.name} aria-label={c.name} aria-pressed={c.hex === colour} onClick={() => setColour(c.hex)} className={`h-9 w-9 rounded-full ring-1 ring-stone ${c.hex === colour ? 'outline outline-2 outline-offset-2 outline-ink' : ''}`} style={{ background: c.hex }} />)}</div>
              <select aria-label="Preview finish" className={inputCls} value={finishId} onChange={(e) => setFinishId(e.target.value)}>{finishes.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</select>
              <Help>This is exactly what customers see. Unsaved viewer settings are previewed live.</Help>
            </>
          ) : <p className="py-16 text-center text-sm text-graphite">Upload an STL or GLB to preview it here.</p>}
        </Card>
      </div>
      {dialog}
    </div>
  );
}

function ColoursTab({ product, colours, finishes }: { product: Any; colours: Any[]; finishes: Any[] }) {
  const router = useRouter();
  const { run, busy } = useAction();
  const init = (rows: Any[], key: string) => [...(rows || [])].sort((a, b) => a.sort_order - b.sort_order).map((r) => ({ id: r[key], is_default: r.is_default }));
  const [c, setC] = useState<{ id: string; is_default: boolean }[]>(init(product.product_colours, 'colour_id'));
  const [f, setF] = useState<{ id: string; is_default: boolean }[]>(init(product.product_finishes, 'finish_id'));
  const toggle = (list: typeof c, set: typeof setC, id: string) => set(list.some((x) => x.id === id) ? list.filter((x) => x.id !== id) : [...list, { id, is_default: list.length === 0 }]);
  const def = (list: typeof c, set: typeof setC, id: string) => set(list.map((x) => ({ ...x, is_default: x.id === id })));
  const Group = ({ title, all, list, set, swatch }: { title: string; all: Any[]; list: typeof c; set: typeof setC; swatch?: boolean }) => (
    <Card title={title}>
      <p className="mb-4 text-xs text-graphite">Tick what this product is available in. Only ticked {title.toLowerCase()} are shown to customers. The default is selected when the page opens.</p>
      <ul className="divide-y divide-stone/40">
        {all.map((x) => {
          const on = list.find((y) => y.id === x.id);
          return (
            <li key={x.id} className="flex items-center gap-3 py-2">
              <label className="flex flex-1 cursor-pointer items-center gap-3 text-sm">
                <input type="checkbox" className="h-5 w-5" checked={!!on} onChange={() => toggle(list, set, x.id)} data-testid={`assign-${x.name}`} />
                {swatch && <span className="h-6 w-6 rounded-full ring-1 ring-stone" style={{ background: x.hex }} />}
                {x.name}{!x.is_enabled && <span className="text-xs text-graphite">(disabled in library)</span>}
              </label>
              {on && <label className="flex items-center gap-1 text-xs"><input type="radio" name={`def-${title}`} checked={on.is_default} onChange={() => def(list, set, x.id)} />Default</label>}
            </li>
          );
        })}
      </ul>
      {!all.length && <p className="text-sm text-graphite">Your library is empty. Add some first.</p>}
      <Link href={swatch ? '/admin/colours' : '/admin/finishes'} className="mt-3 inline-block text-xs underline">Manage the {title.toLowerCase()} library →</Link>
    </Card>
  );
  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-2">
        {Group({ title: 'Colours', all: colours, list: c, set: setC, swatch: true })}
        {Group({ title: 'Finishes', all: finishes, list: f, set: setF })}
      </div>
      <div className="flex justify-end"><button type="button" className={btnDark} disabled={busy} onClick={async () => { const r = await run(() => saveColoursAndFinishes(product.id, c, f)); if (r.ok) router.refresh(); }}>Save colours & finishes</button></div>
    </div>
  );
}

const VTYPES = [{ v: 'size', l: 'Sizes' }, { v: 'material', l: 'Materials' }, { v: 'cable_length', l: 'Cable lengths' }, { v: 'installation', l: 'Installation configurations' }] as const;
function VariantsTab({ product }: { product: Any }) {
  const router = useRouter();
  const { run, busy } = useAction();
  const [list, setList] = useState<Any[]>([...(product.product_variants || [])].sort((a, b) => a.sort_order - b.sort_order));
  const upd = (i: number, k: string, val: unknown) => setList(list.map((x, j) => (j === i ? { ...x, [k]: val } : x)));
  return (
    <div className="space-y-6">
      {VTYPES.map((t) => (
        <Card key={t.v} title={t.l}>
          <ul className="space-y-2">
            {list.map((x, i) => x.variant_type !== t.v ? null : (
              <li key={i} className="flex flex-wrap items-center gap-2">
                <input aria-label="Label" className={`${inputCls} mt-0 w-48`} placeholder={t.v === 'size' ? 'e.g. Ø 400 mm' : 'Label'} value={x.label} onChange={(e) => upd(i, 'label', e.target.value)} />
                {t.v === 'size' && ['height', 'width', 'diameter'].map((k) => <input key={k} aria-label={k} type="number" min={0} className={`${inputCls} mt-0 w-28`} placeholder={k[0].toUpperCase() + k.slice(1)} value={x[k] ?? ''} onChange={(e) => upd(i, k, e.target.value)} />)}
                <input aria-label="Details" className={`${inputCls} mt-0 min-w-[140px] flex-1`} placeholder="Details (optional)" value={x.details || ''} onChange={(e) => upd(i, 'details', e.target.value)} />
                <label className="flex items-center gap-1 text-xs"><input type="radio" name={`d-${t.v}`} checked={!!x.is_default} onChange={() => setList(list.map((y) => (y.variant_type === t.v ? { ...y, is_default: y === x } : y)))} />Default</label>
                <button type="button" className={btnSm} aria-label="Remove" onClick={() => setList(list.filter((_, j) => j !== i))}>✕</button>
              </li>
            ))}
          </ul>
          <button type="button" className={`${btnSm} mt-3`} onClick={() => setList([...list, { variant_type: t.v, label: '', is_default: !list.some((y) => y.variant_type === t.v) }])}>+ Add</button>
          {t.v === 'size' && <Help>Sizes show as buttons on the product page and in the WhatsApp message. Dimensions are in the product’s unit ({product.dimension_unit}).</Help>}
        </Card>
      ))}
      <div className="flex justify-end"><button type="button" className={btnDark} disabled={busy} onClick={async () => { const r = await run(() => saveVariants(product.id, list.map(({ variant_type, label, details, height, width, diameter, is_default }) => ({ variant_type, label, details, height, width, diameter, is_default: !!is_default })))); if (r.ok) router.refresh(); }}>Save options</button></div>
    </div>
  );
}

const SGROUPS = [{ v: 'technical', l: 'Technical specifications', hint: 'Light source, bulb type, wattage, voltage, colour temperature, lumens, IP rating, dimmability, indoor/outdoor, certifications' }, { v: 'materials', l: 'Materials', hint: '' }, { v: 'finish', l: 'Finish', hint: '' }, { v: 'installation', l: 'Installation information', hint: '' }, { v: 'care', l: 'Care instructions', hint: '' }];
const PRESETS = ['Light source', 'Bulb type', 'Wattage', 'Voltage', 'Colour temperature', 'Lumens', 'IP rating', 'Dimmable', 'Indoor / outdoor', 'Certifications'];
function SpecsTab({ product }: { product: Any }) {
  const router = useRouter();
  const { run, busy } = useAction();
  const [list, setList] = useState<Any[]>([...(product.product_specifications || [])].sort((a, b) => a.sort_order - b.sort_order));
  const upd = (i: number, k: string, v: string) => setList(list.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  return (
    <div className="space-y-6">
      {SGROUPS.map((g) => (
        <Card key={g.v} title={g.l}>
          {g.hint && <p className="mb-3 text-xs text-graphite">Suggested: {g.hint}. Only fields with a value are shown to customers.</p>}
          <ul className="space-y-2">
            {list.map((x, i) => x.spec_group !== g.v ? null : (
              <li key={i} className="flex gap-2">
                <input aria-label="Label" className={`${inputCls} mt-0 w-56`} value={x.label} onChange={(e) => upd(i, 'label', e.target.value)} placeholder="Label" />
                <input aria-label="Value" className={`${inputCls} mt-0 flex-1`} value={x.value} onChange={(e) => upd(i, 'value', e.target.value)} placeholder="Value" />
                <button type="button" className={btnSm} aria-label="Remove" onClick={() => setList(list.filter((_, j) => j !== i))}>✕</button>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className={btnSm} onClick={() => setList([...list, { spec_group: g.v, label: '', value: '' }])}>+ Add</button>
            {g.v === 'technical' && <button type="button" className={btnSm} onClick={() => setList([...list, ...PRESETS.filter((p) => !list.some((x) => x.label === p)).map((label) => ({ spec_group: 'technical', label, value: '' }))])}>Add standard fields</button>}
          </div>
        </Card>
      ))}
      <div className="flex justify-end"><button type="button" className={btnDark} disabled={busy} onClick={async () => { const r = await run(() => saveSpecs(product.id, list.map(({ spec_group, label, value }) => ({ spec_group, label, value })))); if (r.ok) router.refresh(); }}>Save specifications</button></div>
    </div>
  );
}

function FilesTab({ product }: { product: Any }) {
  const router = useRouter();
  const toast = useToast();
  const { run } = useAction();
  const { ask, dialog } = useConfirm();
  const [label, setLabel] = useState('');
  const [pub, setPub] = useState(false);
  const files: Any[] = product.product_files || [];
  return (
    <div className="space-y-6">
      <Card title="Add a PDF document">
        <div className="mb-4 grid gap-4 sm:grid-cols-2">
          <L label="Label shown to customers"><input className={inputCls} value={label} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. Installation guide" /></L>
          <label className="flex items-end gap-2 pb-3 text-sm"><input type="checkbox" className="h-5 w-5" checked={pub} onChange={(e) => setPub(e.target.checked)} />Customers can download it</label>
        </div>
        <Dropzone kinds={['pdf']} onFiles={async (fs) => { if (!fs[0]) return; try { const p = await uploadToStaging(fs[0], ['pdf']); const r = await run(() => addProductFile(product.id, p, label || fs[0].name.replace(/\.pdf$/i, ''), pub)); if (r.ok) { setLabel(''); router.refresh(); } } catch (e) { toast('error', (e as Error).message); } }}
          label="Drag a PDF here" help="Up to 25 MB. Private documents stay visible only in this dashboard." />
      </Card>
      <Card title="Documents">
        {!files.length ? <p className="text-sm text-graphite">No documents.</p> : (
          <ul className="divide-y divide-stone/40 text-sm">
            {files.map((f) => (
              <li key={f.id} className="flex flex-wrap items-center gap-2 py-3">
                <span className="flex-1">{f.label} <span className="text-xs text-graphite">· {f.is_public ? 'Public download' : 'Private'}</span></span>
                <button type="button" className={btnSm} onClick={async () => { const r = await run(() => setFilePublic(f.id, !f.is_public)); if (r.ok) router.refresh(); }}>{f.is_public ? 'Make private' : 'Make public'}</button>
                <button type="button" className={btnSm} onClick={async () => { if (await ask(`Delete “${f.label}”?`)) { const r = await run(() => deleteFile(f.id)); if (r.ok) router.refresh(); } }}>Delete</button>
              </li>
            ))}
          </ul>
        )}
        <Help>A specification sheet PDF is also generated automatically from the product details.</Help>
      </Card>
      {dialog}
    </div>
  );
}

function RelatedTab({ product, products }: { product: Any; products: { value: string; label: string }[] }) {
  const router = useRouter();
  const { run, busy } = useAction();
  const [ids, setIds] = useState<string[]>([...(product.product_relations || [])].sort((a, b) => a.sort_order - b.sort_order).map((r: Any) => r.related_id));
  return (
    <Card title="Related products" actions={<button type="button" className={btnDark} disabled={busy} onClick={async () => { const r = await run(() => saveRelated(product.id, ids)); if (r.ok) router.refresh(); }}>Save</button>}>
      <p className="mb-4 text-xs text-graphite">Shown as “You may also like”. If you choose fewer than four, similar lamps from the same category and finish fill the rest.</p>
      <ul className="grid gap-2 sm:grid-cols-2">
        {products.map((p) => (
          <li key={p.value}><label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-5 w-5" checked={ids.includes(p.value)} onChange={() => setIds(ids.includes(p.value) ? ids.filter((x) => x !== p.value) : [...ids, p.value])} />{p.label}</label></li>
        ))}
      </ul>
    </Card>
  );
}
