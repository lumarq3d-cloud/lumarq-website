import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { Breadcrumbs } from '@/components/site/Breadcrumbs';
import { EnquiryForm } from '@/components/site/EnquiryForm';
import { SectionHeading } from '@/components/site/SectionHeading';
import { WaIcon } from '@/components/site/WaIcon';
import { getCatalogue, getWhatsAppContacts, type CatalogueItem } from '@/lib/data/public';
import { formatDimension } from '@/lib/format';
import { pickContact, waLink } from '@/lib/whatsapp';

export const revalidate = 60;
const description = 'Custom-sized and colour-matched 3D printed lighting for architects and interior designers. Made to order in Rajkot, delivered across India.';
export const metadata: Metadata = { title: 'For Architects & Designers', description, alternates: { canonical: '/architects' } };

const OFFER = [
  { title: 'Sized to the room', text: 'Every lamp is printed to order, so most designs can be made larger or smaller to suit the ceiling height, niche or table you are working with.' },
  { title: 'Matched to your scheme', text: 'Send a colour reference or a photo of the material palette and we will suggest the closest colour and finish.' },
  { title: 'One piece or many', text: 'Order a single statement piece, or several units of the same design for a restaurant, hotel, office or home.' },
  { title: 'Designed with you', text: 'Bring a sketch, drawing or idea. We develop the design with you and share it for approval before anything is printed.' },
];
const STEPS = [
  { title: 'Send the brief', text: 'The space, the sizes, how many pieces and the date you need them.' },
  { title: 'Agree the details', text: 'We confirm what is possible, along with the size, colour, price and delivery date.' },
  { title: 'Approve the design', text: 'For custom work, you see the design before we print it.' },
  { title: 'Print, finish, deliver', text: 'Each piece is printed and finished by hand in our Rajkot studio, then packed and sent to you.' },
];
const FACTS = [
  ['Lead time', 'Usually 5–7 days from confirmed order. Custom designs and larger quantities take longer.'],
  ['Supplied with', 'Fitting, cable and LED bulb, ready to use'],
  ['Light source', 'LED bulbs only'],
  ['Use', 'Indoor, dry areas'],
  ['Delivery', 'Across India. Cost is confirmed with your order.'],
  ['Payment', '100% in advance. You can cancel free of charge until printing begins.'],
];
const BRIEF = 'Project type and city:\nLamp or idea:\nSizes needed:\nNumber of pieces:\nDate required:';

const size = (p: CatalogueItem) => {
  if (p.diameter && p.height) return `Ø ${formatDimension(p.diameter, p.unit)} × H ${formatDimension(p.height, p.unit)}`;
  const parts = [['H', p.height], ['W', p.width], ['D', p.depth]].filter(([, v]) => v != null) as [string, number][];
  return parts.length ? parts.map(([k, v]) => `${k} ${formatDimension(v, p.unit)}`).join(' × ') : p.sizes.join(', ') || 'On request';
};

