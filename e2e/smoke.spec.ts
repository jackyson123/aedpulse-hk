import { expect, test, type Page } from "@playwright/test";

const HYDRATION_PATTERN = /hydrat|did not match|server-rendered|Text content does not match/i;
const BRAND = "🫀 香港 AED 急救雷達 · AEDPulse HK";
const TOTAL = "4,813";

function collectProblems(page: Page) {
  const problems: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") problems.push(`console: ${msg.text()}`);
    if (msg.type() === "warning" && HYDRATION_PATTERN.test(msg.text())) {
      problems.push(`hydration: ${msg.text()}`);
    }
  });
  page.on("pageerror", (err) => problems.push(`pageerror: ${err.message}`));
  return problems;
}

async function gotoApp(page: Page) {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("stat-strip")).toBeVisible({ timeout: 60_000 });
  await page.waitForSelector(".leaflet-container", { timeout: 45_000 });
  await page.waitForSelector(".aed-cluster, .aed-pin", { timeout: 45_000 });
  await expect(page.getByTestId("aed-card").first()).toBeVisible({ timeout: 60_000 });
  await page.waitForFunction(() => document.querySelectorAll(".leaflet-tile-loaded").length >= 1, null, {
    timeout: 30_000,
  });
  await page.waitForTimeout(700);
}

async function assertNoOverflow(page: Page) {
  const overflow = await page.evaluate(() => {
    const doc = document.documentElement;
    const width = doc.clientWidth;
    const insideScroller = (el: Element) => {
      let node: Element | null = el.parentElement;
      while (node) {
        const ox = getComputedStyle(node).overflowX;
        if (ox === "auto" || ox === "scroll" || ox === "hidden") return true;
        node = node.parentElement;
      }
      return false;
    };
    const wide = Array.from(document.querySelectorAll<HTMLElement>("body *"))
      .filter((el) => {
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) return false;
        return r.right > width + 2 && !insideScroller(el);
      })
      .slice(0, 5)
      .map((el) => `${el.tagName}.${(el.getAttribute("class") ?? "").slice(0, 48)}`);
    return { scrollWidth: doc.scrollWidth, clientWidth: width, wide };
  });
  expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.clientWidth + 1);
  expect(overflow.wide).toEqual([]);
}

async function clickVisibleInMap(page: Page, selector: string): Promise<boolean> {
  const pt = await page.evaluate((sel) => {
    const map = document.querySelector(".leaflet-container")?.getBoundingClientRect();
    if (!map) return null;
    for (const el of Array.from(document.querySelectorAll<HTMLElement>(sel))) {
      const r = el.getBoundingClientRect();
      const cx = r.x + r.width / 2;
      const cy = r.y + r.height / 2;
      if (cx > map.x + 26 && cx < map.right - 26 && cy > map.y + 26 && cy < map.bottom - 46) {
        return { x: cx, y: cy };
      }
    }
    return null;
  }, selector);
  if (!pt) return false;
  await page.mouse.click(pt.x, pt.y);
  return true;
}

test("頁面載入：左上角中文品牌、官方快照徽章、統計卡、Leaflet 聚類地圖、最近 AED 卡片，零 error", async ({
  page,
}) => {
  const problems = collectProblems(page);
  await gotoApp(page);

  const brand = page.locator("header h1");
  await expect(brand).toHaveText(BRAND);
  const box = await brand.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.x).toBeLessThan(120);
  expect(box!.y).toBeLessThan(90);

  const badge = page.getByTestId("mode-badge");
  await expect(badge).toHaveAttribute("data-mode", "fallback");
  await expect(page.getByTestId("snapshot-notice")).toBeVisible();
  await expect(page.getByTestId("fetched-at")).toContainText("HKT");

  // Stats reflect the merged official snapshot (FSD 4,830 + CAS 4 − 21 duplicates = 4,813).
  await expect(page.getByTestId("stat-total")).toContainText(TOTAL);
  await expect(page.getByTestId("stat-total")).toContainText("消防處＋民安隊");
  await expect(page.getByTestId("stat-24h")).toContainText("4,276");
  await expect(page.getByTestId("stat-public")).toContainText("4,755");
  await expect(page.getByTestId("stat-street")).toContainText("3,257");
  await expect(page.getByTestId("stat-ready")).toContainText("2,906");

  // Map: Leaflet + marker clusters + tiles.
  await expect(page.getByTestId("map-panel")).toBeVisible();
  await expect(page.getByTestId("map-legend")).toBeVisible();
  expect(await page.locator(".aed-cluster").count()).toBeGreaterThan(0);
  expect(await page.locator(".leaflet-tile-loaded").count()).toBeGreaterThan(0);

  // Nearest list (default reference: Central).
  await expect(page.getByTestId("result-count")).toHaveText(`顯示 ${TOTAL} / ${TOTAL} 間 AED`);
  await expect(page.getByTestId("ref-label")).toContainText("距離以預設點（中環）計");
  await expect(page.getByTestId("aed-card")).toHaveCount(24);
  const first = page.getByTestId("aed-card").first();
  await expect(first.getByTestId("aed-name")).toContainText("中環站");
  await expect(first.getByTestId("aed-distance")).toContainText("約 10 m");
  await expect(first.getByTestId("aed-distance")).toContainText("步行 1 分鐘");
  await expect(first.getByTestId("walk-link")).toHaveAttribute("href", /google\.com\/maps\/dir\/\?api=1&destination=.*&travelmode=walking/);
  await expect(page.getByTestId("aed-card").nth(1).getByTestId("aed-name")).toContainText("中環站");

  await assertNoOverflow(page);
  expect(problems).toEqual([]);
});

