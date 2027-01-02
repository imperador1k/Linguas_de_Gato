import { beginPractice, leavePractice } from '@/features/daily/activity';
import { useEffect, useRef, useState, type RefObject } from 'react';
import { RotateCcw } from 'lucide-react';
import { Link } from 'react-router';
import { SELECT_CLASS } from '@/components/ui/choice-group';
import { LANGUAGES, type Course, type LanguageCode } from '@ldg/shared';
import { Button, buttonVariants } from '@/components/ui/button';
import { Minutes } from '../daily/duration';
import type { PracticeClock } from './practice-clock';
import { Timer } from '../daily/daily-plan';
import { MAX_MINUTES, remaining, toggleTimer } from '../daily/planner';
import { Lesson } from './guided-lesson';
import { practicePool } from './study';
import { choose, classify, type Turn } from './session';
import type { Selection } from './topics';

export type Timing = { started: number; minutes: number; daily: boolean; voice?: SpeechSynthesisVoice };
export function SessionStart({ clock, start }: { clock: PracticeClock; start: (timing: Timing) => void }) {
  const [expanded, setExpanded] = useState(false);
  const { plan, daily, language } = clock;
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [choice, select] = useState('');
  useEffect(() => {
    const synth = window.speechSynthesis;
    if (!synth) return;
    const refresh = () =>
      setVoices(
        synth.getVoices().filter((v) => v.lang.toLowerCase().split(/[-_]/)[0] === LANGUAGES[language].bcp47),
      );
    refresh();
    synth.addEventListener('voiceschanged', refresh);
    return () => synth.removeEventListener('voiceschanged', refresh);
  }, [language]);
  const ready = !plan
    ? clock.valid
    : !!plan.timer && (plan.timer.running || !!plan.timer.ready) && remaining(plan, Date.now()) > 0;
  return (
    <details
      name="guided-time"
      onToggle={(e) => setExpanded(e.currentTarget.open)}
      className="rounded-xl border bg-card p-4"
    >
      <summary className="cursor-pointer font-semibold">Ditado contínuo</summary>
      {expanded && (
        <div className="mt-4 grid gap-3 text-sm">
          <p>
            As frases do tema tocam automaticamente. Escreve o que ouves e repete em voz alta. As mais
            difíceis voltam uma vez.
          </p>
          {plan ? (
            <p>Usa o tempo do bloco ativo. {ready ? '' : 'Retoma ou ajusta o tempo antes de começar.'}</p>
          ) : (
            <>
              <Minutes value={clock.draft} setValue={clock.setDraft} />
              {!clock.valid && <p role="alert">Escolhe entre 1 e {MAX_MINUTES} minutos inteiros.</p>}
            </>
          )}
          {voices.length > 0 && (
            <label className="grid min-w-0 gap-2">
              Voz do navegador
              <select
                className={SELECT_CLASS + ' min-w-0'}
                value={choice}
                onChange={(e) => select(e.target.value)}
              >
                <option value="">Automática</option>
                {voices.map((voice, i) => (
                  <option key={i} value={voice.voiceURI}>
                    {voice.lang} · {voice.name}
                    {voice.localService ? '' : ' · online'}
                  </option>
                ))}
              </select>
            </label>
          )}
          <Button
            disabled={!ready}
            onClick={() => {
              const started = Date.now();
              if (plan && remaining(plan, started) <= 0) return;
              const minutes = plan?.steps.find((step) => !step.result)?.minutes ?? Number(clock.draft);
              if (!Number.isInteger(minutes) || minutes < 1 || minutes > MAX_MINUTES) return;
              beginPractice();
              if (plan?.timer && !plan.timer.running && !daily) clock.setLocal(toggleTimer(plan, started));
              else clock.start(started);
              start({ started, minutes, daily, voice: voices.find((v) => v.voiceURI === choice) });
            }}
          >
            Começar sessão
          </Button>
          <p className="text-xs text-muted-foreground">
            Usa as frases já disponíveis, sem gerar novas nem gravar a tua voz. Algumas vozes podem processar
            o texto online.
          </p>
        </div>
      )}
    </details>
  );
}

