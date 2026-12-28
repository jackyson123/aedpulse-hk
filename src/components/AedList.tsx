"use client";

import {
  Clock3,
  DoorOpen,
  ExternalLink,
  Footprints,
  MapPin,
  Navigation,
  Star,
  UserCheck,
  Users,
} from "lucide-react";
import { DISTRICT_BY_CODE, districtName } from "@/lib/aed/districts";
import { formatDistance, googleWalkingUrl } from "@/lib/aed/distance";
import { cn } from "@/lib/aed/format";
import { policyLabel, t } from "@/lib/aed/i18n";
import type { AedWithDistance, Lang } from "@/lib/aed/types";

interface AedListProps {
  items: AedWithDistance[];
  visibleCount: number;
  onShowMore: () => void;
  lang: Lang;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onShowOnMap: (id: string) => void;
  favIds: string[];
  onToggleFav: (id: string) => void;
  isRefUser: boolean;
  titleKey: string;
}

function Badge({
  tone,
  children,
}: {
  tone: "green" | "red" | "emerald" | "slate" | "sky";
  children: React.ReactNode;
}) {
  const tones: Record<string, string> = {
    green: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300",
    red: "border-aed-200 bg-aed-50 text-aed-700 dark:border-aed-500/30 dark:bg-aed-500/15 dark:text-aed-300",
    emerald:
      "border-emerald-200 bg-white text-emerald-700 dark:border-emerald-500/30 dark:bg-transparent dark:text-emerald-300",
    slate: "border-slate-200 bg-slate-50 text-slate-600 dark:border-night-600 dark:bg-night-800 dark:text-slate-300",
    sky: "border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/15 dark:text-sky-300",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2 py-[3px] text-[10.5px] font-extrabold leading-none",
        tones[tone],
      )}
    >
      {children}
    </span>
  );
}

export function toneOf(aed: Pick<AedWithDistance, "is24h" | "isPublic">): "green" | "red" | "slate" {
  if (!aed.isPublic) return "slate";
  return aed.is24h ? "green" : "red";
}

