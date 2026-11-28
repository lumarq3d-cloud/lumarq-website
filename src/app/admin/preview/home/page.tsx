import { requireAdmin } from '@/lib/auth';
import { HomeSection } from '@/components/site/HomeSections';
import { getArticles, getCatalogue, getCategories, getInspirations, getSettings, getWhatsAppContacts } from '@/lib/data/public';
import { pickContact } from '@/lib/whatsapp';
export default async function HomePreview() {
  const admin = await requireAdmin();
  const { data: sections } = await admin.supabase.from('homepage_sections').select('*').eq('is_enabled', true).order('sort_order');
  const [catalogue, categories, articles, inspirations, contacts, settings] = await Promise.all([getCatalogue(), getCategories(), getArticles(6), getInspirations(), getWhatsAppContacts(), getSettings()]);
  const ctx = { catalogue, categories, articles, inspirations, contact: pickContact(contacts), brandName: settings.brand.name };
  return <>{(sections || []).map((s, i) => <HomeSection key={s.id} section={{ ...s, content: s.draft_content || s.content }} ctx={ctx} first={i === 0} />)}</>;
}
