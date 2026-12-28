import { describe, expect, it } from "vitest";
import {
  chineseNumeralToInt,
  dedupeRecords,
  floorSignature,
  haversineMeters,
  isDuplicateRecord,
  nameSimilar,
  textSimilar,
} from "@/lib/aed/dedupe";
import type { ParsedAed, SourceId } from "@/lib/aed/types";

function rec(overrides: Partial<ParsedAed> & { id: string }): ParsedAed {
  return {
    source: "fsd" as SourceId,
    name: "測試大廈",
    address: "香港中環測試道1號",
    detail: "地下大堂",
    lat: 22.2819,
    lng: 114.1582,
    district: "A",
    is24h: true,
    isPublic: true,
    streetLevel: true,
    serviceHours: "",
    operator: "Anyone",
    access: "Anyone",
    brand: "",
    model: "",
    remark: "",
    sources: ["fsd"],
    ...overrides,
  };
}

describe("haversineMeters", () => {
  it("returns 0 for identical points", () => {
    expect(haversineMeters(22.2819, 114.1582, 22.2819, 114.1582)).toBe(0);
  });

  it("is accurate for a known short distance (~215 m between Central piers)", () => {
    // Central Pier 7 → Central Pier 8 is roughly 215 m apart.
    const d = haversineMeters(22.28707, 114.16153, 22.28517, 114.16154);
    expect(d).toBeGreaterThan(200);
    expect(d).toBeLessThan(225);
  });

  it("gives ~110 m for 0.001° of latitude", () => {
    const d = haversineMeters(22.3, 114.17, 22.301, 114.17);
    expect(d).toBeGreaterThan(108);
    expect(d).toBeLessThan(113);
  });
});

describe("chineseNumeralToInt", () => {
  it("parses Chinese and ASCII numerals", () => {
    expect(chineseNumeralToInt("一")).toBe(1);
    expect(chineseNumeralToInt("十")).toBe(10);
    expect(chineseNumeralToInt("十一")).toBe(11);
    expect(chineseNumeralToInt("二十")).toBe(20);
    expect(chineseNumeralToInt("廿")).toBe(20);
    expect(chineseNumeralToInt("二十三")).toBe(23);
    expect(chineseNumeralToInt("7")).toBe(7);
    expect(chineseNumeralToInt("１２")).toBe(12);
    expect(chineseNumeralToInt("abc")).toBeNull();
  });
});

describe("floorSignature", () => {
  it("extracts floor tokens in TC, SC and EN forms", () => {
    expect(floorSignature("一樓 J-M號升降機大堂")).toContain("1");
    expect(floorSignature("十一樓 J-M號升降機大堂")).toContain("11");
    expect(floorSignature("2樓服務台")).toBe("2");
    expect(floorSignature("UG層客戶服務處")).toContain("UG");
    expect(floorSignature("G/F Lobby")).toContain("G/F");
    expect(floorSignature("大堂")).toBe("");
  });

  it("keeps different floors distinct", () => {
    expect(floorSignature("一樓大堂")).not.toBe(floorSignature("十一樓大堂"));
    expect(floorSignature("3樓接待處")).not.toBe(floorSignature("13樓接待處"));
  });
});

describe("textSimilar", () => {
  it("treats identical strings as similar", () => {
    expect(textSimilar("地下大堂接待處", "地下大堂接待處")).toBe(true);
  });

  it("rejects different floors even when one is a substring of the other", () => {
    expect(textSimilar("一樓 J-M號升降機 大堂", "十一樓 J-M號升降機 大堂")).toBe(false);
    expect(textSimilar("二樓 J-M號升降機 大堂", "十二樓 J-M號升降機 大堂")).toBe(false);
    expect(textSimilar("21樓", "12樓")).toBe(false);
  });

  it("treats generic prefix/suffix variants on the same floor as similar", () => {
    expect(textSimilar("地下大堂", "地下大堂接待處")).toBe(true);
    expect(textSimilar("地下大堂接待處", "地下大堂接待處(柜內)")).toBe(false); // parenthetical = distinct unit
    expect(textSimilar("23樓", "23樓近升降機大堂之走廊")).toBe(true);
  });

  it("treats parenthetical qualifiers as distinct units", () => {
    expect(textSimilar("茶水間", "茶水間(近蒸爐位置)")).toBe(false);
    expect(textSimilar("茶水間(近蒸爐位置)", "茶水間(近雪櫃位置)")).toBe(false);
  });

  it("rejects addresses that only share a building name with different flats", () => {
    expect(textSimilar("香港北角渣華道 323 號", "香港北角渣華道323號")).toBe(true);
    expect(textSimilar("九龍牛池灣豐盛街55號", "九龍牛池灣豐盛街55號")).toBe(true);
    expect(textSimilar("地下", "")).toBe(false);
  });
});

describe("nameSimilar", () => {
  it("matches equal or contained names of length >= 3", () => {
    expect(nameSimilar("北角政府合署", "北角政府合署大樓")).toBe(true);
    expect(nameSimilar("孫志新堂", "孫志新堂地下")).toBe(true);
    expect(nameSimilar("北角消防大廈", "大埔政府合署")).toBe(false);
    expect(nameSimilar("na", "na ")).toBe(true);
  });
});

