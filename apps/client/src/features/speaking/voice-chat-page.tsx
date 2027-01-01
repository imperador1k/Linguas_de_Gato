import { CALL_HISTORY, CALL_LEVELS, CALL_MESSAGE_LENGTH, CALL_SCENES, callReplySchema, type CallRequest, type CallReply } from '@ldg/shared';
import { Mic, Send, Square, Volume2 } from 'lucide-react';
import { useState } from 'react';
import { PageHeader } from '@/components/layout/page-header';
import { Button } from '@/components/ui/button';
import { FIELD_CLASS, SELECT_CLASS } from '@/components/ui/choice-group';
import { Notice } from '@/components/ui/notice';
import { useApiJob } from '@/lib/use-api-job';
import { useConversationVoice } from './use-conversation-voice';

type Setup = Pick<CallRequest, 'scene' | 'level'>;

export function VoiceChatPage() {
  const [scene, setScene] = useState<Setup['scene']>('friends');
  const [level, setLevel] = useState<Setup['level']>('B2');
  const [active, setActive] = useState(false);
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader eyebrow="Speaking" title="Conversation practice" back={{ to: '/speaking', label: 'Speaking' }}
        description="Take turns with an AI partner. Listen, respond and try saying the same thing another way." />
      {!active ? (
        <div className="grid gap-5 rounded-2xl border bg-card p-5">
          <label className="grid gap-2 text-sm font-medium">Situation
            <select className={SELECT_CLASS} value={scene} onChange={e => setScene(e.target.value as Setup['scene'])}>
              {Object.entries(CALL_SCENES).map(([id, item]) => <option key={id} value={id}>{item.title}</option>)}
            </select>
          </label>
          <label className="grid gap-2 text-sm font-medium">English level
            <select className={SELECT_CLASS} value={level} onChange={e => setLevel(e.target.value as Setup['level'])}>
              {CALL_LEVELS.map(value => <option key={value}>{value}</option>)}
            </select>
          </label>
          <p className="text-sm text-muted-foreground">Your partner is a {CALL_SCENES[scene].role}. Each turn starts when you tap Speak or type a message.</p>
          <Button variant="brand" onClick={() => setActive(true)}>Start conversation</Button>
          <p className="text-xs leading-relaxed text-muted-foreground">Your browser may process voice online. Groq receives the situation, level, your message and up to six previous exchanges as text. The app keeps this chat only while the conversation is open. It does not score pronunciation.</p>
        </div>
      ) : <Chat scene={scene} level={level} end={() => setActive(false)} />}
    </div>
  );
}

