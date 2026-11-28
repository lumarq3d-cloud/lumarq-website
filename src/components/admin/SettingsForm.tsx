'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { SETTINGS } from '@/lib/admin/settings';
import { saveSettings } from '@/app/admin/(dash)/settings-actions';
import { FieldsForm } from './Fields';
import { btnDark, Card, useAction } from './ui';
export function SettingsForm({ settingKey, initial }: { settingKey: string; initial: Record<string, unknown> }) {
  const def = SETTINGS[settingKey];
  const [v, setV] = useState(initial);
  const { run, busy } = useAction(); const router = useRouter();
  return (
    <Card title={def.title}>
      <p className="-mt-2 mb-5 text-xs text-graphite">{def.intro}</p>
      <form onSubmit={async (e) => { e.preventDefault(); const r = await run(() => saveSettings(settingKey, v)); if (r.ok) router.refresh(); }}>
        <FieldsForm fields={def.fields} values={v} setValues={setV} />
        {settingKey === 'theme' && <div className="mt-5 flex flex-wrap gap-2">{Object.entries(v).map(([k, c]) => <span key={k} title={k} className="h-10 w-10 ring-1 ring-stone" style={{ background: String(c) }} />)}</div>}
        <div className="mt-6 flex justify-end"><button className={btnDark} disabled={busy}>{busy ? 'Saving…' : 'Save'}</button></div>
      </form>
    </Card>
  );
}
