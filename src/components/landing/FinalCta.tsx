"use client";

import { motion } from "motion/react";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { ButtonLink } from "@/components/ui/Button";
import { LogoMark } from "@/components/brand/Logo";

export function FinalCta() {
  const { d } = useI18n();
  return (
    <section className="bg-crema px-3 pb-3 sm:px-5 sm:pb-5" aria-labelledby="cta-title">
      <div className="grain relative mx-auto flex max-w-[1400px] flex-col items-center overflow-hidden rounded-[32px] bg-night px-6 py-20 text-center text-crema md:py-28">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(50%_60%_at_50%_100%,rgb(213_170_131/0.25),transparent_70%)]" aria-hidden />
        <motion.div
          initial={{ opacity: 0, scale: 0.8, rotate: -6 }}
          whileInView={{ opacity: 1, scale: 1, rotate: 0 }}
          viewport={{ once: true, amount: 0.5 }}
          transition={{ type: "spring", stiffness: 140, damping: 16 }}
        >
          <LogoMark className="h-16 w-auto text-crema md:h-20" />
        </motion.div>
        <h2 id="cta-title" className="display relative mt-8 text-[clamp(2.4rem,6vw,5rem)]">
          {d.cta.title}
        </h2>
        <p className="relative mt-4 text-lg text-crema/70">{d.cta.desc}</p>
        <ButtonLink href="/auth?mode=signup" variant="cream" size="lg" className="relative mt-9">
          {d.cta.button}
        </ButtonLink>
      </div>
    </section>
  );
}
