"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { listMistakes, updateMistakeStatusApi, type ApiMistake } from "@/features/learner/api";
import { Card } from "@/shared/ui/ui";
import { CheckIcon, CloseIcon, MicIcon, SparklesIcon, VocabIcon } from "@/shared/ui/Icons";

type TypeFilter = "all" | "pronunciation" | "grammar" | "vocabulary";
type StatusFilter = "open" | "all" | "resolved" | "ignored";
type DatePreset = "all" | "7d" | "30d" | "custom";

const TYPE_OPTIONS: { value: TypeFilter; label: string }[] = [
  { value: "all", label: "Tất cả" },
  { value: "pronunciation", label: "Phát âm" },
  { value: "grammar", label: "Ngữ pháp" },
  { value: "vocabulary", label: "Từ vựng" },
];

const STATUS_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: "open", label: "Đang cần sửa" },
  { value: "all", label: "Tất cả" },
  { value: "resolved", label: "Đã xử lý" },
  { value: "ignored", label: "Bỏ qua" },
];

const DATE_OPTIONS: { value: DatePreset; label: string }[] = [
  { value: "all", label: "Mọi thời gian" },
  { value: "7d", label: "7 ngày qua" },
  { value: "30d", label: "30 ngày qua" },
  { value: "custom", label: "Tùy chọn" },
];

function typeMeta(type: ApiMistake["type"]) {
  if (type === "pronunciation") {
    return {
      label: "Phát âm",
      icon: <MicIcon size={13} />,
      chip: "bg-[#f3e8ff] text-[#6d28d9] dark:bg-[#2e1065] dark:text-[#c4b5fd]",
    };
  }
  if (type === "vocabulary") {
    return {
      label: "Từ vựng",
      icon: <VocabIcon size={13} />,
      chip: "bg-[#fff7ed] text-[#b45309] dark:bg-[#431e11] dark:text-[#fdba74]",
    };
  }
  return {
    label: "Ngữ pháp",
    icon: null,
    chip: "bg-[#eff6ff] text-[#1d4ed8] dark:bg-[#172554] dark:text-[#93c5fd]",
  };
}

function statusMeta(status: ApiMistake["status"]) {
  if (status === "resolved") return { label: "Đã xử lý", chip: "bg-brand-soft text-brand-deep" };
  if (status === "ignored") return { label: "Bỏ qua", chip: "bg-surface-3 text-muted" };
  return { label: "Đang cần sửa", chip: "bg-amber-soft text-amber-deep" };
}

function partParam(part: string) {
  if (part === "Part 2") return "2";
  if (part === "Part 3") return "3";
  return "1";
}

function dateRange(preset: DatePreset, fromDate: string, toDate: string) {
  if (preset === "all") return { from: undefined, to: undefined };
  if (preset === "7d" || preset === "30d") {
    const days = preset === "7d" ? 7 : 30;
    return {
      from: new Date(Date.now() - days * 86_400_000).toISOString(),
      to: undefined,
    };
  }
  return {
    from: fromDate ? new Date(`${fromDate}T00:00:00`).toISOString() : undefined,
    to: toDate ? new Date(`${toDate}T23:59:59.999`).toISOString() : undefined,
  };
}

function evidenceChips(mistake: ApiMistake) {
  const evidence = mistake.evidence ?? {};
  const chips: string[] = [];
  if (typeof evidence.ipa === "string" && evidence.ipa) chips.push(evidence.ipa);
  if (typeof evidence.score === "number") chips.push(`Điểm ${evidence.score}/100`);
  if (mistake.occurrences > 1) chips.push(`Lặp lại ${mistake.occurrences} lần`);
  if (typeof evidence.suggested === "string") chips.push(`Gợi ý: ${evidence.suggested}`);
  if (typeof evidence.original_sentence === "string" && typeof evidence.corrected_sentence === "string") {
    chips.push("Có câu gốc và câu sửa");
  }
  return chips.slice(0, 4);
}

