import Link from 'next/link';
import { requireAdmin } from '@/lib/auth';
import { PageHeader } from '@/components/admin/ui';
export const metadata = { title: '3D Studio' };
export default async function Page() {
  const admin = await requireAdmin();
  const { data } = await admin.supabase.from('products').select('id,name,status,product_models(role,status,format,is_active,triangle_count,size_bytes,error)').order('name');
  return (
    <div>
      <PageHeader title="3D Studio" intro="The 3D state of every product. Open a product to upload an STL or GLB, convert it, preview colours and finishes, and tune the viewer." />
      <div className="overflow-x-auto border border-stone/60 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-linen/60 text-left text-xs uppercase tracking-[0.1em] text-graphite"><tr><th className="px-3 py-2">Product</th><th className="px-3 py-2">Original</th><th className="px-3 py-2">Customer model</th><th className="px-3 py-2">Size</th><th className="px-3 py-2" /></tr></thead>
          <tbody>
            {data?.map((p) => {
              const o = p.product_models?.find((m) => m.role === 'original');
              const d = p.product_models?.find((m) => m.role === 'display' && m.is_active);
              return (
                <tr key={p.id} className="border-t border-stone/40">
                  <td className="px-3 py-2 font-medium">{p.name} <span className="text-xs text-graphite">({p.status})</span></td>
                  <td className="px-3 py-2">{o ? `${o.format.toUpperCase()} · ${o.status}` : '—'}{o?.status === 'failed' && <span className="block text-xs text-[#7a2a2a]">{o.error}</span>}</td>
                  <td className="px-3 py-2">{d?.status === 'ready' ? `Ready · ${Number(d.triangle_count || 0).toLocaleString()} triangles` : <span className="text-graphite">No 3D view</span>}</td>
                  <td className="px-3 py-2 tabular">{d?.size_bytes ? `${(d.size_bytes / 1048576).toFixed(2)} MB` : '—'}</td>
                  <td className="px-3 py-2 text-right"><Link className="underline" href={`/admin/products/${p.id}?tab=3d`}>Open</Link></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
