/**
 * Build the bundled fallback snapshot from the official Hong Kong open data:
 *   npx tsx scripts/build-snapshot.ts
 *
 * Sources:
 *   FSD "AED Anywhere": https://es.hkfsd.gov.hk/aed_api/export_aed.php?lang=TC (UTF-8 CSV)
 *   CAS AED list:       https://www.cas.gov.hk/datagovhk/cas-aed-tc.csv (Big5/CP950 CSV)
 *
 * The snapshot goes through exactly the same parse → district → dedupe pipeline as the
 * live API route, so fallback mode shows identical records and counts.
 */
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { buildFeedFromText } from "../src/lib/aed/build";
import { decodeCsvBuffer } from "../src/lib/aed/csv";
import { CAS_AED_URL, FSD_AED_URL } from "../src/lib/aed/parse";

const OUT = resolve(import.meta.dirname, "../src/lib/aed/snapshot/aeds.snapshot.json");

async function fetchText(url: string): Promise<string> {
  const res = await fetch(url, {
    headers: { accept: "text/csv,*/*", "user-agent": "AEDPulseHK/1.0 snapshot builder" },
  });
  if (!res.ok) throw new Error(`${url} → HTTP ${res.status}`);
  return decodeCsvBuffer(await res.arrayBuffer());
}

async function main() {
  console.log("Fetching FSD + CAS AED open data…");
  const [fsdText, casText] = await Promise.all([fetchText(FSD_AED_URL), fetchText(CAS_AED_URL)]);
  const now = new Date().toISOString();
  const feed = buildFeedFromText(fsdText, casText, "fallback", now, now);
  const payload = JSON.stringify(feed);
  writeFileSync(OUT, payload);
  const { counts } = feed;
  console.log(`wrote ${OUT}`);
  console.log(
    JSON.stringify(
      {
        total: counts.total,
        sources: counts.sources,
        mergedDuplicates: counts.mergedDuplicates,
        droppedInvalid: counts.droppedInvalid,
        is24h: counts.is24h,
        isPublic: counts.isPublic,
        streetLevel: counts.streetLevel,
        bytes: Buffer.byteLength(payload),
      },
      null,
      2,
    ),
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
