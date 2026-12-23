import { ImageResponse } from "next/og";
import { notFound } from "next/navigation";
import { isSalesEnabled, SALES_TITLE } from "./sales-content";

export const alt = "Folio — a résumé becomes a website you own";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  if (!isSalesEnabled(process.env.NEXT_PUBLIC_FOLIO_SITE_EXPORT)) notFound();
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: 64, background: "#faf9fc", color: "#242035", fontFamily: "sans-serif" }}>
      <div style={{ display: "flex", fontSize: 38, fontWeight: 700 }}>Folio<span style={{ color: "#6d4cda" }}>.</span></div>
      <div style={{ display: "flex", fontSize: 68, lineHeight: 1.13, fontWeight: 700, maxWidth: 920, marginTop: 40 }}>{SALES_TITLE}</div>
      <div style={{ display: "flex", fontSize: 30, marginTop: 24, color: "#544f64" }}>One HTML file. $19 one time. Host it anywhere.</div>
    </div>, size,
  );
}
