import type { Metadata } from 'next';
import { CompareView } from './CompareView';
export const metadata: Metadata = { title: 'Compare lamps', robots: { index: false } };
export default function ComparePage() {
  return (
    <div className="mx-auto max-w-[1440px] px-5 pb-28 pt-32 md:px-10">
      <h1 className="font-display text-[3.2rem] leading-none md:text-[4.5rem]">Compare</h1>
      <p className="mt-4 text-graphite">Up to four lamps side by side.</p>
      <CompareView />
    </div>
  );
}
