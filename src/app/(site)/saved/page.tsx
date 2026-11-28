import type { Metadata } from 'next';
import { SavedView } from './SavedView';
export const metadata: Metadata = { title: 'Saved lamps', robots: { index: false } };
export default function SavedPage() {
  return (
    <div className="mx-auto max-w-[1440px] px-5 pb-28 pt-32 md:px-10">
      <h1 className="font-display text-[3.2rem] leading-none md:text-[4.5rem]">Saved lamps</h1>
      <p className="mt-4 max-w-lg text-graphite">Your saved lamps are kept in this browser only — no account needed.</p>
      <SavedView />
    </div>
  );
}