export function AedCard({
  aed,
  rank,
  lang,
  selected,
  onSelect,
  onShowOnMap,
  favourite,
  onToggleFav,
}: {
  aed: AedWithDistance;
  rank: number;
  lang: Lang;
  selected: boolean;
  onSelect: (id: string) => void;
  onShowOnMap: (id: string) => void;
  favourite: boolean;
  onToggleFav: (id: string) => void;
}) {
  const tone = toneOf(aed);
  const dotClass =
    tone === "green" ? "bg-emerald-500" : tone === "red" ? "bg-aed-600" : "bg-slate-400";
  const model = [aed.brand, aed.model].filter(Boolean).join(" ");
  return (
    <article
      id={`aed-card-${aed.id}`}
      data-testid="aed-card"
      data-aed-id={aed.id}
      data-tone={tone}
      data-selected={selected ? "true" : "false"}
      role="button"
      tabIndex={0}
      onClick={() => onSelect(aed.id)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect(aed.id);
        }
      }}
      className={cn(
        "aed-card aed-card-hover cursor-pointer p-3.5 outline-none sm:p-4",
        selected
          ? "border-aed-400 ring-2 ring-aed-500/60 dark:border-aed-500/70"
          : "focus-visible:border-aed-400 focus-visible:ring-2 focus-visible:ring-aed-300",
      )}
      style={{ animation: "riseIn 360ms cubic-bezier(0.16,1,0.3,1) both" }}
    >
      <div className="flex items-start gap-2.5">
        <span
          className={cn(
            "mt-0.5 inline-flex min-w-[34px] shrink-0 items-center justify-center gap-1 rounded-lg px-1.5 py-1 text-[11px] font-extrabold tabular-nums",
            tone === "green"
              ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
              : tone === "red"
                ? "bg-aed-50 text-aed-700 dark:bg-aed-500/15 dark:text-aed-300"
                : "bg-slate-100 text-slate-600 dark:bg-night-700 dark:text-slate-300",
          )}
        >
          {t(lang, "rankLabel", { n: rank })}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-start gap-2">
            <h3
              data-testid="aed-name"
              className="min-w-0 flex-1 text-[14.5px] font-extrabold leading-snug text-ink-900 dark:text-slate-50"
            >
              <span aria-hidden="true" className={cn("mr-1.5 inline-block h-2 w-2 rounded-full align-middle", dotClass)} />
              {aed.name}
            </h3>
            <button
              type="button"
              data-testid="fav-button"
              aria-pressed={favourite}
              aria-label={favourite ? t(lang, "favouriteRemove") : t(lang, "favouriteAdd")}
              title={favourite ? t(lang, "favouriteRemove") : t(lang, "favouriteAdd")}
              onClick={(e) => {
                e.stopPropagation();
                onToggleFav(aed.id);
              }}
              className={cn(
                "grid h-8 w-8 shrink-0 place-items-center rounded-full border transition-all duration-200 active:scale-90",
                favourite
                  ? "border-amber-300 bg-amber-50 text-amber-500 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-300"
                  : "border-slate-200 bg-white text-slate-400 hover:border-amber-300 hover:text-amber-500 dark:border-night-600 dark:bg-night-800 dark:hover:border-amber-500/40",
              )}
            >
              <Star className={cn("h-4 w-4", favourite && "fill-current")} aria-hidden="true" />
            </button>
          </div>

          <div className="mt-1.5 flex flex-wrap items-center gap-1">
            {aed.is24h ? (
              <Badge tone="green">
                <Clock3 className="h-3 w-3" aria-hidden="true" />
                {t(lang, "badge24h")}
              </Badge>
            ) : (
              <Badge tone="red">
                <Clock3 className="h-3 w-3" aria-hidden="true" />
                {t(lang, "badgeRestricted")}
              </Badge>
            )}
            {aed.isPublic ? (
              <Badge tone="emerald">{t(lang, "badgePublic")}</Badge>
            ) : (
              <Badge tone="slate">{t(lang, "badgeNonPublic")}</Badge>
            )}
            {aed.streetLevel ? <Badge tone="sky">{t(lang, "badgeStreet")}</Badge> : null}
            <Badge tone="slate">{districtName(aed.district, lang)}</Badge>
          </div>
        </div>
      </div>

      <div className="mt-2.5 space-y-1.5 pl-[44px]">
        <div
          data-testid="aed-distance"
          className="flex items-center gap-1.5 text-[12.5px] font-extrabold text-ink-800 dark:text-slate-100"
        >
          <Footprints className="h-3.5 w-3.5 shrink-0 text-aed-600 dark:text-aed-300" aria-hidden="true" />
          {t(lang, "walkEta", { m: formatDistance(aed.walkingMeters), min: aed.walkingMinutes })}
        </div>
        <div className="flex items-start gap-1.5 text-[12px] leading-snug text-slate-600 dark:text-slate-300">
          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
          <span>{aed.address || t(lang, "noAddress")}</span>
        </div>
        <div className="flex items-start gap-1.5 text-[12px] leading-snug text-slate-600 dark:text-slate-300">
          <DoorOpen className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
          <span>
            <span className="font-bold text-slate-500 dark:text-slate-400">{t(lang, "detailLabel")}：</span>
            {aed.detail || t(lang, "noDetail")}
          </span>
        </div>
        {!aed.is24h && aed.serviceHours ? (
          <div className="flex items-start gap-1.5 text-[12px] leading-snug text-aed-700 dark:text-aed-300">
            <Clock3 className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              <span className="font-bold">{t(lang, "hoursLabel")}：</span>
              {aed.serviceHours}
            </span>
          </div>
        ) : null}

        {selected ? (
          <div className="mt-2 grid gap-1.5 rounded-xl bg-slate-50 p-2.5 text-[11.5px] leading-snug text-slate-600 dark:bg-night-800 dark:text-slate-300 sm:grid-cols-2">
            <div className="flex items-start gap-1.5">
              <UserCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
              <span>
                <span className="font-bold">{t(lang, "operatorLabel")}：</span>
                {policyLabel(lang, aed.operator)}
              </span>
            </div>
            <div className="flex items-start gap-1.5">
              <Users className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
              <span>
                <span className="font-bold">{t(lang, "accessLabel")}：</span>
                {policyLabel(lang, aed.access)}
              </span>
            </div>
            {model ? (
              <div className="sm:col-span-2">
                <span className="font-bold">{t(lang, "brandLabel")}：</span>
                {model}
              </div>
            ) : null}
            {aed.remark ? (
              <div className="sm:col-span-2">
                <span className="font-bold">備註：</span>
                {aed.remark}
              </div>
            ) : null}
            <div className="sm:col-span-2">
              <span className="font-bold">{t(lang, "sourceLabel")}：</span>
              {aed.sources
                .map((s) => (s === "fsd" ? t(lang, "sourceFsd") : t(lang, "sourceCas")))
                .join(" ＋ ")}
              <span className="ml-2 text-slate-400">· {DISTRICT_BY_CODE[aed.district]?.zh ?? aed.district}</span>
            </div>
          </div>
        ) : null}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-1.5 pl-[44px]">
        <a
          data-testid="walk-link"
          href={googleWalkingUrl(aed)}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
          className="inline-flex items-center gap-1 rounded-full bg-aed-600 px-3 py-1.5 text-[11.5px] font-extrabold text-white shadow-red transition-all duration-200 hover:bg-aed-700 active:scale-95"
        >
          <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
          {t(lang, "walkingLink")}
          <ExternalLink className="h-3 w-3" aria-hidden="true" />
        </a>
        <button
          type="button"
          data-testid="show-on-map"
          onClick={(e) => {
            e.stopPropagation();
            onShowOnMap(aed.id);
          }}
          className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[11.5px] font-bold text-slate-600 shadow-chip transition-all duration-200 hover:border-aed-300 hover:text-aed-700 active:scale-95 dark:border-night-600 dark:bg-night-800 dark:text-slate-300"
        >
          <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
          {t(lang, "viewOnMap")}
        </button>
      </div>
    </article>
  );
}

