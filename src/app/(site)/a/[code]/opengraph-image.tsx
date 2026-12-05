import { ImageResponse } from "next/og";
import { publicShare } from "@/lib/engage/shares";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Learning Impact achievement";

/** Preview card for shared achievements. No emoji (next/og would fetch them from a CDN). */
export default async function Image({ params }: { params: Promise<{ code: string }> }) {
  const a = publicShare((await params).code);
  const color = a?.color ?? "#1e3a8a";
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 70, background: "#ffffff", color: "#0b1b3f", fontFamily: "sans-serif", position: "relative" }}>
        <div style={{ position: "absolute", top: -220, right: -160, width: 700, height: 700, borderRadius: 700, background: color, opacity: 0.18 }} />
        <div style={{ display: "flex", height: 12, width: "100%", borderRadius: 12, background: "linear-gradient(90deg,#1e3a8a,#4338ca,#0d9488,#f59e0b)" }} />
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ fontSize: 28, fontWeight: 700, letterSpacing: 3, color: "#4338ca" }}>ACHIEVEMENT UNLOCKED</div>
          <div style={{ fontSize: 70, fontWeight: 800, lineHeight: 1.05 }}>{a ? a.title : "Learning Impact"}</div>
          {a && <div style={{ fontSize: 34, color: "#334155" }}>{`${a.name} · ${a.line}`}</div>}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", fontSize: 26, color: "#475569" }}>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontSize: 36, fontWeight: 800, color: "#0b1b3f" }}>Learning Impact</span>
            <span>learningimpact.pk · Learn free every day</span>
          </div>
        </div>
      </div>
    ),
    size,
  );
}
