import type { Metadata, Viewport } from "next";
import { preload } from "react-dom";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { Geist, Geist_Mono, Instrument_Serif } from "next/font/google";
import { profile } from "@/content/site";
import { GOOGLE_SITE_VERIFICATION, SEO_DESCRIPTION, SEO_KEYWORDS, SEO_TITLE, SHARE_DESCRIPTION } from "@/lib/seo";
import { SITE_URL } from "@/lib/site-url";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
const serif = Instrument_Serif({ variable: "--font-instrument-serif", subsets: ["latin"], weight: "400", style: ["normal", "italic"] });

const [firstName, ...rest] = profile.name.split(" ");

export const metadata: Metadata = {
  // Makes every URL below (canonical, share image) absolute.
  metadataBase: new URL(SITE_URL),
  title: { default: SEO_TITLE, template: `%s — ${profile.name}` },
  description: SEO_DESCRIPTION,
  keywords: SEO_KEYWORDS,
  applicationName: profile.name,
  authors: [{ name: profile.name, url: SITE_URL }],
  creator: profile.name,
  publisher: profile.name,
  category: "technology",
  alternates: { canonical: "/" },
  verification: { google: GOOGLE_SITE_VERIFICATION },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 },
  },
  // The share image itself comes from app/opengraph-image.tsx.
  openGraph: {
    type: "profile",
    url: "/",
    siteName: profile.name,
    title: SEO_TITLE,
    description: SHARE_DESCRIPTION,
    locale: "en_IN",
    firstName,
    lastName: rest.join(" "),
    username: profile.github.url.split("/").pop(),
  },
  twitter: { card: "summary_large_image", title: SEO_TITLE, description: SHARE_DESCRIPTION },
};

export const viewport: Viewport = { themeColor: "#f6f1e6", colorScheme: "light" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  // Sent with the server's HTML so the ride and the building tiles' index download
  // while the page's JavaScript is still loading, not after the map code starts.
  preload("/map/ride.json", { as: "fetch", crossOrigin: "anonymous" });
  preload("https://tiles.openfreemap.org/planet", { as: "fetch", crossOrigin: "anonymous" });
  return (
    // Browser extensions (ColorZilla, Grammarly, password managers…) add attributes to
    // <html> and <body> before React hydrates; don't report those as mismatches.
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} ${serif.variable} antialiased`} suppressHydrationWarning>
      <head>
        {/* The map's tile servers: open the connections while the page is still loading. */}
        <link rel="preconnect" href="https://server.arcgisonline.com" crossOrigin="anonymous" />
        <link rel="preconnect" href="https://tiles.openfreemap.org" crossOrigin="anonymous" />
      </head>
      <body suppressHydrationWarning>
        {/* Without JavaScript, reveal animations never run: show content as-is. */}
        <noscript>
          <style>{`[data-reveal]{opacity:1!important;transform:none!important}`}</style>
        </noscript>
        {children}
        {/* Vercel Web Analytics (visits) and Speed Insights (real visitors' load times). Both
            load their small script after the page and send nothing in development. */}
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
