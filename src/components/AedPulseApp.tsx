"use client";

import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { PhoneCall, RefreshCw } from "lucide-react";
import Header from "./Header";
import StatStrip from "./StatStrip";
import Toolbar, { type GpsState } from "./Toolbar";
import AedList from "./AedList";
import EmergencyModal from "./EmergencyModal";
import Footer from "./Footer";
import { DISTRICT_BY_CODE } from "@/lib/aed/districts";
import { sortByDistance, withDistance } from "@/lib/aed/distance";
import { readFavourites, toggleFavouriteId, writeFavourites } from "@/lib/aed/favourites";
import { cn } from "@/lib/aed/format";
import { LANG_HTML, t } from "@/lib/aed/i18n";
import type { AedFeed, AedRecord, DistrictCode, Lang } from "@/lib/aed/types";

// Leaflet touches `window` at import time, so the map is loaded client-side only.
const AedsMap = dynamic(() => import("./AedsMap"), {
  ssr: false,
  loading: () => (
    <div className="grid h-full w-full place-items-center bg-slate-100 dark:bg-night-800">
      <span className="loader-ring" aria-hidden="true" />
    </div>
  ),
});

const LANG_KEY = "aedpulse-hk:lang";
const THEME_KEY = "aedpulse-hk:theme";
const PAGE_SIZE = 24;
/** Default reference when GPS is not used: Central, Hong Kong. */
const DEFAULT_REF = { lat: 22.2819, lng: 114.1582 };
const HK_CENTER: [number, number] = [22.34, 114.17];
const PANEL_HEIGHT = "lg:h-[calc(100vh-336px)] lg:min-h-[440px] lg:max-h-[820px]";

interface MapFocus {
  key: number;
  lat: number;
  lng: number;
  zoom: number;
}

function readLang(): Lang {
  try {
    const stored = window.localStorage.getItem(LANG_KEY);
    if (stored === "tc" || stored === "sc" || stored === "en") return stored;
  } catch {
    // ignore
  }
  return "tc";
}

function searchHaystack(aed: AedRecord): string {
  const d = DISTRICT_BY_CODE[aed.district];
  return `${aed.name} ${aed.address} ${aed.detail} ${d?.zh ?? ""} ${d?.sc ?? ""} ${d?.en ?? ""}`.toLowerCase();
}

