import { describe, expect, it } from "vitest";
import {
  CPR_BEAT_INTERVAL_MS,
  CPR_BPM,
  CPR_STEPS,
  beatCountAt,
  beatIndexAt,
  beatPhaseAt,
  formatElapsed,
  msUntilNextBeat,
} from "@/lib/aed/cpr";

describe("CPR metronome maths", () => {
  it("runs at 110 BPM → 545.45 ms per beat", () => {
    expect(CPR_BPM).toBe(110);
    expect(CPR_BEAT_INTERVAL_MS).toBeCloseTo(545.4545, 3);
    expect(60000 / CPR_BPM).toBe(CPR_BEAT_INTERVAL_MS);
  });

  it("counts the first beat at t=0 and increments every interval", () => {
    const interval = 60000 / 110;
    expect(beatCountAt(0)).toBe(1);
    expect(beatCountAt(interval - 1)).toBe(1);
    expect(beatCountAt(interval)).toBe(2);
    expect(beatCountAt(interval * 2 - 1)).toBe(2);
    expect(beatCountAt(interval * 2)).toBe(3);
    expect(beatCountAt(60_000)).toBe(110); // 110 beats within the first minute
    expect(beatCountAt(60_001)).toBe(111);
    expect(beatCountAt(-5)).toBe(0);
  });

  it("beatIndexAt is zero-based", () => {
    const interval = 60000 / 110;
    expect(beatIndexAt(0)).toBe(0);
    expect(beatIndexAt(interval - 0.01)).toBe(0);
    expect(beatIndexAt(interval)).toBe(1);
    expect(beatIndexAt(interval * 4 + 10)).toBe(4);
  });

  it("beatPhaseAt sweeps 0 → 1 inside one beat", () => {
    const interval = 60000 / 110;
    expect(beatPhaseAt(0)).toBe(0);
    expect(beatPhaseAt(interval / 2)).toBeCloseTo(0.5, 6);
    expect(beatPhaseAt(interval * 0.999)).toBeGreaterThan(0.99);
    expect(beatPhaseAt(interval)).toBe(0);
  });

  it("msUntilNextBeat returns the remaining time to the next beat (full interval at a beat)", () => {
    const interval = 60000 / 110;
    expect(msUntilNextBeat(0)).toBeCloseTo(interval, 5);
    expect(msUntilNextBeat(interval)).toBeCloseTo(interval, 5);
    expect(msUntilNextBeat(interval * 0.5)).toBeCloseTo(interval * 0.5, 5);
    expect(msUntilNextBeat(interval * 1.25)).toBeCloseTo(interval * 0.75, 5);
  });

  it("supports a custom BPM", () => {
    expect(beatCountAt(1000, 100)).toBe(2); // 100 BPM → 600 ms interval
    expect(beatCountAt(1199, 100)).toBe(2);
    expect(beatCountAt(1200, 100)).toBe(3);
  });

  it("formats elapsed time as mm:ss", () => {
    expect(formatElapsed(0)).toBe("00:00");
    expect(formatElapsed(9_999)).toBe("00:09");
    expect(formatElapsed(60_000)).toBe("01:00");
    expect(formatElapsed(359_000)).toBe("05:59");
    expect(formatElapsed(-10)).toBe("00:00");
  });
});

describe("CPR_STEPS", () => {
  it("has the four required steps in order with TC / SC / EN text and Cantonese speech", () => {
    expect(CPR_STEPS).toHaveLength(4);
    expect(CPR_STEPS.map((s) => s.id)).toEqual(["check", "call", "compress", "aed"]);
    expect(CPR_STEPS[0].title.tc).toContain("檢查反應");
    expect(CPR_STEPS[1].title.tc).toContain("999");
    expect(CPR_STEPS[1].title.tc).toContain("AED");
    expect(CPR_STEPS[2].title.tc).toContain("胸外按壓");
    expect(CPR_STEPS[3].title.tc).toContain("電極片");
    for (const step of CPR_STEPS) {
      expect(step.title.sc.length).toBeGreaterThan(0);
      expect(step.title.en.length).toBeGreaterThan(0);
      expect(step.body.tc).toContain(step.id === "call" ? "999" : step.id === "compress" ? "110" : "");
      expect(step.speech).toContain("。");
    }
    // Compression guidance mentions the 110 BPM rate and 5–6 cm depth.
    expect(CPR_STEPS[2].body.tc).toContain("110");
    expect(CPR_STEPS[2].body.tc).toContain("5–6");
  });
});
