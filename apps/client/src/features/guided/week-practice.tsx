import { weekPath } from './path';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { Volume2, Check, Lightbulb } from 'lucide-react';
import { LANGUAGES, type Course, type LanguageCode } from '@ldg/shared';
import { Button, buttonVariants } from '@/components/ui/button';
import { ChatCat } from '../speaking/chat-cat';
import { beginPractice, leavePractice } from '../daily/activity';
import { matches, recordTurn, scenesFor, type Turn } from './first-week';
import { updateCourse } from './study';

type Props = { course: Course; language: LanguageCode };
export function WeekLink({ course, language }: Props) {
  const count = course.firstWeek?.results.length ?? 0;
  const scene = scenesFor(language)?.[Math.floor(count / 3)];
  return (
    <Link to={weekPath} className="rounded-xl border border-brand/30 bg-brand-subtle p-4 text-sm">
      <span className="block font-semibold">
        Primeira semana · {scene ? 'Dia ' + (1 + Math.floor(count / 3)) + ' de 7' : '7 dias concluídos'}
      </span>
      <span className="underline underline-offset-4">{scene ? scene.title + ' →' : 'Rever diálogos'}</span>
    </Link>
  );
}
export function WeekPractice({ course, language }: Props) {
  const [summary, setSummary] = useState(false);
  const [retry, setRetry] = useState<number>();
  const [failed, setFailed] = useState(false);
  const scenes = scenesFor(language)!;
  const results = course.firstWeek?.results ?? [];
  const count = results.length;
  const index = retry ?? count;
  const day = Math.floor(index / 3);
  const scene = scenes[day];
  const turn = scene?.turns[index % 3];
  function save(help: boolean, complete: boolean) {
    if (retry !== undefined) {
      if (complete) setRetry(undefined);
      return;
    }
    const ok = updateCourse(language, (old) => {
      if (!old || (old.firstWeek?.results.length ?? 0) !== index) throw new Error('Changed course');
      return {
        ...old,
        firstWeek: complete ? recordTurn(old.firstWeek, index, help) : { results, assisted: true },
      };
    });
    setFailed(!ok);
    if (ok && complete && (index + 1) % 3 === 0) {
      setSummary(true);
      leavePractice();
    }
  }
  const finished = count === 21;
  const [all, setAll] = useState(false);
  return (
    <section className="grid gap-4 rounded-2xl border bg-card p-5">
      {failed && <p role="alert">Não foi possível guardar. Confirma o armazenamento e tenta de novo.</p>}
      {scene && turn && (!summary || retry !== undefined) ? (
        <>
          <div>
            <p className="text-sm text-muted-foreground">
              {retry !== undefined ? 'Revisão' : 'Dia ' + (day + 1) + ' de 7'} · Fala {(index % 3) + 1} de 3
            </p>
            <h2 className="font-serif text-2xl">{scene.title}</h2>
          </div>
          {retry !== undefined && (
            <Button variant="ghost" onClick={() => setRetry(undefined)}>
              Voltar ao resumo
            </Button>
          )}
          <Exchange
            key={index}
            turn={turn}
            speaker={scene.name}
            language={language}
            index={index}
            review={retry !== undefined}
            save={save}
          />
        </>
      ) : (
        <>
          <h2 role="status" className="font-serif text-2xl">
            {finished ? 'Primeira semana concluída' : 'Dia ' + count / 3 + ' concluído'}
          </h2>
          <p>
            {finished
              ? 'Agora, em voz alta, cumprimenta o Milo, diz o teu nome e de onde és. Tenta sem olhar.'
              : 'Experimenta dizer as três respostas em voz alta, sem ler. Podes voltar amanhã para continuar.'}
          </p>
          {finished && (
            <p className="text-sm">
              Últimos três dias · {results.slice(12).filter((r) => r === 'solo').length} de 9 respostas
              escritas à primeira sem pistas.
            </p>
          )}
          {finished && (
            <Button variant="secondary" onClick={() => setAll(!all)}>
              {all ? 'Ver apenas o último dia' : 'Ver os sete dias'}
            </Button>
          )}
          {results.map((result, i) => {
            if (!all && i < count - 3) return null;
            const item = scenes[Math.floor(i / 3)]!.turns[i % 3]!;
            return (
              <div
                key={i}
                className="flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-sm"
              >
                <div>
                  <p>{item.cue}</p>
                  <p className="text-muted-foreground">
                    Dia {Math.floor(i / 3) + 1} ·{' '}
                    {
                      { guided: 'Com modelo', help: 'Com ajuda ou nova tentativa', solo: 'Sem pistas' }[
                        result
                      ]
                    }
                  </p>
                </div>
                <Button size="sm" variant="secondary" onClick={() => setRetry(i)}>
                  Repetir fala {(i % 3) + 1}
                </Button>
              </div>
            );
          })}
          {finished ? (
            <Link className={buttonVariants()} to="/speaking/conversation">
              Conversar com o Milo
            </Link>
          ) : (
            <Button onClick={() => setSummary(false)}>Avançar para o dia {day + 1}</Button>
          )}
        </>
      )}
      <Link className="text-sm underline" to="/practice">
        Voltar à prática livre
      </Link>
    </section>
  );
}

