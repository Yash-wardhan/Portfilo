import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Instrument_Serif } from "next/font/google";
import { profile } from "@/content/site";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
const serif = Instrument_Serif({ variable: "--font-instrument-serif", subsets: ["latin"], weight: "400", style: ["normal", "italic"] });

const description = `${profile.role.join(" and ")}. ${profile.tagline}`;

export const metadata: Metadata = {
  title: `${profile.name} — ${profile.role.join(" | ")}`,
  description,
  openGraph: { title: profile.name, description, type: "website" },
};

export const viewport: Viewport = { themeColor: "#f6f1e6", colorScheme: "light" };

export default function RootLayout({ children }: LayoutProps<"/">) {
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
      </body>
    </html>
  );
}
