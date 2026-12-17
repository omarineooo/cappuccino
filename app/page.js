import Link from 'next/link';
import {
  IconArrowRight,
  IconBolt,
  IconChart,
  IconChat,
  IconCheck,
  IconCode,
  IconLayers,
  IconSend,
  IconTarget,
  IconTrophy,
  IconVolume,
} from '@/components/Icons';
import { MOCK_PROBLEMS } from '@/mock/problems';

const FEATURES = [
  {
    icon: IconTarget,
    title: 'Level and topic',
    body: 'We read the rating and the tags from Codeforces and order five problems, easiest first, at exactly your level.',
  },
  {
    icon: IconBolt,
    title: 'Instant verdict',
    body: 'Write C++ in the browser and submit. The code runs sandboxed on the server and comes back Accepted or Wrong Answer in seconds.',
  },
  {
    icon: IconChat,
    title: 'An Arabic explanation of what broke',
    body: 'Not just that you were wrong. You get the reason in Arabic, and the idea you missed, without being handed the solution.',
  },
  {
    icon: IconLayers,
    title: 'The site asks how you thought',
    body: 'Before it explains, it asks for your approach. So you learn from your own reasoning instead of a ready-made answer.',
  },
  {
    icon: IconChart,
    title: 'A map of your weak spots',
    body: 'Every mistake is logged with its topic, so you can see which topics you miss most and study those first.',
  },
  {
    icon: IconVolume,
    title: 'Voice explanations and a Telegram bot',
    body: 'The same explanation read aloud in Arabic, and one problem a day on Telegram so you keep going.',
  },
];

const STEPS = [
  {
    title: 'Pick your level',
    body: 'Newbie, intermediate or expert, and the topic you want to practise.',
  },
  {
    title: 'Solve in the browser',
    body: 'A code editor inside the page. Nothing to download, nothing to install. Submit and see the result.',
  },
  {
    title: 'Understand the mistake',
    body: 'An Arabic explanation of what went wrong, and the topic is logged on your weak-spot map.',
  },
];

const STATS = [
  { label: 'Codeforces problems', value: '10K+' },
  { label: 'Languages', value: '3' },
  { label: 'Judge time', value: '<3s' },
  { label: 'Explained in Arabic', value: '100%' },
];

