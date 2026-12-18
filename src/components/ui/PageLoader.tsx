import { LogoMark } from "@/components/brand/Logo";

/** Static loader (server-safe): the mark with breathing steam. */
export function PageLoader() {
  return (
    <div className="flex min-h-[60svh] items-center justify-center" role="status" aria-label="Loading">
      <LogoMark className="h-12 w-auto animate-pulse text-espresso/70" />
    </div>
  );
}
