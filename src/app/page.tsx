import { Nav } from "@/components/Nav";
import { Hero } from "@/components/Hero";
import { WorksWith } from "@/components/Intro";
import { Steps } from "@/components/Steps";
import { Features, ClosedMoments } from "@/components/Features";
import { Privacy, Pricing, Faq, FinalCta, Footer } from "@/components/Closing";
import { HomeStructuredData } from "@/components/StructuredData";

export default function Home() {
  return (
    <>
      <HomeStructuredData />
      <Nav />
      <main>
        <Hero />
        <WorksWith />
        <Features />
        <ClosedMoments />
        <Steps />
        <Privacy />
        <Pricing />
        <Faq />
        <FinalCta />
      </main>
      <Footer />
    </>
  );
}
