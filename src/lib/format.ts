export const AVAILABILITY_LABEL: Record<string, string> = {
  in_stock: 'In stock', made_to_order: 'Made to order', limited: 'Limited availability',
  out_of_stock: 'Currently unavailable', discontinued: 'Discontinued',
};

export function formatDimension(value: number | null | undefined, unit: string) {
  if (value == null) return null;
  const n = Number(value);
  return `${n.toLocaleString('en-IN', { maximumFractionDigits: unit === 'mm' ? 0 : 1 })} ${unit}`;
}

export function formatPrice(value: number | null, currency = 'INR') {
  if (value == null) return null;
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency, maximumFractionDigits: 0 }).format(Number(value));
}

export function formatDate(iso: string | null) {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' });
}

export function slugify(s: string) {
  return s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);
}
