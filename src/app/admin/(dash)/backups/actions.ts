'use server';
import { z } from 'zod';
import { assertAdmin } from '@/lib/auth';
import { logActivity } from '@/lib/audit';
import { runBackupStep, startBackup } from '@/lib/drive/backup';
import { serviceClient } from '@/lib/supabase/service';
import type { ActionResult } from '../actions';

export async function beginBackup(): Promise<ActionResult & { record?: unknown }> {
  const admin = await assertAdmin();
  const id = await startBackup('manual', admin.email);
  await logActivity(admin, 'started backup', 'backups', id);
  const record = await runBackupStep(id, 25_000);
  return record?.status === 'failed' ? { ok: false, error: record.error } : { ok: true, id, record };
}
export async function continueBackup(id: string): Promise<ActionResult & { record?: unknown }> {
  await assertAdmin();
  const record = await runBackupStep(z.uuid().parse(id), 25_000);
  return record?.status === 'failed' ? { ok: false, error: record.error, record } : { ok: true, id, record };
}
export async function setSchedule(schedule: 'off' | 'daily' | 'weekly'): Promise<ActionResult> {
  const admin = await assertAdmin();
  await serviceClient().from('integration_tokens').update({ schedule: z.enum(['off', 'daily', 'weekly']).parse(schedule) }).eq('provider', 'google_drive');
  await logActivity(admin, 'set backup schedule', 'backups', null, { schedule });
  return { ok: true, message: schedule === 'off' ? 'Automatic backups turned off.' : `Automatic ${schedule} backups turned on.` };
}
export async function disconnectDrive(): Promise<ActionResult> {
  const admin = await assertAdmin();
  await serviceClient().from('integration_tokens').delete().eq('provider', 'google_drive');
  await logActivity(admin, 'disconnected Google Drive', 'backups');
  return { ok: true, message: 'Google Drive disconnected. Files already in Drive are not deleted. You can also revoke access at myaccount.google.com/permissions.' };
}
