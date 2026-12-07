import type { ReactNode } from "react";

export const metadata = {
  title: "Admin · DeepSkyMate",
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <div
      style={{
        minHeight: "100vh",
        background: "linear-gradient(160deg, #0b1220 0%, #121a2b 45%, #1a1520 100%)",
        color: "#e8eef8",
        fontFamily: "var(--font-ui), system-ui, sans-serif",
        padding: "2rem 1.25rem 4rem",
      }}
    >
      <div style={{ maxWidth: 1180, margin: "0 auto" }}>
        <header style={{ marginBottom: "1.5rem" }}>
          <p style={{ margin: 0, letterSpacing: "0.08em", textTransform: "uppercase", fontSize: 12, opacity: 0.7 }}>
            DeepSkyMate
          </p>
          <h1 style={{ margin: "0.35rem 0 0", fontFamily: "var(--font-display), Georgia, serif", fontSize: "1.85rem" }}>
            Admin
          </h1>
        </header>
        {children}
      </div>
    </div>
  );
}
