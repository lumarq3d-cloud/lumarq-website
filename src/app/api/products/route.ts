import { NextResponse } from 'next/server';
import { getProductCardsByIds } from '@/lib/data/public';
import { publicClient } from '@/lib/supabase/public';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Public product lookup for the visitor's saved / compare / recently viewed lists.
export async function GET(req: Request) {
  const url = new URL(req.url);
  const ids = (url.searchParams.get('ids') || '').split(',').filter((id) => UUID.test(id)).slice(0, 60);
  const cards = await getProductCardsByIds(ids);
  if (url.searchParams.get('detail') !== '1') {
    return NextResponse.json({ products: cards.map(({ text, ...c }) => c) }, { headers: { 'Cache-Control': 'public, s-maxage=60' } });
  }
  const { data: specs } = await publicClient().from('product_specifications').select('product_id,spec_group,label,value,sort_order').in('product_id', ids.slice(0, 4)).order('sort_order');
  return NextResponse.json({
    products: cards.slice(0, 4).map(({ text, ...c }) => ({ ...c, specs: (specs || []).filter((s) => s.product_id === c.id) })),
  }, { headers: { 'Cache-Control': 'public, s-maxage=60' } });
}
