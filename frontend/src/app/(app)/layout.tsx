"use client";

import { useRequireAuth } from "@/lib/auth";
import { AppShell } from "@/components/AppShell";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { ready, token } = useRequireAuth();
  if (!ready || !token) {
    return (
      <div className="min-h-screen grid place-items-center bg-page">
        <div className="w-40 h-2 rounded-full overflow-hidden bg-brand-soft">
          <div className="h-full w-1/2 bg-brand animate-pulse" />
        </div>
      </div>
    );
  }
  return <AppShell>{children}</AppShell>;
}
