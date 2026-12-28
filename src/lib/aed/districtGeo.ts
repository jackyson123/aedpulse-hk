import geo from "./districts.geo.json";
import type { DistrictCode } from "./types";

interface GeoDistrict {
  code: string;
  zh: string;
  en: string;
  rings: number[][][];
  bbox: [number, number, number, number];
}

const DISTRICTS_GEO = (geo as unknown as { districts: GeoDistrict[] }).districts;

function pointInRing(lng: number, lat: number, ring: number[][]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];
    if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

function inBBox(lng: number, lat: number, b: [number, number, number, number]): boolean {
  return lng >= b[0] && lat >= b[1] && lng <= b[2] && lat <= b[3];
}

/**
 * Classify a coordinate into one of Hong Kong's 18 districts using the official
 * HAD district boundaries (simplified to ~22 m). Points that fall outside every
 * polygon (e.g. boundary control points in Shenzhen Bay / Lok Ma Chau) are
 * assigned to the nearest district bounding box.
 */
export function classifyDistrict(lat: number, lng: number): DistrictCode {
  for (const d of DISTRICTS_GEO) {
    if (!inBBox(lng, lat, d.bbox)) continue;
    if (!pointInRing(lng, lat, d.rings[0])) continue;
    let inHole = false;
    for (let h = 1; h < d.rings.length; h++) {
      if (pointInRing(lng, lat, d.rings[h])) {
        inHole = true;
        break;
      }
    }
    if (!inHole) return d.code as DistrictCode;
  }
  let best: GeoDistrict = DISTRICTS_GEO[0];
  let bestDist = Infinity;
  for (const d of DISTRICTS_GEO) {
    const cx = (d.bbox[0] + d.bbox[2]) / 2;
    const cy = (d.bbox[1] + d.bbox[3]) / 2;
    const dist = (lng - cx) ** 2 + (lat - cy) ** 2;
    if (dist < bestDist) {
      bestDist = dist;
      best = d;
    }
  }
  return best.code as DistrictCode;
}

export function districtPolygonCount(): number {
  return DISTRICTS_GEO.length;
}
