export default function Loading() {
  return (
    <div className="mx-auto max-w-[1440px] px-5 pb-28 pt-32 md:px-10" aria-busy="true" aria-label="Loading lamps">
      <div className="h-4 w-40 animate-pulse bg-linen" /><div className="mt-6 h-16 w-2/3 animate-pulse bg-linen" />
      <ul className="mt-16 grid grid-cols-2 gap-6 md:grid-cols-3 xl:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => <li key={i}><div className="aspect-[4/5] animate-pulse bg-linen" /><div className="mt-4 h-5 w-2/3 animate-pulse bg-linen" /></li>)}
      </ul>
    </div>
  );
}
