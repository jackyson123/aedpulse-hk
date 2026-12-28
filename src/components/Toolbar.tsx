"use client";

import { LocateFixed, Search, Star, X } from "lucide-react";
import { DISTRICTS, districtName } from "@/lib/aed/districts";
import { cn, formatCount } from "@/lib/aed/format";
import { t } from "@/lib/aed/i18n";
import type { DistrictCode, Lang } from "@/lib/aed/types";

export type GpsState = "idle" | "locating" | "ok" | "denied" | "unsupported";

interface ToolbarProps {
  lang: Lang;
  query: string;
  onQuery: (value: string) => void;
  district: DistrictCode | "all";
  onDistrict: (value: DistrictCode | "all") => void;
  only24h: boolean;
  onOnly24h: (v: boolean) => void;
  onlyPublic: boolean;
  onOnlyPublic: (v: boolean) => void;
  onlyStreet: boolean;
  onOnlyStreet: (v: boolean) => void;
  onlyFav: boolean;
  onOnlyFav: (v: boolean) => void;
  favCount: number;
  onLocate: () => void;
  gpsState: GpsState;
  filteredCount: number;
  totalCount: number;
  byDistrict: Record<string, number>;
  onClearFilters: () => void;
  hasActiveFilter: boolean;
}

function Chip({
  active,
  onClick,
  testId,
  children,
  tone = "red",
}: {
  active: boolean;
  onClick: () => void;
  testId: string;
  children: React.ReactNode;
  tone?: "red" | "green" | "sky" | "amber";
}) {
  const activeClass =
    tone === "green"
      ? "border-emerald-500 bg-emerald-500 text-white shadow-green"
      : tone === "sky"
        ? "border-sky-500 bg-sky-500 text-white shadow-chip"
        : tone === "amber"
          ? "border-amber-500 bg-amber-500 text-white shadow-chip"
          : "border-aed-600 bg-aed-600 text-white shadow-red";
  return (
    <button
      type="button"
      data-testid={testId}
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-[12px] font-bold transition-all duration-200 active:scale-95",
        active
          ? activeClass
          : "border-slate-200 bg-white text-slate-600 hover:border-aed-300 hover:text-aed-700 dark:border-night-600 dark:bg-night-800 dark:text-slate-300 dark:hover:border-aed-500/50 dark:hover:text-aed-200",
      )}
    >
      {children}
    </button>
  );
}

