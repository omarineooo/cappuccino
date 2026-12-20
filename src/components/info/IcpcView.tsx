"use client";

import Image from "next/image";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { animate, m, useReducedMotion, useScroll, useTransform } from "motion/react";
import { ArrowUpRight, Minus, Plus } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";
import { useI18n } from "@/lib/i18n/I18nProvider";
import en, { type Dict } from "@/lib/i18n/en";
import { cn } from "@/lib/utils";

const ease = [0.22, 1, 0.36, 1] as const;

/** Photos from Wikimedia Commons. Their licences ask for the author and licence next to them. */
const HERO = {
  src: "/icpc/hero.webp",
  credit: "Eraevsky, CC BY-SA 4.0",
  href: "https://commons.wikimedia.org/wiki/File:%D0%9A%D0%BE%D0%BC%D0%B0%D0%BD%D0%B4%D0%B0_%D0%9C%D0%93%D0%A3_-_%D1%87%D0%B5%D0%BC%D0%BF%D0%B8%D0%BE%D0%BD%D1%8B_ICPC_2019_%D0%B8_2018.jpg",
};
const GALLERY = [
  { src: "/icpc/ntu.webp", credit: "Jillian Murphy / ICPCNews, CC BY 2.0", href: "https://commons.wikimedia.org/wiki/File:2010-02-05_contestants_from_the_National_Taiwan_University_at_International_Collegiate_Programming_Contest.jpg" },
  { src: "/icpc/semi-final.webp", credit: "User-penguin, CC BY 4.0", href: "https://commons.wikimedia.org/wiki/File:ICPC_Semi-Final.jpg" },
  { src: "/icpc/prague.webp", credit: "ICPCNews, CC BY 2.0", href: "https://commons.wikimedia.org/wiki/File:2004_ACM-ICPC_World_Finals_in_Prague_-_contestants_including_Matei_Zaharia.jpg" },
  { src: "/icpc/harvard-2019.webp", credit: "icpcnews (Bob Smith), CC BY 2.0", href: "https://commons.wikimedia.org/wiki/File:ICPC_2019_Team_035_from_Harvard_University.jpg" },
  { src: "/icpc/medals.webp", credit: "ICPCNews, CC BY 2.0", href: "https://commons.wikimedia.org/wiki/File:ICPC_World_Champions_2001.jpg" },
  { src: "/icpc/itmo-2013.webp", credit: "Minsvyaz.ru / Randy Piland, CC BY 3.0", href: "https://commons.wikimedia.org/wiki/File:ITMO_University_team,_July_2013.jpg" },
] as const;

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

function Strip({ pinned, trackRef }: { pinned: boolean; trackRef?: React.Ref<HTMLDivElement> }) {
  const d = useDict();
  return (
    <div ref={trackRef} className={cn("flex gap-5 px-5 sm:px-8", pinned ? "w-max" : "snap-x snap-mandatory overflow-x-auto pb-4 [scrollbar-width:none]")}>
      {GALLERY.map((photo, i) => (
        <figure
          key={photo.src}
          className={cn("group relative shrink-0 snap-start", pinned ? "w-[min(46vw,760px,calc((100vh-25rem)*4/3))]" : "w-[84vw] max-w-[520px]")}
        >
          <div className="relative aspect-[4/3] overflow-hidden rounded-[28px] bg-night-2">
            <Image
              src={photo.src}
              alt={d.icpc.gallery[i]}
              fill
              sizes="(min-width: 768px) 46vw, 84vw"
              className="portrait object-cover transition-[filter,transform] duration-700 ease-out group-hover:scale-[1.04]"
            />
            <span className="absolute start-4 top-4 rounded-full bg-night/70 px-3 py-1 font-mono text-xs text-crema backdrop-blur" dir="ltr">
              {String(i + 1).padStart(2, "0")} / {String(GALLERY.length).padStart(2, "0")}
            </span>
          </div>
          <figcaption className="mt-4 max-w-[46ch]">
            <span className="block text-lg font-semibold text-crema">{d.icpc.gallery[i]}</span>
            <a href={photo.href} target="_blank" rel="noreferrer" className="mt-1 inline-block text-xs text-crema/45 transition-colors hover:text-caramel" dir="ltr">
              {photo.credit}
            </a>
          </figcaption>
        </figure>
      ))}
    </div>
  );
}

