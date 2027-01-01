import { useState, useEffect } from 'react';
import { Link } from 'react-router';
import { LANGUAGES, STUDY_SKILLS, STUDY_LEVELS, type StudyLevel, type LanguageCode } from '@ldg/shared';
import { PageHeader } from '@/components/layout/page-header';
import { Button, buttonVariants } from '@/components/ui/button';
import { FIELD_CLASS, SELECT_CLASS } from '@/components/ui/choice-group';
import { updateCourse, useStudy } from '../guided/study';
import { attempts, blank, probe, results, type Attempt, type Levels } from './check';
import { tested, type Item } from './english';

const descriptors: Record<StudyLevel, string> = {
  'Pre-A1': 'Só palavras isoladas ou ainda não consigo responder.',
  A1: 'Frases muito simples sobre mim, com pausas ou apoio.',
  A2: 'Frases curtas sobre rotinas, ligadas com “and” ou “but”.',
  B1: 'Relato uma experiência e explico uma escolha de forma compreensível.',
  B2: 'Organizo argumentos, comparo alternativas e dou exemplos com autonomia.',
  C1: 'Defendo ideias complexas com fluidez, precisão e registo adequado.',
  C2: 'Reformulo com naturalidade, distinguindo nuances e implicações subtis.',
};
function SelfCheck({ skill, rate }: { skill: 'Speaking' | 'Writing'; rate: (l: StudyLevel) => void }) {
  const [level, setLevel] = useState<StudyLevel>();
  return (
    <>
      <p>
        {skill === 'Writing'
          ? 'Escreve uma mensagem em inglês a um amigo. O rascunho desaparece ao sair deste passo.'
          : 'Responde em inglês em voz alta durante cerca de um minuto. O microfone não é usado.'}
      </p>
      <p className="rounded-xl bg-brand-subtle p-4">
        {skill === 'Writing'
          ? 'Convida o teu amigo a passar um dia contigo. Propõe dois planos, justifica a tua preferência e responde a uma possível objeção.'
          : 'Apresenta-te e descreve a tua rotina. Se conseguires, explica o que mudarias se tivesses mais tempo e que desvantagens isso poderia trazer.'}
      </p>
      {skill === 'Writing' && (
        <textarea className={FIELD_CLASS + ' min-h-32'} aria-label="Rascunho" lang="en" spellCheck={false} />
      )}
      <label className="grid gap-2">
        Autoavaliação · O que conseguiste fazer sem ajuda?
        <select
          className={SELECT_CLASS}
          value={level ?? ''}
          onChange={(e) => setLevel(e.target.value as StudyLevel)}
        >
          <option value="" disabled>
            Escolher descrição
          </option>
          {STUDY_LEVELS.map((l) => (
            <option key={l} value={l}>
              {l} · {descriptors[l]}
            </option>
          ))}
        </select>
      </label>
      {level && <p>{descriptors[level]}</p>}
      <Button disabled={!level} onClick={() => level && rate(level)}>
        Confirmar
      </Button>
    </>
  );
}

function Question({ item, locale, answer }: { item: Item; locale: string; answer: (n: number) => void }) {
  const [heard, setHeard] = useState(!item.audio);
  const [error, setError] = useState(false);
  const [choice, choose] = useState<number>();
  useEffect(
    () => () => {
      if (item.audio) window.speechSynthesis?.cancel();
    },
    [item],
  );
  function listen() {
    try {
      const u = new SpeechSynthesisUtterance(item.audio);
      u.lang = locale;
      u.onstart = () => {
        setHeard(true);
        setError(false);
      };
      u.onerror = (e) => {
        if (!['interrupted', 'canceled'].includes(e.error)) setError(true);
      };
      speechSynthesis.cancel();
      speechSynthesis.speak(u);
    } catch {
      setError(true);
    }
  }
  return (
    <>
      {item.audio && (
        <Button variant="secondary" onClick={listen}>
          Ouvir áudio
        </Button>
      )}
      {error && <p role="alert">Áudio indisponível. Podes saltar esta competência.</p>}
      <fieldset className="grid gap-2" disabled={!heard}>
        <legend className="mb-4 font-serif text-xl" lang="en">
          {item.prompt}
        </legend>
        {[...item.options, 'Não sei'].map((option, i) => {
          const value = i === 3 ? -1 : i;
          return (
            <label
              key={i}
              className={
                'flex cursor-pointer items-center gap-3 rounded-xl border p-3 ' +
                (choice === value ? 'border-brand bg-brand-subtle' : '')
              }
            >
              <input type="radio" name="answer" checked={choice === value} onChange={() => choose(value)} />
              <span lang={i === 3 ? 'pt-PT' : 'en'}>{option}</span>
            </label>
          );
        })}
      </fieldset>
      <Button disabled={choice === undefined} onClick={() => choice !== undefined && answer(choice)}>
        Confirmar
      </Button>
    </>
  );
}

