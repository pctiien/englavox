"use client";

import { MoonIcon, SunIcon } from "@/shared/ui/Icons";
import { useTheme } from "./theme";

export function ThemeToggle({ className = "" }: { className?: string }) {
  const { theme, toggleTheme } = useTheme();
  const label = theme === "dark" ? "Chuyển sang nền sáng" : "Chuyển sang nền tối";
  return (
    <button
      type="button"
      onClick={toggleTheme}
      title={label}
      aria-label={label}
      className={`grid h-9 w-9 place-items-center rounded-full border border-line bg-surface-2 text-muted hover:text-ink hover:bg-surface-3 ${className}`}
    >
      {theme === "dark" ? <SunIcon size={17} /> : <MoonIcon size={17} />}
    </button>
  );
}
