import { useState } from 'react';
import { Link } from 'react-router';
import { BookmarkPlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { vocabularyStorage } from '../vocabulary/storage/vocabulary-repository';
import { saveMeaning, translationOptions, type Meaning } from './save-meaning';

export function SaveMeaningButton(meaning: Meaning) {
  const [translation, setTranslation] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [saved, setSaved] = useState<{ id: string; duplicate: boolean } | null>(null);
  const options = translationOptions(meaning.sense);
  async function save() {
    setSaving(true);
    setMessage('');
    try {
      const storage = await vocabularyStorage.get();
      setSaved(await saveMeaning(storage.repository, meaning, translation));
      if (!storage.persistent) setMessage('Temporary storage only. Export a backup before closing this tab.');
    } catch (error) {
      setMessage(error instanceof Error && error.name === 'Error' ? error.message : 'Could not save this meaning. Check browser storage and try again.');
    } finally {
      setSaving(false);
    }
  }
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2 text-sm">
      {saved ? (
        <span role="status">{saved.duplicate ? 'Already saved.' : 'Meaning saved.'}{' '}
          <Link className="font-medium text-brand underline" to={`/vocabulary/entries/${saved.id}`}>View in My Vocabulary</Link>
        </span>
      ) : (
        <>
          {options.length > 0 && (
            <select aria-label="Translation to practise" className="min-w-0 max-w-full rounded-md border bg-background p-2 text-sm"
              disabled={saving} value={translation} onChange={event => setTranslation(event.target.value)}>
              <option value="">Definition only</option>
              {options.map(text => <option key={text} value={text}>{text}</option>)}
            </select>
          )}
          <Button size="sm" variant="secondary" disabled={saving} onClick={() => void save()}>
            <BookmarkPlus aria-hidden="true" />{saving ? 'Saving…' : 'Save to My Vocabulary'}
          </Button>
        </>
      )}
      {message && <p role="alert">{message}</p>}
    </div>
  );
}