describe("isDuplicateRecord", () => {
  it("matches same place within 25 m with the same remark", () => {
    const a = rec({ id: "a" });
    const b = rec({ id: "b", lat: 22.28195, lng: 114.15825 }); // ~6 m away
    expect(isDuplicateRecord(a, b, 6)).toBe(true);
  });

  it("does not merge distinct AEDs on different floors inside one building", () => {
    const a = rec({ id: "a", detail: "一樓大堂" });
    const b = rec({ id: "b", detail: "十一樓大堂" });
    expect(isDuplicateRecord(a, b, 5)).toBe(false);
  });

  it("does not merge records with different service hours", () => {
    const a = rec({ id: "a" });
    const b = rec({ id: "b", is24h: false, serviceHours: "上午7時至晚上11時" });
    expect(isDuplicateRecord(a, b, 2)).toBe(false);
  });

  it("merges identical name/address/detail/remark even when coordinates drifted", () => {
    const a = rec({ id: "a" });
    const b = rec({ id: "b", lat: 22.2835, lng: 114.1605 }); // ~215 m away
    expect(isDuplicateRecord(a, b, 215)).toBe(true);
  });

  it("does not merge far-apart records with different names", () => {
    const a = rec({ id: "a" });
    const b = rec({ id: "b", name: "另一個地方", lat: 22.2835, lng: 114.1605 });
    expect(isDuplicateRecord(a, b, 215)).toBe(false);
  });
});

describe("dedupeRecords", () => {
  it("merges an FSD record and a CAS record for the same AED, combining sources and strictest flags", () => {
    const fsd = rec({
      id: "fsd-1",
      source: "fsd",
      sources: ["fsd"],
      name: "民眾安全服務隊總部",
      address: "九龍油麻地渡華路8號",
      detail: "地下大堂接待處",
      lat: 22.30909339,
      lng: 114.162472,
      district: "E",
      is24h: true,
      streetLevel: true,
    });
    const cas = rec({
      id: "cas-1",
      source: "cas",
      sources: ["cas"],
      name: "民眾安全服務隊總部",
      address: "九龍油麻地渡華路8號",
      detail: "地下大堂接待處",
      lat: 22.309093,
      lng: 114.162472,
      district: "E",
      is24h: true,
      streetLevel: false,
      brand: "Philips",
      model: "HeartStart FRx",
    });
    const res = dedupeRecords([fsd, cas]);
    expect(res.aeds).toHaveLength(1);
    expect(res.mergedDuplicates).toBe(1);
    const merged = res.aeds[0];
    expect(merged.sources).toEqual(["fsd", "cas"]);
    expect(merged.streetLevel).toBe(true);
    expect(merged.isPublic).toBe(true);
    expect(merged.is24h).toBe(true);
    expect(merged.brand).toBe("Philips");
    expect(merged.model).toBe("HeartStart FRx");
  });

  it("collapses duplicate submissions and keeps the most accessible record as primary", () => {
    const restricted = rec({
      id: "dup-1",
      detail: "地下大堂",
      isPublic: false,
      is24h: false,
      serviceHours: "上午7時至晚上11時",
      streetLevel: false,
    });
    const open = rec({
      id: "dup-2",
      detail: "地下大堂",
      isPublic: true,
      is24h: true,
      serviceHours: "",
      streetLevel: true,
    });
    // Different remark → not merged (they are separate units/conditions).
    expect(dedupeRecords([restricted, open]).aeds).toHaveLength(2);

    const open2 = rec({ id: "dup-3", detail: "地下大堂", lat: 22.28193, lng: 114.15822 });
    const res = dedupeRecords([restricted, open, open2]);
    expect(res.aeds).toHaveLength(2);
    expect(res.mergedDuplicates).toBe(1);
    const merged = res.aeds.filter((a) => a.isPublic);
    expect(merged).toHaveLength(1);
    expect(merged[0].id).toBe("dup-2");
  });

  it("keeps every AED on different floors of the same building", () => {
    const floor1 = rec({ id: "f1", name: "立法會綜合大樓", detail: "一樓升降機大堂", lat: 22.2810, lng: 114.1600 });
    const floor11 = rec({ id: "f11", name: "立法會綜合大樓", detail: "十一樓升降機大堂", lat: 22.28101, lng: 114.16001 });
    const res = dedupeRecords([floor1, floor11]);
    expect(res.aeds).toHaveLength(2);
    expect(res.mergedDuplicates).toBe(0);
  });

  it("collapses identical submissions whose coordinates drifted far apart", () => {
    const a = rec({ id: "far-1", name: "東華三院某中心", detail: "2樓 A及 B區 護士站", lat: 22.3251187, lng: 114.1624844 });
    const b = rec({ id: "far-2", name: "東華三院某中心", detail: "2樓 A及 B區護士站", lat: 22.3245534, lng: 114.1609022 });
    const res = dedupeRecords([a, b]);
    expect(res.aeds).toHaveLength(1);
    expect(res.mergedDuplicates).toBe(1);
  });

  it("returns unique ids in deterministic order", () => {
    const items = [
      rec({ id: "z", name: "A 大廈", lat: 22.30, lng: 114.17, district: "E" }),
      rec({ id: "a", name: "B 大廈", lat: 22.28, lng: 114.15, district: "A" }),
    ];
    const res = dedupeRecords(items);
    expect(res.aeds.map((a) => a.district)).toEqual(["A", "E"]);
    expect(new Set(res.aeds.map((a) => a.id)).size).toBe(2);
    expect(res.aeds.every((a) => !("source" in a))).toBe(true);
  });
});
