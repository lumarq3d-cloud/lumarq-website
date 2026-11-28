import { requireAdmin } from '@/lib/auth';
import { productOptions } from '@/lib/admin/data';
import { HomepageStudio } from './HomepageStudio';
export const metadata = { title: 'Homepage Studio' };
export default async function Page() {
  const admin = await requireAdmin();
  const db = admin.supabase;
  const [{ data: sections }, { data: cats }, { data: cols }, products] = await Promise.all([
    db.from('homepage_sections').select('*').order('sort_order'), db.from('categories').select('id,name').is('parent_id', null).order('sort_order'),
    db.from('inspiration_collections').select('id,title').order('sort_order'), productOptions(admin),
  ]);
  return <HomepageStudio sections={sections || []} options={{ categories: (cats || []).map((c) => ({ value: c.id, label: c.name })), collections: (cols || []).map((c) => ({ value: c.id, label: c.title })), products }} />;
}
