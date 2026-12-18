import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthView } from "@/components/auth/AuthView";
import { PageLoader } from "@/components/ui/PageLoader";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in or create your Cappuccino account to find your level and start practicing.",
};

export default function AuthPage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <AuthView />
    </Suspense>
  );
}
