import type { ApiPracticeDrill } from "@/features/learner/api";

export function partParam(part?: string | null) {
  if (part === "Part 2") return "2";
  if (part === "Part 3") return "3";
  return "1";
}

export function fullRetryHref(drill: ApiPracticeDrill) {
  return `/practice?part=${partParam(drill.source_part)}&q=${encodeURIComponent(
    drill.source_question
  )}&retry=${encodeURIComponent(drill.source_job_id)}&fix=${encodeURIComponent(drill.mistake_id)}`;
}

export function drillTypeLabel(type: ApiPracticeDrill["type"] | null | undefined) {
  if (type === "pronunciation") return "Phát âm";
  if (type === "grammar") return "Ngữ pháp";
  if (type === "vocabulary") return "Từ vựng";
  return "Luyện lỗi";
}

export function drillTypeChipClass(type: ApiPracticeDrill["type"] | null | undefined) {
  if (type === "pronunciation") {
    return "bg-[#f3e8ff] text-[#6d28d9] dark:bg-[#2e1065] dark:text-[#c4b5fd]";
  }
  if (type === "grammar") {
    return "bg-[#eff6ff] text-[#1d4ed8] dark:bg-[#172554] dark:text-[#93c5fd]";
  }
  if (type === "vocabulary") {
    return "bg-[#fff7ed] text-[#b45309] dark:bg-[#431e11] dark:text-[#fdba74]";
  }
  return "bg-surface-3 text-muted";
}

export function drillKindLabel(kind: string) {
  if (kind === "minimal_contrast") return "Phân biệt";
  if (kind === "fill_blank") return "Điền vào câu";
  if (kind === "error_surgery") return "Chỉ ra lỗi";
  if (kind === "rewrite") return "Viết lại";
  if (kind === "sentence_upgrade") return "Sentence upgrade";
  if (kind === "context_clue") return "Ngữ cảnh";
  return "Luyện tập";
}
