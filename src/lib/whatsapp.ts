import type { WhatsAppContact } from '@/lib/types';

// Pick the number for an enquiry type: an active number assigned to that type, else the
// active primary, else any active number. Returns null when every number is disabled,
// in which case the site hides WhatsApp actions.
export function pickContact(contacts: WhatsAppContact[], enquiryType = 'general'): WhatsAppContact | null {
  const active = contacts.filter((c) => c.is_active).sort((a, b) => a.sort_order - b.sort_order);
  return (
    active.find((c) => c.enquiry_type === enquiryType) ||
    active.find((c) => c.is_primary) ||
    active[0] ||
    null
  );
}

export function waNumber(c: Pick<WhatsAppContact, 'country_code' | 'phone_number'>) {
  return `${c.country_code}${c.phone_number}`.replace(/\D/g, '');
}

// Official click-to-chat link. The customer reviews the prefilled text and sends it themselves.
export function waLink(c: Pick<WhatsAppContact, 'country_code' | 'phone_number'>, text?: string | null) {
  const base = `https://wa.me/${waNumber(c)}`;
  return text ? `${base}?text=${encodeURIComponent(text)}` : base;
}

export function formatDisplayNumber(c: Pick<WhatsAppContact, 'country_code' | 'phone_number'>) {
  const n = c.phone_number;
  const grouped = n.length === 10 ? `${n.slice(0, 5)} ${n.slice(5)}` : n;
  return `+${c.country_code} ${grouped}`;
}

export type EnquirySelections = {
  colour?: string | null; size?: string | null; finish?: string | null; material?: string | null;
  quantity?: number | null;
};

export function productEnquiryMessage(brandName: string, product: { name: string; code?: string | null }, url: string, sel: EnquirySelections) {
  const lines = [
    `Hello ${brandName},`,
    '',
    'I am interested in the following product:',
    '',
    `Product: ${product.name}${product.code ? ` (${product.code})` : ''}`,
    `Product link: ${url}`,
  ];
  if (sel.colour) lines.push(`Colour: ${sel.colour}`);
  if (sel.size) lines.push(`Size: ${sel.size}`);
  if (sel.finish) lines.push(`Finish: ${sel.finish}`);
  if (sel.material) lines.push(`Material: ${sel.material}`);
  if (sel.quantity) lines.push(`Quantity: ${sel.quantity}`);
  lines.push('', 'Please share further details.');
  return lines.join('\n');
}
