"use client";

import { Moon, PhoneCall, Sun } from "lucide-react";
import { LANGS, t } from "@/lib/aed/i18n";
import { cn, formatHktTime } from "@/lib/aed/format";
import type { Lang } from "@/lib/aed/types";

interface HeaderProps {
  lang: Lang;
  onLang: (lang: Lang) => void;
  dark: boolean;
  onToggleTheme: () => void;
  source: "live" | "fallback" | null;
  fetchedAt: string | null;
  onOpenEmergency: () => void;
}

function HeartPulseMark() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5 drop-shadow-sm sm:h-[22px] sm:w-[22px]">
      <path
        d="M12 20.6C6.2 16.9 2.8 13.2 2.8 9.2 2.8 6.4 5 4.2 7.7 4.2c1.5 0 3 .7 4.3 2.1 1.3-1.4 2.8-2.1 4.3-2.1 2.7 0 4.9 2.2 4.9 5 0 4-3.4 7.7-9.2 11.4Z"
        fill="currentColor"
      />
      <path
        d="M4.6 11.2h4.2l1.6-3.2 2.5 6.2 1.4-3h5.1"
        fill="none"
        stroke="#dc2626"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function Header({
  lang,
  onLang,
  dark,
  onToggleTheme,
  source,
  fetchedAt,
  onOpenEmergency,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-[1100] border-b border-aed-100/80 bg-white/88 shadow-[0_6px_24px_-20px_rgba(185,28,28,0.55)] backdrop-blur-md dark:border-night-600 dark:bg-night-900/92">
      <div className="mx-auto flex w-full max-w-[1440px] flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2.5 sm:px-5">
        <div className="flex w-full min-w-0 items-center gap-2.5 sm:w-auto sm:flex-1">
          <span className="brand-tile relative grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-aed-400 via-aed-600 to-aed-800 text-white shadow-red sm:h-10 sm:w-10">
            <HeartPulseMark />
            <span className="brand-ring" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h1 className="text-[14px] font-extrabold leading-tight tracking-tight text-ink-900 dark:text-slate-50 min-[380px]:text-[15px] sm:text-[19px]">
              <span aria-hidden="true" className="mr-1">
                🫀
              </span>{" "}
              香港 AED 急救雷達 · AEDPulse HK
            </h1>
            <p className="hidden text-[11px] font-medium leading-snug text-slate-500 dark:text-slate-400 sm:block sm:text-[11.5px]">
              {t(lang, "tagline")}
            </p>
          </div>
        </div>

        <div className="ml-auto flex flex-wrap items-center justify-end gap-1.5 sm:gap-2">
          <span
            data-testid="mode-badge"
            data-mode={source ?? "loading"}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold",
              source === "fallback"
                ? "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300"
                : "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300",
            )}
          >
            <span className={cn("relative flex h-2 w-2", source === "live" && "live-dot")}>
              <span className="h-2 w-2 rounded-full bg-current" />
            </span>
            <span className="hidden min-[360px]:inline">
              {source === "fallback" ? t(lang, "fallback") : t(lang, "live")}
            </span>
            {fetchedAt && (
              <span data-testid="fetched-at" className="hidden font-semibold tabular-nums opacity-70 md:inline">
                {t(lang, "updatedAt", { time: formatHktTime(fetchedAt) })}
              </span>
            )}
          </span>

          <button
            type="button"
            data-testid="emergency-open"
            onClick={onOpenEmergency}
            className="emergency-btn hidden items-center gap-1.5 rounded-full bg-gradient-to-r from-aed-600 via-aed-600 to-aed-700 px-3.5 py-1.5 text-[12.5px] font-extrabold text-white shadow-red transition-transform duration-150 hover:brightness-110 active:scale-95 sm:inline-flex"
          >
            <PhoneCall className="h-3.5 w-3.5" aria-hidden="true" />
            {t(lang, "emergencyOpen")}
          </button>

          <div
            role="group"
            aria-label={t(lang, "switchLang")}
            className="inline-flex items-center rounded-full border border-slate-200 bg-white p-0.5 shadow-chip dark:border-night-600 dark:bg-night-800"
          >
            {LANGS.map((l) => (
              <button
                key={l.id}
                type="button"
                data-testid={`lang-${l.id}`}
                aria-pressed={lang === l.id}
                aria-label={l.full}
                title={l.full}
                onClick={() => onLang(l.id)}
                className={cn(
                  "rounded-full px-2.5 py-1 text-[11.5px] font-bold transition-all duration-200 active:scale-95",
                  lang === l.id
                    ? "bg-aed-600 text-white shadow-red"
                    : "text-slate-600 hover:bg-aed-50 hover:text-aed-700 dark:text-slate-300 dark:hover:bg-night-700 dark:hover:text-aed-200",
                )}
              >
                {l.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            data-testid="theme-toggle"
            onClick={onToggleTheme}
            aria-label={t(lang, "switchTheme")}
            aria-pressed={dark}
            title={t(lang, "switchTheme")}
            className="grid h-8 w-8 place-items-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-chip transition-all duration-200 hover:border-aed-300 hover:text-aed-700 active:scale-90 dark:border-night-600 dark:bg-night-800 dark:text-amber-300 dark:hover:border-aed-500/50"
          >
            {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </div>
    </header>
  );
}
