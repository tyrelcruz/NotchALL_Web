import type { Metadata, MetadataRoute } from "next";
import { SITE_NAME, SITE_URL } from "@/lib/site";

/** Home page title and description, shared by the root metadata, social cards and structured data. */
export const HOME_TITLE = `Notch app for Mac, Windows and Linux | ${SITE_NAME}`;
export const HOME_DESCRIPTION =
  "NotchAll turns your MacBook's notch into a small control center: music with lyrics, a file shelf, Claude Code approvals, meeting notes and alerts.";

/** Pro's one-time price in US dollars. Defined in content.ts, re-exported here for structured data. */
export { PRO_PRICE_USD } from "@/lib/content";

/** The generated share card (src/app/opengraph-image.tsx). */
export const DEFAULT_OG_IMAGE = {
  url: "/opengraph-image",
  width: 1200,
  height: 630,
  alt: "NotchAll: your MacBook notch, put to work. A notch app for Mac, Windows and Linux.",
};

export type SiteRoute = {
  path: string;
  changeFrequency: NonNullable<MetadataRoute.Sitemap[number]["changeFrequency"]>;
  priority: number;
};

/** Every public page, used by the sitemap. Add new pages here. */
export const SITE_ROUTES: SiteRoute[] = [
  { path: "/", changeFrequency: "monthly", priority: 1 },
  { path: "/features/share", changeFrequency: "monthly", priority: 0.8 },
  { path: "/features/interview-coach", changeFrequency: "monthly", priority: 0.8 },
  { path: "/features/meetings", changeFrequency: "monthly", priority: 0.8 },
  { path: "/features/developer-tools", changeFrequency: "monthly", priority: 0.8 },
  { path: "/features/music", changeFrequency: "monthly", priority: 0.8 },
  { path: "/download", changeFrequency: "monthly", priority: 0.9 },
];

/** Absolute URL for a site path or an asset in /public. */
export function absoluteUrl(path: string): string {
  if (/^https?:\/\//.test(path)) return path;
  if (path === "/" || path === "") return SITE_URL;
  return `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

type PageMetadataInput = {
  /** Page title without the site name: the root layout's template adds " | NotchAll". */
  title: string;
  description: string;
  /** Path of the page, for example "/features/share". Becomes the canonical URL. */
  path: string;
  /** Share image path or URL. Defaults to the site's generated share card. */
  image?: { url: string; width?: number; height?: number; alt?: string };
};

/**
 * Metadata for a page other than the home page: canonical URL, Open Graph and Twitter card.
 * Child segments replace openGraph and twitter as a whole, so the share image is set explicitly here
 * instead of relying on the root opengraph-image file being inherited.
 */
export function pageMetadata({ title, description, path, image }: PageMetadataInput): Metadata {
  const fullTitle = `${title} | ${SITE_NAME}`;
  const images = [image ?? DEFAULT_OG_IMAGE];
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      locale: "en_US",
      url: path,
      title: fullTitle,
      description,
      images,
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description,
      images,
    },
  };
}
