"use client";

import Link from "next/link";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { GoogleSignIn } from "@/components/GoogleSignIn";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { FloatingDecor, WaveBars } from "@/components/ui";
import { MicIcon } from "@/components/Icons";

export default function LoginPage() {
  const { loginWithGoogle, token, ready } = useAuth();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (ready && token) router.replace("/dashboard");
  }, [ready, token, router]);

  const fingerprint = useCallback(() => {
    let fp = localStorage.getItem("device_fingerprint");
    if (!fp) {
      fp = `web-${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
      localStorage.setItem("device_fingerprint", fp);
    }
    return fp;
  }, []);

  const handleCredential = useCallback(
    async (idToken: string) => {
      setBusy(true);
      setError(null);
      try {
        await loginWithGoogle(idToken, fingerprint());
        router.replace("/dashboard");
      } catch (e) {
        setError(e instanceof ApiError ? e.message : "Đăng nhập thất bại. Vui lòng thử lại.");
      } finally {
        setBusy(false);
      }
    },
    [loginWithGoogle, fingerprint, router]
  );

  return (
    <div className="min-h-screen bg-page relative overflow-hidden">
      <header className="bg-surface border-b border-line">
        <div className="max-w-6xl mx-auto h-14 px-4 flex items-center">
          <Link href="/" className="flex items-center gap-2 font-extrabold">
            <span className="w-7 h-7 rounded-lg bg-gradient-to-br from-brand to-[#22C55E] text-white grid place-items-center text-sm">L</span>
            Luyen Noi AI
          </Link>
          <div className="ml-auto"><ThemeToggle /></div>
        </div>
      </header>
      <FloatingDecor />
      <div className="min-h-[calc(100vh-56px)] grid place-items-center px-4 py-8 relative">
        <div className="w-full max-w-[400px] text-center">
          <div className="flex flex-col items-center gap-2.5 mb-5">
            <div className="relative w-[120px] h-[120px] rounded-full grid place-items-center bg-[radial-gradient(circle_at_50%_45%,#E9F7EE,transparent_70%)]">
              <span className="absolute inset-[-6px] rounded-full border-2 border-brand opacity-50 animate-pulseRing" />
              <MicIcon size={52} className="text-brand opacity-85" />
            </div>
            <WaveBars />
          </div>
          <div className="rounded-card border border-line bg-surface p-6 shadow-card">
            <h1 className="text-xl font-extrabold">Đăng nhập để luyện</h1>
            <p className="text-sm text-muted mt-1 mb-4">
              Đăng nhập Google để nhận 3 lượt chấm miễn phí mỗi ngày.
            </p>
            <div className="flex justify-center">
              <GoogleSignIn onCredential={handleCredential} disabled={busy} />
            </div>
            {error && <p className="text-sm text-danger mt-3">{error}</p>}
            <p className="text-xs text-muted mt-4">
              Tiếp tục đồng nghĩa với việc đồng ý <span className="underline">Điều khoản</span>.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
