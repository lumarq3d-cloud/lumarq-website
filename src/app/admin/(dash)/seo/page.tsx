import { requireAdmin } from '@/lib/auth';
import { getSettings } from '@/lib/data/public';
import { SettingsForm } from '@/components/admin/SettingsForm';
import { PageHeader, Card } from '@/components/admin/ui';
import { publicEnv } from '@/lib/env';
export const metadata = { title: 'SEO Settings' };
export default async function Page() {
  const admin = await requireAdmin();
  const s = await getSettings(admin.supabase);
  return (
    <div className="space-y-6">
      <PageHeader title="SEO Settings" intro="Each product, category, article and page also has its own SEO title and description." />
      <SettingsForm settingKey="seo" initial={s.seo as unknown as Record<string, unknown>} />
      <Card title="Generated automatically">
        <ul className="list-disc space-y-1 pl-5 text-sm">
          <li>Sitemap: <a className="underline" href="/sitemap.xml" target="_blank">{publicEnv.siteUrl}/sitemap.xml</a> — submit this in Google Search Console.</li>
          <li>Robots: <a className="underline" href="/robots.txt" target="_blank">/robots.txt</a> (the dashboard is excluded; preview deployments are not indexed).</li>
          <li>Structured data for products, articles, breadcrumbs and your organisation. No reviews or ratings are invented.</li>
          <li>Open Graph previews for sharing on WhatsApp and social media.</li>
          <li>Demonstration products and articles are marked “noindex” and left out of the sitemap.</li>
        </ul>
      </Card>
    </div>
  );
}
