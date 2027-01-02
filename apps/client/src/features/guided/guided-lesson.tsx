import { beginPractice } from '@/features/daily/activity';
import { practiceCourse } from './path';
import { LANGUAGES, type Course, type LanguageCode } from '@ldg/shared';
import { Volume2 } from 'lucide-react';
import { useEffect, useState, useRef, type RefObject } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Button, buttonVariants } from '@/components/ui/button';
import { FIELD_CLASS } from '@/components/ui/choice-group';
import { topics, type Selection, type Topic, type Lesson as Task } from './topics';
import { dictationHint, matches, queue, record, updateCourse } from './study';
import { countTurn, type Result } from './session';

export type Round = {
  task: Task;
  voice?: SpeechSynthesisVoice;
  score: (clean: boolean) => Result;
  complete: (result: Result) => void;
  started: number;
  paused: boolean;
  last: boolean;
};
export function Lesson({
  language,
  course,
  advance,
  topic,
  dictation,
  extraIndex,
  showAll,
  assisted,
  run,
}: {
  run?: Round;
  assisted: RefObject<Set<string>>;
  language: LanguageCode;
  course: Course;
  advance: (extra: boolean) => void;
  topic?: Selection;
  dictation: boolean;
  extraIndex: number;
  showAll: () => void;
}) {
  const [params] = useSearchParams();
  const [session] = useState(() => queue(language, course, Date.now(), topic, extraIndex));
  const task = run?.task ?? session.next;
  const clean = useRef(true);
  function support() {
    clean.current = false;
    help();
  }
  useEffect(() => {
    if (run?.paused) window.speechSynthesis?.cancel();
  }, [run?.paused]);
  const [phase, setPhase] = useState<'study' | 'recall' | 'done'>(dictation || session.due ? 'recall' : 'study');
  const helped = () => dictation || !session.due || assisted.current.has(task.id);
  function help() {
    assisted.current.add(task.id);
  }
  function restartPhrase() {
    window.speechSynthesis?.cancel();
    clean.current = true;
    setAnswer('');
    setHint(false);
    setPlayed(false);
    setFeedback('');
    setPhase(dictation ? 'recall' : 'study');
  }
  const [hint, setHint] = useState(false);
  const [played, setPlayed] = useState(false);
  const [answer, setAnswer] = useState('');
  const [feedback, setFeedback] = useState('');
  const [audioError, setAudioError] = useState(false);
  const definition = LANGUAGES[language];
  const next = queue(language, course, Date.now(), topic, extraIndex);
  const early = (course.reviews[task.id]?.due ?? 0) > Date.now();
  useEffect(() => () => window.speechSynthesis?.cancel(), [phase]);
  useEffect(() => {
    if (!run || run.paused || phase !== 'recall') return;
    const id = window.setTimeout(() => {
      if (!document.hidden) listen(1);
    }, 100);
    return () => window.clearTimeout(id);
  }, [run?.paused, phase]);
  function listen(rate: number) {
    try {
      speechSynthesis.cancel();
      const voice = new SpeechSynthesisUtterance(task.phrase);
      voice.lang = run?.voice?.lang ?? definition.speechLocale;
      if (run?.voice) voice.voice = run.voice;
      voice.rate = rate;
      voice.onstart = () => {
        beginPractice();
        help();
        if (rate < 1) clean.current = false;
        setPlayed(true);
        setFeedback('');
      };
      voice.onerror = (e) => {
        if (!['canceled', 'interrupted'].includes(e.error)) setAudioError(true);
      };
      speechSynthesis.speak(voice);
    } catch {
      setAudioError(true);
    }
  }
  return (
    <section className="grid gap-5 rounded-2xl border bg-card p-5 sm:p-7">
      <div className="flex items-center justify-between text-sm text-muted-foreground">
        {run ? (
          <span>{course.level} · Ditado</span>
        ) : (
          <Link to="/settings/profile" className="underline">
            {course.level} · Alterar nível
          </Link>
        )}
        {phase === 'done' ? '3 · Usar' : phase === 'study' ? '1 · Repetir' : '2 · Recordar'}
      </div>
      <div>
        <p className="mb-1 break-words text-xs font-medium text-brand">
          {task.label ?? topics[task.topic as Topic]} · {next.seen}/{next.total} {topic ? 'no tema' : 'no nível'}
        </p>
        <h2 className="font-serif text-2xl">
          {dictation && phase === 'recall' ? 'Ouve e escreve o que ouves' : task.cue}
        </h2>
      </div>
      {phase !== 'recall' && (
        <p className="rounded-xl bg-brand-subtle p-4 text-xl" lang={definition.bcp47}>
          {task.phrase}
        </p>
      )}
      {(dictation || phase !== 'recall') &&
        ('speechSynthesis' in window && !audioError ? (
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => listen(1)}>
              <Volume2 aria-hidden />
              Ouvir
            </Button>
            <Button variant="ghost" onClick={() => listen(0.7)}>
              Mais devagar
            </Button>
          </div>
        ) : (
          <p role="status">
            Áudio indisponível.{' '}
            {phase === 'recall' ? 'Escolhe “Ver exemplo” para continuar a ler.' : 'Lê em voz alta.'}
          </p>
        ))}
      {dictation && phase === 'recall' && (
        <p className="text-xs text-muted-foreground">
          O ditado é prática com apoio. Não conta como recordação autónoma.
        </p>
      )}
      {phase === 'study' && (
        <>
          <p>Repete em voz alta. A seguir, tenta escrever a frase sem olhar.</p>
          <Button
            variant="brand"
            onClick={() => {
              setAnswer('');
              setHint(false);
              setPlayed(true);
              beginPractice();
              setPhase('recall');
            }}
          >
            Esconder frase
          </Button>
        </>
      )}
      {phase === 'recall' && (
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (dictation && !played) {
              setFeedback('Ouve primeiro a frase ou escolhe “Ver exemplo”.');
              return;
            }
            if (!matches(answer, task.phrase)) {
              support();
              setFeedback(
                dictation
                  ? dictationHint(answer, task.phrase)
                  : 'Pode haver outras traduções. Tenta recordar a frase do exemplo ou volta a vê-la.',
              );
              return;
            }
            const result = run?.score(clean.current);
            const saved = updateCourse(language, (old) => {
              if (!old || practiceCourse(old, params.get('skill'))?.level !== course.level) throw new Error('Course changed');
              const updated = record(old, task.id, !helped(), Date.now());
              return result && run ? countTurn(updated, result, run.started) : updated;
            });
            setFeedback(
              saved
                ? early
                  ? 'Treino extra. Mantivemos a data da revisão.'
                  : helped()
                    ? 'Frase praticada.'
                    : 'Recordaste a frase à primeira!'
                : 'Frase correta. Não foi possível guardar a revisão.',
            );
            if (run && result) run.complete(result);
            setPhase('done');
          }}
        >
          <label className="grid gap-2">
            {dictation ? 'Transcreve o áudio' : 'Escreve a frase em ' + definition.name}
            <input
              autoFocus={!!run}
              className={FIELD_CLASS}
              autoComplete="off"
              spellCheck={false}
              value={answer}
              onChange={(e) => { beginPractice(); setAnswer(e.target.value); }}
            />
          </label>
          <p role="status" className="text-sm">
            {feedback}
          </p>
          {hint && (
            <p className="rounded-xl bg-brand-subtle p-3 text-sm break-words" role="status">
              Pista ·{' '}
              {task.phrase
                .split(' ')
                .map((word) => word[0] + '·'.repeat(Math.max(0, word.length - 1)))
                .join(' ')}
            </p>
          )}
          <Button variant="brand" type="submit" disabled={!answer.trim()}>
            Verificar
          </Button>
          {!hint && (
            <Button
              variant="secondary"
              type="button"
              onClick={() => {
                setHint(true);
                support();
              }}
            >
              Mostrar iniciais
            </Button>
          )}
          <Button
            variant="ghost"
            type="button"
            onClick={() => {
              setFeedback('');
              support();
              setPhase('study');
            }}
          >
            Ver exemplo
          </Button>
          {!run && (
            <Button variant="ghost" type="button" onClick={restartPhrase}>
              Recomeçar frase
            </Button>
          )}
        </form>
      )}
      {phase === 'done' && (
        <>
          <p role="status" className="text-sm">
            {feedback}{' '}
            {course.reviews[task.id] &&
              'Próxima revisão desta frase: ' + new Date(course.reviews[task.id]!.due).toLocaleString('pt-PT')}
          </p>
          {run ? (
            <>
              <p className="font-medium">Repete em voz alta, imitando o ritmo. Depois tenta sem ler.</p>
              <Button onClick={() => advance(false)}>{run.last ? 'Ver resumo' : 'Próxima frase'}</Button>
            </>
          ) : (
            <>
              <p className="font-medium">{task.transfer}</p>
              <Link
                className={buttonVariants({ variant: 'brand' })}
                to="/speaking/conversation"
                state={{ practicePhrase: task.phrase }}
              >
                Praticar com o Milo
              </Link>
              {next.ready || !next.due ? (
                <Button variant="secondary" onClick={() => advance(false)}>
                  Próxima frase
                </Button>
              ) : (
                <>
                  <p>
                    Em dia! {next.seen} de {next.total} frases praticadas {topic ? 'neste tema' : 'neste nível'}.
                  </p>
                  {topic && (
                    <Button variant="secondary" onClick={showAll}>
                      Continuar com todos os temas
                    </Button>
                  )}
                  <Button variant="ghost" onClick={() => advance(true)}>
                    Treino extra
                  </Button>
                </>
              )}
              <Button variant="ghost" onClick={restartPhrase}>
                Recomeçar frase
              </Button>
              <Link className="text-center text-sm underline" to="/">
                Voltar ao início
              </Link>
            </>
          )}
        </>
      )}
    </section>
  );
}
