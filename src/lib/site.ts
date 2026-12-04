/**
 * The site's address and name, used by metadata, the sitemap, robots and structured data.
 * Placeholder domain until the real one is chosen: set NEXT_PUBLIC_SITE_URL (no trailing slash) to override it.
 */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://notchall.app").replace(/\/$/, "");
export const SITE_NAME = "NotchAll";