export default function MistakesPage() {
  const queryClient = useQueryClient();
  const [type, setType] = useState<TypeFilter>("all");
  const [status, setStatus] = useState<StatusFilter>("open");
  const [datePreset, setDatePreset] = useState<DatePreset>("all");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);

  const range = useMemo(
    () => dateRange(datePreset, fromDate, toDate),
    [datePreset, fromDate, toDate]
  );
  const query = useQuery({
    queryKey: ["mistakes", type, status, range.from, range.to],
    queryFn: () =>
      listMistakes({
        type: type === "all" ? undefined : type,
        status,
        from: range.from,
        to: range.to,
      }),
    staleTime: 20_000,
  });
  const mutation = useMutation({
    mutationFn: (input: { id: string; status: "open" | "resolved" | "ignored" }) =>
      updateMistakeStatusApi(input.id, input.status),
    onMutate: (input) => {
      setPendingId(input.id);
      setMessage(null);
    },
    onSuccess: (updated) => {
      const label = statusMeta(updated.status).label;
      setMessage(`Đã chuyển “${updated.title}” sang ${label.toLowerCase()}.`);
      void queryClient.invalidateQueries({ queryKey: ["mistakes"] });
      void queryClient.invalidateQueries({ queryKey: ["srs-queue"] });
    },
    onError: () => {
      setMessage("Chưa cập nhật được trạng thái lỗi. Vui lòng thử lại.");
    },
    onSettled: () => setPendingId(null),
  });

  const data = query.data;
  const items = data?.items ?? [];
  const counts = data?.counts;
  const refreshingError = query.isError && Boolean(data);

  const changeStatus = (id: string, next: "open" | "resolved" | "ignored") => {
    mutation.mutate({ id, status: next });
  };

  return (
    <div className="max-w-6xl">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-ink">Sổ lỗi</h1>
          <p className="mt-1 text-sm text-muted">
            Những lỗi từ các bài đã chấm, gom theo cách bạn cần sửa.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {counts && (
            <>
              <span className="rounded-full bg-amber-soft px-3 py-1.5 text-xs font-extrabold text-amber-deep">
                {counts.open} đang cần sửa
              </span>
              <span className="rounded-full bg-brand-soft px-3 py-1.5 text-xs font-extrabold text-brand-deep">
                {counts.resolved} đã xử lý
              </span>
            </>
          )}
          <Link
            href="/practice"
            className="rounded-xl bg-brand px-3.5 py-2 text-xs font-bold text-white"
          >
            Luyện nói ngay
          </Link>
        </div>
      </div>

      <Card className="mb-4 p-4">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="w-[74px] text-[11px] font-bold text-muted">Loại</span>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Lọc theo loại lỗi">
              {TYPE_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={type === option.value}
                  onClick={() => setType(option.value)}
                  className={`rounded-full px-3 py-1.5 text-xs font-bold ${
                    type === option.value
                      ? "bg-brand text-white"
                      : "border border-line bg-surface text-muted hover:text-ink"
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="w-[74px] text-[11px] font-bold text-muted">Trạng thái</span>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Lọc theo trạng thái">
              {STATUS_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={status === option.value}
                  onClick={() => setStatus(option.value)}
                  className={`rounded-full px-3 py-1.5 text-xs font-bold ${
                    status === option.value
                      ? "bg-brand text-white"
                      : "border border-line bg-surface text-muted hover:text-ink"
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="w-[74px] text-[11px] font-bold text-muted">Thời gian</span>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Lọc theo thời gian">
              {DATE_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={datePreset === option.value}
                  onClick={() => setDatePreset(option.value)}
                  className={`rounded-full px-3 py-1.5 text-xs font-bold ${
                    datePreset === option.value
                      ? "bg-brand text-white"
                      : "border border-line bg-surface text-muted hover:text-ink"
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
            {datePreset === "custom" && (
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                <label className="inline-flex items-center gap-1">
                  Từ
                  <input
                    type="date"
                    value={fromDate}
                    aria-label="Từ ngày"
                    onChange={(event) => setFromDate(event.target.value)}
                    className="rounded-lg border border-line bg-surface px-2 py-1.5 text-xs text-ink"
                  />
                </label>
                <label className="inline-flex items-center gap-1">
                  Đến
                  <input
                    type="date"
                    value={toDate}
                    aria-label="Đến ngày"
                    onChange={(event) => setToDate(event.target.value)}
                    className="rounded-lg border border-line bg-surface px-2 py-1.5 text-xs text-ink"
                  />
                </label>
              </div>
            )}
          </div>
        </div>
      </Card>

      {message && (
        <div
          role={message.startsWith("Chưa") ? "alert" : "status"}
          className={`mb-4 rounded-xl border px-4 py-3 text-sm font-semibold ${
            message.startsWith("Chưa")
              ? "border-danger/40 bg-danger-soft text-danger"
              : "border-brand/30 bg-brand-soft text-brand-deep"
          }`}
        >
          {message}
        </div>
      )}

      {refreshingError && (
        <div className="mb-4 rounded-xl border border-amber/40 bg-amber-soft px-4 py-3 text-xs font-semibold text-amber-deep">
          Không làm mới được Sổ lỗi. Dữ liệu đã tải vẫn được giữ nguyên; bạn có thể thử lại.
          <button
            type="button"
            onClick={() => void query.refetch()}
            className="ml-2 font-extrabold underline"
          >
            Thử lại
          </button>
        </div>
      )}

      {query.isLoading ? (
        <div className="space-y-3">
          {[0, 1, 2].map((index) => (
            <Card key={index} className="p-5">
              <div className="skeleton h-5 w-1/3" />
              <div className="mt-3 skeleton h-4 w-2/3" />
              <div className="mt-4 skeleton h-9 w-60 rounded-xl" />
            </Card>
          ))}
        </div>
      ) : query.isError && !data ? (
        <Card className="p-6">
          <div role="alert">
            <div className="flex items-center gap-2 text-base font-extrabold text-danger">
              <CloseIcon size={18} /> Chưa tải được Sổ lỗi
            </div>
            <p className="mt-2 text-sm text-muted">
              Kết nối hoặc máy chủ đang gián đoạn. Các bài chấm và lỗi của bạn không bị thay đổi.
            </p>
            <button
              type="button"
              onClick={() => void query.refetch()}
              className="mt-4 rounded-xl bg-brand px-4 py-2.5 text-sm font-bold text-white"
            >
              Thử lại
            </button>
          </div>
        </Card>
      ) : items.length === 0 ? (
        <Card className="p-8 text-center">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-brand-soft text-brand-deep">
            <SparklesIcon size={26} />
          </div>
          <h2 className="mt-3 text-lg font-extrabold text-ink">
            {counts && counts.total > 0 ? "Không có lỗi khớp bộ lọc" : "Chưa có lỗi nào"}
          </h2>
          <p className="mx-auto mt-1 max-w-md text-sm leading-relaxed text-muted">
            {counts && counts.total > 0
              ? "Thử đổi loại, trạng thái hoặc khoảng thời gian để xem các lỗi khác."
              : "Sau khi bạn luyện nói và bài được chấm, lỗi phát âm, ngữ pháp và từ vựng sẽ xuất hiện ở đây."}
          </p>
          {counts && counts.total > 0 ? (
            <button
              type="button"
              onClick={() => {
                setType("all");
                setStatus("all");
                setDatePreset("all");
              }}
              className="mt-4 rounded-xl border border-line bg-surface px-4 py-2.5 text-sm font-bold text-ink"
            >
              Xóa bộ lọc
            </button>
          ) : (
            <Link
              href="/practice"
              className="mt-4 inline-flex rounded-xl bg-brand px-4 py-2.5 text-sm font-bold text-white"
            >
              Luyện nói ngay
            </Link>
          )}
        </Card>
      ) : (
        <div className="space-y-3" role="list" aria-label="Danh sách lỗi">
          {items.map((mistake) => {
            const typeInfo = typeMeta(mistake.type);
            const statusInfo = statusMeta(mistake.status);
            const chips = evidenceChips(mistake);
            const pending = pendingId === mistake.id;
            return (
              <article key={mistake.id} role="listitem" className="rounded-card border border-line bg-surface p-4 lg:p-5">
                <div className="flex flex-wrap items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-extrabold ${typeInfo.chip}`}>
                        {typeInfo.icon} {typeInfo.label}
                      </span>
                      <h2 className="text-[15px] font-extrabold text-ink">{mistake.title}</h2>
                      <span className={`rounded-full px-2.5 py-1 text-[11px] font-extrabold ${statusInfo.chip}`}>
                        {statusInfo.label}
                      </span>
                    </div>
                    <div className="mt-2 text-xs text-muted">
                      Từ bài: {mistake.source_question}
                      <span className="mx-1.5">·</span>
                      {mistake.source_part}
                      <span className="mx-1.5">·</span>
                      {new Date(mistake.last_seen_at).toLocaleDateString("vi-VN")}
                    </div>
                    {mistake.explanation && (
                      <p className="mt-2 text-sm leading-relaxed text-ink">{mistake.explanation}</p>
                    )}
                    {chips.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {chips.map((chip) => (
                          <span
                            key={chip}
                            className="rounded-full border border-line bg-surface-2 px-2.5 py-1 text-[11px] font-bold text-muted"
                          >
                            {chip}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-4">
                  <Link
                    href={`/practice?part=${partParam(mistake.source_part)}&q=${encodeURIComponent(
                      mistake.source_question
                    )}&retry=${encodeURIComponent(mistake.source_job_id)}&fix=${encodeURIComponent(mistake.id)}`}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-3.5 py-2 text-xs font-bold text-white"
                  >
                    <SparklesIcon size={14} /> Luyện lỗi này
                  </Link>
                  <Link
                    href={`/history?view=${encodeURIComponent(mistake.source_job_id)}`}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-surface px-3.5 py-2 text-xs font-bold text-ink"
                  >
                    Xem bài gốc
                  </Link>
                  {mistake.status === "open" ? (
                    <>
                      <button
                        type="button"
                        disabled={pending}
                        onClick={() => changeStatus(mistake.id, "resolved")}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-surface px-3.5 py-2 text-xs font-bold text-ink disabled:opacity-50"
                      >
                        <CheckIcon size={14} /> Đã xử lý
                      </button>
                      <button
                        type="button"
                        disabled={pending}
                        onClick={() => changeStatus(mistake.id, "ignored")}
                        className="rounded-xl px-3 py-2 text-xs font-bold text-muted hover:bg-surface-3 disabled:opacity-50"
                      >
                        Bỏ qua
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => changeStatus(mistake.id, "open")}
                      className="rounded-xl border border-line bg-surface px-3.5 py-2 text-xs font-bold text-ink disabled:opacity-50"
                    >
                      Mở lại
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
