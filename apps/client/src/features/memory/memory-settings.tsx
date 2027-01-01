import { MILO_MEMORY_LIMITS, type MiloMemoryItem } from '@ldg/shared';
import { Brain, Pencil, Plus, Trash } from 'lucide-react';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Notice } from '@/components/ui/notice';
import { SettingsGroup } from '@/features/settings/settings-sections';
import { useMiloMemory, type MemoryActionResult } from './memory';

const STORAGE_ERROR = 'This browser could not save the change. Check that storage is allowed for this site and try again.';

function failureMessage(result: MemoryActionResult, action: 'add' | 'edit'): string | null {
  switch (result) {
    case 'empty':
      return 'Write a memory first.';
    case 'too_long':
      return `Keep each memory to ${MILO_MEMORY_LIMITS.maxTextChars} characters or fewer.`;
    case 'duplicate':
      return action === 'edit' ? 'Another saved memory already says this.' : 'That memory is already saved.';
    case 'full':
      return `You have reached ${MILO_MEMORY_LIMITS.maxEntries} memories. Delete one to add another.`;
    case 'not_found':
      return 'This memory is no longer saved.';
    case 'storage_error':
      return STORAGE_ERROR;
    default:
      return null;
  }
}

/** Settings > Memory: facts Milo may use in conversation, managed only in this browser. */
export function MemorySettings() {
  const { memory, addMemory, updateMemory, deleteMemory, setEnabled, deleteAll } = useMiloMemory();
  const addInputId = useId();
  const addHintId = useId();
  const addErrorId = useId();
  const editInputId = useId();
  const editHintId = useId();
  const addInputRef = useRef<HTMLInputElement>(null);
  const editButtons = useRef(new Map<string, HTMLButtonElement | null>());

  const [draft, setDraft] = useState('');
  const [addError, setAddError] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ id: string; text: string } | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const [focusEditId, setFocusEditId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [toggleError, setToggleError] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<MiloMemoryItem | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  const full = memory.items.length >= MILO_MEMORY_LIMITS.maxEntries;

  useEffect(() => {
    if (!focusEditId) return;
    editButtons.current.get(focusEditId)?.focus();
    setFocusEditId(null);
  }, [focusEditId]);

  function onAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = addMemory(draft);
    const failure = failureMessage(result, 'add');
    setAddError(failure);
    if (failure) return;
    setDraft('');
    addInputRef.current?.focus();
  }

  function onToggle(enabled: boolean) {
    const result = setEnabled(enabled);
    setToggleError(result === 'storage_error' ? STORAGE_ERROR : null);
  }

  function startEdit(item: MiloMemoryItem) {
    setEditing({ id: item.id, text: item.text });
    setEditError(null);
    setActionError(null);
  }

  function finishEdit(id: string) {
    setEditing(null);
    setEditError(null);
    setFocusEditId(id);
  }

  function onEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing) return;
    const result = updateMemory(editing.id, editing.text);
    const failure = failureMessage(result, 'edit');
    if (failure) {
      setEditError(failure);
      return;
    }
    finishEdit(editing.id);
  }

  function confirmDelete() {
    if (!pendingDelete) return;
    const result = deleteMemory(pendingDelete.id);
    if (result === 'storage_error') {
      setActionError(STORAGE_ERROR);
    } else {
      setActionError(null);
      if (editing?.id === pendingDelete.id) setEditing(null);
    }
    setPendingDelete(null);
  }

  function confirmClearAll() {
    const result = deleteAll();
    if (result === 'storage_error') {
      setActionError(STORAGE_ERROR);
    } else {
      setActionError(null);
      setEditing(null);
      setEditError(null);
    }
    setConfirmClear(false);
  }

  return (
    <div className="flex flex-col gap-6">
      <SettingsGroup
        title="Milo's memory"
        description="Facts you choose to remember about you. They are saved only in this browser, never in an account or on the server, and included in your backups."
      >
        <Notice>
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <Badge variant="outline">Planned</Badge>
            <span>Milo is the planned Speaking mentor. You can prepare memories now; they will be read when the mentor is available.</span>
          </p>
        </Notice>

        <label className="flex items-start gap-3 rounded-md border px-3.5 py-3 text-sm">
          <input type="checkbox" className="mt-0.5 size-4 accent-[var(--brand)]" checked={memory.enabled} onChange={(event) => onToggle(event.target.checked)} />
          <span className="min-w-0">
            <span className="block font-medium">Use memories with Milo</span>
            <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">When off, Milo ignores every memory below. They stay saved here until you delete them.</span>
          </span>
        </label>
        {toggleError ? (
          <Notice tone="error" role="alert">
            {toggleError}
          </Notice>
        ) : null}

        <form onSubmit={onAdd} className="flex flex-col gap-2">
          <Label htmlFor={addInputId}>Add a memory</Label>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
            <Input
              ref={addInputRef}
              id={addInputId}
              value={draft}
              maxLength={MILO_MEMORY_LIMITS.maxTextChars}
              autoComplete="off"
              disabled={full}
              placeholder="For example: I am preparing for the C1 Advanced exam."
              aria-describedby={`${addHintId}${addError ? ` ${addErrorId}` : ''}`}
              aria-invalid={addError ? true : undefined}
              onChange={(event) => {
                setDraft(event.target.value);
                if (addError) setAddError(null);
              }}
            />
            <Button type="submit" disabled={full || draft.trim() === ''} className="w-full sm:w-auto">
              <Plus aria-hidden="true" />
              Add memory
            </Button>
          </div>
          <div className="flex justify-between gap-3 text-xs leading-relaxed text-muted-foreground">
            <p id={addHintId}>
              {full
                ? `You have reached ${MILO_MEMORY_LIMITS.maxEntries} memories. Delete one to add another.`
                : `One fact per memory, up to ${MILO_MEMORY_LIMITS.maxTextChars} characters.`}
            </p>
            <span aria-hidden="true" className="shrink-0 tabular-nums">
              {draft.length}/{MILO_MEMORY_LIMITS.maxTextChars}
            </span>
          </div>
          {addError ? (
            <div id={addErrorId}>
              <Notice tone="error" role="alert">
                {addError}
              </Notice>
            </div>
          ) : null}
        </form>

        <div className="flex flex-col gap-3 border-t pt-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h4 className="text-sm font-medium">Saved memories</h4>
            <span className="text-xs text-muted-foreground tabular-nums" aria-live="polite">
              {memory.items.length} of {MILO_MEMORY_LIMITS.maxEntries}
            </span>
          </div>
          {actionError ? (
            <Notice tone="error" role="alert">
              {actionError}
            </Notice>
          ) : null}

          {memory.items.length === 0 ? (
            <EmptyState icon={Brain} title="No memories yet.">
              Add a fact above and it will appear here. You can edit or delete any memory at any time.
            </EmptyState>
          ) : (
            <ul className="divide-y rounded-lg border">
              {memory.items.map((item) =>
                editing?.id === item.id ? (
                  <li key={item.id} className="px-3.5 py-3">
                    <form onSubmit={onEdit} className="flex flex-col gap-2.5">
                      <div className="flex flex-col gap-1.5">
                        <Label htmlFor={editInputId}>Edit memory</Label>
                        <Input
                          id={editInputId}
                          value={editing.text}
                          maxLength={MILO_MEMORY_LIMITS.maxTextChars}
                          autoComplete="off"
                          autoFocus
                          aria-describedby={`${editHintId}${editError ? ` ${editInputId}-error` : ''}`}
                          aria-invalid={editError ? true : undefined}
                          onChange={(event) => {
                            setEditing({ id: editing.id, text: event.target.value });
                            if (editError) setEditError(null);
                          }}
                        />
                        <div className="flex justify-between gap-3 text-xs leading-relaxed text-muted-foreground">
                          <p id={editHintId}>Up to {MILO_MEMORY_LIMITS.maxTextChars} characters.</p>
                          <span aria-hidden="true" className="shrink-0 tabular-nums">
                            {editing.text.length}/{MILO_MEMORY_LIMITS.maxTextChars}
                          </span>
                        </div>
                      </div>
                      {editError ? (
                        <div id={`${editInputId}-error`}>
                          <Notice tone="error" role="alert">
                            {editError}
                          </Notice>
                        </div>
                      ) : null}
                      <div className="flex flex-wrap gap-2">
                        <Button type="submit" size="sm" disabled={editing.text.trim() === ''}>
                          Save memory
                        </Button>
                        <Button type="button" variant="ghost" size="sm" onClick={() => finishEdit(item.id)}>
                          Cancel
                        </Button>
                      </div>
                    </form>
                  </li>
                ) : (
                  <li key={item.id} className="flex flex-col gap-2 px-3.5 py-3 sm:flex-row sm:items-start sm:justify-between">
                    <p className="min-w-0 text-sm leading-relaxed break-words">{item.text}</p>
                    <div className="flex shrink-0 gap-1 self-end sm:self-start">
                      <Button
                        ref={(node) => {
                          if (node) editButtons.current.set(item.id, node);
                          else editButtons.current.delete(item.id);
                        }}
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Edit memory: ${item.text}`}
                        title="Edit"
                        onClick={() => startEdit(item)}
                      >
                        <Pencil aria-hidden="true" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Delete memory: ${item.text}`}
                        title="Delete"
                        onClick={() => setPendingDelete(item)}
                      >
                        <Trash aria-hidden="true" />
                      </Button>
                    </div>
                  </li>
                ),
              )}
            </ul>
          )}

          {memory.items.length > 0 ? (
            <div className="flex justify-end">
              <Button variant="ghost" size="sm" onClick={() => setConfirmClear(true)}>
                <Trash aria-hidden="true" />
                Delete all memories
              </Button>
            </div>
          ) : null}
        </div>

        <ConfirmDialog
          open={pendingDelete !== null}
          title="Delete this memory?"
          description={
            pendingDelete ? (
              <>
                <span className="block break-words text-foreground">"{pendingDelete.text}"</span>
                <span className="mt-2 block">It will be removed from this browser. This cannot be undone.</span>
              </>
            ) : null
          }
          confirmLabel="Delete memory"
          destructive
          onConfirm={confirmDelete}
          onCancel={() => setPendingDelete(null)}
        />
        <ConfirmDialog
          open={confirmClear}
          title="Delete all memories?"
          description={`All ${memory.items.length} saved ${memory.items.length === 1 ? 'memory' : 'memories'} will be removed from this browser. This cannot be undone.`}
          confirmLabel="Delete all memories"
          destructive
          onConfirm={confirmClearAll}
          onCancel={() => setConfirmClear(false)}
        />
      </SettingsGroup>
    </div>
  );
}
