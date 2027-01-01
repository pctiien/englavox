"use client";

import { useRef, type KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { getHistory } from "@/features/speaking/api";
import { listMockSessionsApi, listRoleplaySessionsApi } from "@/features/learner/api";

export type HistoryTab = "speaking" | "roleplay" | "mock";

const TABS: { key: HistoryTab; label: string }[] = [
  { key: "speaking", label: "Luyện nói" },
  { key: "roleplay", label: "Roleplay" },
  { key: "mock", label: "Thi thử" },
];

export default function HistoryTabs({ active }: { active: HistoryTab }) {
  const router = useRouter();
  const refs = useRef<Record<HistoryTab, HTMLButtonElement | null>>({
    speaking: null,
    roleplay: null,
    mock: null,
  });
  const speaking = useQuery({ queryKey: ["history"], queryFn: getHistory });
  const roleplay = useQuery({
    queryKey: ["learner-roleplay-sessions"],
    queryFn: listRoleplaySessionsApi,
  });
  const mock = useQuery({
    queryKey: ["learner-mock-sessions"],
    queryFn: listMockSessionsApi,
  });
  const counts: Record<HistoryTab, number | undefined> = {
    speaking: speaking.data?.length,
    roleplay: roleplay.data?.length,
    mock: mock.data?.length,
  };

  const hrefFor = (tab: HistoryTab) =>
    tab === "speaking" ? "/history" : `/history?tab=${tab}`;

  const go = (tab: HistoryTab, focus = false) => {
    if (focus) refs.current[tab]?.focus();
    if (tab === active) return;
    router.replace(hrefFor(tab), { scroll: false });
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const current = TABS.findIndex((tab) => tab.key === active);
    let next = current;
    if (event.key === "ArrowRight") next = (current + 1) % TABS.length;
    else if (event.key === "ArrowLeft") next = (current - 1 + TABS.length) % TABS.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = TABS.length - 1;
    else return;
    event.preventDefault();
    go(TABS[next].key, true);
  };

  return (
    <div
      role="tablist"
      aria-label="Loại lịch sử"
      onKeyDown={onKeyDown}
      className="mb-4 inline-flex max-w-full gap-0.5 overflow-x-auto rounded-full border border-line bg-surface-3 p-1"
    >
      {TABS.map((tab) => {
        const selected = tab.key === active;
        return (
          <button
            key={tab.key}
            ref={(node) => {
              refs.current[tab.key] = node;
            }}
            type="button"
            role="tab"
            id={`history-tab-${tab.key}`}
            aria-selected={selected}
            aria-controls="history-panel"
            tabIndex={selected ? 0 : -1}
            onClick={() => go(tab.key)}
            className={`inline-flex min-h-[44px] shrink-0 items-center gap-0.5 rounded-full px-2 py-2 text-[12px] font-bold transition-colors sm:min-h-0 sm:gap-1.5 sm:px-3.5 sm:text-[13px] ${
              selected
                ? "bg-surface text-brand-deep shadow-[0_1px_3px_rgba(15,23,42,0.1)]"
                : "text-muted hover:text-ink"
            }`}
          >
            {tab.label}
            {counts[tab.key] !== undefined && (
              <span
                className={`rounded-full px-1 py-px text-[10px] font-extrabold sm:px-1.5 sm:text-[10.5px] ${
                  selected
                    ? "bg-brand-soft text-brand-deep"
                    : "bg-surface text-muted"
                }`}
              >
                {counts[tab.key]}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
