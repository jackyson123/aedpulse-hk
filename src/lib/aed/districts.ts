import type { DistrictCode, Lang } from "./types";

export interface DistrictInfo {
  code: DistrictCode;
  zh: string;
  sc: string;
  en: string;
  /** Median AED coordinate — where the map flies to when this district is picked. */
  center: [number, number];
}

/**
 * The 18 districts of Hong Kong (Home Affairs Department district codes A–T).
 * `center` is the median coordinate of the AEDs in that district (Open Data snapshot).
 */
export const DISTRICTS: DistrictInfo[] = [
  { code: "A", zh: "中西區", sc: "中西区", en: "Central & Western", center: [22.2817, 114.1549] },
  { code: "B", zh: "灣仔區", sc: "湾仔区", en: "Wan Chai", center: [22.2771, 114.1801] },
  { code: "C", zh: "東區", sc: "东区", en: "Eastern", center: [22.2814, 114.2241] },
  { code: "D", zh: "南區", sc: "南区", en: "Southern", center: [22.2478, 114.1581] },
  { code: "E", zh: "油尖旺區", sc: "油尖旺区", en: "Yau Tsim Mong", center: [22.3097, 114.1693] },
  { code: "F", zh: "深水埗區", sc: "深水埗区", en: "Sham Shui Po", center: [22.3352, 114.1566] },
  { code: "G", zh: "九龍城區", sc: "九龙城区", en: "Kowloon City", center: [22.3186, 114.1873] },
  { code: "H", zh: "黃大仙區", sc: "黄大仙区", en: "Wong Tai Sin", center: [22.3409, 114.1981] },
  { code: "J", zh: "觀塘區", sc: "观塘区", en: "Kwun Tong", center: [22.3176, 114.2253] },
  { code: "K", zh: "荃灣區", sc: "荃湾区", en: "Tsuen Wan", center: [22.3705, 114.1131] },
  { code: "L", zh: "屯門區", sc: "屯门区", en: "Tuen Mun", center: [22.3883, 113.9732] },
  { code: "M", zh: "元朗區", sc: "元朗区", en: "Yuen Long", center: [22.4502, 114.0071] },
  { code: "N", zh: "北區", sc: "北区", en: "North", center: [22.5008, 114.1316] },
  { code: "P", zh: "大埔區", sc: "大埔区", en: "Tai Po", center: [22.4509, 114.1722] },
  { code: "Q", zh: "西貢區", sc: "西贡区", en: "Sai Kung", center: [22.3153, 114.2662] },
  { code: "R", zh: "沙田區", sc: "沙田区", en: "Sha Tin", center: [22.3866, 114.2029] },
  { code: "S", zh: "葵青區", sc: "葵青区", en: "Kwai Tsing", center: [22.3594, 114.1262] },
  { code: "T", zh: "離島區", sc: "离岛区", en: "Islands", center: [22.2935, 113.9884] },
];

export const DISTRICT_BY_CODE: Record<DistrictCode, DistrictInfo> = Object.fromEntries(
  DISTRICTS.map((d) => [d.code, d]),
) as Record<DistrictCode, DistrictInfo>;

export function districtName(code: string | null | undefined, lang: Lang): string {
  if (!code) return "";
  const info = DISTRICT_BY_CODE[code as DistrictCode];
  if (!info) return code;
  return lang === "tc" ? info.zh : lang === "sc" ? info.sc : info.en;
}
