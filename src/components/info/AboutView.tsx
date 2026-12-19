"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef } from "react";
import { motion, useReducedMotion, useScroll, useTransform, type MotionValue } from "motion/react";
import { ArrowUpRight } from "lucide-react";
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

  return (
    <motion.li
      style={{ y: drift }}
      initial={{ opacity: 0, y: 60 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-10%" }}
      transition={{ duration: 0.9, delay: i * 0.12, ease }}
      className={cn("group relative", i === 1 && "lg:mt-24", i === 2 && "lg:mt-10")}
    >
      <figure tabIndex={0} className="outline-none">
        <div className="relative aspect-[4/5] overflow-hidden rounded-[28px] bg-night-2 shadow-[var(--shadow-lift)] ring-1 ring-crema/10 transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-translate-y-2 group-focus-within:-translate-y-2">
          <Image
            src={`/team/${m.id}.webp`}
            alt={name}
            fill
            sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 90vw"
            className="portrait object-cover transition-[filter,transform] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.04] group-focus-within:scale-[1.04]"
          />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-night/90 to-transparent" aria-hidden />
          <span
            className="absolute bottom-4 start-4 rounded-full bg-crema/10 px-3 py-1 font-mono text-xs text-crema/80 backdrop-blur-sm"
            dir="ltr"
            aria-hidden
          >
            #{m.id}
          </span>
        </div>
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
  const { d } = useI18n();
  const reduced = useReducedMotion();
  const teamRef = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: teamRef, offset: ["start end", "end start"] });
  const words = d.about.title.split(" ");

  return (
    <>
      <section className="grain relative overflow-hidden bg-night pb-20 pt-36 text-crema sm:pt-44">
        <div className="pointer-events-none absolute -top-40 start-1/2 size-[44rem] -translate-x-1/2 rounded-full bg-[radial-gradient(circle,rgb(185_138_101/0.22),transparent_65%)] rtl:translate-x-1/2" aria-hidden />
        <div className="relative mx-auto max-w-7xl px-5 sm:px-8">
          <h1 className="display max-w-[16ch] text-5xl leading-[1.02] sm:text-7xl lg:text-8xl">
            {words.map((w, i) => (
              <motion.span
                key={i}
                className="inline-block"
                initial={reduced ? false : { opacity: 0, y: "0.6em", rotate: 3 }}
                animate={{ opacity: 1, y: 0, rotate: 0 }}
                transition={{ duration: 0.8, delay: 0.1 + i * 0.07, ease }}
              >
                {w}
                {i < words.length - 1 && "\u00a0"}
              </motion.span>
            ))}
          </h1>
          <motion.p
            className="mt-6 max-w-xl text-lg text-crema/70 sm:text-xl"
            initial={reduced ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.5, ease }}
          >
            {d.about.desc}
          </motion.p>
        </div>
      </section>
      <div id="hero-end" aria-hidden />

      <section ref={teamRef} className="relative bg-night pb-28 text-crema" aria-labelledby="team-title">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <h2 id="team-title" className="sr-only">
            {d.about.teamTitle}
          </h2>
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
