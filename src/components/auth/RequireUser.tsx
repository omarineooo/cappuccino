"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { PageLoader } from "@/components/ui/PageLoader";
import { services } from "@/lib/services";
import { useApp } from "@/lib/store/AppStore";

/** Set by the sign-out button: the student is leaving on purpose, not being turned away. */
let leaving = false;
export function signingOut() {
  leaving = true;
}

/**
 * Practice is for signed-in students only. The proxy turns away requests with no
 * session; this covers what it cannot see: a session that expired in an open tab,
 * and the demo build, which has no proxy check because it has no Supabase.
 * Nothing of the page renders until a user is known.
 */
export function RequireUser({ children }: { children: React.ReactNode }) {
  const { user, ready, setUser } = useApp();
  const router = useRouter();
  const pathname = usePathname();

  // Gone from the app pages: the next visit is checked again.
  useEffect(
    () => () => {
      leaving = false;
    },
    [],
  );

  useEffect(() => {
    if (user) leaving = false;
    if (!ready || user || leaving) return;
    let alive = true;
    const away = () => router.replace(`/auth?next=${encodeURIComponent(pathname)}`);
    if (!services.auth.isLive) {
      away();
      return;
    }
    // Back from a provider, the session cookie is there before the store knows the user.
    services.auth.currentUser().then(
      (remote) => {
        if (!alive) return;
        if (remote) setUser(remote);
        else away();
      },
      () => {
        if (alive) away();
      },
    );
    return () => {
      alive = false;
    };
  }, [ready, user, pathname, router, setUser]);

  if (!ready || !user) return <PageLoader />;
  return children;
}
