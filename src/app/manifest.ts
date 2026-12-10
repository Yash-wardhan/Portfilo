import type { MetadataRoute } from "next";
import { profile } from "@/content/site";
import { SEO_DESCRIPTION } from "@/lib/seo";

/** /manifest.webmanifest: name, colours and icons when the site is saved to a home screen. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${profile.name} — Portfolio`,
    short_name: profile.name,
    description: SEO_DESCRIPTION,
    start_url: "/",
    display: "standalone",
    background_color: "#f6f1e6",
    theme_color: "#f6f1e6",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/apple-icon.png", sizes: "180x180", type: "image/png" },
    ],
  };
}