function GalleryHeading({ hint }: { hint: boolean }) {
  const d = useDict();
  return (
    <div className="mx-auto flex max-w-7xl items-end justify-between gap-6 px-5 sm:px-8">
      <div>
        <h2 id="gallery-title" className="display text-4xl text-crema sm:text-5xl">
          {d.icpc.galleryTitle}
        </h2>
        <p className="mt-3 text-crema/60">{d.icpc.galleryDesc}</p>
      </div>
      {hint && (
        <span className="shrink-0 pb-1 text-sm whitespace-nowrap text-crema/45 md:hidden" aria-hidden>
          {d.icpc.galleryHint} ↔
        </span>
      )}
    </div>
  );
}

/**
 * The photos slide sideways while the page scrolls down: the section pins to
 * the screen for as long as the strip needs. Phones and reduced motion get a
 * plain swipeable row instead.
 */
function Gallery() {
  const reduced = useReducedMotion();
  const [pinned, setPinned] = useState(false);

  useIsoLayoutEffect(() => {
    const query = window.matchMedia("(min-width: 768px)");
    const decide = () => setPinned(query.matches && !reduced);
    decide();
    query.addEventListener("change", decide);
    return () => query.removeEventListener("change", decide);
  }, [reduced]);

  if (pinned) return <PinnedGallery />;
  return (
    <section className="bg-night py-24" aria-labelledby="gallery-title">
      <GalleryHeading hint />
      <div className="mt-10">
        <Strip pinned={false} />
      </div>
    </section>
  );
}

function PinnedGallery() {
  const { dir } = useI18n();
  const outer = useRef<HTMLElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const [distance, setDistance] = useState(0);

  // Measured once on screen, and again whenever the strip resizes.
  useIsoLayoutEffect(() => {
    const el = track.current;
    if (!el) return;
    const measure = () => setDistance(Math.max(0, el.scrollWidth - window.innerWidth));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);

  const { scrollYProgress } = useScroll({ target: outer, offset: ["start start", "end end"] });
  const x = useTransform(scrollYProgress, [0, 1], [0, (dir === "rtl" ? 1 : -1) * distance]);

  // Tall enough that one screen of scrolling moves the strip one screen sideways.
  return (
    <section ref={outer} className="relative bg-night" style={{ height: `calc(100vh + ${distance}px)` }} aria-labelledby="gallery-title">
      <div className="sticky top-0 flex h-screen flex-col justify-center gap-8 overflow-hidden pt-20 pb-8">
        <GalleryHeading hint={false} />
        <m.div style={{ x }}>
          <Strip pinned trackRef={track} />
        </m.div>
        <div className="mx-auto h-px w-full max-w-7xl px-5 sm:px-8" aria-hidden>
          <m.div className="h-px origin-[0%_50%] bg-caramel rtl:origin-[100%_50%]" style={{ scaleX: scrollYProgress }} />
        </div>
      </div>
    </section>
  );
}

/**
 * The dictionary, with the ICPC block guaranteed.
 *
 * The type says the block is there. It was not, once: a bad merge dropped `icpc`
 * from both files and this page crashed on `d.icpc.title`. A missing block now
 * renders the English text instead of taking the page down.
 */
function useDict(): Dict {
  const { d } = useI18n();
  return (d as Partial<Dict>).icpc ? d : { ...d, icpc: en.icpc };
}

/** A contest clock that runs down from 5:00:00 once, fast, then settles. */
function ContestClock() {
  const reduced = useReducedMotion();
  const [secs, setSecs] = useState(5 * 3600);
  useEffect(() => {
    if (reduced) return;
    const controls = animate(5 * 3600, 4 * 3600 + 59 * 60 + 12, {
      duration: 2.2,
      delay: 0.4,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (v) => setSecs(Math.round(v)),
    });
    // Then a real second-by-second tick.
    const tick = setInterval(() => setSecs((s) => (s > 0 ? s - 1 : 0)), 1000);
    return () => {
      controls.stop();
      clearInterval(tick);
    };
  }, [reduced]);
  const h = Math.floor(secs / 3600);
  const mins = Math.floor((secs % 3600) / 60);
  const secsPart = secs % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    <p className="font-mono text-6xl font-medium tabular-nums tracking-tight text-caramel sm:text-8xl lg:text-9xl" dir="ltr" aria-hidden>
      {h}:{pad(mins)}:{pad(secsPart)}
    </p>
  );
}

