"use client";

import Link from "next/link";
import Image from "next/image";
import { ThemeToggle } from "@/shared/theme/ThemeToggle";
import { BandRing, CriterionChip } from "@/shared/ui/ui";
import { EnglaVoxCoreMascot } from "@/shared/ui/EnglaVoxCoreMascot";
import { useAuth } from "@/features/auth";

export default function LandingPage() {
  const { token, ready } = useAuth();
  const loggedIn = ready && !!token;

  return (
    <div className="min-h-screen bg-page">
      {/* Top bar */}
      <header className="sticky top-0 z-20 bg-surface border-b border-line">
        <div className="max-w-6xl mx-auto h-14 px-4 flex items-center gap-4">
          <Link href="/" className="flex items-center gap-2 font-extrabold" aria-label="EnglaVox — Trang chủ">
            <Image src="/brand/logo.png" alt="EnglaVox" width={32} height={32} priority className="h-8 w-8 rounded-[9px] object-cover" />
            <span className="text-[17px] tracking-tight">
              Engla<span className="text-brand">Vox</span>
            </span>
          </Link>
          <nav className="hidden md:flex items-center gap-5 text-sm text-muted">
            <Link href="/practice" className="hover:text-ink">Cách luyện</Link>
            <Link href="/mock" className="hover:text-ink">Thi thử</Link>
            <Link href="/pricing" className="hover:text-ink">Bảng giá</Link>
          </nav>
          <div className="ml-auto flex items-center gap-3 text-sm">
            <ThemeToggle />
            {loggedIn ? (
              <Link href="/dashboard" className="rounded-xl bg-brand text-white font-semibold px-4 py-2">Mở app</Link>
            ) : (
              <>
                <Link href="/login" className="text-muted hover:text-ink">Đăng nhập</Link>
                <Link href="/login" className="rounded-xl bg-brand text-white font-semibold px-4 py-2">Mở app</Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden bg-[radial-gradient(900px_420px_at_88%_-20%,rgba(110,231,183,.28),transparent_60%),linear-gradient(135deg,#053B2C_0%,#065F46_42%,#059669_78%,#10B981_110%)] text-white">
        <div className="max-w-6xl mx-auto px-4 py-10 md:py-16 grid md:grid-cols-[1.1fr_.9fr] gap-8 items-center relative">
          <div>
            <span className="inline-flex items-center rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-[12px] font-semibold text-white/90">
              AI English speaking &amp; pronunciation
            </span>
            <h1 className="text-[34px] md:text-[44px] leading-[1.1] font-extrabold text-white mt-4">
              Luyện nói tiếng Anh,
              <br />
              <span className="text-[#A7F3D0]">sửa đến từng âm.</span>
            </h1>
            <p className="text-white/80 mt-4 max-w-lg">
              Ghi âm một câu trả lời để xem band ước tính, nghe lại từng từ và biết nên sửa gì ở lần nói tiếp theo.
            </p>
            <div className="flex flex-wrap items-center gap-3 mt-6">
              <Link href="/login" className="rounded-xl bg-white text-[#065F46] font-bold px-5 py-3 shadow-[0_14px_28px_-14px_rgba(0,0,0,.45)] hover:bg-[#ECFDF5]">
                Luyện miễn phí
              </Link>
              <Link href="/pricing" className="rounded-xl border border-white/25 bg-white/10 font-semibold px-5 py-3 text-white hover:bg-white/15">
                Xem bảng giá
              </Link>
            </div>
            <div className="text-[12px] text-white/75 mt-3">7 lượt miễn phí mỗi ngày · không cần thẻ</div>
          </div>
          <div className="relative flex justify-center">
            <div className="absolute h-[270px] w-[270px] rounded-full bg-[radial-gradient(circle,rgba(110,231,183,.45),transparent_68%)]" aria-hidden />
            <EnglaVoxCoreMascot
              pose="wave"
              height={236}
              motion="float"
              className="relative drop-shadow-[0_22px_30px_rgba(0,0,0,.28)]"
            />
            <div className="absolute bottom-0 left-1/2 -translate-x-1/2 translate-y-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-semibold text-white/85 backdrop-blur-sm">
              Nghe · chấm · sửa
            </div>
          </div>
        </div>
        <div className="relative border-t border-white/15 bg-white/10">
          <div className="max-w-6xl mx-auto px-4 py-4 grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              ["7", "lượt chấm miễn phí / ngày"],
              ["4", "tiêu chí IELTS"],
              ["65‒185s", "giới hạn theo gói"],
              ["AI", "chấm điểm tức thì"],
            ].map(([v, l]) => (
              <div key={l}>
                <div className="text-[22px] font-extrabold text-white">{v}</div>
                <div className="text-xs text-white/70">{l}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="max-w-6xl mx-auto px-4 py-10">
        <h2 className="text-xl font-extrabold mb-4">Cách hoạt động</h2>
        <div className="grid md:grid-cols-3 gap-4">
          {[
            ["1. Ghi âm", "Chọn Part 1/2/3, đọc câu hỏi và nói câu trả lời của bạn."],
            ["2. AI chấm", "Hệ thống chấm 4 tiêu chí IELTS và chỉ ra từ phát âm sai."],
            ["3. Xem chi tiết", "Xem nhận xét, sửa lỗi ngữ pháp/từ vựng và câu trả lời mẫu."],
          ].map(([t, d]) => (
            <div key={t} className="rounded-card border border-line bg-surface p-5">
              <b className="block mb-1">{t}</b>
              <p className="text-sm text-muted">{d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Sample result preview */}
      <section className="max-w-6xl mx-auto px-4 pb-10">
        <h2 className="text-xl font-extrabold mb-4">Kết quả mẫu</h2>
        <div className="rounded-card border border-line bg-surface p-5">
          <div className="flex flex-wrap gap-4 items-center">
            <BandRing band={6.5} />
            <div className="flex-1 min-w-[220px]">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
                <CriterionChip label="Trôi chảy" score={7.0} />
                <CriterionChip label="Từ vựng" score={7.0} />
                <CriterionChip label="Ngữ pháp" score={7.0} />
                <CriterionChip label="Phát âm" score={6.0} active />
              </div>
              <p className="text-sm mt-3 text-muted">
                Yes, definitely. I think going on a vacation is one of the best ways to{" "}
                <span className="underline decoration-danger decoration-2">relax</span> because during this time I can have a{" "}
                <span className="underline decoration-danger decoration-2">chance</span> to switch up from working…
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Pricing preview */}
      <section className="max-w-6xl mx-auto px-4 pb-10">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-extrabold">Gói luyện tập</h2>
          <Link href="/pricing" className="text-sm font-semibold text-brand-deep">Xem tất cả →</Link>
        </div>
        <div className="grid md:grid-cols-3 gap-4">
          {[
            ["Pro Tuần", "39.000đ", "7 ngày · không giới hạn"],
            ["Pro Tháng", "89.000đ", "30 ngày · không giới hạn"],
            ["Pro Năm", "399.000đ", "365 ngày · không giới hạn"],
          ].map(([n, p, d]) => (
            <div key={n} className="rounded-card border border-line bg-surface p-5">
              <b>{n}</b>
              <div className="text-2xl font-extrabold my-1.5">{p}</div>
              <div className="text-sm text-muted">{d}</div>
            </div>
          ))}
        </div>
      </section>

      {/* FAQ */}
      <section className="max-w-6xl mx-auto px-4 pb-10">
        <h2 className="text-xl font-extrabold mb-4">Câu hỏi thường gặp</h2>
        <div className="space-y-3">
          {[
            ["Điểm của tôi có chính xác không?", "Đây là điểm ước tính AI dùng để tham khảo luyện tập, không phải điểm thi chính thức."],
            ["Tôi được chấm miễn phí bao nhiêu lần?", "Mỗi ngày 7 lượt miễn phí trong thời gian dùng thử; sau đó dùng gói Pro."],
          ].map(([q, a]) => (
            <div key={q} className="rounded-card border border-line bg-surface p-4">
              <b className="block text-sm">{q}</b>
              <p className="text-sm text-muted mt-1">{a}</p>
            </div>
          ))}
        </div>
      </section>

      <footer className="border-t border-line bg-surface">
        <div className="max-w-6xl mx-auto px-4 py-6 flex flex-wrap gap-4 justify-between text-sm text-muted">
          <div>
            <b className="text-ink">EnglaVox</b>
            <p className="max-w-sm mt-1">Luyện và chấm IELTS Speaking. Điểm do AI ước tính, chỉ để tham khảo khi luyện tập.</p>
          </div>
          <div className="flex gap-6">
            <Link href="/pricing" className="hover:text-ink">Bảng giá</Link>
            <Link href="/account" className="hover:text-ink">Tài khoản</Link>
            <Link href="/login" className="hover:text-ink">Đăng nhập</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