test("快速篩選、18 區跳轉、搜尋與空狀態", async ({ page }) => {
  const problems = collectProblems(page);
  await gotoApp(page);
  const result = page.getByTestId("result-count");

  // 24h filter.
  await page.getByTestId("filter-24h").click();
  await expect(page.getByTestId("filter-24h")).toHaveAttribute("aria-pressed", "true");
  await expect(result).toContainText(`顯示 4,276 / ${TOTAL}`);
  for (let i = 0; i < 4; i++) {
    const card = page.getByTestId("aed-card").nth(i);
    await expect(card).toContainText("24 小時");
    await expect(card).not.toContainText("限時開放");
  }

  // Add public filter.
  await page.getByTestId("filter-public").click();
  await expect(result).toContainText(`顯示 4,234 / ${TOTAL}`);

  // Add street-level filter.
  await page.getByTestId("filter-street").click();
  await expect(result).toContainText(`顯示 2,906 / ${TOTAL}`);
  for (let i = 0; i < 4; i++) {
    const card = page.getByTestId("aed-card").nth(i);
    await expect(card).toContainText("地面層");
    await expect(card).not.toContainText("非公眾");
  }

  // 18-district quick jump while the three flags are active → Central & Western 146.
  await page.getByTestId("district-select").selectOption("A");
  await expect(result).toContainText(`顯示 146 / ${TOTAL}`);
  await expect(page.getByTestId("aed-card").first()).toContainText("中西區");

  // Clear everything.
  await page.getByTestId("clear-filters").click();
  await expect(result).toContainText(`顯示 ${TOTAL} / ${TOTAL}`);
  await expect(page.getByTestId("filter-24h")).toHaveAttribute("aria-pressed", "false");

  // District only → Sha Tin 385.
  await page.getByTestId("district-select").selectOption("R");
  await expect(result).toContainText(`顯示 385 / ${TOTAL}`);
  await expect(page.getByTestId("aed-card").first()).toContainText("沙田區");
  await page.getByTestId("district-select").selectOption("all");
  await expect(result).toContainText(`顯示 ${TOTAL} / ${TOTAL}`);

  // Free-text search: 旺角 → 41 matches.
  await page.getByTestId("aed-search").fill("旺角");
  await expect(result).toContainText(`顯示 41 / ${TOTAL}`);
  await expect(page.getByTestId("aed-card").first()).toContainText("旺角");

  // Clear search via the X button.
  await page.getByTestId("aed-search-clear").click();
  await expect(result).toContainText(`顯示 ${TOTAL} / ${TOTAL}`);

  // Empty state + clear.
  await page.getByTestId("aed-search").fill("呢個地方肯定唔存在xyz");
  await expect(page.getByTestId("empty-state")).toBeVisible();
  await expect(result).toContainText(`顯示 0 / ${TOTAL}`);
  await page.getByTestId("empty-clear").click();
  await expect(page.getByTestId("aed-card").first()).toBeVisible();
  await expect(result).toContainText(`顯示 ${TOTAL} / ${TOTAL}`);

  await assertNoOverflow(page);
  expect(problems).toEqual([]);
});

