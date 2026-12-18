import { cn } from "@/lib/utils";

/**
 * Vector version of the Cappuccino mark: a cup between code brackets.
 * Brackets use currentColor so the mark works on Crema and on Night.
 */
export function LogoMark({ className, steam = true }: { className?: string; steam?: boolean }) {
  return (
    <svg viewBox="0 0 120 64" className={className} aria-hidden="true" fill="none">
      <path d="M22 18 8 32l14 14M98 18l14 14-14 14" stroke="currentColor" strokeWidth="6.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M36 26h44c0 16-9 26-22 26S36 42 36 26Z" fill="currentColor" />
      <path d="M80 30c10 0 10 14-3 14" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round" />
      <ellipse cx="58" cy="26" rx="22" ry="4.2" fill="var(--color-caramel)" />
      {steam && (
        <g stroke="var(--color-caramel)" strokeWidth="3.6" strokeLinecap="round">
          <path d="M53 17c-4-4 4-6 0-12" />
          <path d="M63 17c-4-4 4-6 0-12" />
        </g>
      )}
    </svg>
  );
}

export function Logo({ className, tone = "dark" }: { className?: string; tone?: "dark" | "light" }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 font-extrabold tracking-[-0.03em]",
        tone === "light" ? "text-crema" : "text-espresso",
        className,
      )}
      dir="ltr"
    >
      <LogoMark className="h-7 w-auto" />
      <span className="text-[1.2rem] leading-none">Cappuccino</span>
    </span>
  );
}
