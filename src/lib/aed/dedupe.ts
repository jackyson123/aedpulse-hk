import { cleanText, normKey } from "./parse";
import type { AedRecord, ParsedAed, SourceId } from "./types";

/** Great-circle distance in metres. */
export function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000;
  const toRad = Math.PI / 180;
  const dLat = (lat2 - lat1) * toRad;
  const dLng = (lng2 - lng1) * toRad;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * toRad) * Math.cos(lat2 * toRad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}

/** Proximity radius used to consider two records as possible duplicates. */
export const DUPLICATE_RADIUS_METERS = 25;

const CN_DIGITS: Record<string, number> = {
  一: 1,
  二: 2,
  三: 3,
  四: 4,
  五: 5,
  六: 6,
  七: 7,
  八: 8,
  九: 9,
};

/** Convert a Chinese numeral (一 … 九十九, 十, 廿) or ASCII/full-width digits to a number. */
export function chineseNumeralToInt(raw: string): number | null {
  const s = raw
    .replace(/[０-９]/g, (d) => String.fromCharCode(d.charCodeAt(0) - 0xfee0))
    .trim();
  if (/^\d+$/.test(s)) return Number.parseInt(s, 10);
  if (s === "廿") return 20;
  if (s === "十") return 10;
  if (s.includes("十")) {
    const [a, b] = s.split("十");
    const tens = a ? CN_DIGITS[a] : 1;
    if (tens == null) return null;
    const ones = b ? CN_DIGITS[b] : 0;
    if (ones == null) return null;
    return tens * 10 + ones;
  }
  if (s.length === 1 && s in CN_DIGITS) return CN_DIGITS[s];
  return null;
}

/**
 * Extract the floor/level tokens from a detailed-location string so that
 * "一樓大堂" and "十一樓大堂" (or "2樓" / "12樓") are not treated as the same spot.
 */
export function floorSignature(text: string): string {
  const s = cleanText(text);
  const tokens = new Set<string>();
  const floorRe = /(\d+|[０-９]+|[一二三四五六七八九十廿]+)\s*(?:樓|層|樓層|F(?![a-zA-Z]))/g;
  let m: RegExpExecArray | null;
  while ((m = floorRe.exec(s)) !== null) {
    const n = chineseNumeralToInt(m[1]);
    if (n != null) tokens.add(String(n));
  }
  const levelRe = /(地下|地面|地庫|LG\d*|UG\d*|G\/F|B\d+)/gi;
  while ((m = levelRe.exec(s)) !== null) {
    tokens.add(m[0].toUpperCase());
  }
  return Array.from(tokens).sort().join("|");
}

const hasParenthetical = (text: string): boolean => /[()（）]/.test(text);

function isContained(a: string, b: string): boolean {
  if (Math.min(a.length, b.length) < 2) return false;
  return a.includes(b) || b.includes(a);
}

/** Similarity of address or detailed-location strings. */
export function textSimilar(a: string, b: string): boolean {
  const na = normKey(a);
  const nb = normKey(b);
  if (na === nb) return true;
  if (Math.min(na.length, nb.length) < 2) return false;
  // Parenthetical qualifiers mark distinct units (e.g. "茶水間(近蒸爐位置)" vs "茶水間(近雪櫃位置)").
  if (hasParenthetical(a) || hasParenthetical(b)) return false;
  if (!isContained(na, nb)) return false;
  const fa = floorSignature(a);
  const fb = floorSignature(b);
  if (fa === fb) return true;
  if (!fa || !fb) {
    const shorter = na.length < nb.length ? na : nb;
    return shorter.length >= 3;
  }
  return false;
}

export function nameSimilar(a: string, b: string): boolean {
  const na = normKey(a);
  const nb = normKey(b);
  if (na === nb) return true;
  if (Math.min(na.length, nb.length) < 3) return false;
  return na.includes(nb) || nb.includes(na);
}

/**
 * Two AED records describe the same unit when:
 *  - they are within ~25 m, carry the same Service Hour Remark, and their name, address
 *    and detailed location are similar (floor-aware); or
 *  - name, address, detailed location and remark are all identical even if the coordinates
 *    drifted (duplicate submissions with slightly different geocoding).
 */
export function isDuplicateRecord(a: ParsedAed, b: ParsedAed, distanceMeters: number): boolean {
  if (normKey(a.serviceHours) !== normKey(b.serviceHours)) return false;
  if (distanceMeters <= DUPLICATE_RADIUS_METERS) {
    return nameSimilar(a.name, b.name) && textSimilar(a.address, b.address) && textSimilar(a.detail, b.detail);
  }
  const n = normKey(a.name);
  return (
    n.length >= 3 &&
    n === normKey(b.name) &&
    normKey(a.address) === normKey(b.address) &&
    normKey(a.detail) === normKey(b.detail)
  );
}

const CELL = 0.00025; // ≈ 28 m in latitude

