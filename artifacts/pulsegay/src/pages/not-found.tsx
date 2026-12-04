import { usePageMeta } from "@/lib/navigation";

/** Équivalent de la page 404 par défaut de Next.js (notFound()). */
export default function NotFound() {
  usePageMeta("404: This page could not be found.", true);
  return (
    <div style={{ fontFamily: "system-ui, sans-serif", height: "100dvh", textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
      <div style={{ display: "flex", alignItems: "center" }}>
        <h1 style={{ display: "inline-block", margin: "0 20px 0 0", padding: "0 23px 0 0", fontSize: 24, fontWeight: 500, verticalAlign: "top", lineHeight: "49px", borderRight: "1px solid rgba(0, 0, 0, .3)" }}>404</h1>
        <h2 style={{ fontSize: 14, fontWeight: 400, lineHeight: "49px", margin: 0 }}>This page could not be found.</h2>
      </div>
    </div>
  );
}
