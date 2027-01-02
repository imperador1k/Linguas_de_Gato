import { beginPractice, leavePractice } from '@/features/daily/activity';
import { CoachingSuggestion } from './coaching';
import type { MiloTarget } from '@ldg/shared';
import { speakingLevel } from '@/features/guided/study';
import { MemorySuggestions, PersonalSettings, sharedFacts, usePersonalMemory } from './personal-memory';
import { GoalPicker } from './milo-goals';
import type { SavedGoal } from './milo-memory';
import { MiloReview } from './milo-review';
import { conversationGoal, callHintSchema, callReviewSchema, type CallHint, type CallHintRequest, type CallReview, type CallReviewRequest, CALL_HISTORY, CALL_LEVELS, CALL_MESSAGE_LENGTH, CALL_SCENES, conversationOpening, callReplySchema, type CallRequest, type CallReply } from '@ldg/shared';
import { ChatCat } from './chat-cat';
import { RecordReply } from './record-reply';
import { Lightbulb, Mic, Phone, PhoneOff, Send, Settings2, Square, Volume2 } from 'lucide-react';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import { PageHeader } from '@/components/layout/page-header';
import { Button } from '@/components/ui/button';
import { FIELD_CLASS, SELECT_CLASS } from '@/components/ui/choice-group';
import { Notice } from '@/components/ui/notice';
import { miloMemoriesForPrompt } from '@/features/memory/memory';
import { useApiJob } from '@/lib/use-api-job';
import { useConversationVoice } from './use-conversation-voice';

type Setup = Pick<CallRequest, 'scene' | 'level'>;

export function VoiceChatPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const memory = usePersonalMemory();
  const [params] = useSearchParams();
  const [scene, setScene] = useState<Setup['scene']>(params.get('scene') === 'cinema' ? 'cinema' : 'friends');
  const [level, setLevel] = useState<Setup['level']>(() => CALL_LEVELS.find(item => item === location.state?.cinemaLevel) ?? speakingLevel());
  const [practicePhrase, setPracticePhrase] = useState(() => typeof location.state?.practicePhrase === 'string'
    ? String(location.state.practicePhrase).slice(0, 100) : '');
  const [cinemaDraft, setCinemaDraft] = useState(() => typeof location.state?.cinemaDraft === 'string'
    ? String(location.state.cinemaDraft).slice(0, CALL_MESSAGE_LENGTH) : '');
  useEffect(() => {
    if (location.state?.cinemaDraft !== undefined || location.state?.practicePhrase !== undefined) void navigate(location.pathname + location.search, { replace: true, state: null });
  }, [location, navigate]);
  const [coaching, setCoaching] = useState<MiloTarget | null>(null);
  const [goal, setGoal] = useState<SavedGoal | null>(null);
  const [active, setActive] = useState(false);
  return (
    <div className="mx-auto max-w-2xl">
      {!active && <PageHeader eyebrow="Speaking" title="Conversation practice" back={{ to: '/speaking', label: 'Speaking' }}
        description="Choose a scene and practise with Milo, your AI conversation partner." />}
      {!active ? (
        <div className="grid gap-5 rounded-2xl border bg-card p-5">
          <div className="flex items-center gap-3">
            <ChatCat />
            <p className="rounded-2xl rounded-bl-sm bg-brand-subtle p-4 font-serif text-xl">{conversationOpening(scene, level)}</p>
          </div>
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
          <p className="text-sm text-muted-foreground"><strong className="text-foreground">Try this · </strong>{conversationGoal(scene, level)}</p>
          {(level === 'A1' || level === 'A2') && <p lang="pt-PT" className="rounded-lg bg-brand-subtle p-3 text-sm">
            Começa com uma frase curta. Se não perceberes, toca em “Não percebi” para ver a tradução e duas respostas possíveis.
            No modo mãos-livres, a app envia automaticamente o que disseres quando o navegador confirmar a frase.
          </p>}
          {scene === 'cinema' && cinemaDraft && <p className="text-sm break-words">Your draft · {cinemaDraft}</p>}
          <PersonalSettings memory={memory} />
          {practicePhrase && <p className="text-sm">From guided practice · {practicePhrase}</p>}
          {scene === 'friends' && !practicePhrase && level !== 'A1' && level !== 'A2' &&
            <CoachingSuggestion level={level} start={selected => { setCoaching(selected); beginPractice(); setActive(true); }} />}
          <GoalPicker start={selected => { setGoal(selected); beginPractice(); setActive(true); }} />
          <Button variant="brand" onClick={() => { beginPractice(); setActive(true); }}>Start conversation</Button>
          <p className="text-xs leading-relaxed text-muted-foreground">Your browser may process voice online. Groq receives the situation, level, your message and up to six previous exchanges as text. Saved memories are included only when both memory switches are on. The app keeps this chat only while the conversation is open. It does not score pronunciation.</p>
        </div>
      ) : <Chat coaching={coaching} practicePhrase={goal ? '' : practicePhrase} initialDraft={scene === 'cinema' ? cinemaDraft : ''} memory={memory} scene={scene} level={level} goal={goal} end={() => { memory.reset(); setCoaching(null); setPracticePhrase(''); setCinemaDraft(''); leavePractice(); setActive(false); setGoal(null); }} />}
    </div>
  );
}

