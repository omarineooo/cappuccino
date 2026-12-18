import Link from "next/link";
import { forwardRef } from "react";
import { cn } from "@/lib/utils";

type Variant = "primary" | "cream" | "caramel" | "ghost" | "ghost-light" | "danger";
type Size = "sm" | "md" | "lg";

const base =
  "relative inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-[var(--radius-btn)] font-semibold transition-[background-color,color,box-shadow,transform,opacity] duration-200 ease-[var(--ease-out-soft)] active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50";

const variants: Record<Variant, string> = {
  primary: "bg-espresso text-crema hover:bg-espresso-hover shadow-[var(--shadow-soft)] hover:shadow-[var(--shadow-lift)]",
  cream: "bg-crema text-espresso hover:bg-white shadow-[0_10px_30px_-12px_rgb(213_170_131/0.6)]",
  caramel: "bg-caramel text-espresso hover:bg-[#ddb792]",
  ghost: "text-mocha ring-1 ring-inset ring-cappuccino/60 hover:bg-crema-2 hover:text-espresso",
  "ghost-light": "text-crema ring-1 ring-inset ring-crema/25 hover:bg-crema/10 hover:ring-crema/45",
  danger: "bg-bad text-white hover:bg-[#912a23]",
};

const sizes: Record<Size, string> = {
  sm: "h-9 px-3.5 text-sm",
  md: "h-11 px-5 text-[0.95rem]",
  lg: "h-13 px-7 text-base",
};

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "primary", size = "md", className, type = "button", ...rest },
  ref,
) {
  return <button ref={ref} type={type} className={cn(base, variants[variant], sizes[size], className)} {...rest} />;
});

export function ButtonLink({
  href,
  variant = "primary",
  size = "md",
  className,
  children,
  ...rest
}: { href: string; variant?: Variant; size?: Size; className?: string; children: React.ReactNode } & Omit<
  React.AnchorHTMLAttributes<HTMLAnchorElement>,
  "href"
>) {
  return (
    <Link href={href} className={cn(base, variants[variant], sizes[size], className)} {...rest}>
      {children}
    </Link>
  );
}
