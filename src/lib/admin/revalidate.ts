import 'server-only';
import { revalidatePath, updateTag } from 'next/cache';
// Called after every dashboard change so the public site shows it immediately.
export function refreshSite() {
  updateTag('content');
  revalidatePath('/', 'layout');
}
