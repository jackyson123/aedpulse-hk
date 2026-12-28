import { describe, expect, it } from "vitest";
import {
  WALK_METERS_PER_MINUTE,
  WALK_ROUTE_FACTOR,
  formatDistance,
  googlePinUrl,
  googleWalkingUrl,
  sortByDistance,
  walkingMeters,
  walkingMinutes,
  withDistance,
} from "@/lib/aed/distance";
import type { AedRecord } from "@/lib/aed/types";

function aed(overrides: Partial<AedRecord> & { id: string; lat: number; lng: number }): AedRecord {
  return {
    name: "AED",
    address: "地址",
    detail: "大堂",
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

describe("walking distance & ETA", () => {
  it("applies the 1.25 street-route factor and rounds to 10 m", () => {
    const straight = 800;
    // 800 m * 1.25 = 1000 m
    const m = walkingMeters(22.3, 114.17, 22.3 + straight / 111320, 114.17);
    expect(Math.abs(m - 1000)).toBeLessThanOrEqual(20);
    expect(m % 10).toBe(0);
  });

  it("uses 80 m/min and never returns less than 1 minute", () => {
    expect(WALK_METERS_PER_MINUTE).toBe(80);
    expect(WALK_ROUTE_FACTOR).toBe(1.25);
    expect(walkingMinutes(80)).toBe(1);
    expect(walkingMinutes(240)).toBe(3);
    expect(walkingMinutes(10)).toBe(1);
    expect(walkingMinutes(0)).toBe(1);
    expect(walkingMinutes(1200)).toBe(15);
  });

  it("formats metres under 1 km and kilometres above", () => {
    expect(formatDistance(5)).toBe("10 m");
    expect(formatDistance(324)).toBe("320 m");
    expect(formatDistance(994)).toBe("990 m");
    expect(formatDistance(999)).toBe("1.0 km");
    expect(formatDistance(1000)).toBe("1.0 km");
    expect(formatDistance(2340)).toBe("2.3 km");
  });
});

describe("withDistance & sortByDistance", () => {
  const central = { lat: 22.2819, lng: 114.1582 };
  const near = aed({ id: "near", lat: 22.2825, lng: 114.1585 });
  const mid = aed({ id: "mid", lat: 22.29, lng: 114.16 });
  const far = aed({ id: "far", lat: 22.38, lng: 114.19 });

  it("attaches straight-line distance, walking metres and ETA", () => {
    const [n] = withDistance([near], central);
    expect(n.distanceMeters).toBeGreaterThan(30);
    expect(n.distanceMeters).toBeLessThan(120);
    expect(n.walkingMeters).toBeGreaterThan(n.distanceMeters);
    expect(n.walkingMinutes).toBe(1);
  });

  it("sorts nearest first", () => {
    const sorted = sortByDistance(withDistance([far, mid, near], central));
    expect(sorted.map((a) => a.id)).toEqual(["near", "mid", "far"]);
  });

  it("breaks distance ties deterministically by id", () => {
    const a = aed({ id: "a", lat: 22.2825, lng: 114.1585 });
    const b = aed({ id: "b", lat: 22.2825, lng: 114.1585 });
    expect(sortByDistance(withDistance([b, a], central)).map((x) => x.id)).toEqual(["a", "b"]);
  });

  it("does not mutate the input array", () => {
    const list = withDistance([far, near], central);
    const copy = [...list];
    sortByDistance(list);
    expect(list).toEqual(copy);
  });
});

describe("google maps links", () => {
  it("builds walking directions and pin links", () => {
    expect(googleWalkingUrl({ lat: 22.30035, lng: 114.18006 })).toBe(
      "https://www.google.com/maps/dir/?api=1&destination=22.30035,114.18006&travelmode=walking",
    );
    expect(googlePinUrl({ lat: 22.3, lng: 114.18 })).toBe(
      "https://www.google.com/maps/search/?api=1&query=22.3,114.18",
    );
  });
});
