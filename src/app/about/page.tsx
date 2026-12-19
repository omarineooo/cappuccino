import type { Metadata } from "next";
import { LandingNav } from "@/components/landing/LandingNav";
import { Footer } from "@/components/landing/Footer";
import { AboutView } from "@/components/info/AboutView";

export const metadata: Metadata = {
  title: "About us",
  description: "Meet the three students behind Cappuccino, the ICPC trainer that matches Codeforces problems to your level.",
  alternates: { canonical: "/about" },
};

export default function AboutPage() {
  return (
    <>
      <LandingNav />
      <main id="main" className="flex-1">
        <AboutView />
      </main>
      <Footer />
    </>
  );
}
