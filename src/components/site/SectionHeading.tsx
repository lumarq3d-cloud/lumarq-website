export function SectionHeading({ eyebrow, heading, intro, align = 'left', as: As = 'h2' }: { eyebrow?: string; heading: string; intro?: string; align?: 'left' | 'center'; as?: 'h1' | 'h2' }) {
  return (
    <div className={`reveal ${align === 'center' ? 'mx-auto text-center' : ''} max-w-2xl`}>
      {eyebrow && <p className="eyebrow text-graphite">{eyebrow}</p>}
      <As className="mt-3 font-display text-[2.4rem] leading-[1.05] md:text-[3.4rem]">{heading}</As>
      {intro && <p className="mt-4 text-graphite md:text-lg">{intro}</p>}
    </div>
  );
}
