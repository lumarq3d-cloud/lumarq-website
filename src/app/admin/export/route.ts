import { NextResponse } from 'next/server';
import { getAdmin } from '@/lib/auth';
import { logActivity } from '@/lib/audit';
import { catalogueExport, databaseExport } from '@/lib/drive/backup';
import { serviceClient } from '@/lib/supabase/service';

// Direct download of a database or catalogue export (no Google Drive needed).
export async function GET(req: Request) {
  const admin = await getAdmin();
  if (!admin) return NextResponse.json({ error: 'unauthorised' }, { status: 401 });
  const type = new URL(req.url).searchParams.get('type');
  const day = new Date().toISOString().slice(0, 10);
  await logActivity(admin, 'downloaded export', 'backups', null, { type });
  if (type === 'catalogue') {
    const { csv } = await catalogueExport(serviceClient());
    return new NextResponse(csv, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="lumarq-catalogue-${day}.csv"`, 'Cache-Control': 'no-store' } });
  }
  const dump = await databaseExport(serviceClient());
  return new NextResponse(JSON.stringify(dump, null, 1), { headers: { 'Content-Type': 'application/json', 'Content-Disposition': `attachment; filename="lumarq-database-${day}.json"`, 'Cache-Control': 'no-store' } });
}
