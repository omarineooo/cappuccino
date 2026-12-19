import type { Metadata } from "next";
import { LandingNav } from "@/components/landing/LandingNav";
import { Footer } from "@/components/landing/Footer";
import { IcpcView } from "@/components/info/IcpcView";

export const metadata: Metadata = {
  title: "What is ICPC",
  description: "ICPC explained: teams of three, five hours, how penalty time ranks teams, and the road from ECPC and ACPC to the World Finals.",
  alternates: { canonical: "/icpc" },
};

export default function IcpcPage() {
  return (
    <>
      <LandingNav />
      <main id="main" className="flex-1">
        <IcpcView />
      </main>
      <Footer />
    </>
  );
}
