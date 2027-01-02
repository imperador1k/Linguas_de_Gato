import { GenerationStatus } from '@/components/ui/generation-status';
import { useState } from 'react';
import { Sparkles } from 'lucide-react';
import {
  dictationResponseSchema,
  dictationRequestSchema,
  MAX_GUIDED_BATCHES,
  type Course,
  type LanguageCode,
  type DictationRequest,
  type DictationResponse,
} from '@ldg/shared';
import { Button } from '@/components/ui/button';
import { FIELD_CLASS } from '@/components/ui/choice-group';
import { useApiJob } from '@/lib/use-api-job';
import { topics, type Selection, type Topic } from './topics';
import { batchKey, hasDuplicate, updateCourse, withoutBatch } from './study';

const ideas = [
  'Uma entrevista de emprego',
  'Um voo cancelado',
  'Combinar um jantar',
  'Uma reunião com a equipa',
  'Uma chamada ao médico',
  'Discordar com diplomacia',
];

export function DictationGenerator({
  language,
  course,
  topic,
  selectTopic,
}: {
  language: LanguageCode;
  course: Course;
  topic?: Selection;
  selectTopic: (value?: Selection, listen?: boolean) => void;
}) {
  const [open, setOpen] = useState(false);
  const [situation, setSituation] = useState('');
  const [removing, setRemoving] = useState('');
  const [error, setError] = useState('');
  const job = useApiJob<DictationRequest, DictationResponse>(
    '/api/practice/dictation',
    dictationResponseSchema,
    'Não foi possível gerar o ditado. Tenta novamente.',
  );
  const running = job.state.phase === 'running';
  const batches = course.batches ?? [];
  const full = batches.length >= MAX_GUIDED_BATCHES;
  async function generate() {
    setError('');
    const parsed = dictationRequestSchema.safeParse({ level: course.level, situation });
    if (!parsed.success) {
      setError('Indica uma situação curta sem símbolos < ou >.');
      return;
    }
    const result = await job.start(parsed.data);
    if (!result) return;
    if (!globalThis.crypto?.randomUUID) {
      setError('Abre a aplicação numa ligação segura para guardar ditados.');
      return;
    }
    const batch = { ...parsed.data, ...result, id: crypto.randomUUID() };
    if (hasDuplicate(language, course, batch)) {
      setError('Recebeste uma frase que já tens. Tenta outra situação.');
      return;
    }
    const saved = updateCourse(language, (old) => {
      if (!old || old.level !== course.level || hasDuplicate(language, old, batch))
        throw new Error('Course changed');
      return { ...old, batches: [batch, ...(old.batches ?? [])] };
    });
    if (!saved) {
      setError('Não foi possível guardar. Confirma o nível e o espaço disponível no navegador.');
      return;
    }
    setOpen(false);
    setSituation('');
    setRemoving('');
    selectTopic(batchKey(batch), true);
  }
  return (
    <div className="min-w-0">
      <Button
        variant="secondary"
        className="w-full"
        aria-expanded={open}
        disabled={running}
        onClick={() => {
          setOpen(!open);
          job.reset();
          setError('');
          setRemoving('');
          if (!open && !situation && topic && topic !== 'core' && Object.hasOwn(topics, topic))
            setSituation(topics[topic as Topic]);
        }}
      >
        <Sparkles aria-hidden />
        Novo ditado com IA
      </Button>
      {open && (
        <section className="mt-3 grid gap-3 rounded-xl border bg-card p-4 text-sm">
          <h2 className="font-semibold">3 frases em inglês · {course.level}</h2>
          <form
            className="grid gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (!running && !full) void generate();
            }}
          >
            <label className="grid gap-2">
              Que situação queres praticar?
              <input
                className={FIELD_CLASS}
                disabled={running || full}
                placeholder="Ex. Pedir um aumento"
                maxLength={100}
                value={situation}
                onChange={(e) => setSituation(e.target.value)}
              />
            </label>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={running || full}
                onClick={() => setSituation(ideas[(ideas.indexOf(situation) + 1) % ideas.length]!)}
              >
                Sugerir tema
              </Button>
              {running ? (
                <Button type="button" variant="secondary" onClick={job.cancel}>
                  Cancelar
                </Button>
              ) : (
                <Button type="submit" disabled={!situation.trim() || full}>
                  Gerar ditado
                </Button>
              )}
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Ao gerar, o Groq recebe o nível e a situação. Evita dados pessoais. O ditado fica no navegador e no
              backup. A IA pode errar. A voz é do navegador.
            </p>
          </form>
          {running && <GenerationStatus label="A preparar o ditado…" />}
          {job.state.phase === 'failed' && <p role="alert">{job.state.message}</p>}
          {error && <p role="alert">{error}</p>}
          {full && <p>Remove um conjunto para criar outro.</p>}
          {batches.length > 0 && (
            <details open={full || undefined}>
              <summary className="cursor-pointer font-medium">
                Gerir ditados · {batches.length}/{MAX_GUIDED_BATCHES}
              </summary>
              <ul className="mt-2 max-h-60 divide-y overflow-auto">
                {batches.map((b) => (
                  <li key={b.id} className="grid gap-2 py-2">
                    <span className="break-words">
                      {b.level} · {b.situation}
                    </span>
                    {removing === b.id ? (
                      <>
                        <p>Apagar estas três frases e as respetivas revisões?</p>
                        <div className="flex flex-wrap gap-2">
                          <Button
                            size="sm"
                            variant="destructive"
                            disabled={running}
                            onClick={() => {
                              const saved = updateCourse(language, (old) => {
                                if (!old) throw new Error('Missing course');
                                return withoutBatch(old, b.id);
                              });
                              if (!saved) {
                                setError('Não foi possível remover o ditado.');
                                return;
                              }
                              if (topic === batchKey(b)) selectTopic();
                              setRemoving('');
                            }}
                          >
                            Sim, apagar
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => setRemoving('')}>
                            Cancelar
                          </Button>
                        </div>
                      </>
                    ) : (
                      <div className="flex gap-2">
                        {b.level === course.level && (
                          <Button
                            size="sm"
                            variant="secondary"
                            disabled={running}
                            onClick={() => {
                              selectTopic(batchKey(b), true);
                              setOpen(false);
                            }}
                          >
                            Praticar
                          </Button>
                        )}
                        <Button size="sm" variant="ghost" disabled={running} onClick={() => setRemoving(b.id)}>
                          Remover
                        </Button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </section>
      )}
    </div>
  );
}
