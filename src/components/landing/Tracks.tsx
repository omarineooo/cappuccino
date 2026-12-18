"use client";

import { motion } from "motion/react";
import { Lock } from "lucide-react";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { ButtonLink } from "@/components/ui/Button";
import { PROBLEMS } from "@/lib/data/problems";
import { rankFor } from "@/lib/utils";
import { BrewingCup } from "@/components/widgets/BrewingCup";

export function Tracks() {
  const { d } = useI18n();
  const preview = [PROBLEMS[0], PROBLEMS[4], PROBLEMS[8], PROBLEMS[12], PROBLEMS[16]];

  return (
    <section className="bg-crema pb-24 md:pb-36" aria-labelledby="tracks-title">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="mb-10 md:mb-14">
          <h2 id="tracks-title" className="display text-[clamp(2.2rem,5vw,4rem)]">
            {d.tracks.title}
          </h2>
          <p className="mt-4 text-lg text-muted">{d.tracks.desc}</p>
        </div>

        <div className="grid gap-5 lg:grid-cols-12">
          {/* Codeforces Track */}
          <motion.article
            initial={{ opacity: 0, y: 40 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
            className="flex flex-col justify-between gap-10 rounded-[28px] bg-crema-2 p-7 md:p-10 lg:col-span-7"
          >
            <div>
              <p className="text-sm font-semibold text-mocha">{d.tracks.cf.name}</p>
              <h3 className="mt-3 max-w-[18ch] text-3xl font-bold tracking-tight md:text-4xl">{d.tracks.cf.title}</h3>
              <p className="mt-3 max-w-[44ch] text-muted">{d.tracks.cf.desc}</p>
            </div>
            <ul className="divide-y divide-espresso/8 overflow-hidden rounded-2xl bg-white" aria-label={d.problems.title}>
              {preview.map((p, i) => (
                <motion.li
                  key={p.id}
                  initial={{ opacity: 0, x: -16 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: 0.15 + i * 0.07, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                  className="flex items-center justify-between gap-4 px-5 py-3.5"
                >
                  <span className="truncate font-medium">{p.title}</span>
                  <span className="flex shrink-0 items-center gap-3 text-sm">
                    <span className="hidden text-muted sm:inline">{d.topics[p.tags[0]]}</span>
                    <span className="w-12 text-end font-bold tabular-nums" style={{ color: rankFor(p.rating).color }} dir="ltr">
                      {p.rating}
                    </span>
                  </span>
                </motion.li>
              ))}
            </ul>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <ul className="flex flex-wrap gap-2 text-sm">
                {d.tracks.cf.points.map((pt) => (
                  <li key={pt} className="rounded-full bg-white/70 px-3 py-1.5 text-espresso">
                    {pt}
                  </li>
                ))}
              </ul>
              <ButtonLink href="/problems">{d.tracks.cf.cta}</ButtonLink>
            </div>
          </motion.article>

          {/* Barista */}
          <motion.article
            initial={{ opacity: 0, y: 40 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.9, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
            className="grain relative flex flex-col justify-between gap-8 overflow-hidden rounded-[28px] bg-night p-7 text-crema md:p-10 lg:col-span-5"
          >
            <div>
              <p className="flex items-center gap-2 text-sm font-semibold text-caramel">
                {d.tracks.barista.name}
                <span className="inline-flex items-center gap-1 rounded-full bg-crema/10 px-2 py-0.5 text-xs text-crema/80">
                  <Lock className="size-3" aria-hidden />
                  {d.barista.private}
                </span>
              </p>
              <h3 className="mt-3 max-w-[16ch] text-3xl font-bold tracking-tight md:text-4xl">{d.tracks.barista.title}</h3>
              <p className="mt-3 max-w-[34ch] text-crema/70">{d.tracks.barista.desc}</p>
            </div>
            <BrewingCup className="mx-auto h-44 w-auto md:h-52" />
            <ButtonLink href="/barista" variant="cream" className="self-start">
              {d.tracks.barista.cta}
            </ButtonLink>
          </motion.article>
        </div>
      </div>
    </section>
  );
}