export default function AedPulseApp() {
  const [lang, setLang] = useState<Lang>("tc");
  const [dark, setDark] = useState(false);
  const [feed, setFeed] = useState<AedFeed | null>(null);
  const [error, setError] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);

  const [query, setQuery] = useState("");
  const [district, setDistrict] = useState<DistrictCode | "all">("all");
  const [only24h, setOnly24h] = useState(false);
  const [onlyPublic, setOnlyPublic] = useState(false);
  const [onlyStreet, setOnlyStreet] = useState(false);
  const [onlyFav, setOnlyFav] = useState(false);
  const [favIds, setFavIds] = useState<string[]>([]);
  const [userLoc, setUserLoc] = useState<{ lat: number; lng: number } | null>(null);
  const [gpsState, setGpsState] = useState<GpsState>("idle");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [mapFocus, setMapFocus] = useState<MapFocus | null>(null);
  const [emergencyOpen, setEmergencyOpen] = useState(false);

  const listScrollRef = useRef<HTMLDivElement | null>(null);

  // Restore saved language / theme after mount (keeps the first paint deterministic).
  useEffect(() => {
    setLang(readLang());
    const prefersDark =
      document.documentElement.classList.contains("dark") ||
      (() => {
        try {
          const stored = window.localStorage.getItem(THEME_KEY);
          if (stored === "dark") return true;
          if (stored === "light") return false;
        } catch {
          // ignore
        }
        return window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;
      })();
    setDark(prefersDark);
    document.documentElement.classList.toggle("dark", prefersDark);
    setFavIds(readFavourites());
  }, []);

  useEffect(() => {
    document.documentElement.lang = LANG_HTML[lang];
    try {
      window.localStorage.setItem(LANG_KEY, lang);
    } catch {
      // ignore
    }
  }, [lang]);

  const toggleTheme = useCallback(() => {
    setDark((prev) => {
      const next = !prev;
      document.documentElement.classList.toggle("dark", next);
      try {
        window.localStorage.setItem(THEME_KEY, next ? "dark" : "light");
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  // Load the merged FSD + CAS AED feed from our own API route (1-hour server cache).
  useEffect(() => {
    let cancelled = false;
    setError(false);
    fetch("/api/aeds", { cache: "no-store" })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<AedFeed>;
      })
      .then((data) => {
        if (!cancelled) setFeed(data);
      })
      .catch(() => {
        if (!cancelled) setError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [reloadTick]);

  const retry = useCallback(() => {
    setFeed(null);
    setError(false);
    setReloadTick((n) => n + 1);
  }, []);

  const ref = userLoc ?? DEFAULT_REF;

  const hasActiveFilter = query.trim() !== "" || district !== "all" || only24h || onlyPublic || onlyStreet || onlyFav;

  const filteredBase = useMemo(() => {
    if (!feed) return [];
    return feed.aeds.filter((aed) => {
      if (district !== "all" && aed.district !== district) return false;
      if (only24h && !aed.is24h) return false;
      if (onlyPublic && !aed.isPublic) return false;
      if (onlyStreet && !aed.streetLevel) return false;
      if (onlyFav && !favIds.includes(aed.id)) return false;
      return true;
    });
  }, [feed, district, only24h, onlyPublic, onlyStreet, onlyFav, favIds]);

  const textFiltered = useMemo(() => {
    const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (tokens.length === 0) return filteredBase;
    const haystacks = new Map<string, string>();
    for (const aed of filteredBase) haystacks.set(aed.id, searchHaystack(aed));
    return filteredBase.filter((aed) => {
      const hay = haystacks.get(aed.id) ?? "";
      return tokens.every((tok) => hay.includes(tok));
    });
  }, [filteredBase, query]);

  const sorted = useMemo(() => {
    return sortByDistance(withDistance(textFiltered, ref));
  }, [textFiltered, ref.lat, ref.lng]); // eslint-disable-line react-hooks/exhaustive-deps

  const deferredSorted = useDeferredValue(sorted);

  const readyCount = useMemo(() => {
    if (!feed) return 0;
    let n = 0;
    for (const a of feed.aeds) if (a.is24h && a.isPublic && a.streetLevel) n++;
    return n;
  }, [feed]);

  // Reset pagination whenever the filter result set changes.
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
    if (listScrollRef.current) listScrollRef.current.scrollTop = 0;
  }, [query, district, only24h, onlyPublic, onlyStreet, onlyFav, favIds]);

  // Drop the selection if it is no longer in the filtered list.
  useEffect(() => {
    if (!selectedId) return;
    if (!sorted.some((a) => a.id === selectedId)) setSelectedId(null);
  }, [sorted, selectedId]);

  const toggleFav = useCallback((id: string) => {
    setFavIds((prev) => {
      const next = toggleFavouriteId(prev, id);
      writeFavourites(next);
      return next;
    });
  }, []);

  const clearFilters = useCallback(() => {
    setQuery("");
    setDistrict("all");
    setOnly24h(false);
    setOnlyPublic(false);
    setOnlyStreet(false);
    setOnlyFav(false);
    setSelectedId(null);
  }, []);

  const handleDistrict = useCallback((value: DistrictCode | "all") => {
    setDistrict(value);
    setSelectedId(null);
    if (value === "all") {
      setMapFocus({ key: Date.now(), lat: HK_CENTER[0], lng: HK_CENTER[1], zoom: 11 });
    } else {
      const info = DISTRICT_BY_CODE[value];
      if (info) setMapFocus({ key: Date.now(), lat: info.center[0], lng: info.center[1], zoom: 12 });
    }
  }, []);

  const handleLocate = useCallback(() => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGpsState("unsupported");
      return;
    }
    setGpsState("locating");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setUserLoc({ lat, lng });
        setGpsState("ok");
        setDistrict("all");
        setSelectedId(null);
        setMapFocus({ key: Date.now(), lat, lng, zoom: 15 });
      },
      () => {
        setGpsState("denied");
      },
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 60_000 },
    );
  }, []);

  const handleSelectFromList = useCallback((id: string) => {
    setSelectedId(id);
  }, []);

  const handleSelectFromMap = useCallback((id: string) => {
    setSelectedId(id);
    const idx = sorted.findIndex((a) => a.id === id);
    if (idx >= 0) {
      setVisibleCount((prev) => (idx < prev ? prev : Math.min(idx + 1, prev + 240)));
      window.setTimeout(() => {
        document.getElementById(`aed-card-${id}`)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
      }, 80);
    }
  }, [sorted]);

  const handleShowOnMap = useCallback((id: string) => {
    setSelectedId(id);
    window.setTimeout(() => {
      document.querySelector('[data-testid="map-panel"]')?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 50);
  }, []);

  const loading = !feed && !error;
  const source = feed ? feed.source : null;
  const counts = feed?.counts ?? null;

  return (
    <div className="app-bg min-h-screen">
      <Header
        lang={lang}
        onLang={setLang}
        dark={dark}
        onToggleTheme={toggleTheme}
        source={source}
        fetchedAt={feed?.fetchedAt ?? null}
        onOpenEmergency={() => setEmergencyOpen(true)}
      />

      <main className="mx-auto flex w-full max-w-[1440px] flex-col gap-3 px-3 pb-10 pt-3 sm:px-5">
        <StatStrip counts={counts} readyCount={readyCount} lang={lang} loading={loading} />

        <Toolbar
          lang={lang}
          query={query}
          onQuery={setQuery}
          district={district}
          onDistrict={handleDistrict}
          only24h={only24h}
          onOnly24h={setOnly24h}
          onlyPublic={onlyPublic}
          onOnlyPublic={setOnlyPublic}
          onlyStreet={onlyStreet}
          onOnlyStreet={setOnlyStreet}
          onlyFav={onlyFav}
          onOnlyFav={setOnlyFav}
          favCount={favIds.length}
          onLocate={handleLocate}
          gpsState={gpsState}
          filteredCount={sorted.length}
          totalCount={counts?.total ?? 0}
          byDistrict={counts?.byDistrict ?? {}}
          onClearFilters={clearFilters}
          hasActiveFilter={hasActiveFilter}
        />

        {feed?.source === "fallback" && (
          <p
            data-testid="snapshot-notice"
            className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-2 text-[12px] font-bold text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200"
          >
            ⚠️ {t(lang, "fallbackNotice")}
          </p>
        )}

        <div className="grid min-w-0 gap-3 lg:grid-cols-[minmax(0,1.06fr)_minmax(0,0.94fr)] lg:items-start">
          {/* Map */}
          <section
            data-testid="map-panel"
            className={cn("aed-card relative overflow-hidden p-0 lg:sticky lg:top-[80px]", PANEL_HEIGHT)}
          >
            <div className="relative h-[46vh] min-h-[300px] w-full sm:h-[420px] lg:h-full">
              <AedsMap
                aeds={deferredSorted}
                selectedId={selectedId}
                onSelect={handleSelectFromMap}
                lang={lang}
                dark={dark}
                focus={mapFocus}
                userLoc={userLoc}
              />

              {/* Legend */}
              <div
                data-testid="map-legend"
                className="pointer-events-none absolute bottom-3 left-3 z-[500] flex flex-wrap items-center gap-x-2.5 gap-y-1 rounded-xl border border-white/70 bg-white/90 px-2.5 py-1.5 text-[10.5px] font-bold text-slate-600 shadow-card backdrop-blur-md dark:border-night-600 dark:bg-night-900/90 dark:text-slate-200"
              >
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 shadow-sm" />
                  {t(lang, "legend24h")}
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-full bg-aed-600 shadow-sm" />
                  {t(lang, "legendRestricted")}
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-full bg-slate-400 shadow-sm" />
                  {t(lang, "legendNonPublic")}
                </span>
              </div>

              {loading && (
                <div
                  data-testid="map-loading"
                  className="pointer-events-none absolute inset-0 z-[600] grid place-items-center bg-white/65 backdrop-blur-[2px] dark:bg-night-900/60"
                >
                  <span className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-[12.5px] font-extrabold text-aed-700 shadow-card dark:bg-night-800 dark:text-aed-200">
                    <span className="loader-ring" aria-hidden="true" />
                    {t(lang, "loading")}
                  </span>
                </div>
              )}
            </div>
          </section>

          {/* List */}
          <section
            className={cn("aed-card flex min-w-0 flex-col p-3 lg:sticky lg:top-[80px] sm:p-4", PANEL_HEIGHT)}
          >
            <div ref={listScrollRef} className="no-scrollbar min-h-0 flex-1 overflow-y-auto pr-0.5 lg:pr-1.5">
              {loading && (
                <div data-testid="list-loading" className="flex flex-col gap-2.5">
                  {[0, 1, 2, 3].map((i) => (
                    <div
                      key={i}
                      className="animate-pulse rounded-2xl border border-slate-100 bg-slate-50 p-4 dark:border-night-700 dark:bg-night-800"
                    >
                      <div className="h-3.5 w-2/3 rounded bg-slate-200 dark:bg-night-600" />
                      <div className="mt-2 h-3 w-1/2 rounded bg-slate-200 dark:bg-night-600" />
                      <div className="mt-2 h-3 w-5/6 rounded bg-slate-200 dark:bg-night-600" />
                    </div>
                  ))}
                </div>
              )}

              {error && (
                <div data-testid="load-error" className="flex flex-col items-center gap-3 py-10 text-center">
                  <span className="text-3xl">🫀</span>
                  <p className="text-[14px] font-extrabold text-ink-900 dark:text-slate-50">{t(lang, "loadError")}</p>
                  <button
                    type="button"
                    data-testid="retry-button"
                    onClick={retry}
                    className="inline-flex items-center gap-1.5 rounded-full bg-aed-600 px-4 py-2 text-[12.5px] font-extrabold text-white shadow-red transition-all hover:bg-aed-700 active:scale-95"
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    {t(lang, "retry")}
                  </button>
                </div>
              )}

              {feed && sorted.length === 0 && (
                <div data-testid="empty-state" className="flex flex-col items-center gap-2 py-10 text-center">
                  <span className="text-3xl">🔍</span>
                  <p className="text-[14px] font-extrabold text-ink-900 dark:text-slate-50">{t(lang, "noResults")}</p>
                  <p className="max-w-xs text-[12px] text-slate-500 dark:text-slate-400">{t(lang, "noResultsHint")}</p>
                  <button
                    type="button"
                    data-testid="empty-clear"
                    onClick={clearFilters}
                    className="mt-1 inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 py-2 text-[12.5px] font-extrabold text-aed-700 shadow-chip transition-all hover:border-aed-300 active:scale-95 dark:border-night-600 dark:bg-night-800 dark:text-aed-300"
                  >
                    {t(lang, "clearFilters")}
                  </button>
                </div>
              )}

              {feed && sorted.length > 0 && (
                <AedList
                  items={sorted}
                  visibleCount={visibleCount}
                  onShowMore={() => setVisibleCount((n) => n + PAGE_SIZE)}
                  lang={lang}
                  selectedId={selectedId}
                  onSelect={handleSelectFromList}
                  onShowOnMap={handleShowOnMap}
                  favIds={favIds}
                  onToggleFav={toggleFav}
                  isRefUser={userLoc !== null}
                  titleKey={onlyFav ? "listTitleFav" : district !== "all" ? "listByDistrict" : "listTitleNear"}
                />
              )}
            </div>
          </section>
        </div>

        <Footer lang={lang} />
      </main>

      {/* Mobile emergency FAB */}
      <button
        type="button"
        data-testid="emergency-open-fab"
        onClick={() => setEmergencyOpen(true)}
        className="emergency-btn fixed bottom-4 right-4 z-[1050] inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-aed-600 to-aed-700 px-4 py-3 text-[13px] font-extrabold text-white shadow-red transition-transform active:scale-95 sm:hidden"
      >
        <PhoneCall className="h-4 w-4" aria-hidden="true" />
        {t(lang, "emergencyOpen")}
      </button>

      <EmergencyModal open={emergencyOpen} onClose={() => setEmergencyOpen(false)} lang={lang} />
    </div>
  );
}
