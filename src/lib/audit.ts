import 'server-only';
import type { AdminContext } from '@/lib/auth';

export async function logActivity(
  admin: AdminContext,
  action: string,
  entityType: string,
  entityId?: string | null,
  details: Record<string, unknown> = {},
) {
  await admin.supabase.from('activity_logs').insert({
    actor_id: admin.userId,
    actor_email: admin.email,
    action,
    entity_type: entityType,
    entity_id: entityId ?? null,
    details,
  });
}
