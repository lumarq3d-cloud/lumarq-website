'use client';
/* Plain <a> links are intentional here: they point at route handlers (OAuth redirect, file downloads), not pages. */
/* eslint-disable @next/next/no-html-link-for-pages */
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { btnDark, btnSm, Card, PageHeader, useAction, useConfirm, useToast } from '@/components/admin/ui';
import { beginBackup, continueBackup, disconnectDrive, setSchedule } from './actions';
/* eslint-disable @typescript-eslint/no-explicit-any */
export function BackupsPanel({ configured, connection, history, error, connected, redirect }: { configured: boolean; connection: any; history: any[]; error: string | null; connected: boolean; redirect: string }) {
  const router = useRouter(); const toast = useToast(); const { run, busy } = useAction(); const { ask, dialog } = useConfirm();
  const [progress, setProgress] = useState<string | null>(null);
  const backup = async () => {
    setProgress('Starting…');
    let r = await beginBackup();
    while (r.ok && (r.record as any)?.status === 'running') {
      const rec = r.record as any;
      setProgress(rec.phase === 'files' ? `Copying files ${rec.files_done} of ${rec.files_total}…` : 'Exporting database and catalogue…');
      r = await continueBackup(r.id!);
    }
    setProgress(null);
    if (r.ok) toast('ok', 'Backup completed.'); else toast('error', r.error || 'Backup failed.');
    router.refresh();
  };
  return (
    <div className="space-y-6">
      <PageHeader title="Google Drive Backups" intro="Drive keeps a backup copy of your database, catalogue, photographs, original STL files and 3D models. The live website never depends on Drive." />
      {error && <p role="alert" className="border border-[#7a2a2a] bg-white p-4 text-sm">{error}</p>}
      {connected && <p role="status" className="border border-stone bg-white p-4 text-sm">Google Drive connected.</p>}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Connection">
          {connection ? (
            <>
              <p className="text-sm">Connected to <strong>{connection.account_email || 'Google Drive'}</strong> since {new Date(connection.connected_at).toLocaleDateString('en-GB', { timeZone: 'Asia/Kolkata' })}.</p>
              <p className="mt-1 text-xs text-graphite">LUMARQ can only see the files it creates (Drive “file” permission). Your password is never shared with this website.</p>
              <div className="mt-5 flex flex-wrap gap-2">
                <button type="button" className={btnDark} onClick={backup} disabled={!!progress}>{progress || 'Back up now'}</button>
                <button type="button" className={btnSm} onClick={async () => { if (await ask('Disconnect Google Drive?', 'Existing backups stay in your Drive.', 'Disconnect')) { await run(() => disconnectDrive()); router.refresh(); } }}>Disconnect</button>
              </div>
              <label className="mt-6 block text-sm font-semibold">Automatic backups
                <select className="mt-1 h-11 w-full border border-stone bg-white px-2 text-sm" defaultValue={connection.schedule} disabled={busy} onChange={async (e) => { await run(() => setSchedule(e.target.value as 'off')); router.refresh(); }}>
                  <option value="off">Off</option><option value="daily">Daily</option><option value="weekly">Weekly</option>
                </select>
              </label>
            </>
          ) : configured ? (
            <><p className="text-sm">Connect the business Google account (Lumarq.3d@gmail.com). You will sign in on Google’s own page.</p><a href="/api/admin/drive/connect" className={`${btnDark} mt-5`}>Connect Google Drive</a></>
          ) : (
            <div className="space-y-2 text-sm">
              <p>Google Drive needs a one-time setup by whoever deploys the site:</p>
              <ol className="list-decimal space-y-1 pl-5 text-xs text-graphite">
                <li>In Google Cloud Console create a project, enable the Google Drive API, and configure the OAuth consent screen (External, add Lumarq.3d@gmail.com as a test user or publish it).</li>
                <li>Create an OAuth client ID of type “Web application” with this redirect URI: <code className="break-all bg-linen px-1">{redirect}</code></li>
                <li>Set GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and TOKEN_ENCRYPTION_KEY in Vercel, then redeploy.</li>
              </ol>
              <p className="text-xs text-graphite">Full steps are in DEPLOYMENT.md.</p>
            </div>
          )}
        </Card>
        <Card title="Download without Drive">
          <p className="text-sm text-graphite">Download a complete copy any time and keep it safe.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <a href="/admin/export?type=database" className={btnSm}>Database backup (JSON)</a>
            <a href="/admin/export?type=catalogue" className={btnSm}>Product catalogue (CSV)</a>
          </div>
          <p className="mt-4 text-xs text-graphite">On Supabase Pro, Supabase also keeps 7 days of automatic database backups.</p>
        </Card>
      </div>
      <Card title="Backup history">
        {!history.length ? <p className="text-sm text-graphite">No backups yet.</p> : (
          <table className="w-full text-sm"><thead className="text-left text-xs uppercase tracking-[0.1em] text-graphite"><tr><th className="py-2">Started</th><th>Type</th><th>Status</th><th>Files</th><th>Copied</th></tr></thead>
            <tbody>{history.map((h) => (
              <tr key={h.id} className="border-t border-stone/40"><td className="py-2">{new Date(h.started_at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' })}</td><td>{h.trigger_kind}</td>
                <td className={h.status === 'failed' ? 'text-[#7a2a2a]' : ''}>{h.status}{h.error ? `: ${h.error}` : ''}</td><td className="tabular">{h.files_done}/{h.files_total}</td><td className="tabular">{(Number(h.bytes_done) / 1048576).toFixed(1)} MB</td></tr>
            ))}</tbody></table>
        )}
      </Card>
      {dialog}
    </div>
  );
}