export default function AedList({
  items,
  visibleCount,
  onShowMore,
  lang,
  selectedId,
  onSelect,
  onShowOnMap,
  favIds,
  onToggleFav,
  isRefUser,
  titleKey,
}: AedListProps) {
  const shown = items.slice(0, visibleCount);
  const rest = items.length - shown.length;
  return (
    <div data-testid="aed-list" className="flex flex-col">
      <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-slate-100 px-1 pb-2.5 dark:border-night-700">
        <h2 className="text-[14px] font-extrabold tracking-tight text-ink-900 dark:text-slate-50">
          {t(lang, titleKey)}
          <span className="ml-2 text-[11.5px] font-bold text-slate-500 dark:text-slate-400">
            {t(lang, "listShowing")}
          </span>
        </h2>
        <span
          data-testid="ref-label"
          className={cn(
            "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10.5px] font-bold",
            isRefUser
              ? "bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300"
              : "bg-slate-100 text-slate-500 dark:bg-night-700 dark:text-slate-300",
          )}
        >
          <MapPin className="h-3 w-3" aria-hidden="true" />
          {isRefUser ? t(lang, "refYou") : t(lang, "refDefault")}
        </span>
      </div>

      <div className="mt-3 flex flex-col gap-2.5">
        {shown.map((aed, idx) => (
          <AedCard
            key={aed.id}
            aed={aed}
            rank={idx + 1}
            lang={lang}
            selected={selectedId === aed.id}
            onSelect={onSelect}
            onShowOnMap={onShowOnMap}
            favourite={favIds.includes(aed.id)}
            onToggleFav={onToggleFav}
          />
        ))}
      </div>

      {rest > 0 && (
        <button
          type="button"
          data-testid="show-more"
          onClick={onShowMore}
          className="mt-3 w-full rounded-full border border-slate-200 bg-white py-2.5 text-[12.5px] font-extrabold text-aed-700 shadow-chip transition-all duration-200 hover:border-aed-300 hover:bg-aed-50 active:scale-[0.99] dark:border-night-600 dark:bg-night-800 dark:text-aed-300 dark:hover:bg-night-700"
        >
          {t(lang, "showMore", { rest })}
        </button>
      )}
    </div>
  );
}
