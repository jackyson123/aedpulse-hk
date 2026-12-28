/**
 * Decode a CSV response buffer. The Fire Services Department export is UTF-8
 * (with BOM); the Civil Aid Service CSV is published in Big5/CP950 with no
 * charset in its headers, so we try strict UTF-8 first and fall back to Big5.
 */
export function decodeCsvBuffer(input: ArrayBuffer | Uint8Array): string {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes).replace(/^\uFEFF/, "");
  } catch {
    const text = new TextDecoder("big5").decode(bytes);
    // Big5 decoded text should contain CJK; otherwise keep the replacement result as-is.
    return text.replace(/^\uFEFF/, "");
  }
}

/**
 * RFC 4180-style CSV parser. Handles quoted fields, doubled quotes (""),
 * embedded newlines inside quotes, CRLF and LF line endings, and a trailing newline.
 */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  const n = text.length;
  for (let i = 0; i < n; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      field = "";
      rows.push(row);
      row = [];
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

/** Convert a CSV row array into objects keyed by a header array (header row excluded). */
export function rowsToObjects(rows: string[][]): Array<Record<string, string>> {
  if (rows.length === 0) return [];
  const header = rows[0].map((h) => h.trim());
  const out: Array<Record<string, string>> = [];
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (r.length === 1 && r[0].trim() === "") continue;
    const obj: Record<string, string> = {};
    for (let c = 0; c < header.length; c++) {
      obj[header[c]] = r[c] ?? "";
    }
    out.push(obj);
  }
  return out;
}
