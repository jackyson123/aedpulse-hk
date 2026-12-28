import { describe, expect, it } from "vitest";
import { DISTRICTS, DISTRICT_BY_CODE, districtName } from "@/lib/aed/districts";
import { classifyDistrict, districtPolygonCount } from "@/lib/aed/districtGeo";

describe("18 districts metadata", () => {
  it("lists all 18 HAD district codes exactly once", () => {
    expect(DISTRICTS).toHaveLength(18);
    expect(new Set(DISTRICTS.map((d) => d.code)).size).toBe(18);
    expect(DISTRICTS.map((d) => d.code).sort().join("")).toBe("ABCDEFGHJKLMNPQRST");
  });

  it("has zh / sc / en names and a plausible centre", () => {
    for (const d of DISTRICTS) {
      expect(d.zh.length).toBeGreaterThan(1);
      expect(d.sc.length).toBeGreaterThan(1);
      expect(d.en.length).toBeGreaterThan(1);
      expect(d.center[0]).toBeGreaterThan(22.1);
      expect(d.center[0]).toBeLessThan(22.6);
      expect(d.center[1]).toBeGreaterThan(113.8);
      expect(d.center[1]).toBeLessThan(114.5);
      expect(DISTRICT_BY_CODE[d.code]).toBe(d);
    }
  });

  it("districtName picks the requested language", () => {
    expect(districtName("A", "tc")).toBe("中西區");
    expect(districtName("A", "sc")).toBe("中西区");
    expect(districtName("A", "en")).toBe("Central & Western");
    expect(districtName("Z", "tc")).toBe("Z");
    expect(districtName(null, "tc")).toBe("");
  });
});

describe("classifyDistrict (official HAD boundaries)", () => {
  it("loaded all 18 district polygons", () => {
    expect(districtPolygonCount()).toBe(18);
  });

  it("classifies known landmarks into the right district", () => {
    expect(classifyDistrict(22.2819, 114.1582)).toBe("A"); // Central
    expect(classifyDistrict(22.2976, 114.1722)).toBe("E"); // Tsim Sha Tsui
    expect(classifyDistrict(22.2783, 114.1822)).toBe("B"); // Wan Chai
    expect(classifyDistrict(22.2820, 114.2245)).toBe("C"); // Eastern (North Point-ish)
    expect(classifyDistrict(22.2480, 114.1550)).toBe("D"); // Southern (Aberdeen-ish)
    expect(classifyDistrict(22.3820, 114.1880)).toBe("R"); // Sha Tin
    expect(classifyDistrict(22.4502, 114.0071)).toBe("M"); // Yuen Long
    expect(classifyDistrict(22.309093, 114.162472)).toBe("E"); // CAS HQ, Yau Ma Tei
    expect(classifyDistrict(22.435971, 114.333586)).toBe("P"); // CAS Tai Tan camp → Tai Po
    expect(classifyDistrict(22.371034, 114.0454)).toBe("K"); // CAS Yuen Tun camp → Tsuen Wan
  });

  it("falls back to the nearest district for control points outside the polygons", () => {
    // Shenzhen Bay Port sits just outside the HAD polygons → nearest district (Yuen Long).
    expect(classifyDistrict(22.493526, 113.943071)).toBe("M");
    // Lok Ma Chau / Huanggang control point → falls back to Yuen Long (Rock Ma Chau is in Yuen Long District).
    expect(classifyDistrict(22.519426, 114.071851)).toBe("M");
  });
});
