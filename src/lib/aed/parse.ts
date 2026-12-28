import { decodeCsvBuffer, parseCsv } from "./csv";
import { classifyDistrict } from "./districtGeo";
import type { AedRecord, ParsedAed, SourceId } from "./types";

export const FSD_AED_URL = "https://es.hkfsd.gov.hk/aed_api/export_aed.php?lang=TC";
export const CAS_AED_URL = "https://www.cas.gov.hk/datagovhk/cas-aed-tc.csv";

/** Hong Kong bounding box (generous enough to include Shenzhen Bay Port & Lok Ma Chau control points). */
export const HK_BOUNDS = { minLat: 22.15, maxLat: 22.65, minLng: 113.8, maxLng: 114.5 } as const;

export function isValidHkCoordinate(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat > HK_BOUNDS.minLat &&
    lat < HK_BOUNDS.maxLat &&
    lng > HK_BOUNDS.minLng &&
    lng < HK_BOUNDS.maxLng
  );
}

/** Collapse whitespace, normalise full-width space, decode a handful of HTML entities found in the feed. */
export function cleanText(value: string | null | undefined): string {
  if (!value) return "";
  return value
    .replace(/&quot;/gi, '"')
    .replace(/&#34;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&amp;/gi, "&")
    .replace(/\u00a0|\u3000/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Lower-case comparison key with punctuation and whitespace removed. */
export function normKey(value: string | null | undefined): string {
  return cleanText(value)
    .toLowerCase()
    .replace(/[\s\-_.,，。、()（）/：:;；'"“”·]/g, "");
}

const NULLISH_REMARKS = new Set(["", "n/a", "na", "nil", "-", "沒有備註", "无", "無", "none"]);

/** True when the Service Hour Remark carries no restriction (blank, N/A, Nil, −, 沒有備註, 無). */
export function isNullishRemark(remark: string): boolean {
  return NULLISH_REMARKS.has(cleanText(remark).toLowerCase());
}

/**
 * 24-hour availability from the FSD `Service Hour Remark` column.
 * Blank / N/A-style remarks mean no time restriction; short explicit "24小時" / "24hrs" /
 * "24 hours" remarks are 24h as well. Long remarks that merely mention "24小時" inside a
 * sentence (e.g. "24小時保安當值，如需在非辦公時間借用…") are restrictions, not 24h open.
 */
export function is24HourRemark(remark: string): boolean {
  const value = cleanText(remark);
  if (isNullishRemark(value)) return true;
  if (value.length <= 16 && /^24\s*(小時|hours?|hrs?|hr)$/i.test(value)) return true;
  return false;
}

export function isPublicUse(value: string): boolean {
  return cleanText(value).toLowerCase() === "yes";
}

export function isStreetLevel(value: string): boolean {
  return /^street\s*level$/i.test(cleanText(value));
}

const OPERATOR_ZH_TO_EN: Record<string, string> = {
  任何人: "Anyone",
  僅限受過訓練的人員: "Trained Personnel Only",
  受過訓練的人員: "Trained Personnel Only",
  職員: "Staff only",
  職員專用: "Staff only",
};

const ACCESS_ZH_TO_EN: Record<string, string> = {
  任何人: "Anyone",
  須由職員陪同: "Accompanied By Staff only",
  職員: "Staff only",
  職員專用: "Staff only",
};

export function normalizeOperator(value: string): string {
  const v = cleanText(value);
  return OPERATOR_ZH_TO_EN[v] ?? v;
}

export function normalizeAccess(value: string): string {
  const v = cleanText(value);
  return ACCESS_ZH_TO_EN[v] ?? v;
}

/** Stable short id (FNV-1a 32-bit) from the record's identity fields. */
export function hashId(parts: string[]): string {
  const s = parts.join("|");
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return `aed-${h.toString(16).padStart(8, "0")}`;
}

export interface ParseResult {
  aeds: ParsedAed[];
  /** Rows dropped because their coordinates were missing or outside Hong Kong. */
  droppedInvalid: number;
  /** Total data rows seen. */
  totalRows: number;
}

function makeRecord(
  source: SourceId,
  fields: {
    name: string;
    address: string;
    detail: string;
    lat: number;
    lng: number;
    serviceHoursRaw: string;
    isPublic: boolean;
    streetLevel: boolean;
    operator: string;
    access: string;
    brand: string;
    model: string;
    remark: string;
  },
): ParsedAed {
  const is24h = is24HourRemark(fields.serviceHoursRaw);
  const serviceHours = is24h ? "" : cleanText(fields.serviceHoursRaw);
  const lat = Math.round(fields.lat * 1e6) / 1e6;
  const lng = Math.round(fields.lng * 1e6) / 1e6;
  const district = classifyDistrict(lat, lng);
  const id = hashId([
    normKey(fields.name),
    normKey(fields.address),
    normKey(fields.detail),
    lat.toFixed(6),
    lng.toFixed(6),
    normKey(serviceHours),
  ]);
  const record: AedRecord = {
    id,
    name: cleanText(fields.name) || "未命名 AED",
    address: cleanText(fields.address),
    detail: cleanText(fields.detail),
    lat,
    lng,
    district,
    is24h,
    isPublic: fields.isPublic,
    streetLevel: fields.streetLevel,
    serviceHours,
    operator: normalizeOperator(fields.operator),
    access: normalizeAccess(fields.access),
    brand: cleanText(fields.brand),
    model: cleanText(fields.model),
    remark: cleanText(fields.remark),
    sources: [source],
  };
  return { ...record, source };
}

/**
 * Parse the Fire Services Department "AED Anywhere" CSV (TC / EN export — English headers).
 */
export function parseFsdCsv(text: string): ParseResult {
  const rows = parseCsv(text);
  if (rows.length === 0) return { aeds: [], droppedInvalid: 0, totalRows: 0 };
  const header = rows[0].map((h) => h.replace(/^\uFEFF/, "").trim());
  const idx = (names: string[], fallback: number): number => {
    for (const n of names) {
      const i = header.indexOf(n);
      if (i >= 0) return i;
    }
    return fallback;
  };
  const c = {
    name: idx(["AED Name"], 0),
    address: idx(["AED Address"], 1),
    detail: idx(["Detailed location of the AED installed"], 2),
    lat: idx(["Location Google Map coordinate: latitude"], 3),
    lng: idx(["Location Google Map coordinate: longitude"], 4),
    isPublic: idx(["Whether the AED can be used by anyone"], 5),
    operator: idx(["Person allowed to operate the AED"], 6),
    access: idx(["Person who has access to the AED"], 7),
    ground: idx(["Ground level categories"], 8),
    hours: idx(["Service Hour Remark"], 9),
    brand: idx(["AED brand"], 10),
    model: idx(["AED model"], 11),
    remark: idx(["AED remark"], 12),
  };

  const aeds: ParsedAed[] = [];
  let droppedInvalid = 0;
  let totalRows = 0;
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (r.length === 1 && r[0].trim() === "") continue;
    totalRows++;
    const lat = Number.parseFloat(r[c.lat] ?? "");
    const lng = Number.parseFloat(r[c.lng] ?? "");
    if (!isValidHkCoordinate(lat, lng)) {
      droppedInvalid++;
      continue;
    }
    aeds.push(
      makeRecord("fsd", {
        name: r[c.name] ?? "",
        address: r[c.address] ?? "",
        detail: r[c.detail] ?? "",
        lat,
        lng,
        serviceHoursRaw: r[c.hours] ?? "",
        isPublic: isPublicUse(r[c.isPublic] ?? ""),
        streetLevel: isStreetLevel(r[c.ground] ?? ""),
        operator: r[c.operator] ?? "",
        access: r[c.access] ?? "",
        brand: r[c.brand] ?? "",
        model: r[c.model] ?? "",
        remark: r[c.remark] ?? "",
      }),
    );
  }
  return { aeds, droppedInvalid, totalRows };
}

/**
 * Parse the Civil Aid Service AED CSV. The TC file mislabels its 4th column (it repeats
 * "detailed location" instead of "latitude" and calls column 5 "longitude"), so we read
 * by index: name, address, detail, lat, lng, public, operator, access, brand, model.
 * Works for the TC (Big5), SC and EN (UTF-8) exports alike.
 */
export function parseCasCsv(text: string): ParseResult {
  const rows = parseCsv(text);
  const aeds: ParsedAed[] = [];
  let droppedInvalid = 0;
  let totalRows = 0;
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (r.length < 5 || r.every((x) => x.trim() === "")) continue;
    totalRows++;
    const lat = Number.parseFloat(r[3] ?? "");
    const lng = Number.parseFloat(r[4] ?? "");
    if (!isValidHkCoordinate(lat, lng)) {
      droppedInvalid++;
      continue;
    }
    aeds.push(
      makeRecord("cas", {
        name: r[0] ?? "",
        address: r[1] ?? "",
        detail: r[2] ?? "",
        lat,
        lng,
        // CAS does not publish service hours or ground-level category.
        serviceHoursRaw: "",
        isPublic: isPublicUse(r[5] ?? ""),
        streetLevel: false,
        operator: r[6] ?? "",
        access: r[7] ?? "",
        brand: r[8] ?? "",
        model: r[9] ?? "",
        remark: "",
      }),
    );
  }
  return { aeds, droppedInvalid, totalRows };
}

export function parseBuffer(source: SourceId, input: ArrayBuffer | Uint8Array): ParseResult {
  const text = decodeCsvBuffer(input);
  return source === "fsd" ? parseFsdCsv(text) : parseCasCsv(text);
}
