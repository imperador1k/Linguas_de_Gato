import { DEFAULT_TRANSCRIPTION_MAX_BYTES, DEFAULT_TRANSCRIPTION_MODEL } from '@ldg/shared';
import { Mic, Square } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';
import { isTranscriptionBusy, useTranscriptionJob } from '../listening/transcription/use-transcription-job';
import { LevelMeter } from './recorder/level-meter';
import { useAudioRecorder } from './recorder/use-audio-recorder';

export function RecordReply({ close, insert }: { close: () => void; insert: (text: string) => void }) {
  const { recorder, state } = useAudioRecorder({ maxDurationMs: 60000, minDurationMs: 500, maxBytes: DEFAULT_TRANSCRIPTION_MAX_BYTES });
  const job = useTranscriptionJob();
  const busy = isTranscriptionBusy(job.state);
  const clip = state.status === 'recorded' ? state.recording : null;
  const [url, setUrl] = useState('');
  useEffect(() => {
    if (!clip) return;
    const src = URL.createObjectURL(clip.blob);
    setUrl(src);
    return () => URL.revokeObjectURL(src);
  }, [clip]);
  useEffect(() => {
    const hide = () => {
      if (document.hidden && ['recording', 'requesting'].includes(recorder.getState().status)) recorder.cancel();
    };
    document.addEventListener('visibilitychange', hide);
    return () => document.removeEventListener('visibilitychange', hide);
  }, [recorder]);

  async function transcribe() {
    if (!clip) return;
    const result = await job.start(clip.blob, `reply.${clip.format.extension}`, { model: DEFAULT_TRANSCRIPTION_MODEL, language: 'en' });
    if (!result) return;
    if (result.text.trim()) insert(result.text.trim());
    else job.fail('No speech detected. Listen to the recording and check your microphone.');
  }

  return (
    <section className="grid min-w-0 justify-items-center gap-3 text-center" aria-label="Record a reply">
      <h3 className="text-lg font-semibold">Record a reply</h3>
      <p className="max-w-sm text-sm text-muted-foreground">Record up to one minute and listen back. Only Transcribe sends audio to Groq. You can edit the text before sending it to the conversation.</p>
      {state.status === 'recording' && <LevelMeter className="w-full min-w-0 max-w-sm" active stream={recorder.getStream()} />}
      {clip && <audio aria-label="Your recording" className="w-full max-w-sm" controls src={url || undefined} />}
      {state.status === 'error' && <Notice role="alert">{state.message}</Notice>}
      {job.state.phase === 'failed' && <Notice role="alert">{job.state.message}</Notice>}
      <div className="flex flex-wrap justify-center gap-2">
        {clip ? <>
          <Button variant="brand" disabled={busy} onClick={() => void transcribe()}>{busy ? 'Transcribing…' : 'Transcribe'}</Button>
          <Button variant="secondary" disabled={busy} onClick={() => { job.reset(); recorder.cancel(); }}>Try again</Button>
        </> : state.status === 'recording' ? (
          <Button variant="destructive" onClick={() => recorder.finish()}><Square aria-hidden />Stop · {Math.floor(state.elapsedMs / 1000)}s</Button>
        ) : <Button variant="brand" disabled={state.status === 'requesting' || state.status === 'stopping'} onClick={() => void recorder.start()}>
          <Mic aria-hidden />{state.status === 'requesting' ? 'Allow microphone…' : 'Start recording'}
        </Button>}
        <Button variant="secondary" onClick={close}>Cancel</Button>
      </div>
    </section>
  );
}
