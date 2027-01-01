"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { getStatus } from "@/features/speaking/api";
import type { SubmissionResult } from "@/shared/types";
import { getMockSession, type MockSession } from "@/features/mock/lib/mock";
import { BandRing, Card, CriterionChip, PageTitle, Skeleton } from "@/shared/ui/ui";
import { EnglaVoxMascot, type EnglaVoxMascotState } from "@/shared/ui/EnglaVoxMascot";

export default function MockResultPage() {
  const params = useParams<{ id: string }>();
  const [session, setSession] = useState<MockSession | null>(null);
  const [results, setResults] = useState<Record<number, SubmissionResult | null>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const s = getMockSession(params.id);
    setSession(s);
    setLoading(false);
    if (!s) return;
    (async () => {
      const entries: Record<number, SubmissionResult | null> = {};
      await Promise.all(
        s.answers.map(async (a, i) => {
          if (!a.jobId) {
            entries[i] = null;
            return;
          }
          try {
            const st = await getStatus(a.jobId);
            entries[i] = st.result ?? null;
          } catch {
            entries[i] = null;
          }
        })
      );
      setResults(entries);
    })();
  }, [params.id]);

  if (loading) {
    return (
      <div className="max-w-4xl space-y-3">
        <Skeleton className="h-20" />
        <Skeleton className="h-60" />
      </div>
    );
  }

  if (!session) {
    return (
      <div className="max-w-4xl">
        <PageTitle title="Không tìm thấy bài thi" />
        <Link href="/mock" className="text-brand-deep font-semibold">← Quay lại</Link>
      </div>
    );
  }

  const scored = Object.values(results).filter(Boolean) as SubmissionResult[];
  const overall =
    scored.length > 0
      ? scored.reduce((s, r) => s + r.grading.scores.overall, 0) / scored.length
      : null;
  const avg = (k: string) =>
    scored.length
      ? scored.reduce((s, r) => s + ((r.grading.scores as unknown as Record<string, number>)[k] ?? 0), 0) / scored.length
      : null;

  const weakest = (
    [
      ["fluency_coherence", "Trôi chảy"],
      ["lexical_resource", "Từ vựng"],
      ["grammatical_range_accuracy", "Ngữ pháp"],
      ["pronunciation", "Phát âm"],
    ] as [string, string][]
  )
    .map(([k, label]) => ({ k, label, v: avg(k) ?? 0 }))
    .sort((a, b) => a.v - b.v)[0];
  const mascotState: EnglaVoxMascotState =
    overall != null && overall >= 7.5 ? "victory" : overall != null && overall >= 6 ? "determined" : "grumpy";

  return (
    <div className="max-w-4xl">
      <PageTitle title="Kết quả thi thử" />

      <Card className="p-5 mb-4">
        <div className="flex flex-wrap items-center gap-5">
          <BandRing band={overall} />
          <div className="flex-1 min-w-[240px]">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
              <CriterionChip label="Trôi chảy" score={avg("fluency_coherence")} />
              <CriterionChip label="Từ vựng" score={avg("lexical_resource")} />
              <CriterionChip label="Ngữ pháp" score={avg("grammatical_range_accuracy")} />
              <CriterionChip label="Phát âm" score={avg("pronunciation")} />
            </div>
          </div>
          <EnglaVoxMascot
            state={mascotState}
            size={112}
            motion="pop"
            decorative={false}
            className="ml-auto hidden sm:block"
          />
        </div>
        <div className="mt-4 text-sm text-muted">
          Điểm yếu nhất: <b className="text-ink">{weakest.label}</b> —{" "}
          <Link href="/practice" className="text-brand-deep font-semibold">
            Luyện lại câu yếu nhất →
          </Link>
        </div>
      </Card>

      <div className="space-y-3">
        {session.answers.map((a, i) => {
          const r = results[i];
          return (
            <Card key={i} className="p-4">
              <div className="flex items-center gap-3">
                <span className="text-xs font-semibold text-muted">{a.part}</span>
                <span className="text-sm flex-1">{a.question}</span>
                {r ? (
                  <span className="rounded-full bg-brand-soft text-brand-deep px-2.5 py-1 text-xs font-bold tabular">
                    {r.grading.scores.overall.toFixed(1)}
                  </span>
                ) : (
                  <span className="text-xs text-muted">chưa có</span>
                )}
              </div>
            </Card>
          );
        })}
      </div>

      <div className="flex gap-3 mt-5">
        <Link href="/mock" className="flex-1 text-center rounded-xl border border-line py-2.5 font-semibold text-sm">
          Thi lại
        </Link>
        <Link href="/dashboard" className="flex-1 text-center rounded-xl bg-brand text-white py-2.5 font-semibold text-sm">
          Xong
        </Link>
      </div>
    </div>
  );
}
