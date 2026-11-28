import { notFound } from 'next/navigation';
import { requireAdmin } from '@/lib/auth';
import { getSettings, getWhatsAppContacts, shapeProduct } from '@/lib/data/public';
import { ProductExperience } from '@/components/site/ProductExperience';
import { ProductSpecs } from '@/components/site/ProductSpecs';
import { AVAILABILITY_LABEL, formatPrice } from '@/lib/format';
import { pickContact, waNumber } from '@/lib/whatsapp';
import { publicEnv } from '@/lib/env';
export default async function ProductPreview({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin();
  const { id } = await params;
  const db = admin.supabase;
  const { data: raw } = await db.from('products').select(`*, product_images(*), product_models(*), product_variants(*), product_specifications(*), product_files(*), product_colours(is_default,sort_order,colours(*)), product_finishes(is_default,sort_order,finishes(*))`).eq('id', id).maybeSingle();
  if (!raw) notFound();
  const { data: cats } = await db.from('categories').select('*');
  const product = shapeProduct(raw, cats || []);
  const [settings, contacts] = await Promise.all([getSettings(), getWhatsAppContacts()]);
  const contact = pickContact(contacts, product.enquiry_type);
  return (
    <div className="mx-auto max-w-[1440px] px-5 pb-32 pt-28 md:px-10">
      <ProductExperience product={product} brandName={settings.brand.name} productUrl={`${publicEnv.siteUrl}/products/${product.slug}`}
        whatsapp={contact ? { number: waNumber(contact) } : null} priceLabel={product.show_price ? formatPrice(product.price, product.price_currency) : null}
        availabilityLabel={AVAILABILITY_LABEL[product.availability]}><ProductSpecs product={product} /></ProductExperience>
    </div>
  );
}