interface Row {
  solved: boolean;
  minute: number;
  wrong: number;
}

/** Three problems, the way a scoreboard counts them. */
function PenaltyCalc() {
  const d = useDict();
  const [rows, setRows] = useState<Row[]>([
    { solved: true, minute: 12, wrong: 0 },
    { solved: true, minute: 47, wrong: 2 },
    { solved: false, minute: 180, wrong: 3 },
  ]);
  const update = (i: number, patch: Partial<Row>) => setRows((r) => r.map((row, k) => (k === i ? { ...row, ...patch } : row)));
  const solved = rows.filter((r) => r.solved);
  const penalty = solved.reduce((sum, r) => sum + r.minute + 20 * r.wrong, 0);

  return (
    <div className="rounded-[28px] bg-night p-6 text-crema shadow-[var(--shadow-lift)] sm:p-8">
      <h3 className="text-lg font-bold">{d.icpc.calcTitle}</h3>
      <div className="mt-5 space-y-3">
        {rows.map((r, i) => (
          <div
            key={i}
            className={cn(
              "grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-3 rounded-2xl p-4 transition-colors sm:grid-cols-[auto_1fr_auto]",
              r.solved ? "bg-ok-dark/12" : "bg-crema/5",
            )}
          >
            <label className="flex items-center gap-2 text-sm font-semibold">
              <input
                type="checkbox"
                checked={r.solved}
                onChange={(e) => update(i, { solved: e.target.checked })}
                className="size-4 accent-[var(--color-ok-dark)]"
              />
              <span dir="ltr" className="font-mono">
                {String.fromCharCode(65 + i)}
              </span>
              <span className="sr-only">{d.icpc.calcSolved}</span>
            </label>
            <label className="flex items-center gap-3 text-sm text-crema/70">
              <span className="shrink-0">{d.icpc.calcMinute}</span>
              <input
                type="range"
                min={1}
                max={300}
                value={r.minute}
                onChange={(e) => update(i, { minute: Number(e.target.value) })}
                className="w-full accent-[var(--color-caramel)]"
              />
              <span className="w-9 font-mono text-crema tabular-nums" dir="ltr">
                {r.minute}
              </span>
            </label>
            <div className="col-span-2 flex items-center gap-2 text-sm sm:col-span-1">
              <span className="text-crema/70">{d.icpc.calcWrong}</span>
              <button
                type="button"
                onClick={() => update(i, { wrong: Math.max(0, r.wrong - 1) })}
                className="grid size-8 place-items-center rounded-full bg-crema/10 transition-colors hover:bg-crema/20"
                aria-label={`${d.icpc.calcWrong} −1`}
              >
                <Minus className="size-3.5" aria-hidden />
              </button>
              <span className="w-5 text-center font-mono tabular-nums">{r.wrong}</span>
              <button
                type="button"
                onClick={() => update(i, { wrong: Math.min(9, r.wrong + 1) })}
                className="grid size-8 place-items-center rounded-full bg-crema/10 transition-colors hover:bg-crema/20"
                aria-label={`${d.icpc.calcWrong} +1`}
              >
                <Plus className="size-3.5" aria-hidden />
              </button>
            </div>
          </div>
        ))}
      </div>
      <div className="mt-6 flex items-end justify-between border-t border-crema/10 pt-5" aria-live="polite">
        <p className="text-sm text-crema/70">
          <span className="display text-3xl text-crema">{solved.length}</span> {d.icpc.calcCount}
        </p>
        <p className="text-end text-sm text-crema/70">
          {d.icpc.calcTotal}
          <span className="block font-mono text-3xl text-caramel tabular-nums" dir="ltr">
            {penalty} <span className="text-base text-crema/60">{d.icpc.calcMinutes}</span>
          </span>
        </p>
      </div>
    </div>
  );
}

