import Image from 'next/image';
export function Logo({ name, logoUrl, className = '' }: { name: string; logoUrl?: string | null; className?: string }) {
  if (logoUrl) return <Image src={logoUrl} alt={name} width={140} height={40} className={`h-8 w-auto ${className}`} priority />;
  return <span className={`font-display text-[1.65rem] leading-none tracking-[0.28em] ${className}`}>{name.toUpperCase()}</span>;
}
