import { ImageResponse } from "next/og";

export const alt = "My SEO: page audits for site owners";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 80, background: "#ffffff", color: "#111111" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 24, fontSize: 44 }}>
          <svg width="56" height="56" viewBox="0 0 24 24"><path fill="#1a4be0" d="M2.5 21.5V12a9.5 9.5 0 0 1 19 0v9.5h-6V12a3.5 3.5 0 0 0-7 0v9.5z" /></svg>
          My SEO
        </div>
        <div style={{ display: "flex", fontSize: 92, lineHeight: 1.05, letterSpacing: -4, maxWidth: 900 }}>SEO audits that tell you what to fix</div>
      </div>
    ),
    size,
  );
}
