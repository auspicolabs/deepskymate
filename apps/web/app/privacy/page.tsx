import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/legal-pages";
import { APP_NAME, COPYRIGHT_LINE } from "@/lib/app-meta";

export const metadata: Metadata = {
  title: `Privacy · ${APP_NAME}`,
  description: `${APP_NAME} privacy policy`,
};

export default function PrivacyRoutePage() {
  return (
    <div className="legal-shell">
      <div className="legal-card">
        <p className="legal-eyebrow">
          <Link href="/">{APP_NAME}</Link>
        </p>
        <h1>Privacy</h1>
        <LegalPage id="privacy" />
        <p className="legal-footer-links">
          <Link href="/terms">Terms of use</Link>
          <span aria-hidden>·</span>
          <Link href="/">Back to app</Link>
        </p>
        <p className="legal-copy">{COPYRIGHT_LINE}</p>
      </div>
    </div>
  );
}
