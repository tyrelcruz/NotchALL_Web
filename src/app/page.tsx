import { Nav } from "@/components/Nav";
import { Hero } from "@/components/Hero";
import { WorksWith, Audience } from "@/components/Intro";
import { Steps } from "@/components/Steps";
import { Features } from "@/components/Features";
import { Privacy, Pricing, Faq, FinalCta, Footer } from "@/components/Closing";

export default function Home() {
  return (
    <>
      <Nav />
      <main>
        <Hero />
        <WorksWith />
        <Audience />
        <Features />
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
