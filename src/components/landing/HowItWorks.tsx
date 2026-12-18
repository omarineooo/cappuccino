"use client";

import { useRef } from "react";
import { Check, X } from "lucide-react";
import { gsap, useGSAP } from "@/lib/gsap";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { VerdictBadge } from "@/components/ui/Verdict";

/** A real three-step sequence, so the numbers are meaningful here. */
export function HowItWorks() {
  const { d } = useI18n();
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.fromTo(
          ".how-line",
          { scaleY: 0 },
          {
            scaleY: 1,
            ease: "none",
            scrollTrigger: { trigger: ".how-steps", start: "top 70%", end: "bottom 60%", scrub: true },
          },
        );
        gsap.utils.toArray<HTMLElement>(".how-step").forEach((el) => {
          gsap.from(el.querySelectorAll(".how-reveal"), {
            y: 28,
            opacity: 0,
            duration: 0.9,
            stagger: 0.08,
            ease: "expo.out",
            scrollTrigger: { trigger: el, start: "top 78%" },
          });
        });
      });
      return () => mm.revert();
    },
    { scope: root },
  );

  const visuals = [
    <div key="a" className="flex flex-wrap gap-2">
      {[
        { r: 800, ok: true },
        { r: 900, ok: true },
        { r: 1000, ok: true },
        { r: 1100, ok: false },
      ].map((p) => (
        <span
          key={p.r}
          className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-sm font-semibold shadow-[var(--shadow-soft)]"
        >
          {p.ok ? <Check className="size-3.5 text-ok" aria-hidden /> : <X className="size-3.5 text-bad" aria-hidden />}
          <span dir="ltr">{p.r}</span>
        </span>
      ))}
    </div>,
    <div key="b" className="flex h-16 items-end gap-1.5" dir="ltr" aria-hidden>
      {[28, 36, 44, 52, 62, 74, 88, 100].map((h, i) => (
        <span
          key={h}
          className="w-6 rounded-t-md"
          style={{ height: `${h}%`, background: i < 4 ? "#8b5e3c" : i === 4 ? "#d5aa83" : "#ece3d6" }}
        />
      ))}
    </div>,
    <div key="c" className="flex flex-col items-start gap-2">
      <VerdictBadge verdict="wrong_answer" failedTest={9} />
      <span className="rounded-lg bg-white px-3 py-2 text-sm shadow-[var(--shadow-soft)]" dir="ltr">
        <code className="text-mocha">int</code> → <code className="text-ok">long long</code>
      </span>
    </div>,
  ];

  return (
    <section ref={root} id="how" className="relative bg-crema pt-8 pb-24 md:pt-12 md:pb-36" aria-labelledby="how-title">
      <div className="mx-auto grid max-w-7xl gap-14 px-5 sm:px-8 md:grid-cols-[0.9fr_1.1fr] md:gap-20">
        <div className="md:sticky md:top-28 md:self-start">
          <h2 id="how-title" className="display text-[clamp(2.2rem,5vw,4rem)]">
            {d.how.title}
          </h2>
          <p className="mt-4 max-w-[28ch] text-lg text-muted">{d.how.desc}</p>
        </div>

        <ol className="how-steps relative space-y-16 ps-14 md:space-y-24 md:ps-20">
          <span className="absolute start-[19px] top-2 bottom-2 w-px bg-espresso/10 md:start-[27px]" aria-hidden />
          <span className="how-line absolute start-[19px] top-2 bottom-2 w-px origin-top bg-mocha md:start-[27px]" aria-hidden />
          {d.how.steps.map((s, i) => (
            <li key={s.title} className="how-step relative">
              <span
                className="how-reveal absolute -start-14 top-0 flex size-10 items-center justify-center rounded-full bg-espresso text-base font-bold text-crema md:-start-20 md:size-14 md:text-xl"
                aria-hidden
              >
                {i + 1}
              </span>
              <h3 className="how-reveal text-2xl font-bold tracking-tight md:text-3xl">{s.title}</h3>
              <p className="how-reveal mt-2 max-w-[36ch] text-muted md:text-lg">{s.desc}</p>
              <div className="how-reveal mt-6">{visuals[i]}</div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
