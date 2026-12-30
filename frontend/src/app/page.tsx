"use client";

import Link from "next/link";
import { ThemeToggle } from "@/components/ThemeToggle";
import { FloatingDecor } from "@/components/ui";
import { BandRing, CriterionChip } from "@/components/ui";
import { useAuth } from "@/lib/auth";

export default function LandingPage() {
  const { token, ready } = useAuth();
  const loggedIn = ready && !!token;

  return (
    <div className="min-h-screen bg-page">
      {/* Top bar */}
      <header className="sticky top-0 z-20 bg-surface border-b border-line">
        <div className="max-w-6xl mx-auto h-14 px-4 flex items-center gap-4">
          <Link href="/" className="flex items-center gap-2 font-extrabold">
            <span className="w-7 h-7 rounded-lg bg-gradient-to-br from-brand to-[#22C55E] text-white grid place-items-center text-sm">L</span>
            Luyen Noi AI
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
      <section className="relative overflow-hidden">
        <FloatingDecor />
        <div className="max-w-6xl mx-auto px-4 py-10 md:py-14 grid md:grid-cols-[1.1fr_.9fr] gap-8 items-center relative">
          <div>
            <h1 className="text-[34px] md:text-[40px] leading-tight font-extrabold text-ink">
              Luyện nói IELTS.
              <br />
              <span className="text-brand">Sửa từng âm sai.</span>
            </h1>
            <p className="text-muted mt-3 max-w-lg">
              Ghi âm một câu trả lời để xem band ước tính, nghe lại từng từ và biết nên
              sửa gì ở lần nói tiếp theo.
            </p>
            <div className="flex flex-wrap items-center gap-3 mt-5">
              <Link href="/login" className="rounded-xl bg-brand text-white font-semibold px-5 py-3">
                Thử ngay, không cần đăng nhập
              </Link>
              <span className="text-sm text-muted">Đăng nhập nhận 3 lượt chấm miễn phí mỗi ngày</span>
            </div>
          </div>
          <div className="text-center relative">
            <div className="inline-flex flex-col items-center">
              <div className="flex gap-2">
                <div className="w-[80px] h-[80px] rounded-2xl border-2 border-line bg-surface grid place-items-center font-extrabold animate-floatY">6.0<small className="text-[10px] text-muted font-semibold block">Trôi chảy</small></div>
                <div className="w-[80px] h-[80px] rounded-2xl border-2 border-line bg-surface grid place-items-center font-extrabold animate-floatY [animation-delay:-1.2s]">6.5<small className="text-[10px] text-muted font-semibold block">Từ vựng</small></div>
              </div>
              <div className="flex items-center gap-2 my-2">
                <div className="w-[130px] h-[130px] rounded-full bg-gradient-to-br from-brand to-[#22C55E] text-white grid place-items-center font-extrabold text-2xl">6.5<small className="block text-[10px] text-white/85 font-semibold">Overall</small></div>
              </div>
              <div className="flex gap-2">
                <div className="w-[80px] h-[80px] rounded-2xl border-2 border-line bg-surface grid place-items-center font-extrabold">5.5<small className="text-[10px] text-muted font-semibold block">Ngữ pháp</small></div>
                <div className="w-[80px] h-[80px] rounded-2xl border-2 border-line bg-surface grid place-items-center font-extrabold">6.0<small className="text-[10px] text-muted font-semibold block">Phát âm</small></div>
              </div>
            </div>
          </div>
        </div>
        <div className="border-t border-line bg-surface-2">
          <div className="max-w-6xl mx-auto px-4 py-4 grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              ["3", "lượt chấm miễn phí / ngày"],
              ["4", "tiêu chí IELTS"],
              ["65‒185s", "giới hạn theo gói"],
              ["AI", "chấm điểm tức thì"],
            ].map(([v, l]) => (
              <div key={l}>
                <div className="text-[22px] font-extrabold">{v}</div>
                <div className="text-xs text-muted">{l}</div>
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
            ["Pro Tuần", "99.000đ", "7 ngày · không giới hạn"],
            ["Pro Tháng", "399.000đ", "30 ngày · không giới hạn"],
            ["Pro Năm", "499.000đ", "365 ngày · không giới hạn"],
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
            ["Tôi được chấm miễn phí bao nhiêu lần?", "Mỗi ngày 3 lượt miễn phí trong thời gian dùng thử; sau đó dùng credits hoặc gói Pro."],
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
            <b className="text-ink">Luyen Noi AI</b>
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
