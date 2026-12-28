import { describe, expect, it } from "vitest";
import { buildCounts, buildFeedFromText } from "@/lib/aed/build";
import { forceSnapshot, getAedFeed, snapshotFeed } from "@/lib/aed/feed";

const FSD_HEADER =
  '"AED Name","AED Address","Detailed location of the AED installed","Location Google Map coordinate: latitude","Location Google Map coordinate: longitude","Whether the AED can be used by anyone","Person allowed to operate the AED","Person who has access to the AED","Ground level categories","Service Hour Remark","AED brand","AED model","AED remark"';

describe("bundled fallback snapshot", () => {
  const snap = snapshotFeed("2026-12-28T00:00:00.000Z");

  it("exposes source fallback and counts per source", () => {
    expect(snap.source).toBe("fallback");
    expect(snap.counts.sources.fsd).toBe(4830);
    expect(snap.counts.sources.cas).toBe(4);
    expect(snap.counts.droppedInvalid).toBe(1);
    expect(snap.counts.mergedDuplicates).toBe(21);
    expect(snap.counts.total).toBe(4813);
    expect(snap.counts.total).toBe(
      snap.counts.sources.fsd + snap.counts.sources.cas - snap.counts.mergedDuplicates,
    );
  });

  it("has consistent aggregate counts", () => {
    const { aeds, counts } = snap;
    expect(aeds).toHaveLength(counts.total);
    expect(new Set(aeds.map((a) => a.id)).size).toBe(aeds.length);
    expect(aeds.filter((a) => a.is24h)).toHaveLength(counts.is24h);
    expect(aeds.filter((a) => a.isPublic)).toHaveLength(counts.isPublic);
    expect(aeds.filter((a) => a.streetLevel)).toHaveLength(counts.streetLevel);
    const byDistrict: Record<string, number> = {};
    for (const a of aeds) byDistrict[a.district] = (byDistrict[a.district] ?? 0) + 1;
    expect(byDistrict).toEqual(counts.byDistrict);
    expect(Object.keys(byDistrict).sort().join("")).toBe("ABCDEFGHJKLMNPQRST");
    expect(Object.values(byDistrict).reduce((s, n) => s + n, 0)).toBe(counts.total);
    expect(counts.is24h).toBe(4276);
    expect(counts.isPublic).toBe(4755);
    expect(counts.streetLevel).toBe(3257);
  });

  it("merged the Civil Aid Service records that also exist in FSD data", () => {
    const multi = snap.aeds.filter((a) => a.sources.length > 1);
    expect(multi.length).toBe(2);
    expect(multi.map((a) => a.name).sort()).toEqual(["民眾安全服務隊港島訓練中心", "民眾安全服務隊總部"]);
    for (const m of multi) expect(m.sources).toEqual(["fsd", "cas"]);
  });

  it("keeps the two CAS-only camps as separate records", () => {
    const casOnly = snap.aeds.filter((a) => a.sources.length === 1 && a.sources[0] === "cas");
    expect(casOnly.map((a) => a.name).sort()).toEqual(["民眾安全服務隊圓墩訓練營", "民眾安全服務隊大灘訓練營"]);
  });

  it("contains known real AEDs with parsed flags", () => {
    const hq = snap.aeds.find((a) => a.name === "消防處總部大廈" && a.detail === "正門入口外");
    expect(hq).toBeTruthy();
    expect(hq!.district).toBe("E");
    expect(hq!.is24h).toBe(true);
    expect(hq!.isPublic).toBe(true);
    expect(hq!.streetLevel).toBe(true);
    expect(hq!.lat).toBeCloseTo(22.30035, 4);
    expect(hq!.lng).toBeCloseTo(114.18006, 4);
  });

  it("flags restricted-hours AEDs with their Service Hour Remark", () => {
    const restricted = snap.aeds.filter((a) => !a.is24h);
    expect(restricted.length).toBeGreaterThan(400);
    for (const a of restricted) expect(a.serviceHours.length).toBeGreaterThan(0);
    const lib = snap.aeds.find((a) => a.serviceHours.includes("所有圖書館在下列公眾假期全日休息"));
    expect(lib).toBeTruthy();
    expect(lib!.is24h).toBe(false);
  });

  it("marks non-public AEDs (Whether the AED can be used by anyone = No)", () => {
    const nonPublic = snap.aeds.filter((a) => !a.isPublic);
    expect(nonPublic.length).toBeGreaterThan(20);
    expect(nonPublic.length).toBeLessThan(100);
  });
});

describe("buildFeedFromText (live pipeline on small CSV fixtures)", () => {
  const fsdCsv = [
    FSD_HEADER,
    '"民眾安全服務隊總部","九龍油麻地渡華路8號","地下大堂接待處",22.309093,114.162472,Yes,Trained Personnel Only,Anyone,"Street level","","Philips","FR2 Plus (Semi-auto)",""',
    '"北角消防大廈","香港北角渣華道 323 號","地下大堂",22.2922651,114.2076276,Yes,Anyone,Anyone,"Street level","","","",""',
    '"北角消防大廈","香港北角渣華道323號","地下大堂",22.292303,114.207681,Yes,Anyone,Anyone,"Street level","","","",""',
  ].join("\n");
  const casCsv = [
    "名稱,地址,位置,位置,經度,公開,操作,取用,品牌,型號",
    "民眾安全服務隊總部,九龍油麻地渡華路8號,地下大堂接待處,22.30909339,114.162472,Yes,僅限受過訓練的人員,任何人,Philips,HeartStart FRx",
  ].join("\r\n");

  it("merges FSD + CAS duplicates and builds counts", () => {
    const feed = buildFeedFromText(fsdCsv, casCsv, "live", "2026-12-28T00:00:00.000Z", "2026-12-28T00:00:00.000Z");
    expect(feed.source).toBe("live");
    expect(feed.counts.sources).toEqual({ fsd: 3, cas: 1 });
    expect(feed.counts.total).toBe(2);
    expect(feed.counts.mergedDuplicates).toBe(2);
    const casRecord = feed.aeds.find((a) => a.sources.includes("cas"));
    expect(casRecord).toBeTruthy();
    expect(casRecord!.sources).toEqual(["fsd", "cas"]);
    expect(casRecord!.sources).toHaveLength(2);
    expect(feed.counts.byDistrict).toEqual({ E: 1, C: 1 });
  });

  it("buildCounts sums flags and district totals", () => {
    const feed = buildFeedFromText(fsdCsv, casCsv, "live", "t", "t");
    const counts = buildCounts({
      fsd: [],
      cas: [],
      mergedDuplicates: 0,
      droppedInvalidFsd: 0,
      droppedInvalidCas: 0,
      aeds: feed.aeds,
    });
    expect(counts.total).toBe(2);
    expect(counts.is24h).toBe(2);
    expect(counts.isPublic).toBe(2);
    expect(counts.streetLevel).toBe(2);
  });
});

describe("forceSnapshot & getAedFeed", () => {
  it("returns the bundled snapshot when AEDPULSE_FORCE_SNAPSHOT=1", async () => {
    const prev = process.env.AEDPULSE_FORCE_SNAPSHOT;
    process.env.AEDPULSE_FORCE_SNAPSHOT = "1";
    try {
      expect(forceSnapshot()).toBe(true);
      const feed = await getAedFeed();
      expect(feed.source).toBe("fallback");
      expect(feed.aeds.length).toBe(feed.counts.total);
    } finally {
      if (prev === undefined) delete process.env.AEDPULSE_FORCE_SNAPSHOT;
      else process.env.AEDPULSE_FORCE_SNAPSHOT = prev;
    }
  });
});
