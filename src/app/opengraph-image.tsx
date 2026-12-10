import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { profile } from "@/content/site";
import { SITE_URL } from "@/lib/site-url";

// The picture shown when the site is shared (LinkedIn, WhatsApp, X, Slack…). Built once, at build time.
export const alt = `${profile.name} — ${profile.role.join(" · ")}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const auto = `data:image/svg+xml;base64,${(await readFile(join(process.cwd(), "src/app/icon.svg"))).toString("base64")}`;

const INK = "#1f1c19";
const MUTE = "#6d655b";
const ACCENT = "#b54a24";

export default function Image() {
  const host = SITE_URL.replace(/^https?:\/\//, "");
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          gap: 64,
          padding: "0 88px",
          background: "linear-gradient(180deg, #f2d9c4 0%, #f6f1e6 70%)",
          color: INK,
          fontFamily: "sans-serif",
        }}
      >
        <img src={auto} width={300} height={300} alt="" style={{ borderRadius: 64, boxShadow: "0 18px 40px rgba(31,28,25,0.18)" }} />
        <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
          <div style={{ fontSize: 30, letterSpacing: 4, textTransform: "uppercase", color: ACCENT }}>Patna → Pune</div>
          <div style={{ fontSize: 92, fontWeight: 700, lineHeight: 1.02, marginTop: 14 }}>{profile.name}</div>
          <div style={{ display: "flex", flexDirection: "column", fontSize: 38, marginTop: 18, lineHeight: 1.25 }}>
            {profile.role.map((r) => (
              <div key={r}>{r}</div>
            ))}
          </div>
          <div style={{ fontSize: 28, marginTop: 22, color: MUTE, lineHeight: 1.35 }}>{profile.tagline}</div>
          <div style={{ display: "flex", marginTop: 40, fontSize: 28, color: ACCENT }}>{host}</div>
        </div>
      </div>
    ),
    size,
  );
}
