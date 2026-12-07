"use client";

import type { ReactNode } from "react";
import { AuthProvider } from "@/components/auth-context";

export default function BillingLayout({ children }: { children: ReactNode }) {
  return (
    <AuthProvider>
      <div className="billing-shell">{children}</div>
    </AuthProvider>
  );
}
