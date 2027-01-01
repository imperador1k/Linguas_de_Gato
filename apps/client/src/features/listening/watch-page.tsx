import { ScenePractice } from './scene-practice';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Bike, BriefcaseBusiness, Bus, Coffee, Film, Globe, GraduationCap, Landmark, Rocket, Umbrella } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { Button, buttonVariants } from '@/components/ui/button';

const picks = [
  { title: 'Peppa Pig', kind: 'Series', band: 'A1–A2', accent: 'British', icon: Umbrella, color: '#105164', task: 'Watch a family outing. Name three things you see, then say where the family goes.' },
  { title: 'Bluey', kind: 'Series', band: 'A1–A2', accent: 'Australian', icon: Bike, color: '#244787', task: 'Choose a short game. Listen for action verbs and explain one rule in your own words.' },
  { title: 'Paddington', kind: 'Film', band: 'A1–A2', accent: 'British', icon: Bus, color: '#893831', task: 'Pick a short greeting. Listen for a polite request and practise asking for help yourself.' },
  { title: 'The Intern', kind: 'Film', band: 'B1–B2', accent: 'American', icon: BriefcaseBusiness, color: '#3e445f', task: 'Listen to a workplace exchange. How does one person offer advice without sounding bossy?' },
  { title: 'Friends', kind: 'Series', band: 'B1–B2', accent: 'American', icon: Coffee, color: '#70344b', task: 'Find two friends making plans. Notice how they accept, hesitate or refuse. Suggest another plan.' },
  { title: 'The Martian', kind: 'Film', band: 'B1–B2', accent: 'Mostly American', icon: Rocket, color: '#843c17', task: 'Choose a video log. Describe the problem, the plan and the likely result using everyday words.' },
  { title: 'The Good Place', kind: 'Series', band: 'C1–C2', accent: 'Mixed', icon: GraduationCap, color: '#195143', task: 'Pick a moral dilemma. Identify a hidden assumption and argue the opposite view.' },
  { title: 'The Crown', kind: 'Series', band: 'C1–C2', accent: 'British', icon: Landmark, color: '#473970', task: 'Find a disagreement. Explain what is implied, then rephrase it in casual English.' },
  { title: 'Arrival', kind: 'Film', band: 'C1–C2', accent: 'Mostly American', icon: Globe, color: '#234858', task: 'Listen for a moment of uncertainty. Explain two possible interpretations and what would change your mind.' },
] as const;

export function WatchPage() {
  const [params, setParams] = useSearchParams();
  const pick = picks.find(item => item.title === params.get('title'));
  const [band, setBand] = useState('All levels');
  const [kind, setKind] = useState('All titles');
  const filtered = picks.filter(p => (band === 'All levels' || p.band === band) && (kind === 'All titles' || p.kind === kind));
  if (pick) return (
    <div className="mx-auto max-w-2xl">
      <PageHeader eyebrow={pick.kind + ' · ' + pick.band} title={pick.title} back={{ to: '/listening/watch', label: 'Film & series club' }}
        description="Watch on your own service. Use these steps alongside the scene." />
      <ScenePractice key={pick.title} title={pick.title} level={pick.band.slice(-2)} task={pick.task} />
      <p className="mt-5 text-sm text-muted-foreground">Have an authorised clip? <Link to="/listening?new=1" className="text-brand underline">Open a file</Link>, add English subtitles and choose Shadowing.</p>
    </div>
  );
  return (
    <>
      <PageHeader eyebrow="Listening" title="Film & series club" back={{ to: '/listening', label: 'Listening' }}
        description="Pick a 30–60 second scene on a service you use. Levels describe the suggested task, not the whole title. Streaming is separate." />
      <section className="mb-6 flex items-start gap-4 rounded-xl border bg-brand-subtle p-5">
        <Film aria-hidden className="shrink-0 text-brand" />
        <div>
          <h2 className="font-medium">Three passes, one scene</h2>
          <p className="mt-1 text-sm leading-relaxed">Watch once for the gist. Replay with English subtitles to catch one phrase. Turn subtitles off and repeat it aloud, matching the rhythm. Then tell a friend what happened.</p>
          <div className="mt-3 flex flex-wrap gap-3">
            <Link to="/speaking/conversation?scene=cinema" className={buttonVariants({ variant: 'brand', size: 'sm' })}>Talk about what you watched</Link>
            <Link to="/listening?new=1" className={buttonVariants({ variant: 'secondary', size: 'sm' })}>Open authorised media</Link>
          </div>
        </div>
      </section>
      <div className="mb-5 flex flex-wrap justify-between gap-3">
        {[{ options: ['All levels', 'A1–A2', 'B1–B2', 'C1–C2'], value: band, change: setBand },
          { options: ['All titles', 'Film', 'Series'], value: kind, change: setKind }].map(group =>
          <div key={group.options[0]} className="flex flex-wrap gap-1">
            {group.options.map(option => <Button key={option} size="sm" aria-pressed={option === group.value}
              variant={option === group.value ? 'primary' : 'ghost'} onClick={() => group.change(option)}>{option}</Button>)}
          </div>)}
      </div>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map(({ title, color, icon: Icon, ...pick }) => (
          <article key={title} className="flex flex-col overflow-hidden rounded-xl border bg-card">
            <div className="relative isolate flex min-h-40 flex-col justify-between overflow-hidden p-5 text-white" style={{ backgroundColor: color }}>
              <Icon aria-hidden strokeWidth={1} className="absolute -right-4 -top-3 -z-10 size-40 rotate-12 opacity-20" />
              <p className="text-xs font-medium uppercase tracking-widest">{pick.kind} · {pick.band}</p>
              <h2 className="font-serif text-3xl">{title}</h2>
            </div>
            <div className="flex flex-1 flex-col p-5">
              <p className="text-xs font-medium text-muted-foreground">{pick.accent} English</p>
              <p className="mt-2 mb-4 text-sm leading-relaxed">{pick.task}</p>
              <Button variant="secondary" className="mt-auto self-start" aria-label={'Practise a scene from ' + title}
                onClick={() => { setParams({ title }); window.scrollTo(0, 0); }}>Practise a scene</Button>
            </div>
          </article>
        ))}
      </div>
    </>
  );
}