/** Fades up once on scroll. as="li" keeps lists valid. */
function Reveal({ children, className, delay = 0, as = "div" }: { children: React.ReactNode; className?: string; delay?: number; as?: "div" | "li" }) {
  const Tag = as === "li" ? m.li : m.div;
  return (
    <Tag
      initial={{ opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-10%" }}
      transition={{ duration: 0.7, delay, ease }}
      className={className}
    >
      {children}
    </Tag>
  );
}

/** The last five finals. Host city and champion, each row linking to its own source. */
const FINALS = [
  { year: "2025", host: "Baku, Azerbaijan", champion: "St. Petersburg State University", team: "Polar Bear Transform", source: "https://news.icpc.global/wf2025/" },
  { year: "2024", host: "Astana, Kazakhstan", champion: "Peking University", team: "Naive Birds", source: "https://news.icpc.global/wf2024/" },
  { year: "2023", host: "Luxor, Egypt", champion: "Higher School of Economics", team: "FFTilted", source: "https://news.icpc.global/wf2023/" },
  { year: "2022", host: "Luxor, Egypt", champion: "Peking University", team: "reborn as a vegetable dog", source: "https://news.icpc.global/wf2022/" },
  { year: "2021", host: "Dhaka, Bangladesh", champion: "Massachusetts Institute of Technology", team: "ZERO-ONE", source: "https://news.icpc.global/wf2021/" },
] as const;

const RULES_URL = "https://icpc.global/worldfinals/rules/";
const ECPC_URL = "https://icpc.global/regionals/finder/ECPC";

function SourceLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="group inline-flex items-center gap-1 text-sm font-semibold text-mocha transition-colors hover:text-espresso"
    >
      {children}
      <ArrowUpRight className="size-3.5 transition-transform group-hover:-translate-y-0.5 rtl:-scale-x-100" aria-hidden />
    </a>
  );
}

