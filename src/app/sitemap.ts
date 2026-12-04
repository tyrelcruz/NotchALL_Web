import type { MetadataRoute } from "next";
import { SITE_ROUTES, absoluteUrl } from "@/lib/seo";

// No lastModified: a fixed list keeps this route static under cacheComponents.
export default function sitemap(): MetadataRoute.Sitemap {
  return SITE_ROUTES.map(({ path, changeFrequency, priority }) => ({
    url: absoluteUrl(path),
    changeFrequency,
    priority,
  }));
}
