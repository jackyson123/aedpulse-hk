"use client";

import { Github, HeartPulse } from "lucide-react";
import { t } from "@/lib/aed/i18n";
import type { Lang } from "@/lib/aed/types";

export default function Footer({ lang }: { lang: Lang }) {
  return (
    <footer className="mt-5 border-t border-slate-200/80 pb-6 pt-4 dark:border-night-700">
      <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-2 px-1 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400 sm:px-0">
        <p className="font-medium">⚠️ {t(lang, "footerDisclaimer")}</p>
        <p className="text-[11px]">{t(lang, "footerNote")}</p>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-semibold">
          <span className="text-slate-600 dark:text-slate-300">{t(lang, "footerSources")}：</span>
          <a
            className="text-aed-700 underline-offset-2 hover:underline dark:text-aed-300"
            href="https://es.hkfsd.gov.hk/aed_api/export_aed.php?lang=TC"
            target="_blank"
            rel="noopener noreferrer"
          >
            {t(lang, "footerSourceFsd")} ↗
          </a>
          <a
            className="text-aed-700 underline-offset-2 hover:underline dark:text-aed-300"
            href="https://www.cas.gov.hk/datagovhk/cas-aed-tc.csv"
            target="_blank"
            rel="noopener noreferrer"
          >
            {t(lang, "footerSourceCas")} ↗
          </a>
          <a
            className="text-aed-700 underline-offset-2 hover:underline dark:text-aed-300"
            href="https://www.had.gov.hk/psi/hong-kong-administrative-boundaries/hksar_18_district_boundary.json"
            target="_blank"
            rel="noopener noreferrer"
          >
            {t(lang, "footerBoundary")} ↗
          </a>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <span className="inline-flex items-center gap-1.5 font-bold text-slate-600 dark:text-slate-300">
            <HeartPulse className="h-3.5 w-3.5 text-aed-600 dark:text-aed-300" aria-hidden="true" />
            {t(lang, "footerMade")}
          </span>
          <a
            className="inline-flex items-center gap-1 font-bold text-slate-600 underline-offset-2 hover:text-aed-700 hover:underline dark:text-slate-300 dark:hover:text-aed-300"
            href="https://github.com/jackyson123/aedpulse-hk"
            target="_blank"
            rel="noopener noreferrer"
          >
            <Github className="h-3.5 w-3.5" aria-hidden="true" />
            {t(lang, "footerGithub")} ↗
          </a>
        </div>
      </div>
    </footer>
  );
}
