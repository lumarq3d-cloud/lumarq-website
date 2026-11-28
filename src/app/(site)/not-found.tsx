import Link from 'next/link';
export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[70vh] max-w-xl flex-col items-center justify-center px-5 pt-24 text-center">
      <p className="eyebrow text-graphite">404</p>
      <h1 className="mt-4 font-display text-5xl">This light has gone out.</h1>
      <p className="mt-4 text-graphite">The page you were looking for doesn’t exist or has moved.</p>
      <Link href="/collections" className="btn btn-primary mt-8">Explore collections</Link>
    </div>
  );
}