function Chat({ scene, level, end }: Setup & { end: () => void }) {
  const [history, setHistory] = useState<CallRequest['history']>([]);
  const [draft, setDraft] = useState('');
  const [autoSend, setAutoSend] = useState(false);
  const [readAloud, setReadAloud] = useState(true);
  const [slow, setSlow] = useState(false);
  const voice = useConversationVoice();
  const job = useApiJob<CallRequest, CallReply>('/api/speaking/conversation', callReplySchema, 'Could not get a reply.');
  const busy = job.state.phase === 'running';
  const partner = CALL_SCENES[scene];
  const last = history.at(-1);
  const reply = last?.reply ?? partner.opening;
  const speed = slow ? 0.75 : 1;
  const tooLong = draft.length > CALL_MESSAGE_LENGTH;

  async function send(text: string) {
    const message = text.trim();
    if (busy || !message || message.length > CALL_MESSAGE_LENGTH) return;
    voice.silence();
    const answer = await job.start({ scene, level, message, history: history.slice(-CALL_HISTORY) });
    if (!answer) return;
    setHistory([...history, { message, reply: answer.reply }]);
    setDraft('');
    if (readAloud && !document.hidden) voice.play(answer.reply, speed);
  }

  function speak() {
    const append = (value: string) => [draft.trim(), value].filter(Boolean).join(' ');
    voice.listen(value => setDraft(append(value)), value => {
      const text = append(value);
      setDraft(text);
      if (autoSend) void send(text);
    });
  }

  return (
    <section className="grid min-w-0 gap-4 rounded-2xl border bg-card p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-medium">{partner.title} · {level}</h2>
        <Button size="sm" variant="secondary" onClick={end}>End &amp; clear</Button>
      </div>
      {history.length > 0 && <details className="min-w-0 text-sm">
        <summary className="cursor-pointer text-muted-foreground">Earlier messages</summary>
        <div className="mt-2 grid max-h-52 gap-2 overflow-auto break-words">
          <p>{partner.opening}</p>
          {history.slice(0, -1).map((pair, index) => <div key={index}><p className="font-medium">You · {pair.message}</p><p>{pair.reply}</p></div>)}
        </div>
      </details>}
      <div aria-live="polite" className="grid min-w-0 gap-3 break-words">
        {last && <p className="max-h-28 overflow-auto text-sm text-muted-foreground">You · {last.message}</p>}
        <div className="rounded-xl bg-brand-subtle p-4">
          <p className="mb-2 text-xs font-medium uppercase tracking-wide text-brand">AI · {partner.role}</p>
          <p lang="en" className="font-serif text-xl leading-relaxed">{reply}</p>
        </div>
      </div>
      {voice.canPlay ? <div className="flex flex-wrap items-center gap-3 text-sm">
        <Button size="sm" variant="secondary" disabled={voice.listening || busy}
          onClick={() => voice.playing ? voice.silence() : voice.play(reply, speed)}>
          <Volume2 aria-hidden />{voice.playing ? 'Stop audio' : 'Listen'}
        </Button>
        <label><input type="checkbox" checked={slow} disabled={busy || voice.listening} onChange={e => setSlow(e.target.checked)} /> Slow playback</label>
        <label><input type="checkbox" checked={readAloud} disabled={busy || voice.listening} onChange={e => setReadAloud(e.target.checked)} /> Read replies aloud</label>
      </div> : <Notice>Audio playback is unavailable in this browser.</Notice>}
      {/* Never change a cancel button into a submit button during its click. */}
      <div className="grid min-w-0 gap-3">
        <label className="grid gap-2 text-sm font-medium">{voice.listening ? 'Listening…' : 'Your reply'}
          <textarea className={FIELD_CLASS + ' min-h-24 resize-y'} value={draft} placeholder="Speak or type in English…"
            readOnly={busy || voice.listening} onChange={e => setDraft(e.target.value)} />
        </label>
        {tooLong && <Notice>Shorten your reply to {CALL_MESSAGE_LENGTH} characters before sending.</Notice>}
        {voice.canListen ? <label className="text-sm"><input type="checkbox" checked={autoSend} disabled={busy || voice.listening}
          onChange={e => setAutoSend(e.target.checked)} /> Send automatically when speech is confirmed</label>
          : <Notice>Voice input is unavailable here. Type or use your keyboard’s dictation.</Notice>}
        <div className="flex flex-wrap gap-2">
          {voice.canListen && <Button variant="brand" disabled={busy} onClick={voice.listening ? voice.finish : speak}>
            {voice.listening ? <><Square aria-hidden />Finish</> : <><Mic aria-hidden />Speak</>}
          </Button>}
          {voice.listening ? <Button variant="secondary" onClick={voice.discard}>Stop without sending</Button>
            : busy ? <Button variant="secondary" onClick={job.cancel}>Cancel reply</Button>
            : <Button onClick={() => void send(draft)} disabled={!draft.trim() || tooLong}><Send aria-hidden />Send</Button>}
        </div>
      </div>
      {busy && <p role="status" className="text-sm">Waiting for your partner…</p>}
      {voice.error && <Notice role="alert">{voice.error}</Notice>}
      {job.state.phase === 'failed' && <Notice role="alert" tone="error">{job.state.message}</Notice>}
      <p className="text-xs leading-relaxed text-muted-foreground">Voice may be processed by your browser’s speech service. Sending shares text and recent turns with Groq. Leaving clears this chat.</p>
    </section>
  );
}
