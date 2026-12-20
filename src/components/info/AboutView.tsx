"use client";

import Image from "next/image";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useRef } from "react";
import { motion, useMotionTemplate, useMotionValue, useReducedMotion, useScroll, useSpring, useTransform, type MotionValue } from "motion/react";
import { ArrowDown, ArrowUpRight } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { cn } from "@/lib/utils";

/** Names and university IDs exactly as the team supplied them (photo file names). */
const TEAM = [
  { id: "2520756", ar: "محمد أحمد فتحي فؤاد", en: "Mohamed Ahmed Fathy Fouad" },
  { id: "2520654", ar: "عمر محمود بصيلي السيد", en: "Omar Mahmoud Bosaily Elsayed" },
  { id: "2620569", ar: "عمر ممدوح رجب محمد", en: "Omar Mamdouh Ragab Mohamed" },
] as const;

const ease = [0.22, 1, 0.36, 1] as const;

// three.js loads only in the browser, and only on this page.
const BeanScene = dynamic(() => import("@/components/three/BeanScene"), { ssr: false });

/** What we train for, running under the hero. Names stay in English, as on Codeforces. */
const TOPICS = ["ICPC", "Codeforces", "Dynamic Programming", "Graphs", "Greedy", "Binary Search", "Number Theory", "Judge0", "Barista"];

function Marquee() {
  const row = TOPICS.flatMap((t) => [t, "•"]);
  return (
    <div className="relative overflow-hidden border-y border-crema/10 bg-night py-5 text-crema" aria-hidden dir="ltr">
      <div className="marquee flex w-max gap-8 whitespace-nowrap">
        {[...row, ...row].map((t, i) => (
          <span key={i} className={t === "•" ? "text-caramel" : "display text-2xl text-crema/80 sm:text-3xl"}>
            {t}
          </span>
        ))}
      </div>
    </div>
  );
}

/** The card leans toward the pointer and a soft light follows it across the photo. */
function useTilt(disabled: boolean) {
  const px = useMotionValue(0.5);
  const py = useMotionValue(0.5);
  const rx = useSpring(useTransform(py, [0, 1], [8, -8]), { stiffness: 200, damping: 18 });
  const ry = useSpring(useTransform(px, [0, 1], [-10, 10]), { stiffness: 200, damping: 18 });
  const gx = useTransform(px, (v) => `${v * 100}%`);
  const gy = useTransform(py, (v) => `${v * 100}%`);
  const glare = useMotionTemplate`radial-gradient(circle at ${gx} ${gy}, rgb(245 239 230 / 0.28), transparent 55%)`;
  const onPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (disabled || e.pointerType !== "mouse") return;
    const r = e.currentTarget.getBoundingClientRect();
    px.set((e.clientX - r.left) / r.width);
    py.set((e.clientY - r.top) / r.height);
  };
  const onPointerLeave = () => {
    px.set(0.5);
    py.set(0.5);
  };
  return { rx, ry, glare, onPointerMove, onPointerLeave };
}

/**
 * One portrait. Toned to espresso so three very different photos read as one
 * set; the real colours come back on hover or focus (always on touch screens).
 * Each card drifts at its own speed while the section scrolls by.
 */