function cellKey(lat: number, lng: number): string {
  return `${Math.floor(lat / CELL)}:${Math.floor(lng / CELL)}`;
}

const SOURCE_ORDER: SourceId[] = ["fsd", "cas"];

function pickPrimary(group: ParsedAed[]): ParsedAed {
  return [...group].sort((a, b) => {
    if (a.isPublic !== b.isPublic) return a.isPublic ? -1 : 1;
    if (a.is24h !== b.is24h) return a.is24h ? -1 : 1;
    if (a.streetLevel !== b.streetLevel) return a.streetLevel ? -1 : 1;
    const aInfo = (a.brand ? 1 : 0) + (a.model ? 1 : 0);
    const bInfo = (b.brand ? 1 : 0) + (b.model ? 1 : 0);
    if (aInfo !== bInfo) return bInfo - aInfo;
    if (a.detail.length !== b.detail.length) return b.detail.length - a.detail.length;
    const aSrc = SOURCE_ORDER.indexOf(a.source);
    const bSrc = SOURCE_ORDER.indexOf(b.source);
    if (aSrc !== bSrc) return aSrc - bSrc;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  })[0];
}

function mergeGroup(group: ParsedAed[]): AedRecord {
  const primary = pickPrimary(group);
  const sources = SOURCE_ORDER.filter((s) => group.some((r) => r.source === s));
  const firstNonEmpty = (pick: (r: ParsedAed) => string): string => {
    for (const r of group) {
      const v = pick(r);
      if (v) return v;
    }
    return "";
  };
  const { source: _source, ...base } = primary;
  void _source;
  return {
    ...base,
    detail: primary.detail || firstNonEmpty((r) => r.detail),
    brand: primary.brand || firstNonEmpty((r) => r.brand),
    model: primary.model || firstNonEmpty((r) => r.model),
    remark: primary.remark || firstNonEmpty((r) => r.remark),
    operator: primary.operator || firstNonEmpty((r) => r.operator),
    access: primary.access || firstNonEmpty((r) => r.access),
    streetLevel: group.some((r) => r.streetLevel),
    isPublic: group.some((r) => r.isPublic),
    is24h: group.every((r) => r.is24h),
    sources,
  };
}

export interface DedupeResult {
  aeds: AedRecord[];
  mergedDuplicates: number;
}

/** Merge overlapping FSD + CAS records and collapse duplicate submissions. */
export function dedupeRecords(records: ParsedAed[]): DedupeResult {
  const n = records.length;
  const parent = new Int32Array(n);
  for (let i = 0; i < n; i++) parent[i] = i;
  const find = (x: number): number => {
    let root = x;
    while (parent[root] !== root) root = parent[root];
    while (parent[x] !== root) {
      const next = parent[x];
      parent[x] = root;
      x = next;
    }
    return root;
  };
  const union = (a: number, b: number) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent[rb] = ra;
  };

  const grid = new Map<string, number[]>();
  for (let i = 0; i < n; i++) {
    const key = cellKey(records[i].lat, records[i].lng);
    const list = grid.get(key);
    if (list) list.push(i);
    else grid.set(key, [i]);
  }

  // Identity duplicates with drifted coordinates: identical name + address + detail + remark.
  const identity = new Map<string, number>();
  for (let i = 0; i < n; i++) {
    const r = records[i];
    const nameKey = normKey(r.name);
    if (nameKey.length < 3) continue;
    const key = `${nameKey}|${normKey(r.address)}|${normKey(r.detail)}|${normKey(r.serviceHours)}`;
    const prev = identity.get(key);
    if (prev !== undefined) union(prev, i);
    else identity.set(key, i);
  }

  for (let i = 0; i < n; i++) {
    const a = records[i];
    const gx = Math.floor(a.lat / CELL);
    const gy = Math.floor(a.lng / CELL);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const list = grid.get(`${gx + dx}:${gy + dy}`);
        if (!list) continue;
        for (const j of list) {
          if (j <= i) continue;
          const b = records[j];
          const d = haversineMeters(a.lat, a.lng, b.lat, b.lng);
          if (isDuplicateRecord(a, b, d)) union(i, j);
        }
      }
    }
  }

  const groups = new Map<number, ParsedAed[]>();
  for (let i = 0; i < n; i++) {
    const root = find(i);
    const list = groups.get(root);
    if (list) list.push(records[i]);
    else groups.set(root, [records[i]]);
  }

  const usedIds = new Set<string>();
  const aeds: AedRecord[] = [];
  for (const group of groups.values()) {
    const merged = mergeGroup(group);
    let id = merged.id;
    let suffix = 1;
    while (usedIds.has(id)) {
      suffix++;
      id = `${merged.id}-${suffix}`;
    }
    usedIds.add(id);
    aeds.push({ ...merged, id });
  }

  // Deterministic order: district code, then id (locale-independent).
  aeds.sort((a, b) => (a.district < b.district ? -1 : a.district > b.district ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

  return { aeds, mergedDuplicates: n - groups.size };
}
