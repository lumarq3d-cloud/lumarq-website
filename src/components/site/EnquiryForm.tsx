'use client';
import { useState } from 'react';

export function EnquiryForm({ productId, productName, defaultMessage }: { productId?: string; productName?: string; defaultMessage?: string }) {
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [error, setError] = useState('');
  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setState('sending'); setError('');
    const fd = new FormData(e.currentTarget);
    const body = Object.fromEntries(fd.entries());
    const res = await fetch('/api/enquiries', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...body, product_id: productId }) }).catch(() => null);
    if (res?.ok) { setState('sent'); return; }
    const data = await res?.json().catch(() => ({}));
    setError(data?.error || 'Something went wrong. Please try WhatsApp instead.'); setState('error');
  }
  if (state === 'sent') return <p role="status" className="mt-8 border hairline p-6">Thank you — your message has reached us. We’ll be in touch soon.</p>;
  const field = 'mt-2 h-12 w-full border hairline bg-transparent px-3 focus:border-ink';
  return (
    <form onSubmit={onSubmit} className="mt-8 space-y-5" noValidate={false}>
      <div><label htmlFor="enq-name" className="text-sm font-semibold">Name</label><input id="enq-name" name="name" required maxLength={120} autoComplete="name" className={field} /></div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div><label htmlFor="enq-phone" className="text-sm font-semibold">Phone / WhatsApp</label><input id="enq-phone" name="phone" type="tel" maxLength={32} autoComplete="tel" className={field} /></div>
        <div><label htmlFor="enq-email" className="text-sm font-semibold">Email <span className="font-normal text-graphite">(optional)</span></label><input id="enq-email" name="email" type="email" maxLength={200} autoComplete="email" className={field} /></div>
      </div>
      <div><label htmlFor="enq-city" className="text-sm font-semibold">City <span className="font-normal text-graphite">(optional)</span></label><input id="enq-city" name="city" maxLength={80} className={field} /></div>
      <div><label htmlFor="enq-msg" className="text-sm font-semibold">Message</label><textarea id="enq-msg" name="message" required maxLength={4000} rows={5} defaultValue={defaultMessage || (productName ? `I am interested in ${productName}.` : '')} className="mt-2 w-full border hairline bg-transparent p-3 focus:border-ink" /></div>
      <div className="hidden" aria-hidden><label>Leave empty<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
      <p className="text-xs text-graphite">Please give a phone number or an email so we can reply.</p>
      {error && <p role="alert" className="text-sm text-[#8a2b2b]">{error}</p>}
      <button type="submit" className="btn btn-primary" disabled={state === 'sending'}>{state === 'sending' ? 'Sending…' : 'Send enquiry'}</button>
    </form>
  );
}