function Member({ m, i, progress }: { m: (typeof TEAM)[number]; i: number; progress: MotionValue<number> }) {
  const { d, locale } = useI18n();
  const reduced = useReducedMotion();
  const drift = useTransform(progress, [0, 1], reduced ? [0, 0] : [60 + i * 50, -40 - i * 30]);
  const name = locale === "ar" ? m.ar : m.en;
  const tilt = useTilt(Boolean(reduced));

  return (
    <motion.li
      style={{ y: drift }}
      initial={{ opacity: 0, y: 60 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-10%" }}
      transition={{ duration: 0.9, delay: i * 0.12, ease }}
      className={cn("group relative", i === 1 && "lg:mt-24", i === 2 && "lg:mt-10")}
    >
      <figure tabIndex={0} className="outline-none [perspective:1000px]" onPointerMove={tilt.onPointerMove} onPointerLeave={tilt.onPointerLeave}>
        <motion.div
          style={{ rotateX: tilt.rx, rotateY: tilt.ry }}
          className="relative aspect-[4/5] overflow-hidden rounded-[28px] bg-night-2 shadow-[var(--shadow-lift)] ring-1 ring-crema/10 transition-shadow duration-500 group-hover:ring-caramel/40 group-focus-within:ring-caramel/60"
        >
          <Image
            src={`/team/${m.id}.webp`}
            alt={name}
            fill
            sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 90vw"
            className="portrait object-cover transition-[filter,transform] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.04] group-focus-within:scale-[1.04]"
          />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-night/90 to-transparent" aria-hidden />
          <motion.div className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100" style={{ background: tilt.glare }} aria-hidden />
          <span
            className="absolute bottom-4 start-4 rounded-full bg-crema/10 px-3 py-1 font-mono text-xs text-crema/80 backdrop-blur-sm"
            dir="ltr"
            aria-hidden
          >
            #{m.id}
          </span>
        </motion.div>
        <figcaption className="mt-5">
          <p className="display text-2xl leading-tight text-crema">{name}</p>
          <p className="mt-1 text-sm text-crema/60">
            {d.about.uniId} <span className="font-mono text-caramel" dir="ltr">{m.id}</span>
          </p>
        </figcaption>
      </figure>
    </motion.li>
  );
}

export function AboutView() {
  const { d, dir } = useI18n();
  const reduced = useReducedMotion();
  const teamRef = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: teamRef, offset: ["start end", "end start"] });
  const words = d.about.title.split(" ");

  return (
    <>
      <section className="grain relative isolate flex min-h-[100svh] items-center overflow-hidden bg-night pb-24 pt-32 text-crema">
        {/* Three beans for three of us. Decoration: the heading says it in words. */}
        <div className="absolute inset-0 -z-10">
          <BeanScene rtl={dir === "rtl"} still={Boolean(reduced)} />
        </div>
        <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(70%_60%_at_50%_45%,transparent,rgb(30_23_20/0.75))] max-lg:bg-night/55" aria-hidden />
        <div className="relative mx-auto w-full max-w-7xl px-5 sm:px-8">
          <motion.p
            className="mb-6 inline-flex items-center gap-2 rounded-full border border-crema/15 bg-night/40 px-4 py-1.5 text-sm text-crema/80 backdrop-blur"
            initial={reduced ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease }}
          >
            <span className="size-2 rounded-full bg-caramel" aria-hidden />
            {d.about.teamDesc}
          </motion.p>
          <h1 className="display max-w-[13ch] text-5xl leading-[1.02] sm:text-7xl lg:text-8xl">
            {words.map((w, i) => (
              <span key={i} className="inline-block overflow-hidden pb-[0.08em] align-bottom">
                <motion.span
                  className="inline-block"
                  initial={reduced ? false : { y: "105%" }}
                  animate={{ y: 0 }}
                  transition={{ duration: 0.9, delay: 0.15 + i * 0.08, ease }}
                >
                  {w}
                  {i < words.length - 1 && "\u00a0"}
                </motion.span>
              </span>
            ))}
          </h1>
          <motion.p
            className="mt-6 max-w-md text-lg text-crema/75 sm:text-xl"
            initial={reduced ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.6, ease }}
          >
            {d.about.desc}
          </motion.p>
          <motion.a
            href="#team"
            className="group mt-10 inline-flex items-center gap-3 text-sm font-semibold text-crema/70 transition-colors hover:text-crema"
            initial={reduced ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 1 }}
          >
            <span className="grid size-11 place-items-center rounded-full border border-crema/20 transition-colors group-hover:border-caramel">
              <ArrowDown className="size-4 motion-safe:animate-bounce" aria-hidden />
            </span>
            {d.about.scroll}
          </motion.a>
        </div>
      </section>
      <Marquee />
      <div id="hero-end" aria-hidden />

      <section ref={teamRef} id="team" className="relative scroll-mt-16 bg-night pt-24 pb-28 text-crema" aria-labelledby="team-title">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <motion.h2
            id="team-title"
            className="display mb-16 text-[clamp(3rem,9vw,7rem)] leading-none text-crema/90"
            initial={reduced ? false : { opacity: 0, y: 40 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-10%" }}
            transition={{ duration: 0.9, ease }}
          >
            {d.about.teamTitle}
          </motion.h2>
          <ul className="grid gap-12 sm:grid-cols-2 lg:grid-cols-3 lg:gap-10">
            {TEAM.map((m, i) => (
              <Member key={m.id} m={m} i={i} progress={scrollYProgress} />
            ))}
          </ul>
        </div>
      </section>

      <section className="bg-crema py-24" aria-labelledby="why-title">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <h2 id="why-title" className="display text-4xl sm:text-5xl">
            {d.about.whyTitle}
          </h2>
          <ul className="mt-12 grid gap-px overflow-hidden rounded-[28px] bg-espresso/10 md:grid-cols-3">
            {d.about.why.map((w, i) => (
              <motion.li
                key={w.title}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-10%" }}
                transition={{ duration: 0.6, delay: i * 0.08, ease }}
                className="bg-crema p-8"
              >
                <h3 className="text-xl font-bold">{w.title}</h3>
                <p className="mt-2 text-muted">{w.body}</p>
              </motion.li>
            ))}
          </ul>
          <div className="mt-12 flex flex-wrap items-center gap-4">
            <ButtonLink href="/placement" size="lg">
              {d.about.cta}
            </ButtonLink>
            <Link href="/icpc" className="group inline-flex items-center gap-1.5 font-semibold text-mocha transition-colors hover:text-espresso">
              {d.about.icpcLink}
              <ArrowUpRight className="size-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 rtl:-scale-x-100 rtl:group-hover:-translate-x-0.5" aria-hidden />
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
