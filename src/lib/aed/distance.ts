import { haversineMeters } from "./dedupe";
import type { AedRecord, AedWithDistance } from "./types";

/** Street route factor (walking distance ≈ straight-line × 1.25). */
export const WALK_ROUTE_FACTOR = 1.25;
/** Brisk walking speed used for the ETA estimate: 80 m/min ≈ 4.8 km/h. */
export const WALK_METERS_PER_MINUTE = 80;

export { haversineMeters };

export interface LatLng {
  lat: number;
  lng: number;
}

/** Walking distance in metres (rounded to the nearest 10 m). */
export function walkingMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  return Math.round((haversineMeters(lat1, lng1, lat2, lng2) * WALK_ROUTE_FACTOR) / 10) * 10;
}

/** Walking ETA in minutes (at least 1 minute). */
export function walkingMinutes(meters: number): number {
  return Math.max(1, Math.round(meters / WALK_METERS_PER_MINUTE));
}

export function withDistance(aeds: AedRecord[], ref: LatLng): AedWithDistance[] {
  return aeds.map((aed) => {
    const straight = haversineMeters(ref.lat, ref.lng, aed.lat, aed.lng);
    const walk = walkingMeters(ref.lat, ref.lng, aed.lat, aed.lng);
    return {
      ...aed,
      distanceMeters: Math.round(straight),
      walkingMeters: walk,
      walkingMinutes: walkingMinutes(walk),
    };
  });
}

/** Sort by straight-line distance ascending (ties broken deterministically by id). */
export function sortByDistance<T extends { distanceMeters: number; id: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    if (a.distanceMeters !== b.distanceMeters) return a.distanceMeters - b.distanceMeters;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });
}

/** Format metres for display (locale-independent). */
export function formatDistance(meters: number): string {
  const rounded = Math.max(10, Math.round(meters / 10) * 10);
  if (rounded < 1000) return `${rounded} m`;
  return `${(rounded / 1000).toFixed(1)} km`;
}

export function googleWalkingUrl(aed: { lat: number; lng: number }): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${aed.lat},${aed.lng}&travelmode=walking`;
}

export function googlePinUrl(aed: { lat: number; lng: number }): string {
  return `https://www.google.com/maps/search/?api=1&query=${aed.lat},${aed.lng}`;
}
