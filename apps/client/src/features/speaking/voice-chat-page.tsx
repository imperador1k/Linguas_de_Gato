import { CALL_HISTORY, CALL_LEVELS, CALL_MESSAGE_LENGTH, CALL_SCENES, conversationOpening, callReplySchema, type CallRequest, type CallReply } from '@ldg/shared';
import { Mic, Send, Square, Volume2 } from 'lucide-react';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { PageHeader } from '@/components/layout/page-header';
import { Button } from '@/components/ui/button';
import { FIELD_CLASS, SELECT_CLASS } from '@/components/ui/choice-group';
import { Notice } from '@/components/ui/notice';
import { useApiJob } from '@/lib/use-api-job';
import { useConversationVoice } from './use-conversation-voice';

type Setup = Pick<CallRequest, 'scene' | 'level'>;

export function VoiceChatPage() {
  const [params] = useSearchParams();
  const [scene, setScene] = useState<Setup['scene']>(params.get('scene') === 'cinema' ? 'cinema' : 'friends');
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
          <p className="text-sm text-muted-foreground">Talk with a {CALL_SCENES[scene].role}. Start hands-free mode or take one turn at a time.</p>
          {(level === 'A1' || level === 'A2') && <p lang="pt-PT" className="rounded-lg bg-brand-subtle p-3 text-sm">
            Começa com uma frase curta. Se não perceberes, toca em “Não percebi” para ver a tradução e uma resposta possível.
            No modo mãos-livres, a app envia automaticamente o que disseres quando o navegador confirmar a frase.
          </p>}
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
  const [slow, setSlow] = useState(level === 'A1' || level === 'A2');
  const [handsFree, setHandsFree] = useState(false);
  const [hint, setHint] = useState('');
  const [helping, setHelping] = useState(false);
  const [readyToListen, setReadyToListen] = useState(false);
  const inCall = useRef(false);
  const voice = useConversationVoice();
  const job = useApiJob<CallRequest, CallReply>('/api/speaking/conversation', callReplySchema, 'Could not get a reply.');
  const busy = job.state.phase === 'running';
  const partner = CALL_SCENES[scene];
  const last = history.at(-1);
  const opening = conversationOpening(scene, level);
  const reply = last?.reply ?? opening;
  const speed = slow ? 0.75 : 1;
  const tooLong = draft.length > CALL_MESSAGE_LENGTH;

  function pause() {
    inCall.current = false;
    setHandsFree(false);
    setReadyToListen(false);
    voice.discard();
    voice.silence();
    job.cancel();
  }

  function playTurn(text: string) {
    voice.play(text, speed, () => {
      if (inCall.current && !document.hidden) setReadyToListen(true);
    });
  }

  function startCall() {
    if (document.hidden || draft || busy) return;
    inCall.current = true;
    setHandsFree(true);
    job.reset();
    playTurn(reply);
  }

  const nextTurn = useEffectEvent(() => {
    if (inCall.current && !document.hidden && !busy && !draft) {
      setReadyToListen(false);
      speak();
    }
  });
  const interrupt = useEffectEvent(() => {
    if (inCall.current) pause();
  });

  useEffect(() => {
    if (!readyToListen || !handsFree) return;
    // Leave a short gap so the microphone does not pick up the end of playback.
    const timer = window.setTimeout(nextTurn, 350);
    return () => window.clearTimeout(timer);
  }, [readyToListen, handsFree]);

  useEffect(() => {
    const hide = () => { if (document.hidden) interrupt(); };
    document.addEventListener('visibilitychange', hide);
    return () => document.removeEventListener('visibilitychange', hide);
  }, []);

  useEffect(() => {
    if (voice.error || job.state.phase === 'failed') interrupt();
  }, [voice.error, job.state.phase]);

  async function explain() {
    pause();
    if (hint) { setHint(''); return; }
    setHelping(true);
    const answer = await job.start({ scene, level, history: [], message: reply, help: true });
    setHelping(false);
    if (answer) setHint(answer.reply);
  }

  async function send(text: string) {
    const message = text.trim();
    if (busy || !message || message.length > CALL_MESSAGE_LENGTH) return;
    voice.silence();
    const answer = await job.start({ scene, level, message, history: history.slice(-CALL_HISTORY) });
    if (!answer) return;
    setHint('');
    setHistory([...history, { message, reply: answer.reply }]);
    setDraft('');
    if (inCall.current) playTurn(answer.reply);
    else if (readAloud && !document.hidden) voice.play(answer.reply, speed);
  }

  function speak() {
    const append = (value: string) => [draft.trim(), value].filter(Boolean).join(' ');
    voice.listen(value => setDraft(append(value)), value => {
      const text = append(value);
      setDraft(text);
      if (text.length > CALL_MESSAGE_LENGTH) pause();
      else if (inCall.current || autoSend) void send(text);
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
          <p>{opening}</p>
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
      {voice.canPlay && voice.canListen && <div className="grid gap-2">
        {handsFree ? <Button variant="destructive" onClick={pause}><Square aria-hidden />Pause call</Button>
          : <Button variant="brand" disabled={busy || voice.listening || Boolean(draft)} onClick={startCall}>
            <Mic aria-hidden />Start hands-free call
          </Button>}
        <p role="status" className="text-xs text-muted-foreground">
          {handsFree ? voice.listening ? 'Microphone on · Listening…' : busy ? 'Thinking…' : voice.playing ? 'Speaking · Microphone off' : 'Your turn…'
            : 'Hands-free reads the line aloud, then opens the microphone and sends confirmed speech automatically after each reply. Pause anytime.'}
        </p>
      </div>}
      <Button variant="secondary" disabled={busy} onClick={() => void explain()}>
        {hint ? 'Fechar ajuda' : 'Não percebi · Help in Portuguese'}
      </Button>
      {hint && <p lang="pt-PT" className="whitespace-pre-line break-words rounded-lg border p-3 text-sm" role="status">{hint}</p>}
      {!handsFree && (voice.canPlay ? <div className="flex flex-wrap items-center gap-3 text-sm">
        <Button size="sm" variant="secondary" disabled={voice.listening || busy}
          onClick={() => voice.playing ? voice.silence() : voice.play(reply, speed)}>
          <Volume2 aria-hidden />{voice.playing ? 'Stop audio' : 'Listen'}
        </Button>
        <label><input type="checkbox" checked={slow} disabled={busy || voice.listening} onChange={e => setSlow(e.target.checked)} /> Slow playback</label>
        <label><input type="checkbox" checked={readAloud} disabled={busy || voice.listening} onChange={e => setReadAloud(e.target.checked)} /> Read replies aloud</label>
      </div> : <Notice>Audio playback is unavailable in this browser.</Notice>)}
      {/* Never change a cancel button into a submit button during its click. */}
      <div className="grid min-w-0 gap-3">
        <label className="grid gap-2 text-sm font-medium">{voice.listening ? 'Listening…' : 'Your reply'}
          <textarea className={FIELD_CLASS + ' min-h-24 resize-y'} value={draft} placeholder="Speak or type in English…"
            readOnly={handsFree || busy || voice.listening} onChange={e => setDraft(e.target.value)} />
        </label>
        {!handsFree && !busy && !voice.listening && draft && <Button size="sm" variant="ghost" onClick={() => setDraft('')}>Clear draft to start a call</Button>}
        {tooLong && <Notice>Shorten your reply to {CALL_MESSAGE_LENGTH} characters before sending.</Notice>}
        {!handsFree && (voice.canListen ? <label className="text-sm"><input type="checkbox" checked={autoSend} disabled={busy || voice.listening}
          onChange={e => setAutoSend(e.target.checked)} /> Send automatically when speech is confirmed</label>
          : <Notice>Voice input is unavailable here. Type or use your keyboard’s dictation.</Notice>)}
        {!handsFree && <div className="flex flex-wrap gap-2">
          {voice.canListen && <Button variant="brand" disabled={busy} onClick={voice.listening ? voice.finish : speak}>
            {voice.listening ? <><Square aria-hidden />Finish</> : <><Mic aria-hidden />Speak</>}
          </Button>}
          {voice.listening ? <Button variant="secondary" onClick={voice.discard}>Stop without sending</Button>
            : busy ? <Button variant="secondary" onClick={job.cancel}>Cancel reply</Button>
            : <Button onClick={() => void send(draft)} disabled={!draft.trim() || tooLong}><Send aria-hidden />Send</Button>}
        </div>}
      </div>
      {!handsFree && busy && <p role="status" className="text-sm">{helping ? 'A preparar ajuda…' : 'Waiting for your partner…'}</p>}
      {voice.error && <Notice role="alert">{voice.error}</Notice>}
      {job.state.phase === 'failed' && <Notice role="alert" tone="error">{job.state.message}</Notice>}
      <p className="text-xs leading-relaxed text-muted-foreground">Voice may be processed by your browser’s speech service. Sending shares text and recent turns with Groq. Leaving clears this chat.</p>
    </section>
  );
}
