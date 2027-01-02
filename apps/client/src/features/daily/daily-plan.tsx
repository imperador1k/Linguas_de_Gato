import { CATEGORY_INFO, type Course } from '@ldg/shared';
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { ArrowRight, Check, Clock3, Pause, Play, SkipForward } from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui/button';
import { queue, useStudy } from '../guided/study';
import { buildSteps, dayKey, finish, planSchema, remaining, type Context, type Plan, type Step } from './planner';

const prompts: Record<Step['kind'], [string, string]> = {
  targeted: ['Treino personalizado', 'Pratica a dificuldade que apareceu em vários trabalhos.'],
  grammar: ['Gramática', 'Cria um exercício curto e revê as respostas.'],
  words: ['Vocabulário', 'Escolhe uma coleção e pratica cinco palavras.'],
  learn: ['Prática guiada', 'Ouve uma frase, repete e escreve sem olhar.'],
  recall: ['Frases para rever', 'Tenta recordar a frase antes de veres o exemplo.'],
  review: ['Vocabulário em revisão', 'Recorda o significado antes de virar cada cartão.'],
  train: ['Treino de palavras', 'Pratica as palavras que já estão para rever.'],
  goal: ['Objetivo com o Milo', 'Escolhe um objetivo pendente e usa-o na conversa.'],
  resume: ['Retomar exercício', 'Continua a tarefa que deixaste a meio.'],
  chat: ['Conversa com o Milo', 'Conta algo do teu dia e faz uma pergunta de volta.'],
  listen: ['Escuta e pronúncia', 'Escolhe uma cena, ouve uma fala e imita o ritmo.'],
  read: ['Leitura', 'Lê um parágrafo e resume a ideia em voz alta.'],
  write: ['Escrita', 'Escreve um parágrafo a defender uma opinião.'],
  repeat: ['Ditado e pronúncia', 'Ouve, escreve a frase e repete-a em voz alta.'],
};
const key = 'ldg.daily.v1';
let volatile: string | null = null;
let temporary = false;
function snapshot() {
  if (!temporary)
    try {
      return localStorage.getItem(key);
    } catch {
      temporary = true;
    }
  return volatile;
}
function save(plan: Plan) {
  volatile = JSON.stringify(planSchema.parse(plan));
  try {
    localStorage.setItem(key, volatile);
    temporary = false;
  } catch {
    temporary = true;
  }
  window.dispatchEvent(new Event(key));
}
function subscribe(fn: () => void) {
  window.addEventListener(key, fn);
  window.addEventListener('storage', fn);
  return () => {
    window.removeEventListener(key, fn);
    window.removeEventListener('storage', fn);
  };
}
export function useDaily() {
  const raw = useSyncExternalStore(subscribe, snapshot);
  const study = useStudy();
  const [day, setDay] = useState(() => dayKey(new Date()));
  useEffect(() => {
    const refresh = () => setDay(dayKey(new Date()));
    const id = window.setInterval(refresh, 15000);
    window.addEventListener('focus', refresh);
    return () => {
      clearInterval(id);
      window.removeEventListener('focus', refresh);
    };
  }, []);
  const plan = useMemo(() => {
    try {
      const data = planSchema.parse(JSON.parse(raw ?? 'null'));
      return data.date === day && data.language === study.language ? data : undefined;
    } catch {
      return undefined;
    }
  }, [raw, day, study.language]);
  return { ...study, day, plan };
}
function start(plan: Plan, step: Step) {
  save({ ...plan, timer: { running: true, end: Date.now() + step.minutes * 60000 } });
}
function Timer({ plan }: { plan: Plan }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!plan.timer?.running) return;
    const id = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(id);
  }, [plan.timer]);
  const seconds = Math.ceil(remaining(plan, now) / 1000);
  const running = plan.timer?.running;
  if (!seconds) return <span className="text-sm font-semibold">Tempo terminado</span>;
  return (
    <Button
      variant="secondary"
      size="sm"
      onClick={() => {
        const time = Date.now();
        const left = remaining(plan, time);
        setNow(time);
        save({ ...plan, timer: running ? { running: false, left } : { running: true, end: time + left } });
      }}
    >
      {running ? <Pause aria-hidden /> : <Play aria-hidden />}
      <span className="sr-only">{running ? 'Pausar' : 'Retomar tempo'}</span>
      <span className="tabular-nums">
        {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
      </span>
    </Button>
  );
}
function title(step: Step) {
  return step.evidence ? 'Treino · ' + CATEGORY_INFO[step.evidence.category].label : prompts[step.kind][0];
}
function reason(step: Step) {
  if (step.prioritySkill) return 'Prioridade do teu perfil · ' + step.prioritySkill;
  if (step.evidence) {
    const { errors, sources, focus } = step.evidence;
    return (focus ? 'My Focus · ' : '') + errors + ' erros em ' + sources + ' trabalhos.';
  }
  if (step.weeklyCount !== undefined)
    return step.weeklyCount === 0
      ? 'Sem atividade registada nos últimos 7 dias.'
      : 'Nos últimos 7 dias, praticaste menos esta competência.';
  return null;
}
function instruction(step: Step, course?: Course) {
  const level = course?.assessment?.enabled ? course.assessment.levels.Speaking ?? course.level : course?.level;
  if (step.evidence) {
    if (step.path.includes('?practise=') && !step.path.startsWith('/vocabulary'))
      return 'Gera um exercício sobre este tema e tenta responder sem pistas.';
    if (step.path.startsWith('/listening')) return 'Ouve novamente a passagem e verifica o que te escapou.';
    if (step.path.startsWith('/reading')) return 'Relê o texto e procura a frase que justifica cada resposta.';
    return 'Escolhe as expressões mais difíceis e pratica-as em contexto.';
  }
  if (step.kind === 'chat') {
    if (!level || level === 'Pre-A1' || level === 'A1')
      return 'Diz “Hello!” ao Milo. Usa a lâmpada se precisares de ajuda.';
    if (level === 'C1' || level === 'C2')
      return 'Defende uma opinião, pede um contra-argumento e responde sem preparar o texto.';
  }
  return prompts[step.kind][1];
}

