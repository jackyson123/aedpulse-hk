"use client";

import { Clock3, HeartPulse, MapPin, Users, Zap } from "lucide-react";
import { t } from "@/lib/aed/i18n";
import { formatCount } from "@/lib/aed/format";
import type { AedCounts, Lang } from "@/lib/aed/types";

interface StatStripProps {
  counts: AedCounts | null;
  readyCount: number;
  lang: Lang;
  loading: boolean;
}

export default function StatStrip({ counts, readyCount, lang, loading }: StatStripProps) {
  const cards = [
    {
      id: "total",
      icon: <HeartPulse className="h-4 w-4" aria-hidden="true" />,
      tone: "bg-gradient-to-br from-aed-500 to-aed-700 text-white",
      label: t(lang, "statTotal"),
      sub: counts ? t(lang, "statTotalSub") : "",
      value: counts ? formatCount(counts.total) : "—",
      valueClass: "text-ink-900 dark:text-white",
    },
    {
      id: "ready",
      icon: <Zap className="h-4 w-4" aria-hidden="true" />,
      tone: "bg-gradient-to-br from-emerald-500 to-emerald-700 text-white",
      label: t(lang, "statReady"),
      sub: t(lang, "statReadySub"),
      value: counts ? formatCount(readyCount) : "—",
      valueClass: "text-emerald-700 dark:text-emerald-300",
    },
    {
      id: "24h",
      icon: <Clock3 className="h-4 w-4" aria-hidden="true" />,
      tone: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
      label: t(lang, "stat24h"),
      sub: t(lang, "stat24hSub"),
      value: counts ? formatCount(counts.is24h) : "—",
      valueClass: "text-emerald-700 dark:text-emerald-300",
    },
    {
      id: "public",
      icon: <Users className="h-4 w-4" aria-hidden="true" />,
      tone: "bg-aed-50 text-aed-700 dark:bg-aed-500/15 dark:text-aed-300",
      label: t(lang, "statPublic"),
      sub: t(lang, "statPublicSub"),
      value: counts ? formatCount(counts.isPublic) : "—",
      valueClass: "text-aed-700 dark:text-aed-300",
    },
    {
      id: "street",
      icon: <MapPin className="h-4 w-4" aria-hidden="true" />,
      tone: "bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300",
      label: t(lang, "statStreet"),
      sub: t(lang, "statStreetSub"),
      value: counts ? formatCount(counts.streetLevel) : "—",
      valueClass: "text-sky-700 dark:text-sky-300",
    },
  ];

  return (
    <section data-testid="stat-strip" aria-label="AED statistics" className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
      {cards.map((c, i) => (
        <div
          key={c.id}
          data-testid={`stat-${c.id}`}
          className="aed-card aed-card-hover flex items-center gap-2.5 px-3 py-2.5"
          style={{ animation: `riseIn 420ms cubic-bezier(0.16,1,0.3,1) ${i * 45}ms both` }}
        >
          <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl shadow-sm ${c.tone}`}>{c.icon}</span>
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline gap-1.5">
              <span className={`text-[19px] font-extrabold leading-none tabular-nums sm:text-[21px] ${c.valueClass}`}>
                {loading ? "…" : c.value}
              </span>
            </div>
            <div className="mt-0.5 truncate text-[11px] font-bold text-ink-700 dark:text-slate-200">{c.label}</div>
            <div className="hidden truncate text-[10px] font-medium text-slate-500 dark:text-slate-400 sm:block">{c.sub}</div>
          </div>
        </div>
      ))}
    </section>
  );
}
