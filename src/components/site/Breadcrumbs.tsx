import Link from 'next/link';
import { publicEnv } from '@/lib/env';
export function Breadcrumbs({ items }: { items: { name: string; href: string }[] }) {
  const ld = {
    '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, item: `${publicEnv.siteUrl}${it.href}` })),
  };
  return (
    <nav aria-label="Breadcrumb" className="text-xs uppercase tracking-[0.16em] text-graphite">
      <ol className="flex flex-wrap items-center gap-2">
        {items.map((it, i) => (
          <li key={it.href} className="flex items-center gap-2">
            {i > 0 && <span aria-hidden>/</span>}
            {i === items.length - 1 ? <span aria-current="page" className="text-ink">{it.name}</span> : <Link href={it.href} className="link-underline">{it.name}</Link>}
          </li>
        ))}
      </ol>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, '\\u003c') }} />
    </nav>
  );
}
