"use client";

import { useRequireAuth } from "@/lib/auth";
import { AppShell } from "@/components/AppShell";
import { useLearnerSync } from "@/features/learner/useLearnerSync";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { ready, token } = useRequireAuth();
  const { ready: learnerReady } = useLearnerSync(token);
  if (!ready || !token || !learnerReady) {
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