export function DictationSession({
  clock,
  language,
  course,
  topic,
  timing,
  assisted,
  close,
}: {
  language: LanguageCode;
  course: Course;
  topic?: Selection;
  clock: PracticeClock;
  timing: Timing;
  assisted: RefObject<Set<string>>;
  close: () => void;
}) {
  const plan = timing.daily === clock.daily ? clock.plan : undefined;
  const pool = practicePool(language, course, topic);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [started, setStarted] = useState(timing.started);
  const [current, setCurrent] = useState(() => choose(pool, course, [], timing.started));
  const [index, setIndex] = useState(0);
  const [round, setRound] = useState(0);
  const [finished, setFinished] = useState(false);
  const [now, setNow] = useState(timing.started);
  const minutesRef = useRef(timing.minutes);
  const planMinutes = clock.plan?.steps.find((step) => !step.result)?.minutes;
  if (planMinutes && planMinutes >= 1 && planMinutes <= MAX_MINUTES) minutesRef.current = planMinutes;
  const paused = !!plan?.timer && !plan.timer.running;
  const left = plan ? remaining(plan, Date.now()) : 0;
  const seconds = Math.ceil(left / 1000);
  const next = choose(pool, course, turns, now);
  const ended = finished || !current || !pool.some((item) => item.id === current.id);
  function restart() {
    const restartAt = Date.now();
    if (!timing.daily || clock.daily) clock.restartClock(restartAt, minutesRef.current);
    const first = choose(pool, course, [], restartAt);
    setTurns([]);
    setStarted(restartAt);
    setCurrent(first);
    setIndex(0);
    setFinished(false);
    setNow(restartAt);
    setRound((value) => value + 1);
  }
  useEffect(() => {
    if (ended || paused || !seconds) return;
    const id = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(id);
  }, [ended, paused, seconds > 0]);
  useEffect(() => {
    if (!ended) return;
    if (timing.daily) leavePractice();
    else clock.setLocal(undefined);
  }, [timing.daily, ended, clock.setLocal]);
  const original = turns.filter((t) => t.result === 'first' || t.result === 'assisted');
  const first = original.filter((t) => t.result === 'first').length;
  const hard = original.filter((t) => t.result === 'assisted');
  const recovered = turns.filter((t) => t.result === 'recovered');
  if (ended)
    return (
      <section className="grid gap-4 rounded-2xl border bg-card p-5">
        <h2 className="font-serif text-2xl">Resumo do ditado</h2>
        {original.length ? (
          <>
            <p role="status">
              {first} de {original.length} à primeira · {recovered.length}{' '}
              {recovered.length === 1 ? 'recuperada' : 'recuperadas'}
            </p>
            <p className="text-sm">
              A primeira resposta conta sem áudio lento, pistas ou exemplo. Podes ouvir novamente ao ritmo
              normal. As repetições não aumentam o total.
            </p>
            {hard.length > 0 && (
              <div className="grid gap-3">
                <h3 className="font-semibold">Para voltar a praticar</h3>
                {hard.map((t) => (
                  <div className="rounded-xl bg-brand-subtle p-4" key={t.task.id}>
                    <p className="font-serif text-xl" lang="en">
                      {t.task.phrase}
                    </p>
                    <p>{t.task.cue}</p>
                    {recovered.some((r) => r.task.id === t.task.id) && (
                      <p className="text-sm">Recuperada na segunda volta</p>
                    )}
                    <Link
                      to="/speaking/conversation"
                      className="text-sm underline"
                      state={{ practicePhrase: t.task.phrase }}
                    >
                      Usar com o Milo
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </>
        ) : (
          <p>Não concluíste nenhuma frase nesta sessão.</p>
        )}
        <div className="flex flex-wrap gap-2">
          <Button onClick={restart}>
            <RotateCcw aria-hidden /> Recomeçar sessão
          </Button>
          <Button variant="secondary" onClick={close}>
            Novo ditado
          </Button>
        </div>
        <Link className={buttonVariants({ variant: 'ghost' })} to="/progress">
          Ver progresso
        </Link>
      </section>
    );
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-brand-subtle p-3">
        <span className="text-sm">
          {original.length}/{pool.length} frases · {first} à primeira
        </span>
        <div className="flex flex-wrap items-center gap-2">
          {!timing.daily && plan && <Timer plan={plan} commit={clock.setLocal} />}
          <Button variant="ghost" size="sm" onClick={restart}>
            <RotateCcw aria-hidden /> Recomeçar
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setFinished(true)}>
            Terminar ditado
          </Button>
        </div>
      </div>
      {!seconds && (
        <p role="status">O tempo terminou. Podes acabar esta frase ou ver o resumo ao terminar a sessão.</p>
      )}
      {paused && <p role="status">Sessão em pausa.</p>}
      <div hidden={paused}>
        <Lesson
          key={round + '-' + index}
          language={language}
          course={course}
          topic={topic}
          dictation={true}
          extraIndex={0}
          assisted={assisted}
          showAll={close}
          advance={() => {
            if (!seconds || !next) setFinished(true);
            else {
              setIndex(index + 1);
              setCurrent(next);
            }
          }}
          run={{
            task: current,
            voice: timing.voice,
            started,
            paused,
            last: !seconds || !next,
            score: (clean) => classify(turns, current, clean),
            complete: (result) => setTurns((old) => [...old, { task: current, result }]),
          }}
        />
      </div>
    </div>
  );
}
