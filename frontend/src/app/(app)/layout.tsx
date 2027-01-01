"use client";

import { useAuth, useRequireAuth } from "@/features/auth";
import { AppShell } from "@/shared/layout/AppShell";
import { useLearnerSync } from "@/features/learner/useLearnerSync";
import { getHistory } from "@/features/speaking/api";
import { streakDays } from "@/shared/lib/stats";
import { useQuery } from "@tanstack/react-query";

function AppShellWithData({ children }: { children: React.ReactNode }) {
  const { account } = useAuth();
  const history = useQuery({ queryKey: ["history"], queryFn: getHistory });
  const streak = streakDays(history.data ?? []);
  return (
    <AppShell account={account} streak={streak}>
      {children}
    </AppShell>
  );
}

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
  return <AppShellWithData>{children}</AppShellWithData>;
}
