'use client';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import { ViewTransition, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { lists, SaveButton, useList } from './SavedStore';
import { WaIcon } from './WaIcon';
import { productEnquiryMessage } from '@/lib/whatsapp';
import { largestMetres, roomFor } from '@/lib/rooms';
import type { ProductFull } from '@/lib/types';

// The 3D engine (~600 KB) loads only when the customer opens the 3D view.
const ProductViewer = dynamic(() => import('@/components/three/ProductViewer'), {
  ssr: false,
  loading: () => <div className="grid h-full place-items-center bg-charcoal text-sm text-stone">Preparing 3D view…</div>,
});

// On computers the photo / 3D box always fits on one screen, whatever the window size: it is as tall as the
// screen allows after the header, breadcrumb and view buttons. Phones keep the full-width 4:5 box.
const STAGE = 'aspect-[4/5] w-full lg:min-h-[260px] lg:max-h-[calc(100svh-188px)]';

type Props = {
  product: ProductFull; brandName: string; productUrl: string;
  whatsapp: { number: string } | null; priceLabel: string | null; availabilityLabel: string;
  children?: React.ReactNode;
};

export function ProductExperience({ product, brandName, productUrl, whatsapp, priceLabel, availabilityLabel, children }: Props) {
  const defaultColour = product.colours.find((c) => c.is_default) || product.colours[0] || null;
  const defaultFinish = product.finishes.find((f) => f.is_default) || product.finishes[0] || null;
  const variantsOf = (t: string) => product.variants.filter((v) => v.variant_type === t);
  const sizes = variantsOf('size'), materials = variantsOf('material'), cables = variantsOf('cable_length'), installs = variantsOf('installation');
  const pickDefault = (list: typeof sizes) => (list.find((v) => v.is_default) || list[0])?.id ?? null;

  const [colourId, setColourId] = useState(defaultColour?.id ?? null);
  // Lamps with a second colourable part (recolourable material listed as `shade:2`) get a second row of swatches.
  const hasAccent = (product.model?.recolour_materials || []).some((n) => n.endsWith(':2'));
  const [accentId, setAccentId] = useState<string | null>(null);
  const [finishId, setFinishId] = useState(defaultFinish?.id ?? null);
  const [sizeId, setSizeId] = useState(pickDefault(sizes));
  const [materialId, setMaterialId] = useState(pickDefault(materials));
  const [cableId, setCableId] = useState(pickDefault(cables));
  const [installId, setInstallId] = useState(pickDefault(installs));
  const [qty, setQty] = useState(1);
  const [mode, setMode] = useState<'photos' | '3d'>('photos');
  const [shared, setShared] = useState<string | null>(null);
  const compare = useList('compare');

  useEffect(() => { lists.pushRecent(product.id); }, [product.id]);

  const colour = product.colours.find((c) => c.id === colourId) || null;
  const accent = hasAccent ? product.colours.find((c) => c.id === accentId) || null : null;
  const finish = product.finishes.find((f) => f.id === finishId) || (colour?.finish_id ? product.finishes.find((f) => f.id === colour.finish_id) : null) || null;
  const label = (list: typeof sizes, id: string | null) => list.find((v) => v.id === id)?.label ?? null;

  const images = useMemo(() => {
    const all = product.images.filter((i) => i.media_type === 'image' || i.media_type === 'video');
    // Photos whose alt text starts "Top colour <Name>" show the top part in that colour; the rest are stand-colour photos.
    const isTop = (i: (typeof all)[number]) => (i.alt || '').startsWith('Top colour ');
    const imgs = all.filter((i) => !isTop(i));
    if (accent) {
      const top = all.filter((i) => (i.alt || '').startsWith(`Top colour ${accent.name}`));
      if (top.length) return [...top, ...imgs];
    }
    if (!colourId) return imgs;
    const forColour = imgs.filter((i) => i.colour_id === colourId);
    return forColour.length ? [...forColour, ...imgs.filter((i) => i.colour_id !== colourId)] : imgs;
  }, [product.images, colourId, accent]);

  const message = productEnquiryMessage(brandName, product, productUrl, {
    colour: colour?.name ? (colour.name + (accent ? `, top colour: ${accent.name}` : '')) : undefined, finish: finish?.name, size: label(sizes, sizeId), material: label(materials, materialId) || undefined, quantity: qty,
  }) + [label(cables, cableId) && `\nCable length: ${label(cables, cableId)}`, label(installs, installId) && `\nInstallation: ${label(installs, installId)}`].filter(Boolean).join('');
  const waHref = whatsapp ? `https://wa.me/${whatsapp.number}?text=${encodeURIComponent(message)}` : null;

  // Choosing a colour must always show that colour: its own photographs when there are some, otherwise the 3D lamp.
  const media = useRef<HTMLDivElement>(null);
  const pickColour = (c: ProductFull['colours'][number]) => {
    setColourId(c.id);
    if (c.finish_id && product.finishes.some((f) => f.id === c.finish_id)) setFinishId(c.finish_id);
    if (mode === '3d' || !product.model?.url || product.images.some((i) => i.colour_id === c.id)) return;
    setMode('3d');
    // On phones the lamp is above the colour buttons: bring it into view the first time.
    if (window.matchMedia('(max-width: 1023px)').matches) media.current?.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };

  const share = async () => {
    const data = { title: product.name, text: `${product.name} — ${brandName}`, url: productUrl };
    try {
      if (navigator.share) { await navigator.share(data); return; }
      await navigator.clipboard.writeText(productUrl); setShared('Link copied');
    } catch { /* cancelled */ }
    setTimeout(() => setShared(null), 2500);
  };
  const inCompare = compare.includes(product.id);
  const show3d = mode === '3d' && Boolean(product.model?.url);
  const kind = roomFor(product, product.model_settings);
  const note = `${kind !== 'off' ? 'Images, room and light are a close guide.' : 'Images are a close guide.'} Each lamp is made to order, so small differences are normal.`;

  return (
    <div className="grid gap-10 lg:grid-cols-12 lg:gap-16">
      {/* LEFT — media */}
      <div ref={media} className="scroll-mt-24 lg:col-span-7">
        <div className="lg:sticky lg:top-[88px]">
          {product.model && (
            <div className="mb-3 flex items-center justify-between gap-6">
            <div role="tablist" aria-label="Product view" className="inline-flex shrink-0 border hairline">
              {(['photos', '3d'] as const).map((m) => (
                <button key={m} role="tab" type="button" aria-selected={mode === m} onClick={() => setMode(m)}
                  className={`h-11 px-5 text-xs font-semibold uppercase tracking-[0.16em] ${mode === m ? 'bg-ink text-ivory' : ''}`}>{m === '3d' ? 'View in 3D' : 'Photographs'}</button>
              ))}
            </div>
            {show3d && <p className="hidden text-right text-xs leading-snug text-graphite lg:block">{note}</p>}
            </div>
          )}
          {show3d && product.model?.url ? (
            <div>
              <div className={`${STAGE} md:max-lg:aspect-square`}>
              <ProductViewer url={product.model.url} colour={colour?.hex || '#F4F2EC'} accentColour={accent?.hex ?? null}
                finish={{ roughness: Number(finish?.roughness ?? 0.85), metalness: Number(finish?.metalness ?? 0), clearcoat: Number(finish?.clearcoat ?? 0) }}
                recolourMaterials={product.model.recolour_materials} settings={product.model_settings} kind={kind} realSize={largestMetres(product)}
                fallbackImage={images[0]?.url} label={product.name} />
              </div>
              <p className="mt-2 text-xs text-graphite lg:hidden">{note}</p>
            </div>
          ) : <Gallery images={images} name={product.name} productId={product.id} />}
        </div>
      </div>

      {/* RIGHT — details */}
      <div className="lg:col-span-5">
        <p className="eyebrow text-graphite">{[product.subcategory?.name || product.category?.name, product.code].filter(Boolean).join(' · ')}</p>
        <h1 className="mt-3 font-display text-[2.8rem] leading-[1.02] md:text-[3.6rem]">{product.name}</h1>
        {product.is_demo && <p className="mt-3 inline-block bg-champagne px-2 py-1 text-[0.68rem] font-semibold uppercase tracking-[0.16em]">Demonstration product — not real inventory</p>}
        {product.short_description && <p className="mt-5 text-lg text-graphite">{product.short_description}</p>}
        <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
          {priceLabel && <p className="text-xl tabular">{priceLabel}</p>}
          <p className="flex items-center gap-2"><span aria-hidden className={`h-2 w-2 rounded-full ${product.availability === 'out_of_stock' || product.availability === 'discontinued' ? 'bg-stone' : 'bg-[#4c8a5c]'}`} />{availabilityLabel}</p>
        </div>

        <div className="mt-10 space-y-8">
          {product.colours.length > 0 && (
            <fieldset>
              <legend className="eyebrow mb-3 flex w-full justify-between text-graphite"><span>Colour</span><span className="normal-case tracking-normal text-ink">{colour?.name}</span></legend>
              <div className="flex flex-wrap gap-3">
                {product.colours.map((c) => (
                  <button key={c.id} type="button" onClick={() => pickColour(c)}
                    aria-pressed={c.id === colourId} aria-label={c.name} title={c.name}
                    className={`grid h-12 w-12 place-items-center rounded-full border transition ${c.id === colourId ? 'border-ink' : 'border-transparent hover:border-stone'}`}>
                    <span className="h-9 w-9 rounded-full ring-1 ring-black/10" style={{ background: c.hex }} />
                  </button>
                ))}
              </div>
            </fieldset>
          )}
          {hasAccent && product.colours.length > 1 && (
            <fieldset>
              <legend className="eyebrow mb-3 flex w-full justify-between text-graphite"><span>Top colour</span><span className="normal-case tracking-normal text-ink">{accent?.name ?? 'As shown'}</span></legend>
              <div className="flex flex-wrap gap-3">
                {product.colours.map((c) => (
                  <button key={c.id} type="button" onClick={() => { const next = c.id === accentId ? null : c.id; setAccentId(next); if (!next || !product.images.some((i) => (i.alt || '').startsWith('Top colour ' + c.name))) setMode('3d'); }}
                    aria-pressed={c.id === accentId} aria-label={`Top colour ${c.name}`} title={c.name}
                    className={`grid h-12 w-12 place-items-center rounded-full border transition ${c.id === accentId ? 'border-ink' : 'border-transparent hover:border-stone'}`}>
                    <span className="h-9 w-9 rounded-full ring-1 ring-black/10" style={{ background: c.hex }} />
                  </button>
                ))}
              </div>
            </fieldset>
          )}
          {product.finishes.length > 0 && <Choice legend="Finish" options={product.finishes.map((f) => ({ id: f.id, label: f.name }))} value={finishId} onChange={setFinishId} />}
          {sizes.length > 0 && <Choice legend="Size" options={sizes} value={sizeId} onChange={setSizeId} />}
          {materials.length > 0 && <Choice legend="Material" options={materials} value={materialId} onChange={setMaterialId} />}
          {cables.length > 0 && <Choice legend="Cable length" options={cables} value={cableId} onChange={setCableId} />}
          {installs.length > 0 && <Choice legend="Installation" options={installs} value={installId} onChange={setInstallId} />}
          <div className="flex items-center gap-4">
            <span className="eyebrow text-graphite" id="qty-label">Quantity</span>
            <div className="flex items-center border hairline" role="group" aria-labelledby="qty-label">
              <button type="button" className="h-11 w-11" onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label="Decrease quantity">−</button>
              <output className="w-10 text-center tabular" aria-live="polite">{qty}</output>
              <button type="button" className="h-11 w-11" onClick={() => setQty((q) => Math.min(99, q + 1))} aria-label="Increase quantity">+</button>
            </div>
          </div>
        </div>

        <div className="mt-10 space-y-3">
          {waHref ? (
            <a href={waHref} target="_blank" rel="noopener noreferrer" className="btn btn-primary w-full" data-testid="whatsapp-enquiry">
              <WaIcon /> Enquire on WhatsApp
            </a>
          ) : <p className="text-sm text-graphite">Enquiries are temporarily unavailable.</p>}
          <p className="text-xs text-graphite">Opens WhatsApp with your selections filled in. You can review the message before sending.</p>
          <div className="grid grid-cols-3 gap-2 pt-2">
            <SaveButton id={product.id} name={product.name} variant="text" />
            <button type="button" className="btn btn-ghost w-full px-2" aria-pressed={inCompare}
              onClick={() => { if (!inCompare && lists.isFull('compare')) { setShared('Compare holds 4 lamps'); setTimeout(() => setShared(null), 2500); return; } lists.toggle('compare', product.id); }}>
              {inCompare ? 'Comparing' : 'Compare'}
            </button>
            <button type="button" className="btn btn-ghost w-full px-2" onClick={share}>Share</button>
          </div>
          <p className="min-h-5 text-xs text-graphite" role="status">{shared}</p>
          <a href={`/products/${product.slug}/spec-sheet`} className="link-underline text-xs font-semibold uppercase tracking-[0.16em]">Download specification sheet (PDF)</a>
        </div>
        <div className="mt-12">{children}</div>
      </div>

      {/* Mobile sticky enquiry bar */}
      {waHref && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t hairline bg-ivory/95 p-3 backdrop-blur lg:hidden">
          <a href={waHref} target="_blank" rel="noopener noreferrer" className="btn btn-primary w-full"><WaIcon /> Enquire on WhatsApp</a>
        </div>
      )}
    </div>
  );
}

