import { NextResponse } from 'next/server';
import { timingSafeEqual } from 'node:crypto';
import { serviceClient } from '@/lib/supabase/service';
import { runBackupStep, startBackup } from '@/lib/drive/backup';

export const maxDuration = 60;

// Called by Vercel Cron (see vercel.json). Starts a scheduled backup when due, or continues a running one.
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET || '';
  const got = (req.headers.get('authorization') || '').replace(/^Bearer /, '');
  if (!secret || got.length !== secret.length || !timingSafeEqual(Buffer.from(got), Buffer.from(secret))) return NextResponse.json({ error: 'unauthorised' }, { status: 401 });
  const db = serviceClient();
  const { data: tok } = await db.from('integration_tokens').select('schedule').eq('provider', 'google_drive').maybeSingle();
  const { data: running } = await db.from('backup_records').select('id').eq('status', 'running').limit(1).maybeSingle();
  if (running) { const r = await runBackupStep(running.id, 50_000); return NextResponse.json({ continued: r?.id, status: r?.status }); }
  if (!tok || tok.schedule === 'off') return NextResponse.json({ skipped: 'no schedule' });
  const { data: last } = await db.from('backup_records').select('started_at').eq('status', 'completed').order('started_at', { ascending: false }).limit(1).maybeSingle();
  const age = last ? Date.now() - new Date(last.started_at).getTime() : Infinity;
  if (age < (tok.schedule === 'daily' ? 20 : 6.5 * 24) * 3600_000) return NextResponse.json({ skipped: 'not due' });
  const id = await startBackup('scheduled', 'schedule');
  const r = await runBackupStep(id, 50_000);
  return NextResponse.json({ started: id, status: r?.status });
}
