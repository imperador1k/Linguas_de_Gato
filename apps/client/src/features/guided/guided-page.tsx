import { LANGUAGES, type Course, type LanguageCode } from '@ldg/shared';
import { Volume2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { PageHeader } from '@/components/layout/page-header';
import { Button, buttonVariants } from '@/components/ui/button';
import { FIELD_CLASS } from '@/components/ui/choice-group';
import { matches, queue, record, updateCourse, useStudy } from './study';
import { StudySettings } from './study-settings';

export function GuidedPage() {
  const { language, course } = useStudy();
  const [round, setRound] = useState(0);
  return (
    <div className="mx-auto max-w-xl">
      <PageHeader eyebrow={LANGUAGES[language].name} title="Guided practice" back={{ to: '/', label: 'Today' }} />
      <div lang="pt-PT">
        {course ? (
          <Lesson
            key={language + course.level + round}
            course={course}
            language={language}
            advance={() => setRound(round + 1)}
          />
        ) : (
          <StudySettings start />
        )}
      </div>
    </div>
  );
}

function Lesson({ language, course, advance }: { language: LanguageCode; course: Course; advance: () => void }) {
  const [session] = useState(() => queue(language, course, Date.now()));
  const { next: task } = session;
  const [phase, setPhase] = useState<'study' | 'recall' | 'done'>(session.due ? 'recall' : 'study');
  const [helped, setHelped] = useState(!session.due);
  const [answer, setAnswer] = useState('');
  const [feedback, setFeedback] = useState('');
  const [audioError, setAudioError] = useState(false);
  const definition = LANGUAGES[language];
  const next = queue(language, course, Date.now());
  const early = session.due && !session.ready;
  useEffect(() => () => window.speechSynthesis?.cancel(), [phase]);
  function listen(rate: number) {
    try {
      speechSynthesis.cancel();
      const voice = new SpeechSynthesisUtterance(task.phrase);
      voice.lang = definition.speechLocale;
      voice.rate = rate;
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
      <h2 className="font-serif text-2xl">{task.cue}</h2>
      {phase !== 'recall' && (
        <>
          <p className="rounded-xl bg-brand-subtle p-4 text-xl" lang={definition.bcp47}>
            {task.phrase}
          </p>
          {'speechSynthesis' in window && !audioError ? (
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
            <p>Áudio indisponível neste navegador. Lê em voz alta.</p>
          )}
        </>
      )}
      {phase === 'study' && (
        <>
          <p>Repete em voz alta. A seguir, tenta escrever a frase sem olhar.</p>
          <Button
            variant="brand"
            onClick={() => {
              setAnswer('');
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
            if (!matches(answer, task.phrase)) {
              setHelped(true);
              setFeedback('Pode haver outras traduções. Tenta recordar a frase do exemplo ou volta a vê-la.');
              return;
            }
            const saved = updateCourse(language, (old) => {
              if (!old || old.level !== course.level) throw new Error('Course changed');
              return record(old, task.id, !helped, Date.now());
            });
            setFeedback(
              saved
                ? early
                  ? 'Treino extra. Mantivemos a data da revisão.'
                  : helped
                    ? 'Frase praticada.'
                    : 'Recordaste a frase à primeira!'
                : 'Frase correta. Não foi possível guardar a revisão.',
            );
            setPhase('done');
          }}
        >
          <label className="grid gap-2">
            Escreve a frase em {definition.name}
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
          <Button variant="brand" type="submit" disabled={!answer.trim()}>
            Verificar
          </Button>
          <Button
            variant="ghost"
            type="button"
            onClick={() => {
              setFeedback('');
              setHelped(true);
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
            <Button variant="secondary" onClick={advance}>
              Próxima frase
            </Button>
          ) : (
            <p>
              Em dia! {next.seen} de {next.total} frases praticadas neste nível.
            </p>
          )}
          <Link className="text-center text-sm underline" to="/">
            Voltar ao início
          </Link>
        </>
      )}
    </section>
  );
}
