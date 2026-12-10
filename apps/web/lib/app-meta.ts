/** Shared product metadata for About, footer, and legal pages. */
export const APP_NAME = "DeepSkyMate";
export const APP_VERSION = "0.1.0";
export const APP_TAGLINE = "Observatory planning for deep-sky imagers.";

export const COMPANY_LEGAL_NAME = "AUSPICO LABS PRIVATE LIMITED";
export const COMPANY_SHORT_NAME = "AUSPICO LABS PVT LTD";
export const COMPANY_ADDRESS =
  "411, B-1, Radhamadhav Nilayam, Pragathi Enclave, Miyapur, Hyderabad, Tirumalagiri, Telangana 500049, India";
/** Update when a dedicated support mailbox is published. */
export const COMPANY_EMAIL = "hello@auspicolabs.com";
export const COPYRIGHT_YEAR = 2026;
/** Shown on the Privacy notice; bump when the policy text changes. */
export const PRIVACY_LAST_UPDATED = "22 November 2026";
/** Shown on the Terms of use; bump when the terms text changes. */
export const TERMS_LAST_UPDATED = "22 November 2026";
/** Canonical product URL for attribution when republishing planning output. */
export const APP_URL = "https://auspicolabs.com";

export const COPYRIGHT_LINE = `© ${COPYRIGHT_YEAR} ${COMPANY_SHORT_NAME}. All rights reserved.`;

/** Mid-footer page links (absolute paths on the web app). */
export const FOOTER_NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/billing", label: "Pro" },
  { href: "/privacy", label: "Privacy" },
  { href: "/terms", label: "Terms" },
] as const;

/** Right-footer social profiles (update URLs when handles change). */
export const FOOTER_SOCIAL_LINKS = [
  { id: "instagram" as const, href: "https://www.instagram.com/auspicolabs", label: "Instagram" },
  { id: "facebook" as const, href: "https://www.facebook.com/auspicolabs", label: "Facebook" },
  { id: "x" as const, href: "https://x.com/auspicolabs", label: "X" },
] as const;
