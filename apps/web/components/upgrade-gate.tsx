"use client";

import Link from "next/link";
import { useAuth } from "./auth-context";

export function UpgradeGate({
  title,
  detail,
  needSignIn = false,
}: {
  title: string;
  detail: string;
  needSignIn?: boolean;
}) {
  const auth = useAuth();
  const href = needSignIn && !auth.user ? undefined : "/billing";
  return (
    <div className="upgrade-gate">
      <strong>{title}</strong>
      <p className="note" style={{ margin: 0 }}>
        {detail}
      </p>
      {needSignIn && !auth.user ? (
        <p className="note" style={{ margin: 0 }}>
          Sign in from Profile to unlock Free account features, or upgrade to Pro for all planners.
        </p>
      ) : (
        <Link className="upgrade-cta" href={href ?? "/billing"}>
          {auth.user ? "Upgrade to Pro" : "View Pro plans"}
        </Link>
      )}
    </div>
  );
}
