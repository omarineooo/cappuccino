import { Suspense } from "react";
import { AppShell } from "@/components/app/AppShell";
import { PageLoader } from "@/components/ui/PageLoader";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <Suspense fallback={<PageLoader />}>
      <AppShell>{children}</AppShell>
    </Suspense>
  );
}
