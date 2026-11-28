'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { signOut } from '@/app/admin/actions-auth';

const GROUPS: { title: string; items: { href: string; label: string }[] }[] = [
  { title: '', items: [{ href: '/admin', label: 'Overview' }] },
  { title: 'Catalogue', items: [
    { href: '/admin/products', label: 'Products' }, { href: '/admin/categories', label: 'Categories' }, { href: '/admin/colours', label: 'Product Colours' },
    { href: '/admin/finishes', label: 'Finishes' }, { href: '/admin/studio-3d', label: '3D Studio' }, { href: '/admin/media', label: 'Media Library' }] },
  { title: 'Website', items: [
    { href: '/admin/homepage', label: 'Homepage Studio' }, { href: '/admin/pages', label: 'Website Pages' }, { href: '/admin/journal', label: 'Journal' },
    { href: '/admin/inspiration', label: 'Inspiration' }, { href: '/admin/navigation', label: 'Navigation' }, { href: '/admin/seo', label: 'SEO Settings' }, { href: '/admin/brand', label: 'Brand Settings' }] },
  { title: 'Customers', items: [{ href: '/admin/enquiries', label: 'Customer Enquiries' }, { href: '/admin/whatsapp', label: 'WhatsApp Contacts' }] },
  { title: 'System', items: [{ href: '/admin/backups', label: 'Google Drive Backups' }, { href: '/admin/security', label: 'Admin Security' }, { href: '/admin/activity', label: 'Activity Logs' }] },
];

export function Sidebar({ email, newEnquiries }: { email: string; newEnquiries: number }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const active = (href: string) => (href === '/admin' ? path === '/admin' : path.startsWith(href));
  const nav = (
    <nav aria-label="Dashboard" className="flex-1 overflow-y-auto px-3 py-4">
      {GROUPS.map((g) => (
        <div key={g.title || 'top'} className="mb-5">
          {g.title && <p className="px-3 pb-1 text-[0.65rem] font-semibold uppercase tracking-[0.18em] text-stone">{g.title}</p>}
          <ul>{g.items.map((i) => (
            <li key={i.href}><Link href={i.href} onClick={() => setOpen(false)} aria-current={active(i.href) ? 'page' : undefined}
              className={`flex min-h-[40px] items-center justify-between px-3 text-sm ${active(i.href) ? 'bg-white/10 text-ivory' : 'text-ivory/75 hover:text-ivory'}`}>
              {i.label}{i.href === '/admin/enquiries' && newEnquiries > 0 && <span className="bg-champagne px-1.5 text-xs text-ink">{newEnquiries}</span>}
            </Link></li>
          ))}</ul>
        </div>
      ))}
    </nav>
  );
  const footer = (
    <div className="border-t border-white/10 p-4 text-xs text-stone">
      <p className="truncate" title={email}>{email}</p>
      <div className="mt-3 flex gap-3">
        <a href="/" target="_blank" rel="noopener" className="underline">View website</a>
        <form action={signOut}><button className="underline">Sign out</button></form>
      </div>
    </div>
  );
  return (
    <>
      <div className="on-dark sticky top-0 z-40 flex h-14 items-center justify-between bg-charcoal px-4 text-ivory lg:hidden">
        <span className="font-display tracking-[0.28em]">LUMARQ</span>
        <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-label="Dashboard menu" className="h-11 w-11">{open ? '✕' : '☰'}</button>
      </div>
      {open && <div className="on-dark fixed inset-0 top-14 z-40 flex flex-col bg-charcoal lg:hidden">{nav}{footer}</div>}
      <aside className="on-dark fixed inset-y-0 left-0 hidden w-64 flex-col bg-charcoal lg:flex">
        <Link href="/admin" className="px-6 py-6 font-display text-2xl tracking-[0.28em] text-ivory">LUMARQ</Link>
        {nav}{footer}
      </aside>
    </>
  );
}
