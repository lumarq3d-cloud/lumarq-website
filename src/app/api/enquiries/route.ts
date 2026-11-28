import { NextResponse } from 'next/server';
import { z } from 'zod';
import { serviceClient } from '@/lib/supabase/service';
import { clientIp, hashKey, rateLimit } from '@/lib/security';

const Enquiry = z.object({
  name: z.string().trim().min(1, 'Please enter your name').max(120),
  phone: z.string().trim().max(32).regex(/^[+0-9 ()-]*$/, 'Please enter a valid phone number').optional().or(z.literal('')),
  email: z.email('Please enter a valid email').max(200).optional().or(z.literal('')),
  city: z.string().trim().max(80).optional(),
  message: z.string().trim().min(1, 'Please write a message').max(4000),
  product_id: z.uuid().optional(),
  website: z.string().max(0).optional(), // honeypot
}).refine((d) => d.phone || d.email, { message: 'Please give a phone number or an email so we can reply.' });

export async function POST(req: Request) {
  const ip = await clientIp();
  const limit = await rateLimit('enquiry', ip, 5, 3600);
  if (!limit.ok) return NextResponse.json({ error: 'Too many enquiries from this connection. Please try again later or use WhatsApp.' }, { status: 429 });
  let json: unknown;
  try { json = await req.json(); } catch { return NextResponse.json({ error: 'Invalid request.' }, { status: 400 }); }
  const parsed = Enquiry.safeParse(json);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Please check the form.' }, { status: 400 });
  const d = parsed.data;
  if (d.website) return NextResponse.json({ ok: true }); // silently drop bots
  const { error } = await serviceClient().from('enquiries').insert({
    name: d.name, phone: d.phone || null, email: d.email || null, city: d.city || null, message: d.message,
    product_id: d.product_id || null, ip_hash: hashKey(ip),
  });
  if (error) return NextResponse.json({ error: 'Could not send your enquiry. Please try WhatsApp.' }, { status: 500 });
  return NextResponse.json({ ok: true });
}