function AnswerReview({ draft, language }: { draft: Attempt; language: LanguageCode }) {
  return (
    <div className="grid gap-3">
      {tested.map((skill) => {
        const answers = draft.answers[skill];
        if (!answers || draft.skipped.includes(skill)) return null;
        const { correct } = probe(language, skill, answers);
        return (
          <details key={skill} className="rounded-xl border p-3 text-sm">
            <summary className="cursor-pointer font-semibold">
              Rever {skill} · {correct}/{answers.length}
            </summary>
            <ol className="divide-y">
              {answers.map((answer, i) => {
                const { item } = probe(language, skill, answers.slice(0, i));
                if (!item) return null;
                return (
                  <li key={i} className="grid gap-1 py-3">
                    {item.audio && (
                      <blockquote className="italic" lang="en">
                        “{item.audio}”
                      </blockquote>
                    )}
                    <strong lang="en">{item.prompt}</strong>
                    <p>
                      {answer === item.answer ? 'Acertaste' : 'A tua resposta'} ·{' '}
                      {item.options[answer] ?? 'Não sei'}
                    </p>
                    {answer !== item.answer && (
                      <p className="font-medium">Resposta correta · {item.options[item.answer]}</p>
                    )}
                  </li>
                );
              })}
            </ol>
          </details>
        );
      })}
    </div>
  );
}

function Report({ levels }: { levels: Levels }) {
  return (
    <ul className="divide-y">
      {STUDY_SKILLS.map((skill) => (
        <li key={skill} className="flex items-center justify-between gap-3 py-2">
          <span>
            {skill}
            <small className="block text-muted-foreground">
              {skill === 'Speaking' || skill === 'Writing' ? 'Autoavaliação' : 'Perguntas adaptativas'}
            </small>
          </span>
          <strong>{levels[skill] ?? 'Por avaliar'}</strong>
        </li>
      ))}
    </ul>
  );
}

function load(key: string): Attempt | null {
  try {
    return attempts.parse(JSON.parse(localStorage.getItem(key) ?? 'null'));
  } catch {
    return null;
  }
}