function Choice({ legend, options, value, onChange }: { legend: string; options: { id: string; label: string }[]; value: string | null; onChange: (id: string) => void }) {
  return (
    <fieldset>
      <legend className="eyebrow mb-3 text-graphite">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <button key={o.id} type="button" onClick={() => onChange(o.id)} aria-pressed={o.id === value}
            className={`min-h-[44px] border px-4 text-sm transition ${o.id === value ? 'border-ink bg-ink text-ivory' : 'hairline hover:border-ink'}`}>{o.label}</button>
        ))}
      </div>
    </fieldset>
  );
}

function Gallery({ images, name, productId }: { images: ProductFull['images']; name: string; productId: string }) {
  const [index, setIndex] = useState(0);
  const [zoom, setZoom] = useState<{ x: number; y: number } | null>(null);
  const [lightbox, setLightbox] = useState(false);
  const track = useRef<HTMLUListElement>(null);
  const thumbs = useRef<HTMLUListElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [lastImages, setLastImages] = useState(images);
  if (lastImages !== images) { setLastImages(images); setIndex(0); }
  useEffect(() => { track.current?.scrollTo({ left: 0 }); }, [images]);

  const go = useCallback((i: number) => {
    const n = (i + images.length) % images.length; setIndex(n); setZoom(null);
    const el = track.current?.children[n] as HTMLElement | undefined;
    track.current?.scrollTo({ left: el?.offsetLeft ?? 0, behavior: 'smooth' });
  }, [images.length]);
  useEffect(() => {
    const d = dialog.current; if (!d) return;
    if (lightbox && !d.open) d.showModal(); if (!lightbox && d.open) d.close();
  }, [lightbox]);

  // Keep the current thumbnail in view without moving the page itself.
  useEffect(() => {
    const t = thumbs.current, el = t?.children[index] as HTMLElement | undefined;
    if (t && el) t.scrollTo({ top: el.offsetTop - (t.clientHeight - el.offsetHeight) / 2, behavior: 'smooth' });
  }, [index]);

  if (!images.length) return <div className="grid aspect-[4/5] place-items-center bg-linen text-sm text-graphite">Photographs coming soon</div>;
  const onScroll = () => { const t = track.current; if (!t) return; const i = Math.round(t.scrollLeft / t.clientWidth); if (i !== index) setIndex(i); };
  const current = images[index];

  return (
    <div>
      <div className="lg:flex lg:flex-row-reverse lg:gap-3">
      <div className="relative lg:min-w-0 lg:flex-1">
        <ul ref={track} onScroll={onScroll} className="flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none]" aria-label={`${name} photographs`} aria-roledescription="carousel">
          {images.map((img, i) => (
            <li key={img.id} className={`relative ${STAGE} shrink-0 snap-center overflow-hidden bg-linen`} aria-roledescription="slide" aria-label={`${i + 1} of ${images.length}`}>
              {img.media_type === 'video' ? (
                <video src={img.url} controls playsInline className="h-full w-full object-cover lg:object-contain" aria-label={img.alt || name} />
              ) : (
                <button type="button" className="relative block h-full w-full cursor-zoom-in" data-cursor="ZOOM"
                  onClick={(e) => { if (window.matchMedia('(pointer: fine)').matches) { const r = e.currentTarget.getBoundingClientRect(); setZoom(zoom ? null : { x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 }); } else setLightbox(true); }}
                  onPointerMove={(e) => { if (!zoom) return; const r = e.currentTarget.getBoundingClientRect(); setZoom({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 }); }}
                  onPointerLeave={() => setZoom(null)} aria-label={`Zoom photograph ${i + 1}`}>
                  {i === 0 ? (
                    <ViewTransition name={`product-${productId}`}>
                      <Image src={img.url} alt={img.alt || name} fill priority sizes="(min-width:1024px) 58vw, 100vw" className="object-cover transition-transform lg:object-contain duration-300"
                        style={i === index && zoom ? { transform: 'scale(2.2)', transformOrigin: `${zoom.x}% ${zoom.y}%` } : undefined} />
                    </ViewTransition>
                  ) : (
                    <Image src={img.url} alt={img.alt || name} fill sizes="(min-width:1024px) 58vw, 100vw" className="object-cover transition-transform lg:object-contain duration-300"
                      style={i === index && zoom ? { transform: 'scale(2.2)', transformOrigin: `${zoom.x}% ${zoom.y}%` } : undefined} />
                  )}
                </button>
              )}
            </li>
          ))}
        </ul>
        {images.length > 1 && (
          <>
            <button type="button" onClick={() => go(index - 1)} aria-label="Previous photograph" className="absolute left-3 top-1/2 hidden h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-ivory/85 md:grid">←</button>
            <button type="button" onClick={() => go(index + 1)} aria-label="Next photograph" className="absolute right-3 top-1/2 hidden h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-ivory/85 md:grid">→</button>
          </>
        )}
        <button type="button" onClick={() => setLightbox(true)} className="absolute bottom-3 right-3 bg-ivory/90 px-3 py-2 text-xs font-semibold uppercase tracking-[0.14em]">Full screen</button>
        <p className="absolute bottom-3 left-3 bg-ivory/90 px-2 py-1 text-xs tabular" aria-live="polite">{index + 1} / {images.length}</p>
      </div>
      {current?.caption && <p className="mt-2 text-xs text-graphite lg:hidden">{current.caption}</p>}
      {images.length > 1 && (
        <div className="relative mt-3 lg:mt-0 lg:w-16 lg:shrink-0">
        <ul ref={thumbs} className="grid grid-cols-6 gap-2 md:grid-cols-8 lg:absolute lg:inset-0 lg:flex lg:flex-col lg:overflow-y-auto lg:p-[3px] lg:[scrollbar-width:none]" aria-label="Thumbnails">
          {images.map((img, i) => (
            <li key={img.id} className="lg:shrink-0">
              <button type="button" onClick={() => go(i)} aria-label={`Show photograph ${i + 1}`} aria-current={i === index}
                className={`relative block aspect-square w-full overflow-hidden bg-linen ring-offset-2 ${i === index ? 'ring-1 ring-ink' : 'opacity-70 hover:opacity-100'}`}>
                {img.media_type === 'video' ? <span className="grid h-full place-items-center text-xs">▶</span> : <Image src={img.thumb_url || img.url} alt="" fill sizes="96px" className="object-cover" />}
              </button>
            </li>
          ))}
        </ul>
        </div>
      )}
      </div>
      {current?.caption && <p className="mt-2 hidden text-xs text-graphite lg:block">{current.caption}</p>}
      <dialog ref={dialog} onClose={() => setLightbox(false)} aria-label={`${name} photographs, full screen`}
        className="m-0 h-[100dvh] max-h-none w-screen max-w-none bg-charcoal p-0 text-ivory backdrop:bg-black/80"
        onKeyDown={(e) => { if (e.key === 'ArrowRight') go(index + 1); if (e.key === 'ArrowLeft') go(index - 1); }}>
        {lightbox && current && (
          <div className="relative h-full w-full">
            {current.media_type === 'video' ? <video src={current.url} controls className="h-full w-full object-contain" /> :
              <Image src={current.url} alt={current.alt || name} fill sizes="100vw" className="object-contain" />}
            <button type="button" onClick={() => setLightbox(false)} className="absolute right-4 top-4 h-12 w-12 rounded-full bg-black/50 text-xl" aria-label="Close full screen">✕</button>
            {images.length > 1 && <>
              <button type="button" onClick={() => go(index - 1)} className="absolute left-4 top-1/2 h-12 w-12 -translate-y-1/2 rounded-full bg-black/50" aria-label="Previous photograph">←</button>
              <button type="button" onClick={() => go(index + 1)} className="absolute right-4 top-1/2 h-12 w-12 -translate-y-1/2 rounded-full bg-black/50" aria-label="Next photograph">→</button>
            </>}
            <p className="absolute bottom-4 left-1/2 -translate-x-1/2 text-sm tabular">{index + 1} / {images.length}</p>
          </div>
        )}
      </dialog>
    </div>
  );
}
