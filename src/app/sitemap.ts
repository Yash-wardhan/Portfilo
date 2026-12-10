import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site-url";

/** /sitemap.xml. The portfolio is one page; its sections are anchors on it, not separate URLs. */
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: SITE_URL,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 1,
    },
  ];
}