export function PlacementPage() {
  const { course, language } = useStudy();
  const key = 'ldg.check.v1.' + language;
  const [draft, setDraft] = useState(() => load(key));
  const [temporary, setTemporary] = useState(false);
  const [saved, setSaved] = useState(false);
  const [manual, setManual] = useState<StudyLevel>();
  const [message, setMessage] = useState('');
  function change(value: Attempt | null) {
    setDraft(value);
    setMessage('');
    setSaved(false);
    setManual(undefined);
    try {
      if (value) localStorage.setItem(key, JSON.stringify(value));
      else localStorage.removeItem(key);
      setTemporary(false);
    } catch {
      setTemporary(true);
    }
  }
  const { levels, next, suggested } = results(language, draft ?? blank());
  const selected = manual ?? course?.level ?? suggested;
  const count = next ? STUDY_SKILLS.indexOf(next) : 6;
  function apply() {
    if (!selected) return;
    const ok = updateCourse(language, (old) => {
      const goal = old?.goal ?? 'C1';
      return {
        ...old,
        level: selected,
        goal:
          selected !== 'Pre-A1' && STUDY_LEVELS.indexOf(selected) > STUDY_LEVELS.indexOf(goal) ? selected : goal,
        reviews: old?.reviews ?? {},
        assessment: { at: Date.now(), levels, enabled: true },
      };
    });
    if (ok) {
      change(null);
      setSaved(true);
    } else setMessage('Não foi possível guardar. Verifica o armazenamento do navegador.');
  }
  return (
    <div className="mx-auto max-w-xl">
      <PageHeader
        eyebrow={LANGUAGES[language].name}
        title="Discover my level"
        back={{ to: '/', label: 'Today' }}
      />
      <section lang="pt-PT" className="grid min-w-0 gap-4 rounded-2xl border bg-card p-5 sm:p-7">
        {!draft ? (
          <>
            {course?.assessment && (
              <>
                <h2 className="font-serif text-2xl">
                  Perfil de {new Date(course.assessment.at).toLocaleDateString('pt-PT')}
                </h2>
                <Report levels={course.assessment.levels} />
                {saved && <p role="status">Perfil guardado. O próximo plano já considera estes resultados.</p>}
                <Link className={buttonVariants()} to="/">
                  Ver plano de hoje
                </Link>
              </>
            )}
            <p>
              Encontra um ponto de partida entre Pré-A1 e C2. É uma orientação breve, sem validade de certificação.
            </p>
            <p className="text-sm">
              São 4 a 9 perguntas por competência em Grammar, Vocabulary, Reading e Listening, com voz do
              navegador. Writing e Speaking são autoavaliações. Escolhe “Não sei” em vez de adivinhar.
            </p>
            <p className="text-sm">
              Podes sair e retomar neste navegador. Saltar uma competência deixa-a sem avaliação. Só alteras o
              perfil ao confirmar os resultados.
            </p>
            <Button onClick={() => change(blank())}>
              {course?.assessment ? 'Repetir avaliação' : 'Começar avaliação'}
            </Button>
          </>
        ) : next ? (
          <>
            <p className="text-sm text-muted-foreground">Competência {count + 1} de 6</p>
            <h2 aria-live="polite" className="font-serif text-2xl">
              {next}
            </h2>
            {next === 'Speaking' || next === 'Writing' ? (
              <SelfCheck
                key={next}
                skill={next}
                rate={(level) => change({ ...draft, ratings: { ...draft.ratings, [next]: level } })}
              />
            ) : (
              <>
                <p aria-live="polite" className="text-sm">
                  Pergunta {(draft.answers[next]?.length ?? 0) + 1}
                </p>
                <Question
                  key={next + (draft.answers[next]?.length ?? 0)}
                  item={probe(language, next, draft.answers[next] ?? []).item!}
                  locale={LANGUAGES[language].speechLocale}
                  answer={(value) =>
                    change({
                      ...draft,
                      answers: { ...draft.answers, [next]: [...(draft.answers[next] ?? []), value] },
                    })
                  }
                />
              </>
            )}
            <Button variant="ghost" onClick={() => change({ ...draft, skipped: [...draft.skipped, next] })}>
              Saltar competência
            </Button>
            <Link className="text-center text-sm underline" to="/">
              Continuar mais tarde
            </Link>
            <details className="text-sm">
              <summary className="cursor-pointer">Sair da avaliação</summary>
              <Button variant="ghost" onClick={() => change(null)}>
                Descartar sem guardar
              </Button>
            </details>
          </>
        ) : (
          <>
            <h2 className="font-serif text-2xl">O teu ponto de partida</h2>
            <Report levels={levels} />
            <AnswerReview draft={draft} language={language} />
            <p className="text-sm">
              {suggested
                ? 'Sugestão geral · ' + suggested + ' · Mediana inferior das áreas com perguntas.'
                : 'São necessárias três áreas com perguntas para sugerir um nível geral.'}{' '}
              É uma estimativa breve. Fala e escrita dependem de autoavaliação. Revê as respostas antes de guardar.
              Só os níveis ficam no perfil.
            </p>
            {!!Object.keys(levels).length && (
              <>
                <label className="grid gap-2">
                  Nível geral a usar
                  <select
                    className={SELECT_CLASS}
                    value={selected ?? ''}
                    onChange={(e) => setManual(e.target.value as StudyLevel)}
                  >
                    <option value="" disabled>
                      Selecionar nível
                    </option>
                    {STUDY_LEVELS.map((l) => (
                      <option key={l}>{l}</option>
                    ))}
                  </select>
                </label>
                <p className="text-sm">
                  Guardar substitui a avaliação anterior e usa estes níveis nas sugestões do plano e nos geradores
                  compatíveis. Mantém as revisões e sobe o objetivo se o nível escolhido o ultrapassar.
                </p>
                <Button disabled={!selected} onClick={apply}>
                  Guardar e personalizar
                </Button>
              </>
            )}
            <Button variant="secondary" onClick={() => change(blank())}>
              Recomeçar
            </Button>
            <Button variant="ghost" onClick={() => change(null)}>
              Descartar sem guardar
            </Button>
          </>
        )}
        {temporary && <p role="alert">Não foi possível atualizar o progresso neste navegador.</p>}
        {message && <p role="alert">{message}</p>}
      </section>
    </div>
  );
}
