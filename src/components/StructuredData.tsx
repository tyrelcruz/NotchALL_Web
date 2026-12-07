import { DOWNLOAD_URL, VERSION, homePageFaqs } from "@/lib/content";
import { heroShots } from "@/lib/shots";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import { HOME_DESCRIPTION, PRO_PRICE_USD, absoluteUrl } from "@/lib/seo";

type JsonLd = Record<string, unknown>;

/** Renders one JSON-LD block. `<` is escaped so page text can never close the script tag. */
export function JsonLdScript({ data }: { data: JsonLd }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}

const ORG_ID = `${SITE_URL}/#organization`;
const SITE_ID = `${SITE_URL}/#website`;
const APP_ID = `${SITE_URL}/#software`;

/** Structured data for the home page: the app, its publisher, the site, and the FAQ. No ratings or reviews. */
export function HomeStructuredData() {
  const graph: JsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": ORG_ID,
        name: SITE_NAME,
        url: SITE_URL,
        logo: absoluteUrl("/notchall-icon.png"),
      },
      {
        "@type": "WebSite",
        "@id": SITE_ID,
        name: SITE_NAME,
        url: SITE_URL,
        description: HOME_DESCRIPTION,
        inLanguage: "en",
        publisher: { "@id": ORG_ID },
      },
      {
        "@type": "SoftwareApplication",
        "@id": APP_ID,
        name: SITE_NAME,
        url: SITE_URL,
        description: HOME_DESCRIPTION,
        applicationCategory: "UtilitiesApplication",
        operatingSystem: "macOS 13+, Windows 10+, Linux",
        softwareVersion: VERSION,
        downloadUrl: new URL(DOWNLOAD_URL, `${SITE_URL}/`).href,
        image: absoluteUrl("/notchall-icon.png"),
        screenshot: heroShots.map((s) => absoluteUrl(`/shots/${s.src}.webp`)),
        publisher: { "@id": ORG_ID },
        offers: [
          { "@type": "Offer", name: "Free", price: "0", priceCurrency: "USD" },
          {
            "@type": "Offer",
            name: "Pro",
            description: "One-time purchase",
            price: PRO_PRICE_USD,
            priceCurrency: "USD",
          },
        ],
      },
      {
        "@type": "FAQPage",
        "@id": `${SITE_URL}/#faq`,
        mainEntity: homePageFaqs.map(({ q, a }) => ({
          "@type": "Question",
          name: q,
          acceptedAnswer: { "@type": "Answer", text: a },
        })),
      },
    ],
  };

  return <JsonLdScript data={graph} />;
}