function Chat({ coaching, scene, level, end, goal, memory, initialDraft, practicePhrase }: Setup & { coaching: MiloTarget | null; practicePhrase: string; initialDraft: string; memory: ReturnType<typeof usePersonalMemory>; end: () => void; goal: SavedGoal | null }) {
  const [next, setNext] = useState<number | null>(null);
  const target = goal && !next ? { kind: goal.kind, focus: goal.focus } : coaching ?? undefined;
  const [history, setHistory] = useState<CallRequest['history']>([]);
  const [draft, setDraft] = useState(initialDraft);
  const [recordingMode, setRecordingMode] = useState(false);
  const [autoSend, setAutoSend] = useState(false);
  const [readAloud, setReadAloud] = useState(true);
  const [slow, setSlow] = useState(level === 'A1' || level === 'A2');
  const [handsFree, setHandsFree] = useState(false);
  const [hint, setHint] = useState<CallHint | null>(null);
  const [review, setReview] = useState<CallReview | null>(null);
  const [reviewing, setReviewing] = useState(false);
  const [challenge, setChallenge] = useState(practicePhrase);
  const input = useRef<HTMLTextAreaElement>(null);
  const hintJob = useApiJob<CallHintRequest, CallHint>('/api/speaking/conversation/hint', callHintSchema, 'Could not prepare suggestions.');
  const reviewJob = useApiJob<CallReviewRequest, CallReview>('/api/speaking/conversation/review', callReviewSchema, 'Could not prepare your review.');
  const [readyToListen, setReadyToListen] = useState(false);
  const inCall = useRef(false);
  const voice = useConversationVoice();
  const job = useApiJob<CallRequest, CallReply>('/api/speaking/conversation', callReplySchema, 'Could not get a reply.');
  const helping = hintJob.state.phase === 'running';
  const checking = reviewJob.state.phase === 'running';
  const busy = job.state.phase === 'running' || helping || checking;
  const error = [job.state, hintJob.state, reviewJob.state].find(state => state.phase === 'failed');
  const partner = CALL_SCENES[scene];
  const last = history.at(-1);
  const opening = conversationOpening(scene, level, goal ?? coaching ?? undefined);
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

  function clearErrors() {
    job.reset();
    hintJob.reset();
    reviewJob.reset();
  }

  async function explain() {
    pause();
    if (hint) { setHint(null); return; }
    clearErrors();
    setHint(await hintJob.start({ scene, level, message: reply }));
  }

  async function reviewTurns() {
    voice.silence();
    clearErrors();
    if (!review) {
      const result = await reviewJob.start({ scene, level, target, history: history.slice(-CALL_HISTORY) });
      if (!result) return;
      setReview(result);
    }
    setReviewing(true);
    window.scrollTo(0, 0);
  }

  async function send(text: string) {
    const message = text.trim();
    if (busy || !message || message.length > CALL_MESSAGE_LENGTH) return;
    voice.silence();
    clearErrors();
    const memories = memory.enabled ? sharedFacts(memory.saved, Date.now()) : undefined;
    const settingsMemory = memory.enabled ? [...miloMemoriesForPrompt()] : undefined;
    const answer = await job.start({ scene, level, message, target: target ?? (practicePhrase && challenge === practicePhrase ? { kind: 'phrase', focus: practicePhrase } : undefined), memories, settingsMemory, history: history.slice(-CALL_HISTORY) });
    if (!answer) return;
    if (answer.suggestions?.length) memory.suggest(answer.suggestions);
    setHint(null);
    setReview(null);
    if (challenge && message.toLowerCase().includes(challenge.toLowerCase())) setChallenge('');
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
    }, !inCall.current && !autoSend);
  }

  function recordInstead() {
    pause();
    voice.clearError();
    setRecordingMode(true);
  }

  if (reviewing && review) {
    return <MiloReview coaching={coaching} level={level} goal={goal} next={next} onSaved={setNext} review={review} count={Math.min(history.length, CALL_HISTORY)} finish={end}
      listen={voice.canPlay ? text => voice.play(text, speed) : undefined}
      resume={practise => {
        voice.silence();
        if (practise) setChallenge(review.phrase);
        setReviewing(false);
        window.scrollTo(0, 0);
      }} />;
  }

  const status = checking ? 'Reviewing your replies…' : busy ? (helping ? 'A preparar ajuda…' : 'Milo is thinking…')
    : voice.playing ? 'Milo is speaking' : voice.listening ? 'Listening…'
    : handsFree ? 'Your turn…' : draft ? 'Review your reply' : 'Your turn';

  return (
    <section className="grid min-w-0 gap-4">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-semibold tracking-widest text-brand uppercase">Speaking · {level}</p>
          <h1 className="font-serif text-3xl">{partner.title}</h1>
        </div>
        <Button size="sm" variant="secondary" onClick={end}><PhoneOff aria-hidden />End &amp; clear</Button>
      </header>
      <div className="grid min-w-0 gap-4 rounded-3xl border bg-card p-4 sm:p-6">
        {last && <p className="max-h-24 max-w-[85%] justify-self-end overflow-auto rounded-2xl rounded-br-sm bg-muted px-4 py-2 text-sm break-words">You · {last.message}</p>}
        <div className="flex min-w-0 flex-col items-center gap-2 sm:flex-row sm:gap-4">
          <ChatCat talking={voice.playing} listening={voice.listening} />
          <div className="w-full min-w-0 rounded-2xl bg-brand-subtle p-4 sm:rounded-bl-sm">
            <p className="mb-1 text-xs font-semibold text-brand">Milo · AI {partner.role}</p>
            <p aria-live="polite" lang="en" className="font-serif text-xl leading-snug break-words sm:text-2xl">{reply}</p>
            {!recordingMode && <div className="mt-3 flex flex-wrap gap-2">
              {voice.canPlay && !handsFree && <Button size="sm" variant="secondary" disabled={voice.listening || busy}
                onClick={() => voice.playing ? voice.silence() : voice.play(reply, speed)}>
                <Volume2 aria-hidden />{voice.playing ? 'Stop audio' : 'Listen'}
              </Button>}
              <Button size="sm" variant="secondary" disabled={busy} aria-expanded={Boolean(hint)} onClick={() => void explain()}>
                <Lightbulb aria-hidden />{hint ? 'Fechar ajuda' : 'Não percebi'}
              </Button>
            </div>}
          </div>
        </div>
        {!recordingMode && !handsFree && !busy && !voice.listening && <MemorySuggestions memory={memory} />}
        {hint && !recordingMode && !handsFree && <aside className="grid min-w-0 gap-3 rounded-xl border p-4 text-sm break-words">
          <p role="status" lang="pt-PT">{hint.translation}</p>
          <div className="flex items-center justify-between gap-2 border-y py-3">
            <p className="min-w-0">{hint.simpler}</p>
            {voice.canPlay && <Button size="sm" variant="secondary" disabled={busy || voice.listening} onClick={() => voice.play(hint.simpler, 0.75)}>
              <Volume2 aria-hidden />Slower
            </Button>}
          </div>
          <p lang="pt-PT" className="font-medium">Escolhe uma ideia e adapta-a antes de enviar.</p>
          {[hint.first, hint.second].map(option => (
            <button key={option} type="button" disabled={busy || voice.listening || draft.length + option.length + 1 > CALL_MESSAGE_LENGTH}
              className="min-w-0 cursor-pointer rounded-xl border bg-brand-subtle p-3 text-left hover:border-brand disabled:opacity-50"
              onClick={() => {
                setDraft([draft.trim(), option].filter(Boolean).join(' '));
                setHint(null);
                input.current?.focus();
              }}>{option}</button>
          ))}
        </aside>}
        {memory.enabled && !draft && !handsFree && !busy && !voice.listening &&
          (sharedFacts(memory.saved, Date.now()).length > 0 || miloMemoriesForPrompt().length > 0) &&
          <Button size="sm" variant="secondary" onClick={() => setDraft('Ask me a short question about one of my interests or goals.')}>
            Talk about my interests
          </Button>}
        {target && <p className="rounded-xl border p-3 text-sm break-words">Your goal · <strong>{target.focus}</strong>. Choose Review with Milo after trying it.</p>}
        {challenge && <div className="flex min-w-0 items-center justify-between gap-2 rounded-xl border p-3 text-sm">
          <p className="min-w-0 break-words">Try using <strong>{challenge}</strong></p>
          <Button size="sm" variant="ghost" onClick={() => setChallenge('')}>Dismiss</Button>
        </div>}
        {recordingMode ? <RecordReply close={() => setRecordingMode(false)} insert={text => {
          setDraft(previous => [previous.trim(), text].filter(Boolean).join(' '));
          setRecordingMode(false);
        }} /> : <>
          <div className="grid justify-items-center gap-2 border-t pt-4 text-center">
            <p role="status" className="font-semibold">{status}</p>
            {handsFree ? <Button variant="destructive" onClick={pause}><Square aria-hidden />Pause call</Button>
              : busy ? <Button variant="secondary" onClick={checking ? reviewJob.cancel : helping ? hintJob.cancel : job.cancel}>Cancel reply</Button>
              : <Button variant={voice.listening ? 'destructive' : 'brand'} size="icon-lg"
                  className="size-20 flex-col gap-1 rounded-full text-xs shadow-md ring-4 ring-brand/15 [&_svg]:size-6"
                  onClick={voice.listening ? voice.finish : voice.canListen ? speak : recordInstead}>
                  {voice.listening ? <><Square aria-hidden />Finish</> : <><Mic aria-hidden />{voice.canListen ? 'Speak' : 'Record'}</>}
                </Button>}
            {voice.listening && !handsFree && <Button variant="secondary" size="sm" onClick={voice.discard}>Stop without sending</Button>}
            {!busy && <p className="text-sm text-muted-foreground">
              {handsFree ? 'The microphone reopens after Milo finishes.' : !voice.canListen ? 'Live captions unavailable. Record or type instead.'
                : voice.listening ? autoSend ? 'Your reply will send when speech is confirmed.' : 'Tap Finish when you’re done.'
                : autoSend ? 'Speak to send automatically.' : 'Tap the microphone, speak, then tap Finish.'}
            </p>}
          </div>
          {voice.error && <Notice role="alert">{voice.error}</Notice>}
          {!handsFree && !busy && !voice.listening && <div className="flex flex-wrap justify-center gap-2">
            {voice.canListen && <Button variant="secondary" size="sm" onClick={recordInstead}>Record instead</Button>}
            {voice.canPlay && voice.canListen && !draft && <Button variant="secondary" size="sm" onClick={startCall}><Phone aria-hidden />Start hands-free call</Button>}
          </div>}
          {voice.canPlay && voice.canListen && !handsFree && !draft && !voice.listening && !busy &&
            <p className="text-center text-xs text-muted-foreground">Hands-free turns the mic on after each reply and sends confirmed speech automatically.</p>}
          <div className="flex min-w-0 items-center gap-2">
            <textarea ref={input} className={FIELD_CLASS + ' min-w-0 resize-y'} rows={2} aria-label="Your reply"
              value={draft} placeholder="Or type your reply…" readOnly={handsFree || busy || voice.listening} onChange={e => setDraft(e.target.value)} />
            {!handsFree && <Button size="icon-lg" aria-label="Send" disabled={busy || voice.listening || !draft.trim() || tooLong} onClick={() => void send(draft)}><Send aria-hidden /></Button>}
          </div>
          {tooLong && <Notice>Shorten your reply to {CALL_MESSAGE_LENGTH} characters before sending.</Notice>}
          {!handsFree && !busy && !voice.listening && draft && <Button size="sm" variant="ghost" onClick={() => setDraft('')}>Clear draft</Button>}
        </>}
        {error && <Notice role="alert" tone="error">{error.message}</Notice>}
        {last && !recordingMode && !handsFree && !voice.listening && !busy && (
          <div className="flex flex-wrap items-center gap-3 border-t pt-4">
            <Button variant="secondary" size="sm" onClick={() => void reviewTurns()}>Review with Milo</Button>
            <p className="flex-1 text-xs text-muted-foreground">{review ? 'Reopen your feedback.' : 'Share up to six recent exchanges with Groq for feedback.'}</p>
          </div>
        )}
      </div>
      {!recordingMode && !handsFree && <details className="rounded-xl border bg-card p-3 text-sm">
        <summary className="cursor-pointer font-semibold"><Settings2 className="mr-2 inline size-4" aria-hidden />Voice settings</summary>
        <fieldset className="mt-3 grid gap-3" disabled={busy || voice.listening}>
          {voice.canPlay ? <>
            <label><input type="checkbox" checked={slow} onChange={e => setSlow(e.target.checked)} /> Slow playback</label>
            <label><input type="checkbox" checked={readAloud} onChange={e => setReadAloud(e.target.checked)} /> Read replies aloud</label>
          </> : <p>Audio playback is unavailable in this browser.</p>}
          {voice.canListen && <label><input type="checkbox" checked={autoSend} onChange={e => setAutoSend(e.target.checked)} /> Send automatically when speech is confirmed</label>}
        </fieldset>
      </details>}
      {history.length > 0 && <details className="min-w-0 rounded-xl border bg-card p-3 text-sm">
        <summary className="cursor-pointer font-semibold">Earlier messages</summary>
        <div className="mt-2 grid max-h-52 gap-2 overflow-auto break-words">
          <p>{opening}</p>
          {history.slice(0, -1).map((pair, index) => <div key={index}><p className="font-medium">You · {pair.message}</p><p>{pair.reply}</p></div>)}
        </div>
      </details>}
      <p className="text-xs leading-relaxed text-muted-foreground">Voice may be processed by your browser’s speech service. Sending shares text and recent turns with Groq. Leaving clears this chat.</p>
    </section>
  );
}