export function IcpcView() {
  const d = useDict();
  const reduced = useReducedMotion();
  const hero = useRef<HTMLElement>(null);
  const { scrollYProgress: heroProgress } = useScroll({ target: hero, offset: ["start start", "end start"] });
  const photoY = useTransform(heroProgress, [0, 1], ["0%", "18%"]);
  const photoScale = useTransform(heroProgress, [0, 1], [1.08, 1.2]);
  const verdictTone = ["text-ok-dark", "text-bad-dark", "text-warn-dark", "text-bad-dark", "text-info-dark"];

  return (
    <>
      <section ref={hero} className="grain relative isolate overflow-hidden bg-night pb-20 pt-36 text-crema sm:pt-44">
        {/* The real World Finals hall behind the clock, slowly drifting on scroll. */}
        <m.div className="absolute inset-0 -z-10" style={reduced ? undefined : { y: photoY, scale: photoScale }} aria-hidden>
          <Image src={HERO.src} alt="" fill priority sizes="100vw" className="object-cover opacity-55 [filter:grayscale(1)_sepia(0.5)_contrast(1.1)]" />
        </m.div>
        <div className="absolute inset-0 -z-10 bg-gradient-to-b from-night/70 via-night/80 to-night" aria-hidden />
        <div className="relative mx-auto max-w-7xl px-5 sm:px-8">
          {/* The clock reads left to right; the flex row puts it at the start edge in Arabic too. */}
          <div className="flex">
            <ContestClock />
          </div>
          <m.h1
            className="display mt-8 max-w-[14ch] text-5xl leading-[1.02] sm:text-7xl"
            initial={reduced ? false : { opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.2, ease }}
          >
            {d.icpc.title}
          </m.h1>
          <m.p
            className="mt-5 max-w-xl text-lg text-crema/70"
            initial={reduced ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.4, ease }}
          >
            {d.icpc.desc}
          </m.p>
          <a
            href="https://icpc.global"
            target="_blank"
            rel="noreferrer"
            className="group mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-caramel transition-colors hover:text-crema"
          >
            {d.icpc.official}
            <ArrowUpRight className="size-4 transition-transform group-hover:-translate-y-0.5 rtl:-scale-x-100" aria-hidden />
          </a>

          <ul className="mt-16 grid grid-cols-2 gap-px overflow-hidden rounded-[28px] bg-crema/10 lg:grid-cols-4" aria-label={d.icpc.formatTitle}>
            {d.icpc.format.map((f, i) => (
              <m.li
                key={f.label}
                className="bg-night p-6 sm:p-8"
                initial={reduced ? false : { opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.6 + i * 0.08, ease }}
              >
                <p className="display text-4xl sm:text-5xl rtl:text-end" dir="ltr">
                  {f.value}
                </p>
                <p className="mt-1 text-sm text-crema/60">{f.label}</p>
              </m.li>
            ))}
          </ul>
          <a href={HERO.href} target="_blank" rel="noreferrer" className="mt-6 inline-block text-xs text-crema/40 transition-colors hover:text-caramel">
            {d.icpc.heroCredit} · <span dir="ltr">{HERO.credit}</span>
          </a>

          {/* The current finals: dates, host, the field, and the rules document behind them. */}
          <m.div
            className="mt-6 rounded-[28px] bg-crema/5 p-6 ring-1 ring-crema/10 sm:p-8"
            initial={reduced ? false : { opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.9, ease }}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="display text-2xl text-crema sm:text-3xl">{d.icpc.finalsTitle}</h2>
              <span className="rounded-full bg-caramel px-3 py-1 font-mono text-xs font-bold text-night" dir="ltr">
                4-9 Apr 2027
              </span>
            </div>
            <p className="mt-3 max-w-2xl text-crema/75">{d.icpc.finalsBody}</p>
            <p className="mt-2 max-w-2xl text-sm text-crema/50">{d.icpc.finalsStats}</p>
            <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2">
              <a
                href={RULES_URL}
                target="_blank"
                rel="noreferrer"
                className="group inline-flex items-center gap-1.5 text-sm font-semibold text-caramel transition-colors hover:text-crema"
              >
                {d.icpc.finalsLink}
                <ArrowUpRight className="size-4 transition-transform group-hover:-translate-y-0.5 rtl:-scale-x-100" aria-hidden />
              </a>
              <a
                href={ECPC_URL}
                target="_blank"
                rel="noreferrer"
                className="group inline-flex items-center gap-1.5 text-sm font-semibold text-caramel transition-colors hover:text-crema"
              >
                {d.icpc.ecpcLink}
                <ArrowUpRight className="size-4 transition-transform group-hover:-translate-y-0.5 rtl:-scale-x-100" aria-hidden />
              </a>
            </div>
            <p className="mt-3 text-xs text-crema/40">{d.icpc.finalsRevision}</p>
          </m.div>
        </div>
      </section>
      <div id="hero-end" aria-hidden />

      <Gallery />

      <section className="bg-crema py-24" aria-labelledby="scoring-title">
        <div className="mx-auto grid max-w-7xl gap-12 px-5 sm:px-8 lg:grid-cols-[1fr_1.15fr] lg:items-start">
          <Reveal>
            <h2 id="scoring-title" className="display text-4xl sm:text-5xl">
              {d.icpc.scoringTitle}
            </h2>
            <p className="mt-5 max-w-prose text-lg leading-relaxed text-muted">{d.icpc.scoringBody}</p>
            <p className="mt-4">
              <SourceLink href={RULES_URL}>{d.icpc.rulesSource}</SourceLink>
            </p>
          </Reveal>
          <Reveal delay={0.1}>
            <PenaltyCalc />
          </Reveal>
        </div>
      </section>

      <section className="bg-crema-2 py-24" aria-labelledby="path-title">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <Reveal>
            <h2 id="path-title" className="display text-4xl sm:text-5xl">
              {d.icpc.pathTitle}
            </h2>
          </Reveal>
          {/* A real sequence, so the steps are numbered. */}
          <ol className="relative mt-12 grid gap-6 md:grid-cols-4">
            <m.span
              className="absolute inset-x-0 top-5 hidden h-px origin-[0%_50%] bg-espresso/20 md:block rtl:origin-[100%_50%]"
              initial={{ scaleX: 0 }}
              whileInView={{ scaleX: 1 }}
              viewport={{ once: true }}
              transition={{ duration: 1.4, ease }}
              aria-hidden
            />
            {d.icpc.path.map((p, i) => (
              <Reveal as="li" key={p.title} delay={0.15 + i * 0.12} className="relative">
                <span className={cn("relative grid size-10 place-items-center rounded-full font-mono text-sm font-bold", i === 3 ? "bg-espresso text-crema" : "bg-crema text-espresso ring-1 ring-espresso/15")}>
                  {i + 1}
                </span>
                <h3 className="mt-5 text-xl font-bold" dir="auto">
                  {p.title}
                </h3>
                <p className="mt-1 text-muted">{p.body}</p>
              </Reveal>
            ))}
          </ol>
          <Reveal delay={0.2} className="mt-10">
            <SourceLink href={ECPC_URL}>{d.icpc.ecpcLink}</SourceLink>
          </Reveal>
        </div>
      </section>

      <section className="bg-crema py-24" aria-labelledby="verdicts-title">
        <div className="mx-auto grid max-w-7xl gap-16 px-5 sm:px-8 lg:grid-cols-2">
          <div>
            <Reveal>
              <h2 id="verdicts-title" className="display text-4xl">
                {d.icpc.verdictsTitle}
              </h2>
            </Reveal>
            <ul className="mt-8 divide-y divide-espresso/10">
              {d.icpc.verdicts.map((v, i) => (
                <Reveal as="li" key={v.name} delay={i * 0.05} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-4">
                  <span className={cn("rounded-full bg-night px-3 py-1 font-mono text-sm", verdictTone[i])} dir="ltr">
                    {v.name}
                  </span>
                  <span className="text-muted">{v.body}</span>
                </Reveal>
              ))}
            </ul>
          </div>
          <div>
            <Reveal>
              <h2 className="display text-4xl">{d.icpc.rulesTitle}</h2>
            </Reveal>
            <ul className="mt-8 space-y-4">
              {d.icpc.rules.map((r, i) => (
                <Reveal as="li" key={r} delay={i * 0.05} className="flex gap-3 text-lg">
                  <span className="mt-2.5 size-2 shrink-0 rounded-full bg-caramel" aria-hidden />
                  {r}
                </Reveal>
              ))}
            </ul>
            <Reveal delay={0.15} className="mt-6">
              <SourceLink href={RULES_URL}>{d.icpc.rulesSource}</SourceLink>
            </Reveal>
            <Reveal delay={0.2} className="mt-10">
              <ButtonLink href="/placement" size="lg">
                {d.icpc.cta}
              </ButtonLink>
            </Reveal>
          </div>
        </div>
      </section>

      <section className="bg-crema-2 py-24" aria-labelledby="archive-title">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <Reveal>
            <h2 id="archive-title" className="display text-4xl sm:text-5xl">
              {d.icpc.archiveTitle}
            </h2>
            <p className="mt-4 max-w-2xl text-muted">{d.icpc.archiveDesc}</p>
          </Reveal>
          <div className="mt-10 overflow-hidden rounded-[22px] bg-white shadow-[inset_0_0_0_1px_rgb(53_37_31/0.06)]">
            <div className="hidden grid-cols-[5rem_1fr_1.4fr_6rem] gap-4 border-b border-espresso/10 px-5 py-3 text-xs font-bold uppercase tracking-wide text-muted sm:grid">
              <span>{d.icpc.archiveYear}</span>
              <span>{d.icpc.archiveHost}</span>
              <span>{d.icpc.archiveChampion}</span>
              <span className="text-end">{d.icpc.archiveSource}</span>
            </div>
            <ul className="divide-y divide-espresso/8">
              {FINALS.map((f, i) => (
                <Reveal as="li" key={f.year} delay={i * 0.04} className="grid gap-1 px-5 py-4 sm:grid-cols-[5rem_1fr_1.4fr_6rem] sm:items-center sm:gap-4">
                  <span className="font-mono text-sm font-bold text-mocha" dir="ltr">
                    {f.year}
                  </span>
                  <span className="text-sm text-muted">{f.host}</span>
                  <span>
                    <span className="font-semibold">{f.champion}</span>
                    <span className="text-muted"> · {f.team}</span>
                  </span>
                  <span className="sm:text-end">
                    <SourceLink href={f.source}>{d.icpc.archiveSource}</SourceLink>
                  </span>
                </Reveal>
              ))}
            </ul>
          </div>
          <p className="mt-4 text-xs text-muted">{d.icpc.archiveHostNote}</p>
        </div>
      </section>
    </>
  );
}
