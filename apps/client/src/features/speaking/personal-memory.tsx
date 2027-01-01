import { miloFactRecordSchema, miloFactSchema, type MiloFact, type MiloFactRecord } from '@ldg/shared';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';
import { Link } from 'react-router';
import { STORES } from '@/lib/storage/app-database';
import { createFeatureStorage } from '@/lib/storage/feature-storage';
import { IndexedDbKeyedStore, MemoryKeyedStore, type KeyedStore } from '@/lib/storage/keyed-store';

const definition = { name: STORES.miloFacts, schema: miloFactRecordSchema, label: 'Milo memory', key: 'id' } as const;
const storage = createFeatureStorage<{ facts: KeyedStore<MiloFactRecord> }>('Milo memory', db => ({ facts: new IndexedDbKeyedStore(db, definition) }),
  () => ({ facts: new MemoryKeyedStore(definition) }));
const labels = { name: 'Name', age: 'Age', work: 'Work or studies', hobby: 'Hobby', language: 'Language' };
const expired = (fact: MiloFactRecord, now: number) => fact.id === 'age' && now - fact.updatedAt >= 365 * 86_400_000;

export function sharedFacts(saved: MiloFactRecord[], now: number): MiloFact[] {
  return saved.filter(item => !expired(item, now)).map(({ id, value }) => ({ id, value }));
}

export function usePersonalMemory() {
  const local = storage.use();
  const [saved, setSaved] = useState<MiloFactRecord[]>([]);
  const [pending, setPending] = useState<MiloFact[]>([]);
  const [enabled, setEnabled] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!local?.persistent) return;
    let active = true;
    void local.repository.facts.list().then(items => {
      if (active) { setSaved(items); setLoaded(true); }
    }, () => { if (active) setError('Could not load personal memory. You can still chat.'); });
    return () => { active = false; };
  }, [local]);

  function dismiss(id: MiloFact['id']) {
    setPending(list => list.filter(item => item.id !== id));
  }

  function suggest(items: MiloFact[]) {
    setPending(list => [...list.filter(old => !items.some(item => item.id === old.id)), ...items]);
  }

  async function change(fact: MiloFact, remove = false) {
    if (!local?.persistent || busy) return;
    setError('');
    const parsed = miloFactSchema.safeParse({ id: fact.id, value: fact.value });
    if (!parsed.success) {
      setError(fact.id === 'age' ? 'Enter an age from 1 to 120.' : 'Enter a short, plain description without contact details.');
      return;
    }
    setBusy(true);
    try {
      const row = { ...parsed.data, updatedAt: Date.now() };
      if (remove) await local.repository.facts.delete(row.id);
      else await local.repository.facts.put(row);
      setSaved(list => [...list.filter(old => old.id !== row.id), ...(remove ? [] : [row])]);
      dismiss(row.id);
    } catch { setError('Could not update your memory. Try again.'); }
    finally { setBusy(false); }
  }

  function reset() {
    setEnabled(false);
    setPending([]);
    setError('');
  }

  return { enabled, setEnabled, reset, loaded, saved, pending, suggest, change, dismiss, busy, error };
}

type Memory = ReturnType<typeof usePersonalMemory>;

function FactEditor({ fact, memory, proposal }: { fact: MiloFact; memory: Memory; proposal: boolean }) {
  const [value, setValue] = useState(fact.value);
  const [confirm, setConfirm] = useState(false);
  const previous = memory.saved.find(item => item.id === fact.id);
  const label = labels[fact.id];
  return (
    <div className="grid min-w-0 gap-2 border-t pt-3">
      <label className="grid min-w-0 gap-1 font-medium">{label}
        <input value={value} maxLength={60} disabled={memory.busy} onChange={event => setValue(event.target.value)}
          className="min-w-0 rounded-lg border bg-background px-3 py-2 font-normal" />
      </label>
      {previous && proposal && <p className="break-words">Replaces “{previous.value}”</p>}
      {previous && !proposal && expired(previous, Date.now()) && <p>Age expired. Update it to share again.</p>}
      <div className="flex flex-wrap gap-2">
        {!confirm && <Button size="sm" disabled={memory.busy || !value.trim()} onClick={() => void memory.change({ id: fact.id, value })}>
          {proposal && !previous ? 'Remember' : 'Update'}
        </Button>}
        {proposal ? <Button size="sm" variant="ghost" disabled={memory.busy} onClick={() => memory.dismiss(fact.id)}>Skip</Button>
          : confirm ? <>
            <Button size="sm" variant="destructive" disabled={memory.busy} onClick={() => void memory.change(fact, true)}>Forget {label.toLowerCase()}</Button>
            <Button size="sm" variant="ghost" onClick={() => setConfirm(false)}>Cancel</Button>
          </> : <Button size="sm" variant="ghost" disabled={memory.busy} onClick={() => setConfirm(true)}>Forget</Button>}
      </div>
    </div>
  );
}

export function PersonalSettings({ memory }: { memory: Memory }) {
  if (!memory.loaded) return memory.error ? <Notice>{memory.error}</Notice> : null;
  return (
    <div className="grid min-w-0 gap-2 rounded-xl border p-3 text-sm">
      <label className="flex items-center gap-2 font-semibold">
        <input type="checkbox" checked={memory.enabled} onChange={event => memory.setEnabled(event.target.checked)} />
        Use personal memory in this chat
      </label>
      <p className="text-xs leading-relaxed text-muted-foreground">
        When on, Groq receives confirmed details from this chat and any enabled <Link className="underline" to="/settings/memory">Settings memory</Link>. Milo may suggest new details; only what you confirm is saved on this device.
      </p>
      {!!memory.saved.length && <details>
        <summary className="cursor-pointer font-medium">Manage memories · {memory.saved.length}</summary>
        <div className="mt-2 grid gap-3">
          {memory.saved.map(item => <FactEditor key={item.id + item.updatedAt} fact={item} memory={memory} proposal={false} />)}
        </div>
      </details>}
      {memory.error && <Notice role="alert">{memory.error}</Notice>}
    </div>
  );
}

export function MemorySuggestions({ memory }: { memory: Memory }) {
  if (!memory.enabled) return null;
  return (
    <aside className="grid min-w-0 gap-2 rounded-xl border p-3 text-sm">
      {memory.pending.length ? <details>
        <summary className="cursor-pointer font-semibold text-brand">Remember about me · {memory.pending.length}</summary>
        <p className="my-2 text-xs">Check each detail before saving. Skip anything private or fictional.</p>
        <div className="grid gap-3">
          {memory.pending.map(item => <FactEditor key={item.id + item.value} fact={item} memory={memory} proposal />)}
        </div>
      </details> : <p role="status">Personal memory on · {memory.saved.length} saved</p>}
      <button className="cursor-pointer justify-self-start text-xs underline" onClick={memory.reset}>Turn off for the rest of this chat</button>
      {memory.error && <Notice role="alert">{memory.error}</Notice>}
    </aside>
  );
}