export function SessionBar() {
  const { plan, course } = useDaily();
  const { pathname } = useLocation();
  const [finishedHere, setFinishedHere] = useState(false);
  if (!plan || pathname === '/') return null;
  const step = plan.steps.find((s) => !s.result);
  if (!step)
    return finishedHere ? (
      <div
        className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-brand-subtle p-4"
        lang="pt-PT"
      >
        <span role="status">
          {plan.steps.every((s) => s.result === 'done') ? 'Plano concluído!' : 'Sessão terminada'}
        </span>
        <Link to="/" className="text-sm underline">
          Ver resumo
        </Link>
      </div>
    ) : null;
  function report(result: 'done' | 'skip') {
    if (!plan) return;
    const updated = finish(plan, result);
    setFinishedHere(updated.steps.every((s) => s.result));
    save(updated);
  }
  if (!plan.timer)
    return (
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3" lang="pt-PT">
        <Link to="/" className="text-sm underline">
          Plano de hoje
        </Link>
        <Link
          to={step.path}
          className={buttonVariants({ size: 'sm', className: 'h-auto max-w-full whitespace-normal py-2' })}
          onClick={() => start(plan, step)}
        >
          Seguinte · {title(step)} <ArrowRight />
        </Link>
      </div>
    );
  return (
    <section
      lang="pt-PT"
      className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-brand-subtle p-4"
    >
      <div className="min-w-0 flex-1 basis-56">
        <Link to="/" className="text-xs underline">
          Plano de hoje
        </Link>
        <h2 className="font-semibold">
          {title(step)} · {step.minutes} min
        </h2>
        <p className="text-sm">{instruction(step, course)}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Timer plan={plan} />
        <Button size="sm" onClick={() => report('done')}>
          <Check aria-hidden />
          Concluir bloco
        </Button>
        <Button variant="ghost" size="icon-sm" aria-label="Saltar bloco" onClick={() => report('skip')}>
          <SkipForward />
        </Button>
      </div>
    </section>
  );
}