export default function HomePage() {
  return (
    <div className="pb-4">
      {/* ===== hero ===== */}
      <section className="container-page pt-16 sm:pt-24">
        <div className="animate-fade-up max-w-3xl">
          <span className="lbl inline-flex items-center gap-2 text-muted">
            <span className="inline-block h-1.5 w-1.5 bg-brand2" />
            JudgeCraft · ICPC practice, organized
          </span>

          <h1 className="mt-7 text-[2.1rem] font-semibold leading-[1.28] text-ink sm:text-[2.9rem] lg:text-[3.4rem]">
            Stop scrolling <span className="text-brand2">the archive</span>.
          </h1>

          <p className="reading mt-7 max-w-xl">
            Pick your level and a topic. You get five Codeforces problems, easiest first, judged
            right here in the browser, and every wrong answer comes back with an Arabic
            explanation of what went wrong.
          </p>

          <div className="mt-9 flex flex-wrap items-center gap-3">
            <Link href="/problems" className="btn-primary">
              Start practicing
              <IconArrowRight className="h-4 w-4" />
            </Link>
            <Link href="/problems" className="btn-ghost">
              See a sample track
            </Link>
          </div>

          <div className="lbl mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 text-[10px] text-muted">
            <span>No setup</span>
            <span className="inline-block h-1 w-1 bg-line" />
            <span>C++17 · Python 3 · JavaScript</span>
            <span className="inline-block h-1 w-1 bg-line" />
            <span>Judge0 in the browser</span>
          </div>
        </div>

        <dl className="mt-16 grid grid-cols-2 gap-x-6 gap-y-8 border-t border-line/70 pt-8 sm:grid-cols-4">
          {STATS.map((stat) => (
            <div key={stat.label}>
              <dd className="display text-3xl text-ink sm:text-4xl">{stat.value}</dd>
              <dt className="mt-2 text-[12px] text-muted">{stat.label}</dt>
            </div>
          ))}
        </dl>
      </section>

      {/* ===== features ===== */}
      <section className="container-page mt-24">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <span className="lbl text-brand2">What is inside</span>
            <h2 className="mt-4 text-2xl font-semibold text-ink sm:text-[1.9rem]">
              Everything a student needs, in one place
            </h2>
          </div>
          <p className="reading max-w-sm text-[0.95rem]">
            From picking your level to understanding the mistake, without leaving the page.
          </p>
        </div>

        <div className="mt-12 grid gap-x-10 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, body }, index) => (
            <article
              key={title}
              className="animate-fade-up border-t border-line/70 pt-6"
              style={{ animationDelay: `${index * 60}ms` }}
            >
              <Icon className="h-5 w-5 text-brand2" />
              <h3 className="mt-4 text-[15px] font-semibold text-ink">{title}</h3>
              <p className="reading mt-2 text-[0.95rem]">{body}</p>
            </article>
          ))}
        </div>
      </section>

      {/* ===== how it works ===== */}
      <section id="how" className="container-page mt-24 scroll-mt-24">
        <div className="grid gap-10 border-t border-line/70 pt-10 lg:grid-cols-[0.9fr_1.1fr]">
          <div>
            <span className="lbl text-brand2">How it works</span>
            <h2 className="mt-4 text-2xl font-semibold text-ink sm:text-[1.9rem]">
              Three steps, one problem at a time
            </h2>
            <p className="reading mt-4 max-w-sm text-[0.95rem]">
              No archive to dig through. Pick, solve, understand, and the site remembers your
              mistakes so it can choose the next set.
            </p>
          </div>

          <ol className="grid gap-8 sm:grid-cols-3">
            {STEPS.map((step, index) => (
              <li key={step.title} className="border-t border-line/70 pt-5">
                <span className="display text-2xl text-brand2">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <h3 className="mt-3 text-[15px] font-semibold text-ink">{step.title}</h3>
                <p className="reading mt-2 text-[0.95rem]">{step.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ===== problems + telegram ===== */}
      <section className="container-page mt-24">
        <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="border border-line/70 bg-surface p-6 sm:p-8">
            <div className="flex items-center gap-2">
              <IconCode className="h-4 w-4 text-brand2" />
              <span className="lbl text-muted">Ready right now</span>
            </div>
            <ul className="mt-5 divide-y divide-line/60">
              {MOCK_PROBLEMS.slice(0, 5).map((problem) => (
                <li key={problem.id}>
                  <Link
                    href={`/problems/${problem.id}`}
                    className="group flex items-center justify-between gap-3 py-3.5 transition-colors duration-150 hover:text-brand2"
                  >
                    <span className="flex items-center gap-3">
                      <span className="font-mono text-[11px] text-muted">{problem.id}</span>
                      <span className="text-sm font-semibold">{problem.name}</span>
                    </span>
                    <span className="font-mono text-xs text-gold">{problem.rating}</span>
                  </Link>
                </li>
              ))}
            </ul>
            <Link
              href="/problems"
              className="mt-6 inline-flex items-center gap-2 text-[13px] font-semibold text-ink transition-colors duration-150 hover:text-brand2"
            >
              All problems
              <IconArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="flex flex-col justify-between gap-6 border border-line/70 bg-panel p-6 sm:p-8">
            <div>
              <div className="flex items-center gap-2">
                <IconSend className="h-4 w-4 text-brand2" />
                <span className="lbl text-muted">One problem a day</span>
              </div>
              <h3 className="mt-4 text-lg font-semibold text-ink">
                A Telegram bot that sends a problem at your level
              </h3>
              <p className="reading mt-3 text-[0.95rem]">
                Keep going even when the site is closed. The problem arrives on Telegram, and you
                solve it here.
              </p>
            </div>

            <ul className="space-y-2.5 text-[13px] text-muted">
              {['Solve in the browser', 'Instant verdict on your code', 'An Arabic explanation of the mistake'].map((item) => (
                <li key={item} className="flex items-center gap-2">
                  <IconCheck className="h-4 w-4 text-good" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* ===== orange band ===== */}
      <section className="container-page mt-24">
        <div className="-mx-5 bg-brand2 px-5 py-14 sm:-mx-6 sm:px-10 lg:-mx-8 lg:px-14">
          <div className="flex flex-wrap items-end justify-between gap-8">
            <div className="max-w-xl">
              <span className="lbl text-white/75">Ready to start?</span>
              <h2 className="mt-4 text-2xl font-semibold text-white sm:text-[2rem]">
                Your first five problems, in under a minute
              </h2>
              <p className="reading mt-4 text-white/90">
                Pick your level and a topic, and the set is already chosen for you.
              </p>
            </div>
            <Link
              href="/problems"
              className="inline-flex items-center justify-center gap-2 border border-white/70 px-6 py-3 text-sm font-semibold text-white transition-colors duration-150 hover:bg-white hover:text-brand2"
            >
              Start now
              <IconArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      <div className="container-page mt-16 flex items-center gap-2 text-[11px] text-muted">
        <IconTrophy className="h-3.5 w-3.5 text-gold" />
        <span className="lbl">JudgeCraft · demo build · 2026</span>
      </div>
    </div>
  );
}
