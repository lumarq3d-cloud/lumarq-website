'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Logo } from './Logo';

type Nav = { label: string; href: string }[];

export function SiteHeader({ brand, logoUrl, nav, overlayOnHome }: { brand: string; logoUrl: string | null; nav: Nav; overlayOnHome: boolean }) {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const menuBtn = useRef<HTMLButtonElement>(null);
  // On Vercel the homepage is regenerated under the path /index, so the server can see either value.
  const isHome = pathname === '/' || pathname === '/index';
  const overlay = overlayOnHome && isHome && !scrolled && !open;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) { setLastPath(pathname); setOpen(false); }
  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && open) { setOpen(false); menuBtn.current?.focus(); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const isActive = (href: string) => href !== '/' && pathname.startsWith(href);
  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-colors duration-500 ${overlay ? 'text-ivory on-dark' : open ? 'bg-ivory text-ink' : 'bg-ivory/92 text-ink backdrop-blur-md'} ${scrolled && !overlay ? 'border-b hairline' : ''}`}
    >
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:bg-ink focus:px-4 focus:py-2 focus:text-ivory">Skip to content</a>
      <div className="mx-auto flex h-[72px] max-w-[1440px] items-center justify-between px-5 md:px-10">
        <Link href="/" aria-label={`${brand} home`} className="relative z-10"><Logo name={brand} logoUrl={logoUrl} /></Link>
        <nav aria-label="Main" className="hidden lg:block">
          <ul className="flex items-center gap-9">
            {nav.map((n) => (
              <li key={n.href}>
                <Link href={n.href} aria-current={isActive(n.href) ? 'page' : undefined}
                  className={`link-underline py-2 text-[0.76rem] font-semibold uppercase tracking-[0.18em] ${isActive(n.href) ? 'bg-[length:100%_1px]' : ''}`}>{n.label}</Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="flex items-center gap-1">
          <Link href="/search" className="grid h-11 w-11 place-items-center" aria-label="Search">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4.5 4.5" /></svg>
          </Link>
          <Link href="/saved" className="grid h-11 w-11 place-items-center" aria-label="Saved lamps">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z" /></svg>
          </Link>
          <button ref={menuBtn} type="button" className="grid h-11 w-11 place-items-center lg:hidden" aria-expanded={open} aria-controls="mobile-menu" aria-label={open ? 'Close menu' : 'Open menu'} onClick={() => setOpen((o) => !o)}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden>
              {open ? <path d="M6 6l12 12M18 6 6 18" /> : <path d="M4 8h16M4 16h16" />}
            </svg>
          </button>
        </div>
      </div>
      <div id="mobile-menu" hidden={!open} className="fixed inset-x-0 bottom-0 top-[72px] overflow-y-auto bg-ivory px-6 pb-10 pt-6 text-ink lg:hidden">
        <nav aria-label="Mobile">
          <ul className="divide-y hairline border-y hairline">
            {nav.map((n) => (
              <li key={n.href}><Link href={n.href} className="flex min-h-[64px] items-center justify-between font-display text-3xl" aria-current={isActive(n.href) ? 'page' : undefined}>{n.label}<span aria-hidden className="text-graphite text-lg">→</span></Link></li>
            ))}
            <li><Link href="/search" className="flex min-h-[56px] items-center text-sm font-semibold uppercase tracking-[0.18em]">Search</Link></li>
            <li><Link href="/saved" className="flex min-h-[56px] items-center text-sm font-semibold uppercase tracking-[0.18em]">Saved lamps</Link></li>
          </ul>
        </nav>
      </div>
    </header>
  );
}
