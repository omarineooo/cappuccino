"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { PageLoader } from "@/components/ui/PageLoader";
import { services } from "@/lib/services";
import { signedOutHere, useApp } from "@/lib/store/AppStore";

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

  /** A student was on this page. If they are gone now, they signed out, here or in another tab. */
  const known = useRef(false);

  useEffect(() => {
    if (!ready) return;
    if (user) {
      known.current = true;
      leaving = false;
      return;
    }
    if (leaving) {
      // The sign-out button is already taking them home. Only this once: a practice link
      // clicked on the way there runs this effect again, and that page is closed.
      leaving = false;
      return;
    }
    let alive = true;
    const away = () => router.replace(`/auth?next=${encodeURIComponent(pathname)}`);
    // Never ask for the session after a sign-out: it is still closing, would be found,
    // and would put the student back on a computer they just left.
    if (known.current || signedOutHere() || !services.auth.isLive) {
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
