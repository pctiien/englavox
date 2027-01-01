"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Card, PageTitle } from "@/shared/ui/ui";
import { EnglaVoxMascotRun } from "@/shared/ui/EnglaVoxMascot";
import { listMockSessions } from "@/features/mock/lib/mock";
import { useHistoryLayer } from "@/shared/hooks/useHistoryLayer";

const MODES = [
  { id: "full", name: "Full test", desc: "Part 1, 2, 3 như thi thật · 10 câu", mins: "11–14 phút", hot: true },
  { id: "part1", name: "Part 1", desc: "Câu hỏi ngắn · 6 câu", mins: "4–5 phút" },
  { id: "part2", name: "Part 2", desc: "Cue card · 1 cue card", mins: "3–4 phút" },
  { id: "part23", name: "Part 2 + 3", desc: "Cue card và thảo luận · 4 câu", mins: "7–8 phút" },
];

const QUESTION_COUNTS = [2, 3, 4, 5, 6, 7, 8, 9];

interface MockConfig {
  count: number;
  handsFree: boolean;
  seconds: number;
  voice: string;
}

export default function MockPage() {
  const router = useRouter();
  const [configMode, setConfigMode] = useState<string | null>(null);
  const [cfg, setCfg] = useState<MockConfig>({ count: 6, handsFree: false, seconds: 40, voice: "en-US" });
  const sessions = typeof window !== "undefined" ? listMockSessions() : [];

  useHistoryLayer(Boolean(configMode), () => setConfigMode(null), "mock-config");

  const start = () => {
    if (!configMode) return;
    const q = new URLSearchParams({
      mode: configMode,
      count: String(cfg.count),
      handsFree: String(cfg.handsFree),
      seconds: String(cfg.seconds),
      voice: cfg.voice,
    });
    router.push(`/mock/run?${q.toString()}`);
  };

  return (
    <div className="max-w-5xl">
      <PageTitle title="Thi thử" sub="Giám khảo hỏi, bạn trả lời liền mạch như phòng thi." />

      {sessions.length > 0 && (
        <Card className="p-4 mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs text-muted">Đang làm dở</div>
            <b>
              {sessions[0].mode === "full" ? "Full test" : sessions[0].mode.replace("part", "Part ")} ·{" "}
              {sessions[0].questions.length} câu
            </b>
          </div>
          <button
            type="button"
            onClick={() => router.push(`/mock/result/${sessions[0].id}`)}
            className="rounded-xl bg-brand text-white px-4 py-2 text-sm font-semibold"
          >
            Xem kết quả
          </button>
        </Card>
      )}

      <div className="grid md:grid-cols-2 gap-4">
        {MODES.map((m) => (
          <div
            key={m.id}
            className={`rounded-card bg-surface p-5 border ${m.hot ? "border-brand shadow-card" : "border-line"}`}
          >
            <div className="flex items-center justify-between gap-2 mb-1">
              <b>{m.name}</b>
              <span className="rounded-full bg-brand-soft text-brand-deep text-xs font-bold px-2.5 py-1">
                {m.mins}
              </span>
            </div>
            <p className="text-sm text-muted mb-3">{m.desc}</p>
            <button
              type="button"
              onClick={() => {
                setConfigMode(m.id);
                setCfg({
                  count: m.id === "full" ? 10 : m.id === "part1" ? 6 : m.id === "part2" ? 1 : 4,
                  handsFree: false,
                  seconds: 40,
                  voice: "en-US",
                });
              }}
              className={`w-full rounded-xl py-2.5 text-sm font-semibold ${
                m.hot ? "bg-brand text-white" : "border border-line"
              }`}
            >
              Bắt đầu
            </button>
          </div>
        ))}
      </div>

      <h2 className="text-lg font-extrabold mt-7 mb-3">Bài đã thi</h2>
      {sessions.length === 0 ? (
        <Card className="p-5">
          <b className="block text-sm font-extrabold text-ink">Chưa có bài nào</b>
          <p className="mt-1 text-sm text-muted">Thử Part 1 trước, chỉ mất chừng 5 phút.</p>
          <div className="mt-4 w-full">
            <EnglaVoxMascotRun state="impatient" height={116} className="w-full" />
          </div>
        </Card>
      ) : (
        <div className="space-y-2">
          {sessions.slice(0, 5).map((s) => (
            <Card key={s.id} className="p-4 flex items-center justify-between gap-3">
              <div className="text-sm">
                <b className="capitalize">{s.mode}</b> · {new Date(s.createdAt).toLocaleString("vi-VN")}
              </div>
              <button
                type="button"
                onClick={() => router.push(`/mock/result/${s.id}`)}
                className="text-sm font-semibold text-brand-deep"
              >
                Xem →
              </button>
            </Card>
          ))}
        </div>
      )}

      {configMode && (
        <div className="fixed inset-0 z-30 bg-[rgba(15,23,42,.4)] grid place-items-center px-4">
          <div className="w-full max-w-[520px] rounded-card bg-surface p-5 shadow-card">
            <h3 className="font-extrabold text-lg mb-1">
              {MODES.find((m) => m.id === configMode)?.name} — Thi thử
            </h3>
            <p className="text-xs text-muted mb-4">
              Ghi âm trả lời, AI chấm 4 tiêu chí như thi thật.
            </p>

            {configMode === "part1" || configMode === "part23" ? (
              <div className="mb-4">
                <label className="text-xs font-semibold text-muted">Số câu hỏi</label>
                <div className="flex flex-wrap gap-2 mt-1.5">
                  {QUESTION_COUNTS.map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setCfg((c) => ({ ...c, count: n }))}
                      className={`w-9 h-9 rounded-lg text-sm font-semibold ${
                        cfg.count === n ? "bg-amber text-ink" : "bg-brand-soft text-brand-deep"
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            <div className="mb-4">
              <label className="text-xs font-semibold text-muted">Giọng giám khảo</label>
              <div className="flex gap-2 mt-1.5">
                {[
                  ["en-US", "Giọng Mỹ"],
                  ["en-GB", "Giọng Anh"],
                ].map(([v, label]) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setCfg((c) => ({ ...c, voice: v }))}
                    className={`rounded-lg px-3 py-2 text-sm font-semibold ${
                      cfg.voice === v ? "bg-amber-soft text-amber-deep" : "border border-line"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mb-4">
              <label htmlFor="mock-seconds" className="text-xs font-semibold text-muted">
                Giới hạn thời gian mỗi câu: <b className="text-ink">{cfg.seconds}s</b>
              </label>
              <input
                id="mock-seconds"
                type="range"
                min={20}
                max={180}
                step={5}
                value={cfg.seconds}
                onChange={(e) => setCfg((c) => ({ ...c, seconds: Number(e.target.value) }))}
                className="w-full mt-1.5"
              />
            </div>

            <label className="flex items-center gap-2 text-sm mb-5">
              <input
                type="checkbox"
                checked={cfg.handsFree}
                onChange={(e) => setCfg((c) => ({ ...c, handsFree: e.target.checked }))}
              />
              Thi rảnh tay <span className="text-xs text-muted">(nói xong tự gửi)</span>
            </label>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setConfigMode(null)}
                className="flex-1 rounded-xl border border-line py-2.5 text-sm font-semibold"
              >
                Thoát
              </button>
              <button
                type="button"
                onClick={start}
                className="flex-1 rounded-xl bg-brand text-white py-2.5 text-sm font-semibold"
              >
                Bắt đầu
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
