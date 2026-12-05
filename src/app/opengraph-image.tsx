import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

export const alt = "Cognicsa — Engineering Intelligence. Building What's Next.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OgImage() {
  const logo = await readFile(join(process.cwd(), "public/brand/cognicsa-logo-white.png"));
  const src = `data:image/png;base64,${logo.toString("base64")}`;
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 72,
          background: "linear-gradient(140deg, #0a1226 0%, #101b35 55%, #0b2fb0 140%)",
          color: "white",
        }}
      >
        <img src={src} width={360} height={112} alt="" />
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 76, fontWeight: 700, letterSpacing: -2, lineHeight: 1.05 }}>Engineering Intelligence.</div>
          <div style={{ fontSize: 76, fontWeight: 700, letterSpacing: -2, lineHeight: 1.05, color: "#9ad4ff" }}>Building What&apos;s Next.</div>
          <div style={{ marginTop: 32, fontSize: 28, color: "rgba(255,255,255,0.65)" }}>Technologies · Academy · Innovations</div>
        </div>
      </div>
    ),
    size,
  );
}
