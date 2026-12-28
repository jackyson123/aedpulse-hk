import { describe, expect, it } from "vitest";
import { decodeCsvBuffer, parseCsv, rowsToObjects } from "@/lib/aed/csv";

describe("decodeCsvBuffer", () => {
  it("decodes UTF-8 with BOM and strips the BOM", () => {
    const bytes = new Uint8Array([0xef, 0xbb, 0xbf, ...new TextEncoder().encode('"AED Name"\n消防處')]);
    const text = decodeCsvBuffer(bytes);
    expect(text.startsWith('"AED Name"')).toBe(true);
    expect(text).toContain("消防處");
  });

  it("falls back to Big5 for the Civil Aid Service CSV", () => {
    // Big5 bytes for 自動心臟除顫器 (copied from the official CAS TC CSV).
    const big5 = new Uint8Array([0xa6, 0xdb, 0xb0, 0xca, 0xa4, 0xdf, 0xc5, 0xa6, 0xb0, 0xa3, 0xc5, 0xb8, 0xbe, 0xb9]);
    const text = decodeCsvBuffer(big5);
    expect(text).toBe("自動心臟除顫器");
  });

  it("decodes plain UTF-8 without BOM", () => {
    const text = decodeCsvBuffer(new TextEncoder().encode("AED,位址\nabc,九龍"));
    expect(text).toBe("AED,位址\nabc,九龍");
  });
});

describe("parseCsv", () => {
  it("parses quoted fields, commas, doubled quotes and CRLF", () => {
    const csv = 'a,b,c\r\n"1, 2","say ""hi""","line1\nline2"\r\nx,y,z\r\n';
    const rows = parseCsv(csv);
    expect(rows).toHaveLength(3);
    expect(rows[0]).toEqual(["a", "b", "c"]);
    expect(rows[1]).toEqual(["1, 2", 'say "hi"', "line1\nline2"]);
    expect(rows[2]).toEqual(["x", "y", "z"]);
  });

  it("keeps trailing empty fields and ignores a final newline", () => {
    const rows = parseCsv("a,b,c\n1,2,\n");
    expect(rows).toEqual([
      ["a", "b", "c"],
      ["1", "2", ""],
    ]);
  });

  it("handles rows with no trailing newline", () => {
    expect(parseCsv("a,b\n1,2")).toEqual([
      ["a", "b"],
      ["1", "2"],
    ]);
  });

  it("rowsToObjects maps by header and skips blank rows", () => {
    const objs = rowsToObjects(parseCsv("x,y\n1,2\n\n3,4\n"));
    expect(objs).toEqual([
      { x: "1", y: "2" },
      { x: "3", y: "4" },
    ]);
  });
});