test("卡片選取 → 地圖 popup、收藏 localStorage、地圖聚類與標記互動", async ({ page }) => {
  const problems = collectProblems(page);
  await gotoApp(page);
  const result = page.getByTestId("result-count");

  // Select the nearest card → highlighted card + Leaflet popup with the same AED.
  const first = page.getByTestId("aed-card").first();
  const firstName = (await first.getByTestId("aed-name").textContent())?.trim() ?? "";
  await first.click();
  await expect(first).toHaveAttribute("data-selected", "true");
  const popup = page.locator(".aed-popup .aed-pop").last();
  await expect(popup).toBeVisible({ timeout: 15_000 });
  await expect(popup).toContainText(firstName);
  await expect(popup).toContainText("詳細位置");
  await expect(popup.locator(".aed-pop-link")).toHaveAttribute("href", /travelmode=walking/);

  // Favourite the first card.
  await first.getByTestId("fav-button").click();
  await expect(first.getByTestId("fav-button")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("fav-count")).toHaveText("1");

  // Favourites filter → only the saved AED.
  await page.getByTestId("filter-fav").click();
  await expect(result).toContainText(`顯示 1 / ${TOTAL}`);
  await expect(page.getByTestId("aed-card")).toHaveCount(1);
  await expect(page.getByTestId("aed-card").first().getByTestId("aed-name")).toHaveText(firstName);

  // Persisted in localStorage across a reload.
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("stat-strip")).toBeVisible({ timeout: 60_000 });
  await page.waitForSelector(".aed-cluster, .aed-pin", { timeout: 45_000 });
  await expect(page.getByTestId("fav-count")).toHaveText("1");
  await page.getByTestId("filter-fav").click();
  await expect(result).toContainText(`顯示 1 / ${TOTAL}`);
  await expect(page.getByTestId("aed-card").first().getByTestId("aed-name")).toHaveText(firstName);

  // Un-favourite and restore the full list.
  await page.getByTestId("aed-card").first().getByTestId("fav-button").click();
  await expect(page.getByTestId("empty-state")).toBeVisible();
  await page.getByTestId("filter-fav").click();
  await expect(result).toContainText(`顯示 ${TOTAL} / ${TOTAL}`);

  // Map interaction: click a cluster to zoom in, then click an individual pin → popup appears.
  await page.getByTestId("map-panel").scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  expect(await clickVisibleInMap(page, ".aed-cluster")).toBe(true);
  await expect.poll(async () => page.locator(".aed-pin").count(), { timeout: 20_000 }).toBeGreaterThan(0);
  await page.waitForTimeout(1200);
  expect(await clickVisibleInMap(page, ".aed-pin")).toBe(true);
  await expect(page.locator(".aed-popup .aed-pop").last()).toBeVisible({ timeout: 15_000 });
  const popupName = (await page.locator(".aed-popup .aed-pop-name").last().textContent())?.trim() ?? "";
  expect(popupName.length).toBeGreaterThan(1);

  await assertNoOverflow(page);
  expect(problems).toEqual([]);
});

test("定位最近 AED：Géolocation 排序、你嘅位置標記", async ({ page, context }) => {
  const problems = collectProblems(page);
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ latitude: 22.2976, longitude: 114.1722 }); // Tsim Sha Tsui
  await gotoApp(page);

  await page.getByTestId("gps-button").click();
  await expect(page.getByTestId("gps-status")).toContainText("已按你嘅位置排序", { timeout: 15_000 });
  await expect(page.getByTestId("ref-label")).toContainText("距離以你嘅位置計");
  await expect.poll(async () => page.locator(".user-loc").count(), { timeout: 10_000 }).toBeGreaterThan(0);
  await expect(page.getByTestId("aed-card").first().getByTestId("aed-name")).toContainText("尖沙咀站");
  await expect(page.getByTestId("aed-card").first().getByTestId("aed-distance")).toContainText("約 10 m");

  await assertNoOverflow(page);
  expect(problems).toEqual([]);
});

