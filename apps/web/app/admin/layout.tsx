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
      {children}
    </div>
  );
}
