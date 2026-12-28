/**
 * Live verification against the deployed Vercel site.
 *
 *   BASE=https://aedpulse-hk.vercel.app OUT=downloads PREFIX=aedpulse-hk node scripts/shoot-live.mjs
 *
 * - checks /api/aeds (status, source=live, counts per source, 18 districts, cache/region headers)
 * - loads the site in three viewports (1440×900, 980×1400, 390×844)
 * - asserts zero console/hydration/page errors, zero horizontal overflow, Chinese brand
 *   top-left, live data rendered, map clusters & tiles, nearest AED cards
 * - exercises filters, district jump, search, card→popup, favourites, CPR metronome, lang + theme
 * - saves downloads/{PREFIX}-{desktop,tablet,mobile}.png (deviceScaleFactor 2)
 */
import { chromium } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

const BASE = process.env.BASE ?? "https://aedpulse-hk.vercel.app";
const OUT = resolve(process.env.OUT ?? "downloads");
const PREFIX = process.env.PREFIX ?? "aedpulse-hk";
const HYDRATION_PATTERN = /hydrat|did not match|server-rendered|Text content does not match/i;
const BRAND = "🫀 香港 AED 急救雷達 · AEDPulse HK";

const targets = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "tablet", width: 980, height: 1400 },
  { name: "mobile", width: 390, height: 844 },
];

mkdirSync(OUT, { recursive: true });