export default function Toolbar(props: ToolbarProps) {
  const {
    lang,
    query,
    onQuery,
    district,
    onDistrict,
    only24h,
    onOnly24h,
    onlyPublic,
    onOnlyPublic,
    onlyStreet,
    onOnlyStreet,
    onlyFav,
    onOnlyFav,
    favCount,
    onLocate,
    gpsState,
    filteredCount,
    totalCount,
    byDistrict,
    onClearFilters,
    hasActiveFilter,
  } = props;

  const gpsMessage =
    gpsState === "denied"
      ? t(lang, "gpsDenied")
      : gpsState === "unsupported"
        ? t(lang, "gpsUnsupported")
        : gpsState === "ok"
          ? t(lang, "gpsSuccess")
          : "";

  return (
    <section
      data-testid="toolbar"
      className="aed-card px-3 py-3 sm:px-4"
      aria-label="Search and filters"
    >
      <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center">
        <div className="relative min-w-0 flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            data-testid="aed-search"
            type="search"
            inputMode="search"
            value={query}
            onChange={(e) => onQuery(e.target.value)}
            placeholder={t(lang, "searchPlaceholder")}
            aria-label={t(lang, "searchPlaceholder")}
            className="w-full rounded-full border border-slate-200 bg-white py-2 pl-9 pr-9 text-[13px] font-medium text-ink-900 shadow-chip outline-none transition-colors placeholder:text-slate-400 focus:border-aed-400 focus:ring-2 focus:ring-aed-200 dark:border-night-600 dark:bg-night-800 dark:text-slate-100 dark:focus:border-aed-500 dark:focus:ring-aed-500/25"
          />
          {query && (
            <button
              type="button"
              data-testid="aed-search-clear"
              aria-label={t(lang, "searchClear")}
              title={t(lang, "searchClear")}
              onClick={() => onQuery("")}
              className="absolute right-2 top-1/2 grid h-6 w-6 -translate-y-1/2 place-items-center rounded-full text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 active:scale-90 dark:hover:bg-night-700 dark:hover:text-slate-200"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            data-testid="district-select"
            aria-label={t(lang, "districtLabel")}
            value={district}
            onChange={(e) => onDistrict(e.target.value as DistrictCode | "all")}
            className="aed-select min-w-0 flex-1 rounded-full border border-slate-200 bg-white py-2 pl-3 text-[12.5px] font-bold text-ink-800 shadow-chip outline-none transition-colors focus:border-aed-400 focus:ring-2 focus:ring-aed-200 dark:border-night-600 dark:bg-night-800 dark:text-slate-100 sm:flex-none"
          >
            <option value="all">{t(lang, "districtAll")}</option>
            {DISTRICTS.map((d) => (
              <option key={d.code} value={d.code}>
                {districtName(d.code, lang)}
                {byDistrict[d.code] ? ` (${formatCount(byDistrict[d.code])})` : ""}
              </option>
            ))}
          </select>

          <button
            type="button"
            data-testid="gps-button"
            onClick={onLocate}
            disabled={gpsState === "locating"}
            className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-sky-500 to-blue-600 px-3.5 py-2 text-[12.5px] font-extrabold text-white shadow-chip transition-all duration-200 hover:brightness-110 active:scale-95 disabled:opacity-70"
          >
            {gpsState === "locating" ? (
              <span className="loader-ring !h-3.5 !w-3.5 !border-2 !border-white/40 !border-t-white" aria-hidden="true" />
            ) : (
              <LocateFixed className="h-4 w-4" aria-hidden="true" />
            )}
            {gpsState === "locating" ? t(lang, "gpsLocating") : t(lang, "gpsButton")}
          </button>
        </div>
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        <Chip testId="filter-24h" active={only24h} onClick={() => onOnly24h(!only24h)} tone="green">
          <span className="h-2 w-2 rounded-full bg-current opacity-80" aria-hidden="true" />
          {t(lang, "filter24h")}
        </Chip>
        <Chip testId="filter-public" active={onlyPublic} onClick={() => onOnlyPublic(!onlyPublic)} tone="red">
          {t(lang, "filterPublic")}
        </Chip>
        <Chip testId="filter-street" active={onlyStreet} onClick={() => onOnlyStreet(!onlyStreet)} tone="sky">
          {t(lang, "filterStreet")}
        </Chip>
        <Chip testId="filter-fav" active={onlyFav} onClick={() => onOnlyFav(!onlyFav)} tone="amber">
          <Star className={cn("h-3.5 w-3.5", onlyFav && "fill-white")} aria-hidden="true" />
          {t(lang, "filterFav")}
          {favCount > 0 && (
            <span
              data-testid="fav-count"
              className="ml-0.5 rounded-full bg-black/15 px-1.5 py-0.5 text-[10px] font-extrabold tabular-nums"
            >
              {favCount}
            </span>
          )}
        </Chip>

        <span className="ml-auto flex items-center gap-2">
          {hasActiveFilter && (
            <button
              type="button"
              data-testid="clear-filters"
              onClick={onClearFilters}
              className="rounded-full px-2 py-1 text-[11.5px] font-bold text-aed-700 underline-offset-2 transition-colors hover:underline dark:text-aed-300"
            >
              {t(lang, "clearFilters")}
            </button>
          )}
          <span
            data-testid="result-count"
            className="rounded-full bg-slate-100 px-2.5 py-1 text-[11.5px] font-bold tabular-nums text-slate-600 dark:bg-night-700 dark:text-slate-200"
          >
            {t(lang, "resultCount", { shown: formatCount(filteredCount), total: formatCount(totalCount) })}
          </span>
        </span>
      </div>

      {gpsMessage && (
        <p
          data-testid="gps-status"
          className={cn(
            "mt-2 rounded-xl px-3 py-1.5 text-[11.5px] font-bold",
            gpsState === "ok"
              ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300"
              : "bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300",
          )}
        >
          {gpsMessage}
        </p>
      )}
    </section>
  );
}
