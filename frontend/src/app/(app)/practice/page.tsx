"use client";

import { useSearchParams } from "next/navigation";
import PracticePage from "@/features/practice/components/PracticePage";
import PracticeDrillPage from "@/features/practice/components/PracticeDrillPage";

export default function PracticeRoute() {
  const params = useSearchParams();
  const drill = params.get("drill");
  if (drill) {
    return <PracticeDrillPage mistakeId={drill} setParam={params.get("set")} />;
  }
  return <PracticePage />;
}