const fmt = (n) => String(Math.trunc(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");

let failed = false;
const report = { base: BASE, at: new Date().toISOString(), api: null, viewports: [], desktopChecks: null };

// ---------- API ----------
try {
  const t0 = Date.now();
  const res = await fetch(`${BASE}/api/aeds`);
  const ms = Date.now() - t0;
  const headers = res.headers;
  const body = await res.json();
  const bytes = Buffer.byteLength(JSON.stringify(body));
  const districts = body.counts?.byDistrict ?? {};
  const districtKeys = Object.keys(districts).sort().join("");
  report.api = {
    status: res.status,
    ms,
    source: body.source,
    fetchedAt: body.fetchedAt,
    generatedAt: body.generatedAt,
    total: body.counts?.total,
    sources: body.counts?.sources,
    mergedDuplicates: body.counts?.mergedDuplicates,
    droppedInvalid: body.counts?.droppedInvalid,
    is24h: body.counts?.is24h,
    isPublic: body.counts?.isPublic,
    streetLevel: body.counts?.streetLevel,
    districts: districtKeys,
    aedsLength: body.aeds?.length,
    bytes,
    cacheControl: headers.get("cache-control"),
    vercelId: headers.get("x-vercel-id"),
    vercelCache: headers.get("x-vercel-cache"),
    age: headers.get("age"),
  };
  console.log("API", JSON.stringify(report.api));
  const consistent =
    body.counts &&
    body.counts.total === body.counts.sources.fsd + body.counts.sources.cas - body.counts.mergedDuplicates &&
    body.counts.total === body.aeds?.length &&
    districtKeys === "ABCDEFGHJKLMNPQRST" &&
    body.counts.sources.fsd > 1000 &&
    body.counts.sources.cas >= 1;
  if (report.api.status !== 200 || !consistent || bytes > 4_000_000) failed = true;
  if (body.source !== "live") {
    console.log("WARN: API is serving fallback snapshot, not live data");
    failed = true;
  }
  if (!/hkg1/.test(report.api.vercelId ?? "")) {
    console.log("WARN: x-vercel-id does not show hkg1");
  }
} catch (err) {
  console.log("API FAILED", err instanceof Error ? err.message : String(err));
  failed = true;
}

const browser = await chromium.launch();

for (const t of targets) {
  const context = await browser.newContext({
    viewport: { width: t.width, height: t.height },
    locale: "zh-HK",
    timezoneId: "Asia/Hong_Kong",
    deviceScaleFactor: 2,
    isMobile: t.width < 700,
    hasTouch: t.width < 1000,
  });
  const page = await context.newPage();
  const problems = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") problems.push(`console: ${msg.text()}`);
    if (msg.type() === "warning" && HYDRATION_PATTERN.test(msg.text())) problems.push(`hydration: ${msg.text()}`);
  });
  page.on("pageerror", (err) => problems.push(`pageerror: ${err.message}`));

  let status = 0;
  try {
    const res = await page.goto(BASE, { waitUntil: "domcontentloaded", timeout: 90_000 });
    status = res?.status() ?? 0;
    await page.getByTestId("stat-strip").waitFor({ state: "visible", timeout: 90_000 });
    await page.waitForSelector(".aed-cluster, .aed-pin", { timeout: 60_000 });
    await page.waitForFunction(() => document.querySelectorAll(".leaflet-tile-loaded").length >= 1, null, {
      timeout: 45_000,
    });
    await page.waitForTimeout(2000);

    const metrics = await page.evaluate(() => {
      const doc = document.documentElement;
      const h1 = document.querySelector("header h1");
      const rect = h1?.getBoundingClientRect();
      return {
        scrollWidth: doc.scrollWidth,
        clientWidth: doc.clientWidth,
        clusters: document.querySelectorAll(".aed-cluster").length,
        pins: document.querySelectorAll(".aed-pin").length,
        tiles: document.querySelectorAll(".leaflet-tile-loaded").length,
        brand: h1?.textContent ?? "",
        brandLeft: rect ? Math.round(rect.left) : -1,
        brandTop: rect ? Math.round(rect.top) : -1,
        mode: document.querySelector('[data-testid="mode-badge"]')?.getAttribute("data-mode") ?? "",
        snapshotNotice: Boolean(document.querySelector('[data-testid="snapshot-notice"]')),
        statTotal: document.querySelector('[data-testid="stat-total"]')?.textContent ?? "",
        stat24h: document.querySelector('[data-testid="stat-24h"]')?.textContent ?? "",
        resultCount: document.querySelector('[data-testid="result-count"]')?.textContent ?? "",
        cards: document.querySelectorAll('[data-testid="aed-card"]').length,
        firstName: document.querySelector('[data-testid="aed-name"]')?.textContent ?? "",
        firstDistance: document.querySelector('[data-testid="aed-distance"]')?.textContent ?? "",
        title: document.title,
      };
    });

    const wide = await page.evaluate(() => {
      const width = document.documentElement.clientWidth;
      const insideScroller = (el) => {
        let node = el.parentElement;
        while (node) {
          const ox = getComputedStyle(node).overflowX;
          if (ox === "auto" || ox === "scroll" || ox === "hidden") return true;
          node = node.parentElement;
        }
        return false;
      };
      return Array.from(document.querySelectorAll("body *"))
        .filter((el) => {
          const r = el.getBoundingClientRect();
          if (r.width === 0 || r.height === 0) return false;
          return r.right > width + 2 && !insideScroller(el);
        })
        .slice(0, 5)
        .map((el) => `${el.tagName}.${(el.getAttribute("class") ?? "").slice(0, 48)}`);
    });

    const overflow = metrics.scrollWidth > metrics.clientWidth + 1;
    const ok =
      status === 200 &&
      problems.length === 0 &&
      !overflow &&
      wide.length === 0 &&
      metrics.brand === BRAND &&
      metrics.mode === "live" &&
      !metrics.snapshotNotice &&
      metrics.clusters > 0 &&
      metrics.tiles > 0 &&
      metrics.cards === 24 &&
      metrics.statTotal.includes(fmt(report.api?.total ?? 0)) &&
      metrics.stat24h.includes(fmt(report.api?.is24h ?? 0));
    if (!ok) failed = true;

    const shot = `${OUT}/${PREFIX}-${t.name}.png`;
    await page.screenshot({ path: shot, fullPage: false });
    try {
      await page.screenshot({ path: `${OUT}/${PREFIX}-${t.name}-full.png`, fullPage: true });
    } catch {
      // ignore full-page failures
    }
    const entry = { viewport: `${t.width}x${t.height}`, name: t.name, status, ok, overflow, wide, problems, shot, ...metrics };
    report.viewports.push(entry);
    console.log(JSON.stringify(entry));

    // ---------- desktop interaction checks (live) ----------
    if (t.name === "desktop") {
      const checks = {};
      await page.getByTestId("filter-24h").click();
      await page.waitForTimeout(350);
      checks.filter24h = await page.getByTestId("result-count").textContent();
      await page.getByTestId("filter-24h").click();

      await page.getByTestId("district-select").selectOption("A");
      await page.waitForTimeout(700);
      checks.districtA = await page.getByTestId("result-count").textContent();
      checks.districtFirstCard = (await page.getByTestId("aed-card").first().textContent()) ?? "";
      await page.getByTestId("district-select").selectOption("all");
      await page.waitForTimeout(300);

      await page.getByTestId("aed-search").fill("旺角");
      await page.waitForTimeout(400);
      checks.searchMongKok = await page.getByTestId("result-count").textContent();
      checks.searchMongKokFirst = (await page.getByTestId("aed-card").first().textContent()) ?? "";
      await page.getByTestId("aed-search-clear").click();
      await page.waitForTimeout(300);

      await page.getByTestId("aed-card").first().click();
      await page.locator(".aed-popup .aed-pop").last().waitFor({ state: "visible", timeout: 15_000 });
      checks.popup = ((await page.locator(".aed-popup .aed-pop").last().innerText()) ?? "").replace(/\n/g, " | ").slice(0, 180);

      const firstFav = page.getByTestId("aed-card").first().getByTestId("fav-button");
      await firstFav.click();
      checks.favCount = await page.getByTestId("fav-count").textContent();
      await firstFav.click();

      await page.getByTestId("lang-en").click();
      await page.waitForTimeout(250);
      checks.enBrand = await page.locator("header h1").textContent();
      checks.enStat = (await page.getByTestId("stat-24h").textContent()) ?? "";
      await page.getByTestId("lang-tc").click();

      await page.getByTestId("theme-toggle").click();
      await page.waitForTimeout(250);
      checks.darkApplied = await page.evaluate(() => document.documentElement.classList.contains("dark"));
      await page.getByTestId("theme-toggle").click();

      await page.getByTestId("emergency-open").click();
      await page.getByTestId("emergency-modal").waitFor({ state: "visible", timeout: 5_000 });
      checks.steps = await page.locator('[data-testid^="cpr-step-"]').count();
      checks.call999 = await page.getByTestId("call-999").getAttribute("href");
      await page.getByTestId("cpr-toggle").click();
      await page.waitForTimeout(1300);
      checks.beats = await page.getByTestId("cpr-beats").textContent();
      checks.heartBeating = await page.getByTestId("cpr-heart").getAttribute("data-beating");
      await page.getByTestId("cpr-toggle").click();
      await page.getByTestId("emergency-close").click();
      checks.modalClosed = !(await page.getByTestId("emergency-modal").isVisible().catch(() => false));
      checks.problems = problems.slice();

      const okChecks =
        /顯示 4,27\d \/ /.test(checks.filter24h ?? "") &&
        /顯示 337 \/ /.test(checks.districtA ?? "") &&
        /中西區/.test(checks.districtFirstCard ?? "") &&
        /顯示 41 \/ /.test(checks.searchMongKok ?? "") &&
        /旺角/.test(checks.searchMongKokFirst ?? "") &&
        /詳細位置/.test(checks.popup ?? "") &&
        checks.favCount === "1" &&
        checks.enBrand === BRAND &&
        /24-hour/.test(checks.enStat ?? "") &&
        checks.darkApplied === true &&
        checks.steps === 4 &&
        checks.call999 === "tel:999" &&
        Number(checks.beats) >= 3 &&
        checks.heartBeating === "true" &&
        checks.modalClosed === true &&
        checks.problems.length === 0;
      checks.ok = okChecks;
      if (!okChecks) failed = true;
      report.desktopChecks = checks;
      console.log("DESKTOP_CHECKS", JSON.stringify(checks));
    }
  } catch (err) {
    failed = true;
    const message = err instanceof Error ? err.message : String(err);
    console.log(JSON.stringify({ viewport: `${t.width}x${t.height}`, name: t.name, status, ok: false, error: message, problems }));
    report.viewports.push({ viewport: `${t.width}x${t.height}`, name: t.name, status, ok: false, error: message, problems });
  }
  await context.close();
}

await browser.close();
report.ok = !failed;
const reportPath = resolve(dirname(OUT), "work/aed/live-report.json");
mkdirSync(dirname(reportPath), { recursive: true });
writeFileSync(reportPath, JSON.stringify(report, null, 2));
console.log(failed ? "LIVE CHECK: FAILED" : "LIVE CHECK: ALL OK");
process.exit(failed ? 1 : 0);
