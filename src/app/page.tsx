import { LandingNav } from "@/components/landing/LandingNav";
import { Hero } from "@/components/landing/Hero";
import { HowItWorks } from "@/components/landing/HowItWorks";
import { Tracks } from "@/components/landing/Tracks";
import { DiagnosisDemo } from "@/components/landing/DiagnosisDemo";
import { ProgressPreview } from "@/components/landing/ProgressPreview";
import { FinalCta } from "@/components/landing/FinalCta";
import { Footer } from "@/components/landing/Footer";

export default function HomePage() {
  return (
    <>
      <LandingNav />
      <main id="main" className="flex-1">
        <Hero />
        <div id="hero-end" aria-hidden />
        {/* Revealed under the hero as the pour ends (see Hero) */}
        <div id="after-hero" className="relative bg-crema">
          <HowItWorks />
        </div>
        <Tracks />
        <DiagnosisDemo />
        <ProgressPreview />
        <FinalCta />
      </main>
      <Footer />
    </>
  );
}
