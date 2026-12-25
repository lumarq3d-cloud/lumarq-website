import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getProductBySlug, getRelatedProducts, getSettings, getWhatsAppContacts } from '@/lib/data/public';
import { Breadcrumbs } from '@/components/site/Breadcrumbs';
import { ProductExperience } from '@/components/site/ProductExperience';
import { ProductSpecs } from '@/components/site/ProductSpecs';
import { ProductGrid } from '@/components/site/ProductCard';
import { RecentlyViewed } from '@/components/site/RecentlyViewed';
import { AVAILABILITY_LABEL, formatPrice } from '@/lib/format';
import { pickContact, waNumber } from '@/lib/whatsapp';
import { publicEnv } from '@/lib/env';

export const revalidate = 60;
// Build each page on its first visit, then serve it from cache (refreshed every 60 s and on every dashboard save).
export function generateStaticParams() { return []; }
type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const p = await getProductBySlug(slug);
  if (!p) return {};
  const img = p.images.find((i) => i.media_type === 'image');
  return {
    title: p.seo_title || p.name,
    description: p.seo_description || p.short_description || undefined,
    alternates: { canonical: `/products/${p.slug}` },
    openGraph: { type: 'website', title: p.name, description: p.short_description || undefined, images: img ? [{ url: img.url, width: img.width || undefined, height: img.height || undefined, alt: img.alt || p.name }] : undefined },
    robots: p.is_demo ? { index: false, follow: true } : undefined,
  };
}

export default async function ProductPage({ params }: Props) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) notFound();
  const [settings, contacts, related] = await Promise.all([getSettings(), getWhatsAppContacts(), getRelatedProducts(product)]);
  const contact = pickContact(contacts, product.enquiry_type || 'product');
  const url = `${publicEnv.siteUrl}/products/${product.slug}`;
  const price = product.show_price ? formatPrice(product.price, product.price_currency) : null;

  const ld: Record<string, unknown> = {
    '@context': 'https://schema.org', '@type': 'Product', name: product.name, sku: product.code || undefined,
    description: product.short_description || product.long_description || undefined,
    image: product.images.filter((i) => i.media_type === 'image').slice(0, 6).map((i) => i.url),
    brand: { '@type': 'Brand', name: settings.brand.name }, category: product.category?.name, url,
    color: product.colours.map((c) => c.name).join(', ') || undefined, material: product.material_summary || undefined,
  };
  if (price && product.price != null) ld.offers = { '@type': 'Offer', price: Number(product.price), priceCurrency: product.price_currency, url,
    availability: product.availability === 'in_stock' ? 'https://schema.org/InStock' : product.availability === 'out_of_stock' ? 'https://schema.org/OutOfStock' : 'https://schema.org/PreOrder' };

  const crumbs = [{ name: 'Home', href: '/' }, { name: 'Collections', href: '/collections' }];
  if (product.category) crumbs.push({ name: product.category.name, href: `/collections/${product.category.slug}` });
  crumbs.push({ name: product.name, href: `/products/${product.slug}` });

  return (
    <div className="mx-auto max-w-[1440px] px-5 pb-32 pt-28 md:px-10 lg:pb-28">
      <Breadcrumbs items={crumbs} />
      <div className="mt-6">
        <ProductExperience product={product} brandName={settings.brand.name} productUrl={url}
          whatsapp={contact ? { number: waNumber(contact) } : null} priceLabel={price}
          availabilityLabel={AVAILABILITY_LABEL[product.availability] || product.availability}>
          <ProductSpecs product={product} />
        </ProductExperience>
      </div>
      {related.length > 0 && (
        <section className="mt-28" aria-labelledby="related-h">
          <h2 id="related-h" className="font-display text-[2.4rem] md:text-[3rem]">You may also like</h2>
          <div className="mt-10"><ProductGrid products={related} /></div>
        </section>
      )}
      <RecentlyViewed excludeId={product.id} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, '\\u003c') }} />
    </div>
  );
}
