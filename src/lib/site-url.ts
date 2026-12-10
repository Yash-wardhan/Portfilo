import { profile } from "@/content/site";

/** The live address, from the site config; NEXT_PUBLIC_SITE_URL overrides it (e.g. a custom domain). */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || profile.portfolio.url).replace(/\/+$/, "");