function Exchange({
  turn,
  speaker,
  language,
  index,
  review,
  save,
}: {
  turn: Turn;
  speaker: string;
  language: LanguageCode;
  index: number;
  review: boolean;
  save: (help: boolean, complete: boolean) => void;
}) {
  const [text, setText] = useState('');
  const [hint, setHint] = useState(false);
  const [miss, setMiss] = useState(false);
  const [audioError, setAudioError] = useState(false);
  const [talking, setTalking] = useState(false);
  const example = turn.answers[0]!;
  const model = hint || (!review && (index < 6 || index === 10));
  useEffect(() => () => window.speechSynthesis?.cancel(), []);
  function listen(line: string) {
    beginPractice();
    try {
      speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(line);
      utterance.lang = LANGUAGES[language].speechLocale;
      utterance.rate = 0.85;
      utterance.onstart = () => {
        setTalking(true);
        setAudioError(false);
      };
      utterance.onend = () => setTalking(false);
      utterance.onerror = (e) => {
        setTalking(false);
        if (!['interrupted', 'canceled'].includes(e.error)) setAudioError(true);
      };
      speechSynthesis.speak(utterance);
    } catch {
      setAudioError(true);
    }
  }
  return (
    <>
      <div className="flex items-center gap-3">
        <ChatCat className="size-16 shrink-0" talking={talking} />
        <div className="rounded-xl bg-brand-subtle p-3">
          <p className="text-xs font-semibold">{speaker}</p>
          <p lang={language} className="text-lg">
            {turn.line}
          </p>
          <p className="text-sm text-muted-foreground">{turn.meaning}</p>
        </div>
      </div>
      <Button variant="secondary" onClick={() => listen(turn.line)}>
        <Volume2 aria-hidden /> Ouvir {speaker}
      </Button>
      {audioError && <p role="status">Áudio indisponível. Lê o diálogo em voz alta.</p>}
      <form
        className="grid min-w-0 gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          beginPractice();
          if (matches(turn, text)) save(hint || miss, true);
          else {
            setMiss(true);
            save(true, false);
          }
        }}
      >
        <label htmlFor="week-answer" className="font-semibold">
          {turn.cue}
        </label>
        {model ? (
          <div className="flex flex-wrap items-center justify-between gap-1 rounded-xl border p-3">
            <div>
              <p lang={language}>{example}</p>
              <p className="text-sm text-muted-foreground">{turn.translation}</p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => listen(example)}>
              <Volume2 aria-hidden />
              Ouvir resposta
            </Button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-1">
            {!review && index < 12 && <span lang={language}>{example.split(' ')[0]} …</span>}
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                beginPractice();
                setHint(true);
                save(true, false);
              }}
            >
              <Lightbulb aria-hidden />
              Ver exemplo
            </Button>
          </div>
        )}
        <p className="text-sm text-muted-foreground">
          Diz em voz alta e escreve em inglês. Só a escrita é verificada.
        </p>
        <input
          id="week-answer"
          className="min-w-0 w-full rounded-lg border border-border-strong bg-background p-3"
          autoComplete="off"
          spellCheck={false}
          value={text}
          onChange={(e) => {
            beginPractice();
            setText(e.target.value);
          }}
        />
        {miss && (
          <p role="status" className="text-sm">
            {model
              ? 'Compara a tua resposta com o exemplo e tenta novamente.'
              : 'Não reconheci esta resposta. Tenta outra forma ou consulta o exemplo.'}
          </p>
        )}
        <Button disabled={!text.trim()} type="submit">
          <Check aria-hidden />
          Verificar e avançar
        </Button>
      </form>
    </>
  );
}
