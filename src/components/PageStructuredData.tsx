import { DOWNLOAD_URL, VERSION } from "@/lib/content";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import { PRO_PRICE_USD, absoluteUrl } from "@/lib/seo";
import { JsonLdScript } from "@/components/StructuredData";

type Crumb = { name: string; path: string };
type Faq = { q: string; a: string };

const ORG_ID = `${SITE_URL}/#organization`;
const APP_ID = `${SITE_URL}/#software`;

function breadcrumbs(crumbs: Crumb[]) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map((c, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: c.name,
      item: absoluteUrl(c.path),
    })),
  };
}

function faqPage(path: string, faqs: Faq[]) {
  return {
    "@type": "FAQPage",
    "@id": `${absoluteUrl(path)}#faq`,
    mainEntity: faqs.map(({ q, a }) => ({
      "@type": "Question",
      name: q,
      acceptedAnswer: { "@type": "Answer", text: a },
    })),
  };
}

/**
 * Structured data for a page other than home: its breadcrumb trail, the FAQ shown on it, and on the download page the
 * app with its offers. No ratings or reviews.
 */
export function PageStructuredData({
  path,
  crumbs,
  faqs,
  app,
}: {
  path: string;
  crumbs: Crumb[];
  faqs?: Faq[];
  /** Describe the app (download page): name, description and screenshots. */
  app?: { description: string; screenshots: string[] };
}) {
  const graph: Record<string, unknown>[] = [breadcrumbs(crumbs)];
  if (faqs?.length) graph.push(faqPage(path, faqs));
  if (app) {
    graph.push({
      "@type": "SoftwareApplication",
      "@id": APP_ID,
      name: SITE_NAME,
      url: SITE_URL,
      description: app.description,
      applicationCategory: "UtilitiesApplication",
      operatingSystem: "macOS 13+, Windows 10+, Linux",
      softwareVersion: VERSION,
      downloadUrl: new URL(DOWNLOAD_URL, `${absoluteUrl(path)}`).href,
      image: absoluteUrl("/notchall-icon.png"),
      screenshot: app.screenshots.map((s) => absoluteUrl(`/shots/${s}.webp`)),
      publisher: { "@type": "Organization", "@id": ORG_ID, name: SITE_NAME, url: SITE_URL },
      offers: [
        { "@type": "Offer", name: "Free", price: "0", priceCurrency: "USD" },
        { "@type": "Offer", name: "Pro", description: "One-time purchase", price: PRO_PRICE_USD, priceCurrency: "USD" },
      ],
    });
  }
  return <JsonLdScript data={{ "@context": "https://schema.org", "@graph": graph }} />;
}
