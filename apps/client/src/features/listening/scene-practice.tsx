import { beginPractice } from '@/features/daily/activity';
import { CALL_MESSAGE_LENGTH, formatTimestamp, personalSenseInputSchema, vocabularyKey, type SubtitleCue } from '@ldg/shared';
import { ArrowRight, BookOpen, Play, Repeat, Square } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { Button, buttonVariants } from '@/components/ui/button';
import { FIELD_CLASS } from '@/components/ui/choice-group';
import { Notice } from '@/components/ui/notice';
import { addPersonalWord, vocabularyStorage } from '../vocabulary/storage/vocabulary-repository';

export interface SceneAudio {
  lines: SubtitleCue[];
  start: number;
  total: number;
  ready: boolean;
  playing: boolean;
  looping: boolean;
  play: (offset?: number, loop?: boolean) => void;
  stop: () => void;
  select: (index: number) => void;
}

const steps = ['Listen', 'Shadow', 'Retell'];
export function ScenePractice({ audio, title, task, level }: {
  audio?: SceneAudio;
  title?: string;
  task: string;
  level?: string;
}) {
  const storage = vocabularyStorage.use();
  const [step, setStep] = useState(0);
  const [line, setLine] = useState(0);
  const [visible, setVisible] = useState(true);
  const [summary, setSummary] = useState('');
  const [phrase, setPhrase] = useState('');
  const [meaning, setMeaning] = useState('');
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const cue = audio?.lines[line];
  const prefix = title ? 'I watched ' + title + '. ' : '';
  const draft = (prefix + summary.trim()).trim();

  function go(next: number) {
    beginPractice();
    audio?.stop();
    setStep(next);
  }

  async function save() {
    if (!storage?.persistent || saving) return;
    setError('');
    setStatus('');
    const input = personalSenseInputSchema.safeParse({
      expression: phrase, translations: [meaning], example: '', notes: '', forms: [], alternatives: [], partOfSpeech: '',
    });
    if (!input.success || !vocabularyKey(phrase)) {
      setError('Use a short expression of up to eight words and a Portuguese meaning.');
      return;
    }
    setSaving(true);
    try {
      const result = await addPersonalWord(storage.repository, input.data);
      if (result.outcome === 'full') setError('This expression already has ten meanings.');
      else setStatus(result.outcome === 'already_saved' ? 'Already in My Vocabulary.' : 'Saved to My Vocabulary.');
    } catch { setError('Could not save this expression. Please try again.'); }
    finally { setSaving(false); }
  }

  return (
    <section className="grid min-w-0 gap-4 rounded-2xl border bg-card p-4 sm:p-6" aria-label="Scene practice">
      <div className="flex items-center justify-between gap-2 text-xs font-semibold tracking-wider text-brand uppercase">
        <span>Scene practice · {step + 1} of 3</span>
        <div className="flex gap-1" aria-hidden>{steps.map((item, i) => <span key={item} className={'h-1 w-6 rounded-full ' + (i <= step ? 'bg-brand' : 'bg-muted')} />)}</div>
      </div>
      <h2 className="font-serif text-2xl">{['Listen for the main idea', 'Match the rhythm', 'Tell Milo what happened'][step]}</h2>
      <p className="text-sm leading-relaxed">{task}</p>
      {step === 0 && <>
        <p className="text-sm text-muted-foreground">{audio ? 'Listen once with the transcript hidden. Notice who wants what.' : 'Play 30–60 seconds on your streaming service with subtitles off. Listen for the main idea.'}</p>
        {audio && <>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="secondary" disabled={!audio.start} onClick={() => audio.select(audio.start - 1)}>Previous</Button>
            <span className="text-sm tabular-nums">Line {audio.start + 1} of {audio.total}</span>
            <Button size="sm" variant="secondary" disabled={audio.start + 1 >= audio.total} onClick={() => audio.select(audio.start + 1)}>Next</Button>
          </div>
          {cue ? <Button variant="brand" className="justify-self-start" disabled={!audio.ready} onClick={() => { beginPractice(); audio.playing ? audio.stop() : audio.play(); }}>
            {audio.playing ? <><Square aria-hidden />Stop</> : <><Play aria-hidden />Play scene · {formatTimestamp(cue.startMs / 1000)}</>}
          </Button> : <Notice>This line starts outside the recording. Choose an earlier line.</Notice>}
        </>}
      </>}
      {step === 1 && <>
        <p className="text-sm text-muted-foreground">{audio ? 'Choose a line. Listen once, then speak just behind the voice. Hide the words and try again.' : 'Replay with English subtitles. Choose one line and speak along with it. Turn subtitles off and repeat it from memory.'}</p>
        {audio && cue && <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm">Line {audio.start + line + 1}</span>
            <Button variant="secondary" size="sm" onClick={() => setVisible(!visible)}>{visible ? 'Hide words' : 'Show words'}</Button>
          </div>
          <div className="grid max-h-52 min-w-0 gap-1 overflow-y-auto rounded-xl border p-1">
            {audio.lines.map((item, i) => <button key={item.id} type="button" aria-pressed={i === line}
              className={'min-w-0 cursor-pointer rounded-lg p-3 text-left break-words ' + (i === line ? 'bg-brand-subtle font-medium' : 'hover:bg-accent')}
              onClick={() => { audio.stop(); setLine(i); }}>
              <span className="mr-3 font-mono text-xs text-muted-foreground">{formatTimestamp(item.startMs / 1000)}</span>
              {visible ? item.text : 'Line ' + (audio.start + i + 1)}
            </button>)}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button disabled={!audio.ready} variant="brand" onClick={() => audio.looping ? audio.stop() : audio.play(line, true)}>
              {audio.looping ? <><Square aria-hidden />Stop loop</> : <><Repeat aria-hidden />Loop line</>}
            </Button>
            <Button disabled={!audio.ready} variant="secondary" onClick={() => audio.play(line)}><Play aria-hidden />Play once</Button>
          </div>
        </>}
        <details className="min-w-0 rounded-xl border p-3 text-sm">
          <summary className="cursor-pointer font-semibold">Save an expression</summary>
          <div className="mt-3 grid gap-3">
            {cue && visible && cue.text.length <= 80 && <Button variant="secondary" size="sm" className="justify-self-start" disabled={saving}
              onClick={() => { setPhrase(cue.text.replace(/\s+/g, ' ').trim()); setMeaning(''); setStatus(''); setError(''); }}>Use line and edit</Button>}
            <label className="grid gap-1">English expression
              <input className={FIELD_CLASS} maxLength={80} value={phrase} disabled={saving} onChange={event => { setPhrase(event.target.value); setStatus(''); }} />
            </label>
            {phrase.trim() && <a className="inline-flex items-center gap-2 text-brand underline" href={'/dictionary?q=' + encodeURIComponent(phrase.trim())} target="_blank" rel="noopener noreferrer"><BookOpen aria-hidden className="size-4" />Look up in a new tab</a>}
            <label className="grid gap-1">Portuguese meaning
              <input lang="pt-PT" className={FIELD_CLASS} maxLength={80} value={meaning} disabled={saving} onChange={event => { setMeaning(event.target.value); setStatus(''); }} />
            </label>
            <Button variant="secondary" className="justify-self-start" disabled={!storage?.persistent || !phrase.trim() || !meaning.trim() || saving} onClick={() => void save()}>Save to My Vocabulary</Button>
            {storage && !storage.persistent && <Notice>Saving words requires local storage.</Notice>}
            {status && <p role="status">{status}</p>}
            {error && <Notice role="alert">{error}</Notice>}
          </div>
        </details>
      </>}
      {step === 2 && <>
        <label className="grid gap-2 text-sm font-medium">Your summary in English (optional)
          <textarea className={FIELD_CLASS} rows={3} value={summary} maxLength={CALL_MESSAGE_LENGTH - prefix.length}
            placeholder="What changed? What would you have done?" onChange={event => setSummary(event.target.value)} />
        </label>
        <p className="text-xs leading-relaxed text-muted-foreground">Only {title ? 'the title and ' : ''}your summary will be copied into an editable reply. Nothing is sent until you send it. You can also speak in the chat.</p>
      </>}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-4">
        {step > 0 && <Button variant="ghost" onClick={() => go(step - 1)}>Back</Button>}
        {step < 2 ? <Button variant={audio ? 'secondary' : 'brand'} disabled={!!audio && !cue} onClick={() => go(step + 1)}>
          {step === 0 ? 'Check & shadow' : 'Retell the scene'} <ArrowRight aria-hidden />
        </Button> : <Link to="/speaking/conversation?scene=cinema" state={{ cinemaDraft: draft, cinemaLevel: level }}
          className={buttonVariants({ variant: 'brand' })} onClick={() => audio?.stop()}>Talk with Milo <ArrowRight aria-hidden /></Link>}
      </div>
    </section>
  );
}
