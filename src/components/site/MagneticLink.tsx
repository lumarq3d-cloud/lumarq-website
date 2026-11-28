'use client';
import Link from 'next/link';
import { useMagnetic } from './Cursor';
export function MagneticLink({ href, className, children, external }: { href: string; className?: string; children: React.ReactNode; external?: boolean }) {
  const ref = useMagnetic<HTMLAnchorElement>();
  if (external) return <a ref={ref} href={href} target="_blank" rel="noopener noreferrer" className={className} style={{ transition: 'transform .4s var(--lq-ease)' }}>{children}</a>;
  return <Link ref={ref} href={href} className={className} style={{ transition: 'transform .4s var(--lq-ease)' }}>{children}</Link>;
}
