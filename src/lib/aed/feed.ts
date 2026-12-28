import { buildFeedFromText } from "./build";
import { decodeCsvBuffer } from "./csv";
import { CAS_AED_URL, FSD_AED_URL } from "./parse";
import snapshotJson from "./snapshot/aeds.snapshot.json";
import type { AedFeed } from "./types";

export { buildCounts, buildFeedFromText } from "./build";

/** Server-side cache TTL: upstream updates change rarely; one hour keeps it fresh and cheap. */
export const REVALIDATE_SECONDS = 3600;
export const FEED_TTL_MS = REVALIDATE_SECONDS * 1000;

const FETCH_TIMEOUT_MS = 20_000;

interface CacheEntry {
  feed: AedFeed;
  at: number;
}

const globalCache = globalThis as typeof globalThis & {
  __aedpulseFeedCache?: CacheEntry | null;
};

export function forceSnapshot(): boolean {
  return process.env.AEDPULSE_FORCE_SNAPSHOT === "1";
}

export function snapshotFeed(nowIso: string = new Date().toISOString()): AedFeed {
  const snap = snapshotJson as unknown as AedFeed;
  return {
    ...snap,
    source: "fallback",
    generatedAt: nowIso,
    aeds: snap.aeds,
    counts: snap.counts,
  };
}

function timeout<T>(ms: number, label: string): Promise<T> {
  return new Promise<T>((_, reject) => {
    setTimeout(() => reject(new Error(`${label} timed out after ${ms} ms`)), ms);
  });
}

async function fetchCsvText(url: string, label: string): Promise<string> {
  const request = fetch(url, {
    headers: {
      accept: "text/csv,*/*",
      "user-agent": "AEDPulseHK/1.0 (+https://aedpulse-hk.vercel.app)",
    },
    // Next.js Data Cache: the raw official CSV stays cached for one hour.
    next: { revalidate: REVALIDATE_SECONDS },
  }).then(async (res) => {
    if (!res.ok) throw new Error(`${label} HTTP ${res.status}`);
    const buf = await res.arrayBuffer();
    return decodeCsvBuffer(buf);
  });
  return Promise.race([request, timeout<string>(FETCH_TIMEOUT_MS, label)]);
}

export async function fetchLive(): Promise<AedFeed> {
  const [fsdText, casText] = await Promise.all([
    fetchCsvText(FSD_AED_URL, "FSD AED export"),
    fetchCsvText(CAS_AED_URL, "CAS AED csv"),
  ]);
  const fetchedAt = new Date().toISOString();
  const feed = buildFeedFromText(fsdText, casText, "live", fetchedAt, fetchedAt);
  if (feed.counts.sources.fsd < 1000) {
    throw new Error(`FSD AED export looks truncated (${feed.counts.sources.fsd} rows)`);
  }
  if (feed.counts.sources.cas < 1) {
    throw new Error("CAS AED csv looks empty");
  }
  return feed;
}

/**
 * Returns the merged FSD + CAS AED feed, cached for one hour on the server
 * (Next fetch cache `revalidate: 3600` + in-memory TTL), falling back to the
 * last good live payload and finally to the bundled official snapshot.
 */
export async function getAedFeed(): Promise<AedFeed> {
  const now = Date.now();
  if (forceSnapshot()) {
    globalCache.__aedpulseFeedCache = null;
    return snapshotFeed(new Date(now).toISOString());
  }
  const cached = globalCache.__aedpulseFeedCache;
  if (cached && now - cached.at < FEED_TTL_MS) return cached.feed;

  try {
    const feed = await fetchLive();
    globalCache.__aedpulseFeedCache = { feed, at: now };
    return feed;
  } catch {
    if (cached) return cached.feed;
    return snapshotFeed(new Date(now).toISOString());
  }
}