test("三語切換、Light／Dark mode", async ({ page }) => {
  const problems = collectProblems(page);
  await gotoApp(page);

  await page.getByTestId("lang-en").click();
  await expect(page.locator("header h1")).toHaveText(BRAND);
  await expect(page.getByTestId("stat-24h")).toContainText("24-hour access");
  await expect(page.getByTestId("gps-button")).toContainText("Locate nearest AED");
  await expect(page.getByTestId("aed-card").first()).toContainText("walk");

  await page.getByTestId("lang-sc").click();
  await expect(page.locator("header h1")).toHaveText(BRAND);
  await expect(page.getByTestId("stat-24h")).toContainText("24 小时开放");
  await expect(page.getByTestId("gps-button")).toContainText("定位最近 AED");

  await page.getByTestId("lang-tc").click();
  await expect(page.getByTestId("stat-24h")).toContainText("24 小時開放");

  await page.getByTestId("theme-toggle").click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.getByTestId("theme-toggle").click();
  await expect(page.locator("html")).not.toHaveClass(/dark/);

  await assertNoOverflow(page);
  expect(problems).toEqual([]);
});

test("999／CPR 急救模式：4 步、110 BPM 節拍器、語音開關、關閉重設", async ({ page }) => {
  const problems = collectProblems(page);
  await gotoApp(page);

  const headerOpener = page.getByTestId("emergency-open");
  const opener = (await headerOpener.isVisible()) ? headerOpener : page.getByTestId("emergency-open-fab");
  await opener.click();

  const modal = page.getByTestId("emergency-modal");
  await expect(modal).toBeVisible();
  await expect(modal).toContainText("999 / CPR 急救模式");
  await expect(page.getByTestId("call-999")).toHaveAttribute("href", "tel:999");

  for (let i = 0; i < 4; i++) {
    await expect(page.getByTestId(`cpr-step-${i}`)).toBeVisible();
  }
  await expect(page.getByTestId("cpr-step-0")).toHaveAttribute("data-active", "true");
  await expect(page.getByTestId("cpr-step-0")).toContainText("檢查反應同呼吸");

  // Step 2 → 胸外按壓 with 110 BPM + 5–6 cm guidance.
  await page.getByTestId("cpr-step-2").click();
  await expect(page.getByTestId("cpr-step-2")).toHaveAttribute("data-active", "true");
  await expect(page.getByTestId("cpr-step-2")).toContainText("胸外按壓");
  await expect(page.getByTestId("cpr-step-2")).toContainText("110 BPM");
  await expect(page.getByTestId("cpr-step-2")).toContainText("5–6");
  await page.getByTestId("cpr-step-3").click();
  await expect(page.getByTestId("cpr-step-3")).toContainText("電極片");

  // Metronome: start → beats increment, heart pulses; stop → stops.
  const heart = page.getByTestId("cpr-heart");
  const beats = page.getByTestId("cpr-beats");
  await expect(heart).toHaveAttribute("data-beating", "false");
  await expect(beats).toHaveText("0");
  await page.getByTestId("cpr-toggle").click();
  await expect(heart).toHaveAttribute("data-beating", "true");
  await expect(beats).not.toHaveText("0", { timeout: 4_000 });
  await page.waitForTimeout(1_300);
  const beatsWhileRunning = Number(await beats.textContent());
  expect(beatsWhileRunning).toBeGreaterThanOrEqual(3);
  expect(Number(await page.getByTestId("cpr-elapsed").textContent()?.then((s) => s?.split(":")[1] || "0"))).toBeGreaterThanOrEqual(1);

  await page.getByTestId("cpr-toggle").click();
  await expect(heart).toHaveAttribute("data-beating", "false");
  const beatsAtStop = Number(await beats.textContent());
  await page.waitForTimeout(800);
  expect(Number(await beats.textContent())).toBe(beatsAtStop);

  // Voice guidance toggle.
  await page.getByTestId("cpr-voice").click();
  await expect(page.getByTestId("cpr-voice")).toHaveAttribute("aria-pressed", "true");
  await page.getByTestId("cpr-voice").click();
  await expect(page.getByTestId("cpr-voice")).toHaveAttribute("aria-pressed", "false");

  // Reset.
  await page.getByTestId("cpr-reset").click();
  await expect(beats).toHaveText("0");
  await expect(page.getByTestId("cpr-elapsed")).toHaveText("00:00");

  // Escape closes; reopening resets step + beats.
  await page.keyboard.press("Escape");
  await expect(modal).toBeHidden();
  await opener.click();
  await expect(modal).toBeVisible();
  await expect(page.getByTestId("cpr-step-0")).toHaveAttribute("data-active", "true");
  await expect(beats).toHaveText("0");
  await page.getByTestId("emergency-close").click();
  await expect(modal).toBeHidden();

  await assertNoOverflow(page);
  expect(problems).toEqual([]);
});
