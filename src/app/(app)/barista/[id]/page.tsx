import type { Metadata } from "next";
import { Suspense } from "react";
import { BaristaSolve } from "@/components/barista/BaristaSolve";
import { PageLoader } from "@/components/ui/PageLoader";

export const metadata: Metadata = {
  title: "Barista problem",
  robots: { index: false },
};

// Brewed problems are private and live per user, so the id is only known at request time.
export default function BaristaProblemPage({ params }: PageProps<"/barista/[id]">) {
  return (
    <Suspense fallback={<PageLoader />}>
      <BaristaSolve params={params} />
    </Suspense>
  );
}
