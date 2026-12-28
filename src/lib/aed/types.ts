export type Lang = "tc" | "sc" | "en";

export type SourceId = "fsd" | "cas";

export type DistrictCode =
  | "A"
  | "B"
  | "C"
  | "D"
  | "E"
  | "F"
  | "G"
  | "H"
  | "J"
  | "K"
  | "L"
  | "M"
  | "N"
  | "P"
  | "Q"
  | "R"
  | "S"
  | "T";

/** One AED after parsing, district classification and deduplication. */
export interface AedRecord {
  id: string;
  name: string;
  address: string;
  /** Detailed location of the AED installed (e.g. 地下大堂接待處). */
  detail: string;
  lat: number;
  lng: number;
  district: DistrictCode;
  /** Open 24 hours (no Service Hour Remark restriction). */
  is24h: boolean;
  /** Whether the AED can be used by anyone == Yes. */
  isPublic: boolean;
  /** Ground level categories == Street level. */
  streetLevel: boolean;
  /** Service Hour Remark when restricted ("" when 24h / none). */
  serviceHours: string;
  /** Person allowed to operate the AED (FSD value, e.g. Anyone / Trained Personnel Only). */
  operator: string;
  /** Person who has access to the AED (FSD value, e.g. Anyone / Staff only). */
  access: string;
  brand: string;
  model: string;
  /** Extra note from the operator (AED remark). */
  remark: string;
  sources: SourceId[];
}

/** A record parsed from one official source, before dedupe. */
export interface ParsedAed extends AedRecord {
  source: SourceId;
}

export interface AedCounts {
  total: number;
  sources: Record<SourceId, number>;
  mergedDuplicates: number;
  droppedInvalid: number;
  is24h: number;
  isPublic: number;
  streetLevel: number;
  byDistrict: Record<string, number>;
}

export interface AedFeed {
  source: "live" | "fallback";
  /** When the upstream data was last fetched (ISO). */
  fetchedAt: string;
  /** When this response was generated (ISO). */
  generatedAt: string;
  counts: AedCounts;
  aeds: AedRecord[];
}

export interface AedWithDistance extends AedRecord {
  distanceMeters: number;
  walkingMeters: number;
  walkingMinutes: number;
}
