import { WeekLink, WeekPractice } from './week-practice';
import { scenesFor } from './first-week';
import { FreeClock, usePracticeClock } from './practice-clock';
import { practiceCourse } from './path';
import { DictationGenerator } from './dictation-generator';
import { topics, type Selection, type Topic } from './topics';
import { LANGUAGES } from '@ldg/shared';
import { Lesson } from './guided-lesson';
import { DictationSession, SessionStart, type Timing } from './dictation-session';
import { useState, useRef } from 'react';
import { useSearchParams } from 'react-router';
import { PageHeader } from '@/components/layout/page-header';
import { Button } from '@/components/ui/button';
import { SELECT_CLASS } from '@/components/ui/choice-group';
import { batchKey, queue, restartStudy, updateCourse, useStudy } from './study';
import { ConfirmDialog } from '@/components/ui/dialog';
import { StudySettings } from './study-settings';

export function GuidedPage() {
  const { language, course: profile } = useStudy();
  const clock = usePracticeClock();
  const [timing, setTiming] = useState<Timing>();
  const assisted = useRef(new Set<string>());
  const [round, setRound] = useState(0);
  const [confirmRestart, setConfirmRestart] = useState(false);
  const [notice, setNotice] = useState('');
  const [params, setParams] = useSearchParams();
  const skill = params.get('skill');
  const course = practiceCourse(profile, skill);
  const beginner = profile?.level === 'Pre-A1' && !!scenesFor(language);
  const adapted = course !== profile;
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
    setNotice('');
  }
  function restartRound() {
    assisted.current.clear();
    setExtraIndex(0);
    setRound((value) => value + 1);
    setTiming(undefined);
    setNotice('Prática recomeçada.');
  }
  function restartCourse() {
    const saved = updateCourse(language, (old) => {
      if (!old) throw new Error('Missing course');
      return restartStudy(old);
    });
    setConfirmRestart(false);
    if (!saved) {
      setNotice('Não foi possível recomeçar o estudo. Verifica o armazenamento do navegador.');
      return;
    }
    assisted.current.clear();
    setExtraIndex(0);
    setRound((value) => value + 1);
    setTiming(undefined);
    setNotice('Estudo recomeçado. As frases voltam a estar disponíveis como novas.');
  }
  return (
    <div className="mx-auto max-w-xl">
      <PageHeader eyebrow={LANGUAGES[language].name} title="Guided practice" back={{ to: '/', label: 'Today' }} />
      <div lang="pt-PT">
        {adapted && course && <p className="mb-4 rounded-xl border bg-card p-4 text-sm">
          {skill} · {course.level} · O teu nível geral continua em {profile?.level}.
        </p>}
        {profile && scenesFor(language) && params.get('mode') === 'week' ? (
          <div className="grid gap-4">
            <FreeClock clock={clock} />
            <WeekPractice course={profile} language={language} />
          </div>
        ) : course && timing ? (
          <DictationSession
            key={language + course.level}
            language={language}
            course={course}
            topic={topic}
            clock={clock}
            timing={timing}
            assisted={assisted}
            close={() => setTiming(undefined)}
          />
        ) : course ? (
          <div className="grid gap-4">
            {beginner && profile && !topic && !dictation && !skill && <WeekLink course={profile} language={language} />}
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
            <FreeClock clock={clock} />
            {dictation && <SessionStart clock={clock} start={setTiming} />}
            {!adapted && <DictationGenerator
              key={language + course.level}
              language={language}
              course={course}
              topic={topic}
              selectTopic={selectTopic}
            />}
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
            <details className="rounded-xl border bg-card p-4 text-sm">
              <summary className="cursor-pointer font-medium">Opções de estudo</summary>
              <div className="mt-3 grid gap-3">
                <p>
                  Recomeça a ronda atual e limpa as ajudas desta prática. As revisões guardadas mantêm-se.
                </p>
                <Button variant="secondary" size="sm" className="justify-self-start" onClick={restartRound}>
                  Recomeçar prática
                </Button>
                <p className="border-t pt-3">
                  Recomeçar o estudo apaga as datas de revisão de todas as frases e as contagens do ditado
                  contínuo deste curso. O nível, o objetivo e os ditados de IA mantêm-se.
                </p>
                <Button
                  variant="ghost"
                  size="sm"
                  className="justify-self-start"
                  onClick={() => setConfirmRestart(true)}
                >
                  Recomeçar estudo
                </Button>
                <span role="status">{notice}</span>
              </div>
            </details>
          </div>
        ) : (
          <StudySettings start />
        )}
      </div>
      <ConfirmDialog
        open={confirmRestart}
        title="Recomeçar o estudo?"
        description="Todas as datas de revisão e as contagens do ditado contínuo deste curso serão apagadas. O nível, o objetivo e os ditados de IA mantêm-se. Esta ação não pode ser anulada."
        confirmLabel="Recomeçar estudo"
        cancelLabel="Cancelar"
        destructive
        onConfirm={restartCourse}
        onCancel={() => setConfirmRestart(false)}
      />
    </div>
  );
}
