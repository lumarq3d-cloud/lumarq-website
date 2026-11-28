export function AuthCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="grid min-h-screen place-items-center bg-charcoal px-5 text-ink">
      <div className="w-full max-w-sm bg-ivory p-8 md:p-10">
        <p className="font-display text-2xl tracking-[0.28em]">LUMARQ</p>
        <h1 className="mt-6 text-lg font-semibold">{title}</h1>
        {children}
      </div>
    </main>
  );
}
