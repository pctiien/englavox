"use client";

import Link from "next/link";
import Image from "next/image";
import { ThemeToggle } from "@/shared/theme/ThemeToggle";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { GoogleSignIn } from "@/features/auth/components/GoogleSignIn";
import { ApiError } from "@/shared/api/client";
import { useAuth } from "@/features/auth";
import { EnglaVoxCoreMascot } from "@/shared/ui/EnglaVoxCoreMascot";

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
          <Link href="/" className="flex items-center gap-2 font-extrabold" aria-label="EnglaVox — Trang chủ">
            <Image src="/brand/logo.png" alt="EnglaVox" width={32} height={32} priority className="h-8 w-8 rounded-[9px] object-cover" />
            <span className="text-[17px] tracking-tight">
              Engla<span className="text-brand">Vox</span>
            </span>
          </Link>
          <div className="ml-auto"><ThemeToggle /></div>
        </div>
      </header>
      <div className="min-h-[calc(100vh-56px)] grid place-items-center px-4 py-8 relative">
        <EnglaVoxCoreMascot
          pose="wave"
          height={140}
          motion="float"
          className="pointer-events-none absolute bottom-3 right-8 hidden md:block"
        />
        <div className="relative z-10 w-full max-w-[400px] text-center">
          <div className="rounded-card border border-line bg-surface p-6 shadow-card">
            <Image
              src="/brand/logo.png"
              alt="EnglaVox"
              width={48}
              height={48}
              className="mx-auto mb-3 h-12 w-12 rounded-[14px] object-cover"
            />
            <h1 className="text-xl font-extrabold">Đăng nhập để luyện</h1>
            <p className="text-sm text-muted mt-1 mb-4">
              Đăng nhập Google để nhận 7 lượt chấm miễn phí mỗi ngày.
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
