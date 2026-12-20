"use client";

import Link from "next/link";
import { useRef } from "react";
import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import { ArrowUp, ArrowUpRight } from "lucide-react";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { LogoMark } from "@/components/brand/Logo";

const WORD = "Cappuccino".split("");
const ease = [0.22, 1, 0.36, 1] as const;

function Column({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <nav aria-label={title}>
      <p className="text-sm font-semibold text-caramel">{title}</p>
      <ul className="mt-4 space-y-2.5">{children}</ul>
    </nav>
  );
}

function FooterLink({ href, children, external = false }: { href: string; children: React.ReactNode; external?: boolean }) {
  const className =
    "group inline-flex items-center gap-1 text-crema/70 transition-colors duration-200 hover:text-crema focus-visible:text-crema";
  const inner = (
    <>
      <span className="bg-[linear-gradient(currentColor,currentColor)] bg-[length:0%_1px] bg-[position:0_100%] bg-no-repeat pb-0.5 transition-[background-size] duration-300 group-hover:bg-[length:100%_1px] rtl:bg-[position:100%_100%]">
        {children}
      </span>
      {external && <ArrowUpRight className="size-3.5 opacity-60 rtl:-scale-x-100" aria-hidden />}
    </>
  );
  return (
    <li>
      {external ? (
        <a href={href} target="_blank" rel="noreferrer" className={className}>
          {inner}
        </a>
      ) : (
        <Link href={href} className={className}>
          {inner}
        </Link>
      )}
    </li>
  );
}

/**
 * Dark footer whose last word is the brand: "Cappuccino" set across the whole
 * width, its letters rising into place as the page reaches the bottom.
 */
export function Footer() {
  const { d } = useI18n();
  const reduced = useReducedMotion();
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end end"] });
  const wordY = useTransform(scrollYProgress, [0, 1], ["35%", "0%"]);

  return (
    <footer ref={ref} className="grain relative isolate overflow-hidden bg-night text-crema">
      <div className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-2/3 bg-[radial-gradient(60%_70%_at_50%_100%,rgb(139_94_60/0.35),transparent_70%)]" aria-hidden />

      <div className="mx-auto grid max-w-7xl gap-12 px-5 pt-20 pb-10 sm:px-8 md:grid-cols-[1.4fr_1fr_1fr_1fr] md:gap-10">
        <div>
          <Link href="/" className="inline-flex items-center gap-3" aria-label={d.nav.home}>
            <span className="grid size-12 place-items-center rounded-2xl bg-crema text-espresso">
              <LogoMark className="h-5 w-auto" />
            </span>
          </Link>
          <p className="mt-5 max-w-[36ch] text-lg leading-relaxed text-crema/80">{d.footer.about}</p>
          <p className="mt-4 max-w-[44ch] text-sm text-crema/50">{d.footer.madeBy}</p>
        </div>

        <Column title={d.footer.product}>
          <FooterLink href="/problems">{d.nav.problems}</FooterLink>
          <FooterLink href="/barista">{d.nav.barista}</FooterLink>
          <FooterLink href="/placement">{d.placement.title}</FooterLink>
          <FooterLink href="/dashboard">{d.nav.dashboard}</FooterLink>
        </Column>
        <Column title={d.footer.company}>
          <FooterLink href="/about">{d.nav.about}</FooterLink>
          <FooterLink href="/icpc">{d.nav.icpc}</FooterLink>
          <FooterLink href="/auth?mode=signup">{d.nav.start}</FooterLink>
        </Column>
        <Column title={d.footer.resources}>
          <FooterLink href="https://huggingface.co/datasets/open-r1/codeforces" external>
            {d.footer.dataset}
          </FooterLink>
          <FooterLink href="https://codeforces.com" external>
            Codeforces
          </FooterLink>
          <FooterLink href="https://icpc.global" external>
            {d.footer.official}
          </FooterLink>
        </Column>
      </div>

      {/* The wordmark: decoration, the logo link above carries the name for screen readers. */}
      <motion.div className="relative select-none" style={reduced ? undefined : { y: wordY }} aria-hidden dir="ltr">
        <p className="display flex justify-center px-2 text-[clamp(3.6rem,17.5vw,17rem)] leading-[0.8] tracking-[-0.04em]">
          {WORD.map((letter, i) => (
            <motion.span
              key={i}
              className="inline-block bg-gradient-to-b from-crema via-caramel to-mocha/40 bg-clip-text text-transparent"
              initial={reduced ? false : { y: "70%", opacity: 0 }}
              whileInView={{ y: "0%", opacity: 1 }}
              viewport={{ once: true, amount: 0.3 }}
              transition={{ duration: 0.9, delay: i * 0.045, ease }}
              whileHover={reduced ? undefined : { y: "-8%", transition: { type: "spring", stiffness: 400, damping: 12 } }}
            >
              {letter}
            </motion.span>
          ))}
        </p>
      </motion.div>

      <div className="relative border-t border-crema/10">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-5 text-sm text-crema/50 sm:px-8">
          <p>
            © 2026 Cappuccino · {d.footer.credit}{" "}
            <a className="text-crema/70 underline decoration-crema/30 underline-offset-2 hover:text-crema" href="https://huggingface.co/datasets/open-r1/codeforces" target="_blank" rel="noreferrer" dir="ltr">
              open-r1/codeforces
            </a>
          </p>
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" })}
            className="group inline-flex items-center gap-2 rounded-full border border-crema/15 px-4 py-2 font-semibold text-crema/80 transition-colors hover:border-crema/40 hover:text-crema"
          >
            {d.footer.top}
            <ArrowUp className="size-4 transition-transform duration-300 group-hover:-translate-y-0.5" aria-hidden />
          </button>
        </div>
      </div>
    </footer>
  );
}
