import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { SITE_NAME } from "@/lib/site";
import { DEFAULT_OG_IMAGE } from "@/lib/seo";

// The site's share card. Twitter uses it too: with no twitter-image file, the
// summary_large_image card falls back to og:image.
export const alt = DEFAULT_OG_IMAGE.alt;
export const size = { width: DEFAULT_OG_IMAGE.width, height: DEFAULT_OG_IMAGE.height };
export const contentType = "image/png";

const PAPER = "#ededeb";
const INK = "#0d0c12";
const SIGNAL = "#ff4f12";

export default async function Image() {
  const icon = await readFile(join(process.cwd(), "public/notchall-icon.png"));
  const iconSrc = `data:image/png;base64,${icon.toString("base64")}`;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          background: PAPER,
          color: INK,
          position: "relative",
          padding: "0 80px",
        }}
      >
        {/* The notch, at top centre */}
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 400,
            width: 400,
            height: 64,
            background: INK,
            borderBottomLeftRadius: 32,
            borderBottomRightRadius: 32,
            display: "flex",
            alignItems: "center",
            justifyContent: "flex-end",
            paddingRight: 28,
          }}
        >
          <div style={{ width: 14, height: 14, borderRadius: 7, background: SIGNAL }} />
        </div>

        <div style={{ display: "flex", flexDirection: "column", marginTop: 140 }}>
          <div style={{ fontSize: 92, lineHeight: 1.02, letterSpacing: -3, display: "flex" }}>
            Your MacBook notch,
          </div>
          <div style={{ fontSize: 92, lineHeight: 1.02, letterSpacing: -3, display: "flex" }}>
            put to work
          </div>
          <div style={{ width: 120, height: 8, background: SIGNAL, marginTop: 36 }} />
          <div style={{ fontSize: 34, marginTop: 30, color: "#4a4950", display: "flex" }}>
            A notch app for Mac, Windows and Linux
          </div>
        </div>

        <div
          style={{
            position: "absolute",
            left: 80,
            bottom: 56,
            display: "flex",
            alignItems: "center",
            gap: 18,
          }}
        >
          <img src={iconSrc} width={56} height={56} alt="" />
          <div style={{ fontSize: 36, display: "flex" }}>{SITE_NAME}</div>
        </div>
      </div>
    ),
    { ...size },
  );
}
