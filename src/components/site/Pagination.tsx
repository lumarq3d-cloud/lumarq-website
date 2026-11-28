import Link from 'next/link';
export function Pagination({ page, pages, basePath, params }: { page: number; pages: number; basePath: string; params: Record<string, string> }) {
  if (pages <= 1) return null;
  const href = (p: number) => { const q = new URLSearchParams(params); if (p > 1) q.set('page', String(p)); else q.delete('page'); const s = q.toString(); return s ? `${basePath}?${s}` : basePath; };
  return (
    <nav aria-label="Pagination" className="mt-16 flex items-center justify-center gap-2">
      {page > 1 && <Link href={href(page - 1)} className="btn btn-ghost min-h-[44px] px-4">Previous</Link>}
      <span className="px-4 text-sm text-graphite tabular">Page {page} of {pages}</span>
      {page < pages && <Link href={href(page + 1)} className="btn btn-ghost min-h-[44px] px-4">Next</Link>}
    </nav>
  );
}
