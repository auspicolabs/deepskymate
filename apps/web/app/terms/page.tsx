import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/legal-pages";
import { APP_NAME, COPYRIGHT_LINE } from "@/lib/app-meta";

export const metadata: Metadata = {
  title: `Terms of use · ${APP_NAME}`,
  description: `${APP_NAME} terms of use`,
};

export default function TermsRoutePage() {
  return (
    <div className="legal-shell">
      <div className="legal-card">
        <p className="legal-eyebrow">
          <Link href="/">{APP_NAME}</Link>
        </p>
        <h1>Terms of use</h1>
        <LegalPage id="terms" />
        <p className="legal-footer-links">
          <Link href="/privacy">Privacy</Link>
          <span aria-hidden>·</span>
          <Link href="/">Back to app</Link>
        </p>
        <p className="legal-copy">{COPYRIGHT_LINE}</p>
      </div>
    </div>
  );
}