export default async function ArchitectsPage() {
  const [catalogue, contacts] = await Promise.all([getCatalogue(), getWhatsAppContacts()]);
  const products = catalogue.filter((p) => !p.is_demo);
  const lead = products.find((p) => p.is_featured && p.image) || products.find((p) => p.image);
  const contact = pickContact(contacts, 'custom');
  const wa = contact ? waLink(contact, `Hello LUMARQ,\n\nI am an architect / interior designer with a project enquiry.\n\n${BRIEF}`) : null;
  return (
    <>
      <div className="mx-auto max-w-[1440px] px-5 pt-32 md:px-10">
        <Breadcrumbs items={[{ name: 'Home', href: '/' }, { name: 'For architects & designers', href: '/architects' }]} />
        <div className="mt-6 grid items-center gap-12 pb-24 md:grid-cols-12 md:pb-32">
          <div className="md:col-span-7">
            <h1 className="font-display text-[3.2rem] leading-none md:text-[5rem]">Lighting made for your project</h1>
            <p className="mt-6 max-w-xl text-graphite md:text-lg">LUMARQ works with architects and interior designers on lamps sized, coloured and designed for a specific space. Everything is 3D printed to order in our studio in Rajkot.</p>
            <div className="mt-10 flex flex-wrap gap-3">
              <a href="#project-enquiry" className="btn btn-primary">Start a project enquiry</a>
              <a href="#sizes" className="btn btn-ghost">Sizes &amp; spec sheets</a>
            </div>
          </div>
          {lead?.image && (
            <Link href={`/products/${lead.slug}`} data-cursor="VIEW PRODUCT" className="group md:col-span-5">
              <div className="relative aspect-[4/5] overflow-hidden bg-linen">
                <Image src={lead.image.url} alt={lead.image.alt || lead.name} fill priority sizes="(min-width:768px) 40vw, 100vw" className="object-cover" />
              </div>
              <p className="mt-3 text-sm text-graphite">{lead.name}</p>
            </Link>
          )}
        </div>
      </div>

      <section className="bg-linen">
        <div className="mx-auto max-w-[1440px] px-5 py-24 md:px-10 md:py-32">
          <SectionHeading heading="What we can do for a project" />
          <dl className="mt-14 grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
            {OFFER.map((o) => (
              <div key={o.title} className="border-t hairline pt-5">
                <dt className="font-display text-2xl">{o.title}</dt>
                <dd className="mt-2 text-sm text-graphite">{o.text}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {products.length > 0 && (
        <section id="sizes" className="mx-auto max-w-[1440px] scroll-mt-20 px-5 py-24 md:px-10 md:py-32">
          <SectionHeading heading="Standard sizes" intro="These are the sizes we make as standard. Finished pieces can vary slightly, so please confirm critical dimensions with us before you build around them." />
          <ul className="mt-12 border-t hairline">
            {products.map((p) => (
              <li key={p.id} className="grid gap-x-6 gap-y-1 border-b hairline py-5 md:grid-cols-12 md:items-center">
                <Link href={`/products/${p.slug}`} className="font-display text-2xl md:col-span-4"><span className="link-underline">{p.name}</span></Link>
                <p className="text-sm text-graphite md:col-span-2">{p.categoryName}</p>
                <p className="tabular text-sm md:col-span-4">{size(p)}</p>
                <a href={`/products/${p.slug}/spec-sheet`} className="mt-2 text-sm underline underline-offset-4 md:col-span-2 md:mt-0 md:text-right" aria-label={`Spec sheet for ${p.name} (PDF)`}>Spec sheet (PDF)</a>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="on-dark bg-charcoal text-ivory">
        <div className="mx-auto grid max-w-[1440px] gap-16 px-5 py-24 md:grid-cols-2 md:px-10 md:py-32">
          <div>
            <h2 className="font-display text-[2.4rem] leading-[1.05] md:text-[3.4rem]">How a project runs</h2>
            <ol className="mt-10 space-y-8">
              {STEPS.map((s, i) => (
                <li key={s.title} className="grid grid-cols-[2.5rem_1fr]">
                  <span aria-hidden className="tabular font-display text-2xl text-amber">{i + 1}</span>
                  <div><h3 className="font-semibold">{s.title}</h3><p className="mt-1 text-sm text-stone">{s.text}</p></div>
                </li>
              ))}
            </ol>
          </div>
          <div>
            <h2 className="font-display text-[2.4rem] leading-[1.05] md:text-[3.4rem]">For your specification</h2>
            <dl className="mt-10 divide-y divide-stone/25 border-y border-stone/25">
              {FACTS.map(([k, v]) => <div key={k} className="grid grid-cols-[8rem_1fr] gap-4 py-4 text-sm"><dt className="text-stone">{k}</dt><dd>{v}</dd></div>)}
            </dl>
          </div>
        </div>
      </section>

      <section id="project-enquiry" className="mx-auto grid max-w-[1440px] scroll-mt-20 gap-12 px-5 py-24 md:grid-cols-2 md:px-10 md:py-32">
        <div>
          <SectionHeading heading="Tell us about the project" intro="Fill in what you know so far. Drawings and photos are easiest to share on WhatsApp." />
          {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className="btn btn-ghost mt-8"><WaIcon /> Send drawings on WhatsApp</a>}
        </div>
        <EnquiryForm defaultMessage={BRIEF} />
      </section>
    </>
  );
}