export function DailyPlan({ context }: { context: Omit<Context, 'weekday' | 'level' | 'recall'> }) {
  const { course, language, day, plan } = useDaily();
  const navigate = useNavigate();
  const [budget, setBudget] = useState('15');
  const [editing, setEditing] = useState(false);
  useEffect(() => {
    setEditing(false);
    setBudget('15');
  }, [day]);
  const minutes = Number(budget);
  const valid = Number.isInteger(minutes) && minutes > 0 && minutes <= 60;
  const previous = plan?.steps.filter((s) => s.result) ?? [];
  const proposal = valid
    ? buildSteps(minutes, {
        ...context,
        covered: previous,
        levels: course?.assessment?.enabled ? course.assessment.levels : undefined,
        level: course?.level,
        weekday: new Date().getDay(),
        recall: !!course && queue(language, course, Date.now()).ready > 0,
      })
    : [];

  const choosing = !plan || editing;
  const steps = choosing ? proposal : plan.steps;
  const current = steps.find((s) => !s.result);
  const total = steps.reduce((n, s) => n + s.minutes, 0);
  const done = previous.filter((s) => s.result === 'done').length;
  return (
    <section
      className="mb-8 grid gap-4 rounded-2xl border border-brand/25 bg-brand-subtle p-5 sm:p-6"
      lang="pt-PT"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="flex items-center gap-2 text-sm font-medium">
          <Clock3 className="size-4" aria-hidden />
          Plano de hoje {course && '· ' + course.level}
        </span>
        <Link className="text-sm font-medium underline underline-offset-4" to="/placement">
          Discover my level
        </Link>
        {plan && (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setEditing(!editing);
              setBudget('15');
            }}
          >
            {editing ? 'Cancelar' : current ? 'Ajustar tempo' : 'Estudar mais'}
          </Button>
        )}
      </div>
      <h2 className="font-serif text-2xl sm:text-3xl">
        {choosing
          ? plan
            ? 'Quanto tempo tens agora?'
            : 'Quanto tempo tens hoje?'
          : current
            ? total + ' minutos · ' + done + ' de ' + steps.length + ' concluídos'
            : done === steps.length
              ? 'Plano concluído!'
              : 'Sessão terminada'}
      </h2>
      {choosing && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            {[5, 15, 30, 45].map((n) => (
              <Button
                key={n}
                size="sm"
                variant={minutes === n ? 'primary' : 'secondary'}
                aria-pressed={minutes === n}
                onClick={() => setBudget(String(n))}
              >
                {n} min
              </Button>
            ))}
            <label className="flex items-center gap-2 text-sm">
              Outro
              <input
                type="number"
                min={1}
                max={60}
                value={budget}
                className="h-9 w-16 rounded-lg border bg-card px-2"
                onChange={(e) => setBudget(e.target.value)}
              />{' '}
              min
            </label>
          </div>
          {!valid && <p role="alert">Escolhe entre 1 e 60 minutos inteiros.</p>}
          {plan && (
            <p className="text-sm">
              Ao começar, o novo plano substitui os blocos em aberto e o temporizador. Os blocos concluídos ficam
              guardados.
            </p>
          )}
        </>
      )}
      {steps.length > 0 && (
        <ol className="divide-y rounded-xl border bg-card px-4">
          {steps.map((s, i) => (
            <li className="flex items-center gap-3 py-3" key={i}>
              <span className="text-sm tabular-nums text-muted-foreground">
                {s.result === 'done' ? (
                  <Check aria-label="Concluído" className="size-4" />
                ) : s.result ? (
                  '–'
                ) : (
                  i + 1
                )}
              </span>
              <div className="min-w-0 flex-1">
                <span className={s === current ? 'font-semibold' : 'text-sm'}>
                  {title(s)}
                  {s.result === 'skip' ? ' · saltado' : ''}
                </span>
                {reason(s) && <p className="mt-1 text-sm text-muted-foreground">{reason(s)}</p>}
                {s === current && (
                  <p className="mt-1 text-sm text-muted-foreground">{instruction(s, course)}</p>
                )}
              </div>
              <span className="text-sm tabular-nums">{s.minutes} min</span>
            </li>
          ))}
        </ol>
      )}
      {current && (
        <div className="flex flex-wrap items-center gap-3">
          <Button
            onClick={() => {
              if (choosing) start({ date: day, language, steps: [...previous.slice(-88), ...proposal] }, current);
              else if (!plan.timer) start(plan, current);
              setEditing(false);
              void navigate(current.path);
            }}
          >
            {choosing ? 'Começar agora' : plan.timer ? 'Voltar ao bloco' : 'Começar próximo bloco'}{' '}
            <ArrowRight aria-hidden />
          </Button>
          {!choosing && plan.timer && <Timer plan={plan} />}
          {!choosing && (
            <Button variant="ghost" size="sm" onClick={() => save(finish(plan, 'skip'))}>
              Saltar bloco
            </Button>
          )}
        </div>
      )}
      {!choosing && !current && (
        <p>
          {done} de {steps.length} blocos concluídos. Amanhã tens um novo plano.
        </p>
      )}
      {temporary && <p role="status">O plano só fica disponível até recarregares a página.</p>}
    </section>
  );
}
