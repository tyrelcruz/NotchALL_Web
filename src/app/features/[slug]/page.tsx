import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Nav } from "@/components/Nav";
import { FinalCta, Footer } from "@/components/Closing";
import { FeaturePageBody } from "@/components/SubPage";
import { PageStructuredData } from "@/components/PageStructuredData";
import { featurePage, featurePages, featurePath } from "@/lib/pages";
import { pageMetadata } from "@/lib/seo";

type Props = { params: Promise<{ slug: string }> };

// Only the pages in src/lib/pages.ts exist; any other slug is a 404 (notFound below). dynamicParams = false is not
// allowed with cacheComponents.
export function generateStaticParams() {
  return featurePages.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = featurePage((await params).slug);
  if (!page) notFound(); // runs before the page streams, so an unknown slug gets a real 404 status
  return pageMetadata({ title: page.title, description: page.description, path: featurePath(page.slug) });
}

// The slug decides the whole page and an unknown one must answer with a real 404, so this route renders before it
// responds instead of streaming from a shared shell (node_modules/next/dist/docs/messages/instant-shell-url-data.md).
export const instant = false;

export default async function FeatureRoute({ params }: Props) {
  const page = featurePage((await params).slug);
  if (!page) notFound();
  const path = featurePath(page.slug);
  return (
    <>
      <PageStructuredData
        path={path}
        crumbs={[
          { name: "Home", path: "/" },
          { name: page.name, path },
        ]}
        faqs={page.faqs}
      />
      <Nav />
      <main>
        <FeaturePageBody page={page} />
        <FinalCta />
      </main>
      <Footer />
    </>
  );
}
