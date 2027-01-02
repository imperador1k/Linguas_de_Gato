import { DictationGenerator } from './dictation-generator';
import { topics, type Selection, type Topic } from './topics';
import { LANGUAGES, type Course, type LanguageCode } from '@ldg/shared';
import { Volume2 } from 'lucide-react';
import { useEffect, useState, useRef, type RefObject } from 'react';
import { Link, useSearchParams } from 'react-router';
import { PageHeader } from '@/components/layout/page-header';
import { Button, buttonVariants } from '@/components/ui/button';
import { FIELD_CLASS, SELECT_CLASS } from '@/components/ui/choice-group';
import { dictationHint, batchKey, matches, queue, record, updateCourse, useStudy } from './study';
import { StudySettings } from './study-settings';

export function GuidedPage() {
  const { language, course } = useStudy();
  const assisted = useRef(new Set<string>());
  const [round, setRound] = useState(0);
  const [params, setParams] = useSearchParams();
  const rawTopic = params.get('topic');
  const batches = course?.batches?.filter((b) => b.level === course.level) ?? [];
  const topic =
    rawTopic && (Object.hasOwn(topics, rawTopic) || batches.some((b) => batchKey(b) === rawTopic))
      ? (rawTopic as Selection)
      : undefined;
  const dictation = params.get('mode') === 'dictation';
  function setDictation(active: boolean) {
    const search = new URLSearchParams(params);
    if (active) search.set('mode', 'dictation');
    else search.delete('mode');
    setParams(search, { replace: true });
  }
  const [extraIndex, setExtraIndex] = useState(0);
  const all = course && queue(language, course, Date.now());
  function selectTopic(value?: Selection, listen = false) {
    const search = new URLSearchParams(params);
    if (listen) search.set('mode', 'dictation');
    if (value) search.set('topic', value);
    else search.delete('topic');
    setParams(search, { replace: true });
    setExtraIndex(0);
  }
  return (
    <div className="mx-auto max-w-xl">
      <PageHeader eyebrow={LANGUAGES[language].name} title="Guided practice" back={{ to: '/', label: 'Today' }} />
      <div lang="pt-PT">
        {course ? (
          <div className="grid gap-4">
            <label className="grid gap-2 text-sm font-medium">
              Tema
              <select
                className={SELECT_CLASS}
                value={topic ?? ''}
                onChange={(e) => selectTopic((e.target.value || undefined) as Selection | undefined)}
              >
                <option value="">
                  Todos · {all?.seen}/{all?.total}
                </option>
                {(Object.keys(topics) as Topic[]).map((id) => {
                  const summary = queue(language, course, Date.now(), id);
                  return (
                    <option key={id} value={id}>
                      {topics[id]} · {summary.seen}/{summary.total}
                      {summary.ready ? ' · ' + summary.ready + ' para rever' : ''}
                    </option>
                  );
                })}
                {batches.length > 0 && (
                  <optgroup label="Os meus ditados">
                    {batches.map((batch, i) => {
                      const id = batchKey(batch);
                      const summary = queue(language, course, Date.now(), id);
                      return (
                        <option key={id} value={id}>
                          IA {batches.length - i} · {batch.situation} · {summary.seen}/{summary.total}
                          {summary.ready ? ' · ' + summary.ready + ' para rever' : ''}
                        </option>
                      );
                    })}
                  </optgroup>
                )}
              </select>
            </label>
            <div className="grid grid-cols-2 gap-2" role="group" aria-label="Modo">
              <Button
                variant={dictation ? 'ghost' : 'secondary'}
                aria-pressed={!dictation}
                onClick={() => setDictation(false)}
              >
                Ler e recordar
              </Button>
              <Button
                variant={dictation ? 'secondary' : 'ghost'}
                aria-pressed={dictation}
                onClick={() => setDictation(true)}
              >
                Ditado
              </Button>
            </div>
            <DictationGenerator
              key={language + course.level}
              language={language}
              course={course}
              topic={topic}
              selectTopic={selectTopic}
            />
            {topic && all && all.ready > queue(language, course, Date.now(), topic).ready && (
              <button className="text-sm underline" onClick={() => selectTopic()}>
                Há revisões noutros temas · Ver todos
              </button>
            )}
            <Lesson
              key={[
                language,
                course.level,
                topic,
                dictation,
                round,
                course.batches?.map((b) => b.id).join(','),
              ].join('-')}
              assisted={assisted}
              topic={topic}
              dictation={dictation}
              extraIndex={extraIndex}
              showAll={() => selectTopic()}
              course={course}
              language={language}
              advance={(extra) => {
                setRound(round + 1);
                setExtraIndex(extra ? extraIndex + 1 : 0);
              }}
            />
          </div>
        ) : (
          <StudySettings start />
        )}
      </div>
    </div>
  );
}

function Lesson({
  language,
  course,
  advance,
  topic,
  dictation,
  extraIndex,
  showAll,
  assisted,
}: {
  assisted: RefObject<Set<string>>;
  language: LanguageCode;
  course: Course;
  advance: (extra: boolean) => void;
  topic?: Selection;
  dictation: boolean;
  extraIndex: number;
  showAll: () => void;
}) {
  const [session] = useState(() => queue(language, course, Date.now(), topic, extraIndex));
  const { next: task } = session;
  const [phase, setPhase] = useState<'study' | 'recall' | 'done'>(dictation || session.due ? 'recall' : 'study');
  const helped = () => dictation || !session.due || assisted.current.has(task.id);
  function help() {
    assisted.current.add(task.id);
  }
  const [hint, setHint] = useState(false);
  const [played, setPlayed] = useState(false);
  const [answer, setAnswer] = useState('');
  const [feedback, setFeedback] = useState('');
  const [audioError, setAudioError] = useState(false);
  const definition = LANGUAGES[language];
  const next = queue(language, course, Date.now(), topic, extraIndex);
  const early = session.due && !session.ready;
  useEffect(() => () => window.speechSynthesis?.cancel(), [phase]);
  function listen(rate: number) {
    try {
      speechSynthesis.cancel();
      const voice = new SpeechSynthesisUtterance(task.phrase);
      voice.lang = definition.speechLocale;
      voice.rate = rate;
      voice.onstart = () => {
        help();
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
        <Link to="/settings/profile" className="underline">
          {course.level} · Alterar nível
        </Link>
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
              help();
              setFeedback(
                dictation
                  ? dictationHint(answer, task.phrase)
                  : 'Pode haver outras traduções. Tenta recordar a frase do exemplo ou volta a vê-la.',
              );
              return;
            }
            const saved = updateCourse(language, (old) => {
              if (!old || old.level !== course.level) throw new Error('Course changed');
              return record(old, task.id, !helped(), Date.now());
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
            setPhase('done');
          }}
        >
          <label className="grid gap-2">
            {dictation ? 'Transcreve o áudio' : 'Escreve a frase em ' + definition.name}
            <input
              className={FIELD_CLASS}
              autoComplete="off"
              spellCheck={false}
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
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
                help();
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
              help();
              setPhase('study');
            }}
          >
            Ver exemplo
          </Button>
        </form>
      )}
      {phase === 'done' && (
        <>
          <p role="status" className="text-sm">
            {feedback}{' '}
            {course.reviews[task.id] &&
              'Próxima revisão desta frase: ' + new Date(course.reviews[task.id]!.due).toLocaleString('pt-PT')}
          </p>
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
          <Link className="text-center text-sm underline" to="/">
            Voltar ao início
          </Link>
        </>
      )}
    </section>
  );
}
