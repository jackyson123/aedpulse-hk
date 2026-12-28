import { dedupeRecords } from "./dedupe";
import { parseCasCsv, parseFsdCsv } from "./parse";
import type { AedCounts, AedFeed, AedRecord, ParsedAed } from "./types";

export interface BuildCountsInput {
  fsd: ParsedAed[];
  cas: ParsedAed[];
  mergedDuplicates: number;
  droppedInvalidFsd: number;
  droppedInvalidCas: number;
  aeds: AedRecord[];
}

export function buildCounts(input: BuildCountsInput): AedCounts {
  const byDistrict: Record<string, number> = {};
  let is24h = 0;
  let isPublic = 0;
  let streetLevel = 0;
  for (const a of input.aeds) {
    byDistrict[a.district] = (byDistrict[a.district] ?? 0) + 1;
    if (a.is24h) is24h++;
    if (a.isPublic) isPublic++;
    if (a.streetLevel) streetLevel++;
  }
  return {
    total: input.aeds.length,
    sources: { fsd: input.fsd.length, cas: input.cas.length },
    mergedDuplicates: input.mergedDuplicates,
    droppedInvalid: input.droppedInvalidFsd + input.droppedInvalidCas,
    is24h,
    isPublic,
    streetLevel,
    byDistrict,
  };
}

/** Build a feed from already-decoded CSV text (used by the snapshot script, feed and tests). */
export function buildFeedFromText(
  fsdText: string,
  casText: string,
  source: "live" | "fallback",
  fetchedAt: string,
  generatedAt: string,
): AedFeed {
  const fsd = parseFsdCsv(fsdText);
  const cas = parseCasCsv(casText);
  const deduped = dedupeRecords([...fsd.aeds, ...cas.aeds]);
  const counts = buildCounts({
    fsd: fsd.aeds,
    cas: cas.aeds,
    mergedDuplicates: deduped.mergedDuplicates,
    droppedInvalidFsd: fsd.droppedInvalid,
    droppedInvalidCas: cas.droppedInvalid,
    aeds: deduped.aeds,
  });
  return { source, fetchedAt, generatedAt, counts, aeds: deduped.aeds };
}
