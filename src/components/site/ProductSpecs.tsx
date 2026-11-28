import { Prose } from './Prose';
import { formatDimension } from '@/lib/format';
import type { ProductFull } from '@/lib/types';

// Expandable specification sections. Empty sections are never rendered.
export function ProductSpecs({ product: p }: { product: ProductFull }) {
  const u = p.dimension_unit;
  const dims = [
    ['Height', formatDimension(p.height, u)], ['Width', formatDimension(p.width, u)], ['Depth', formatDimension(p.depth, u)],
    ['Diameter', formatDimension(p.diameter, u)], ['Cable length', formatDimension(p.cable_length, u)],
    ['Weight', p.weight_kg ? `${Number(p.weight_kg)} kg` : null],
    ...(p.custom_dimensions || []).map((d) => [d.label, d.value] as [string, string]),
  ].filter(([, v]) => v) as [string, string][];
  const sizeVariants = p.variants.filter((v) => v.variant_type === 'size' && (v.height || v.width || v.diameter));
  const group = (g: string) => p.specs.filter((s) => s.spec_group === g && s.value.trim());
  const materials = group('materials'); const finish = group('finish'); const technical = group('technical');
  const install = group('installation'); const care = group('care');
  if (p.material_summary && !materials.length) materials.unshift({ id: 'm', product_id: p.id, spec_group: 'materials', label: 'Material', value: p.material_summary, sort_order: 0 });
  if (p.installation_type && !install.some((s) => s.label.toLowerCase().includes('type'))) install.unshift({ id: 'i', product_id: p.id, spec_group: 'installation', label: 'Installation type', value: p.installation_type, sort_order: 0 });
  const finishRows = [...(p.finishes.length ? [{ label: 'Available finishes', value: p.finishes.map((f) => f.name).join(', ') }] : []), ...(p.colours.length ? [{ label: 'Available colours', value: p.colours.map((c) => c.name).join(', ') }] : []), ...finish];

  const sections: { title: string; body: React.ReactNode }[] = [];
  if (p.long_description) sections.push({ title: 'Description', body: <Prose markdown={p.long_description} /> });
  if (dims.length || sizeVariants.length) sections.push({ title: 'Dimensions', body: (
    <>
      {dims.length > 0 && <Rows rows={dims.map(([label, value]) => ({ label, value }))} />}
      {sizeVariants.length > 0 && <Rows rows={sizeVariants.map((v) => ({ label: v.label, value: [v.height && `H ${formatDimension(v.height, u)}`, v.width && `W ${formatDimension(v.width, u)}`, v.diameter && `Ø ${formatDimension(v.diameter, u)}`].filter(Boolean).join(' · ') }))} />}
    </>) });
  if (materials.length) sections.push({ title: 'Materials', body: <Rows rows={materials} /> });
  if (finishRows.length) sections.push({ title: 'Finish', body: <Rows rows={finishRows} /> });
  if (technical.length) sections.push({ title: 'Technical specifications', body: <Rows rows={technical} /> });
  if (install.length) sections.push({ title: 'Installation', body: <Rows rows={install} /> });
  if (care.length) sections.push({ title: 'Care instructions', body: <Rows rows={care} /> });
  if (p.files.length) sections.push({ title: 'Downloads', body: (
    <ul className="space-y-2">{p.files.map((f) => <li key={f.id}><a className="link-underline text-sm" href={f.url!} target="_blank" rel="noopener noreferrer">{f.label} ({f.file_kind.toUpperCase()})</a></li>)}</ul>) });
  if (!sections.length) return null;
  return (
    <div className="border-t hairline">
      {sections.map((s, i) => (
        <details key={s.title} open={i === 0} className="group border-b hairline">
          <summary className="flex min-h-[60px] cursor-pointer list-none items-center justify-between text-sm font-semibold uppercase tracking-[0.14em] [&::-webkit-details-marker]:hidden">
            {s.title}<span aria-hidden className="text-lg transition-transform group-open:rotate-45">+</span>
          </summary>
          <div className="pb-6 text-sm">{s.body}</div>
        </details>
      ))}
    </div>
  );
}

function Rows({ rows }: { rows: { label: string; value: string }[] }) {
  return (
    <dl className="divide-y hairline">
      {rows.map((r, i) => <div key={i} className="grid grid-cols-2 gap-4 py-2.5"><dt className="text-graphite">{r.label}</dt><dd className="tabular">{r.value}</dd></div>)}
    </dl>
  );
}
