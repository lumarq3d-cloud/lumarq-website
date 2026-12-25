import type { Metadata } from 'next';
import Image from 'next/image';
import { notFound } from 'next/navigation';
import { getPage, getSettings, getWhatsAppContacts } from '@/lib/data/public';
import { Prose } from '@/components/site/Prose';
import { EnquiryForm } from '@/components/site/EnquiryForm';
import { WaIcon } from '@/components/site/WaIcon';
import { formatDisplayNumber, pickContact, waLink } from '@/lib/whatsapp';

export const revalidate = 60;
// Build each page on its first visit, then serve it from cache (refreshed every 60 s and on every dashboard save).
export function generateStaticParams() { return []; }
type Props = { params: Promise<{ page: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await getPage((await params).page);
  return p ? { title: p.seo_title || p.title, description: p.seo_description || undefined, alternates: { canonical: `/${p.slug}` } } : {};
}

export default async function ContentPage({ params }: Props) {
  const { page: slug } = await params;
  const page = await getPage(slug);
  if (!page) notFound();
  const isContact = page.slug === 'contact';
  const [settings, contacts] = isContact ? await Promise.all([getSettings(), getWhatsAppContacts()]) : [null, []];
  const active = contacts.filter((c) => c.is_active);
  return (
    <div className="pb-28 pt-32">
      <div className={`mx-auto px-5 md:px-10 ${page.layout === 'editorial' ? 'max-w-[1200px]' : 'max-w-[900px]'}`}>
        <h1 className={`font-display leading-none ${page.layout === 'legal' ? 'text-[2.8rem] md:text-[3.6rem]' : 'text-[3.2rem] md:text-[5rem]'}`}>{page.title}</h1>
        {page.hero_image_url && <div className="relative mt-12 aspect-[16/9] overflow-hidden bg-linen"><Image src={page.hero_image_url} alt="" fill priority sizes="(min-width:1200px) 1200px, 100vw" className="object-cover" /></div>}
        <Prose markdown={page.body} className={`mt-12 ${page.layout === 'editorial' ? 'md:text-lg' : ''}`} />
        {isContact && settings && (
          <div className="mt-16 grid gap-12 md:grid-cols-2">
            <div>
              <h2 className="font-display text-3xl">{settings.contact.heading}</h2>
              <p className="mt-3 text-graphite">{settings.contact.text}</p>
              {active.length ? (
                <ul className="mt-8 space-y-3">
                  {active.map((c) => (
                    <li key={c.id}>
                      <a href={waLink(c, c.default_message)} target="_blank" rel="noopener noreferrer" className={`btn w-full justify-between ${c.id === pickContact(contacts)?.id ? 'btn-primary' : 'btn-ghost'}`}>
                        <span className="flex items-center gap-2"><WaIcon /> {c.label}</span><span className="tabular normal-case tracking-normal">{formatDisplayNumber(c)}</span>
                      </a>
                    </li>
                  ))}
                </ul>
              ) : <p className="mt-6 text-sm text-graphite">WhatsApp enquiries are temporarily unavailable. Please use the form.</p>}
            </div>
            {settings.contact.show_enquiry_form && (
              <div>
                <h2 className="font-display text-3xl">Or leave your details</h2>
                <p className="mt-3 text-graphite">Prefer us to reach out? Send a note and we’ll reply on WhatsApp or by phone.</p>
                <EnquiryForm />
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
