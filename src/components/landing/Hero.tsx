"use client";

import dynamic from "next/dynamic";
import { useRef, useState } from "react";
import { ArrowDown } from "lucide-react";
import { ScrollTrigger, gsap, useGSAP } from "@/lib/gsap";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { useInView, usePageVisible, useReducedMotion } from "@/lib/hooks";
import { ButtonLink } from "@/components/ui/Button";
import { Fallback } from "@/components/ui/Fallback";
import { BrewingCup } from "@/components/widgets/BrewingCup";
import type { ProgressRef } from "@/components/three/CupScene";
import { cn } from "@/lib/utils";

// Three.js loads only in the browser and only for the landing page
const CupScene = dynamic(() => import("@/components/three/CupScene"), { ssr: false });

export function Hero() {
  const { d, locale } = useI18n();
  const section = useRef<HTMLElement>(null);
  const progress = useRef(0) as ProgressRef;
  const [ready, setReady] = useState(false);
  const reduced = useReducedMotion();
  const inView = useInView(section, "100px");
  const visible = usePageVisible();

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(
        { motion: "(prefers-reduced-motion: no-preference)", desktop: "(min-width: 1024px)" },
        (ctx) => {
          const { motion, desktop } = ctx.conditions as { motion: boolean; desktop: boolean };
          if (!motion) return;

          // One orchestrated page-load moment
          // fromTo + clearProps: explicit end states, so a re-run can never leave elements hidden
          const intro = gsap.timeline({ defaults: { ease: "expo.out", clearProps: "transform,opacity" } });
          intro
            .fromTo(".hero-word", { yPercent: 115, rotate: 4 }, { yPercent: 0, rotate: 0, duration: 1.2, stagger: 0.07 })
            .fromTo(".hero-sub", { y: 24, opacity: 0 }, { y: 0, opacity: 1, duration: 1 }, "-=0.8")
            .fromTo(".hero-cta > *", { y: 18, opacity: 0 }, { y: 0, opacity: 1, duration: 0.9, stagger: 0.08 }, "-=0.75")
            .fromTo(".hero-canvas", { opacity: 0, scale: 0.94 }, { opacity: 1, scale: 1, duration: 1.8, ease: "power3.out" }, 0.1);

          // Scroll: pin the hero and dive into the cup.
          // The next section waits right under the pinned hero
          // (html[data-hero-pinned] pulls it up by one hero height), so when the
          // crema covers the screen the hero fades out and the page is already there:
          // no blank crema screen to scroll past.
          const html = document.documentElement;
          html.dataset.heroPinned = "";
          // The overlap must equal the hero height exactly, so measure it rather than
          // trusting a CSS viewport unit (svh and innerHeight differ on mobile browsers).
          const measure = () => {
            if (section.current) html.style.setProperty("--hero-h", `${section.current.offsetHeight}px`);
          };
          measure();
          ScrollTrigger.addEventListener("refreshInit", measure);

          const tl = gsap.timeline({
            scrollTrigger: {
              trigger: section.current,
              start: "top top",
              end: desktop ? "+=110%" : "+=85%",
              pin: true,
              scrub: 0.6,
              onUpdate: (self) => {
                progress.current = self.progress;
                // Lets the nav switch to its light style once the crema covers the screen
                window.dispatchEvent(new CustomEvent("hero:pour", { detail: self.progress > 0.8 }));
              },
            },
          });
          tl.to(".hero-copy", { y: -90, opacity: 0, ease: "power2.in", duration: 0.45 }, 0)
            .to(".hero-cue", { opacity: 0, duration: 0.15 }, 0)
            .to(".hero-pour", { opacity: 1, ease: "power1.in", duration: 0.2 }, 0.62)
            .to(section.current, { autoAlpha: 0, ease: "none", duration: 0.16 }, 0.84);

          return () => {
            ScrollTrigger.removeEventListener("refreshInit", measure);
            delete html.dataset.heroPinned;
            html.style.removeProperty("--hero-h");
          };
        },
      );
      return () => mm.revert();
    },
    { scope: section, dependencies: [locale], revertOnUpdate: true },
  );

  const words = d.hero.title.split(" ");

  return (
    <section
      ref={section}
      className="grain relative isolate z-10 flex h-[100svh] min-h-[620px] w-full items-end overflow-hidden bg-night text-crema lg:items-center"
      aria-labelledby="hero-title"
    >
      {/* Warm glow behind the cup; shown first so the screen is never flat while WebGL loads */}
      <div
        className={cn(
          "pointer-events-none absolute inset-0 -z-10 flex items-start justify-center pt-[18svh] transition-opacity duration-700 lg:items-center lg:justify-end lg:pe-[12vw] lg:pt-0",
          ready ? "opacity-60" : "opacity-100",
        )}
        aria-hidden
      >
        <div className="absolute inset-0 bg-[radial-gradient(60%_55%_at_70%_45%,rgb(213_170_131/0.22),transparent_70%)] rtl:bg-[radial-gradient(60%_55%_at_30%_45%,rgb(213_170_131/0.22),transparent_70%)]" />
      </div>

      <div className="hero-canvas absolute inset-0 -z-10">
        {(inView || ready) && (
          // No WebGL (old phone, graphics acceleration off): the drawn cup stands in for the 3D one
          <Fallback
            to={
              <div className="absolute end-[12vw] top-1/2 hidden w-72 -translate-y-1/2 lg:block">
                <BrewingCup />
              </div>
            }
          >
            <CupScene progress={progress} active={inView && visible} still={reduced} rtl={locale === "ar"} onReady={() => setReady(true)} />
          </Fallback>
        )}
      </div>

      <div className="hero-copy mx-auto w-full max-w-7xl px-5 pb-[max(4.5rem,10svh)] sm:px-8 lg:pb-0">
        <h1 id="hero-title" className="display max-w-[11ch] text-[clamp(2.7rem,7.4vw,6.4rem)]">
          {words.map((w, i) => (
            <span key={`${w}-${i}`} className="inline-block overflow-hidden pb-[0.08em] align-bottom">
              <span className="hero-word inline-block">{w}</span>
              {i < words.length - 1 && "\u00A0"}
            </span>
          ))}
        </h1>
        <p className="hero-sub mt-5 max-w-[34ch] text-lg leading-relaxed text-crema/75 md:text-xl">{d.hero.desc}</p>
        <div className="hero-cta mt-8 flex flex-wrap gap-3">
          <ButtonLink href="/auth?mode=signup" variant="cream" size="lg">
            {d.hero.primary}
          </ButtonLink>
          <ButtonLink href="/problems" variant="ghost-light" size="lg">
            {d.hero.secondary}
          </ButtonLink>
        </div>
      </div>

      <div className="hero-cue pointer-events-none absolute bottom-6 start-1/2 hidden -translate-x-1/2 flex-col items-center gap-2 text-xs text-crema/50 lg:flex rtl:translate-x-1/2">
        <span>{d.hero.scroll}</span>
        <ArrowDown className="size-4 animate-bounce" aria-hidden />
      </div>

      {/* Fades to Crema at the end of the dive: the page "pours" into the next section */}
      <div className="hero-pour pointer-events-none absolute inset-0 z-[1] bg-crema opacity-0" aria-hidden />
    </section>
  );
}
