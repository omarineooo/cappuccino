import type { Metadata } from "next";
import { Suspense } from "react";
import { BaristaView } from "@/components/barista/BaristaView";
import { PageLoader } from "@/components/ui/PageLoader";

export const metadata: Metadata = {
  title: "Barista — your private problems",
  description: "Barista brews new practice problems for the topics you need, at your level. Only you get them.",
};

export default function BaristaPage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <BaristaView />
    </Suspense>
  );
}
