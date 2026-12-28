export function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

/** "HH:MM" in Hong Kong time (UTC+8), independent of the runtime ICU/locale. */
export function formatHktTime(iso: string | null | undefined): string {
  if (!iso) return "--:--";
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return "--:--";
  const hkt = new Date(ms + 8 * 3600 * 1000);
  return `${pad2(hkt.getUTCHours())}:${pad2(hkt.getUTCMinutes())}`;
}

/** "YYYY-MM-DD HH:MM" in Hong Kong time. */
export function formatHktDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return "—";
  const hkt = new Date(ms + 8 * 3600 * 1000);
  return `${hkt.getUTCFullYear()}-${pad2(hkt.getUTCMonth() + 1)}-${pad2(hkt.getUTCDate())} ${pad2(hkt.getUTCHours())}:${pad2(hkt.getUTCMinutes())}`;
}

export function formatCount(n: number): string {
  // Fixed thousands separator so SSR and browser always agree.
  const s = String(Math.max(0, Math.trunc(n)));
  return s.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
