# 🫀 香港 AED 急救雷達 · AEDPulse HK

> 全港 AED 自動體外心臟去顫器互動地圖：合併消防處「AED Anywhere」＋民眾安全服務隊開放數據，4,800+ 部 AED、24 小時／公眾可用／地面層篩選、18 區快速跳轉、定位最近 AED 步行距離同 ETA，仲有 110 BPM CPR 急救節拍器同廣東話語音指導。

[![Live](https://img.shields.io/badge/Live-aedpulse--hk.vercel.app-dc2626)](https://aedpulse-hk.vercel.app)
[![GitHub](https://img.shields.io/badge/GitHub-jackyson123%2Faedpulse--hk-0f172a)](https://github.com/jackyson123/aedpulse-hk)
[![License: MIT](https://img.shields.io/badge/License-MIT-10b981.svg)](./LICENSE)
![Next.js](https://img.shields.io/badge/Next.js-15.5.29-000000)
![React](https://img.shields.io/badge/React-19.2-61dafb)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178c6)
![Leaflet](https://img.shields.io/badge/Leaflet-1.9.4-199900)

- 🌐 **Live**：<https://aedpulse-hk.vercel.app>
- 💻 **GitHub**：<https://github.com/jackyson123/aedpulse-hk>
- 📡 **資料**：香港消防處「AED Anywhere」開放數據＋民眾安全服務隊（CAS）AED 名單；18 區分界來自民政事務總署（HAD）
- 🫀 **收錄**：**4,813** 部 AED（消防處 4,830 筆有效記錄 ＋ 民安隊 4 筆 − 21 筆重複合併；1 筆無效座標剔除）
- ⏱️ **資料更新**：API 伺服器快取 1 小時（`revalidate: 3600`），上游失敗自動退回內置官方快照
- 🌍 **Function Region**：`hkg1`（香港）

![AEDPulse HK desktop](docs/aedpulse-hk-desktop.png)

<p>
  <img src="docs/aedpulse-hk-mobile.png" width="290" alt="AEDPulse HK mobile" />
  <img src="docs/aedpulse-hk-tablet.png" width="520" alt="AEDPulse HK tablet" />
</p>

---

## 這是甚麼

心臟驟停救人爭分奪秒：AED（自動體外心臟去顫器）每早一分鐘用，存活率就高幾個百分點。但香港嘅 AED 數據散落喺兩個官方來源——消防處「AED Anywhere」同民眾安全服務隊名單，格式唔同、有重複、CAS 個 CSV 仲係 Big5 編碼而且欄名有錯。**AEDPulse HK** 將佢哋合成一個明亮、高對比嘅緊急醫療儀表板：

- **互動 Leaflet 地圖**：全港 4,813 部 AED，marker clustering（聚類），顏色分三種：🟢 **24 小時・公眾**、🔴 **限時開放**、⚫ **非公眾可用**；點擊聚類放大、點擊標記睇 popup（狀態／名稱／地址／詳細位置／服務時間／Google 地圖步行連結）。
- **定位最近 AED**：一撳 GPS 用你嘅位置計距離，列表自動按距離排序、地圖飛去你嘅位置並顯示藍點；無 GPS 就用預設參考點（中環）。
- **最近 AED 卡片**：大廈名稱、地址、**詳細位置**（例：`3號月台 (近月台監察亭)`）、24 小時／限時開放、公眾可用、地面層、地區徽章、步行距離同 ETA、**Google 地圖步行路線** linkage、收藏（`localStorage`）。
- **快速篩選**：`24 小時開放`、`公眾可用`、`地面層`、`已收藏`；**18 區**下拉快速跳轉（每個區顯示 AED 數目，揀咗即飛去嗰區）。
- **搜尋**：大廈、街道、港鐵站、地區名（支援多字詞，例如「旺角 站」中英簡都搜到）。
- **🆘 999 / CPR 急救模式**：一個掣開全屏急救 view，4 步流程（檢查反應呼吸 → 搵人打 999 兼拎 AED → 胸外按壓 → 開機貼電極片）、**Web Audio 110 BPM CPR 節拍器**（紅心跟住節拍跳、按壓次數、計時）、**廣東話（zh-HK）`speechSynthesis` 語音指導**、`tel:999` 一撳打 999。
- **繁中／简中／English**、**Light／Dark**、手機（390×844）／平板（980×1400，Chrome 電腦版網站）／桌面（1440×900）三視口零橫向溢出。

### 功能一覽

| 功能 | 說明 |
| --- | --- |
| 左上角中文品牌 | `header h1` 永遠顯示 `🫀 香港 AED 急救雷達 · AEDPulse HK`，任何語言／主題都保留 |
| 頂部統計卡 | 全港 AED 4,813（消防處＋民安隊）、即刻可用 2,906（24h・公眾・地面層）、24 小時開放 4,276、公眾可用 4,755、地面層 3,257 |
| 開放數據連線徽章 | `source: "live"` 顯示綠色「開放數據連線」＋更新時間（HKT）；上游出事退回快照時轉黃色「官方快照」＋提示橫幅 |
| Leaflet 聚類地圖 | 4,813 個 marker + `leaflet.markercluster`；顏色：🟢 24h 公眾／🔴 限時／⚫ 非公眾；聚類圖示會跟子標記顏色（全綠＝綠、全灰＝灰、混合＝紅） |
| 地圖 popup | 狀態 pills、名稱、地址、詳細位置、服務時間（限時 AED）、Google 地圖步行路線（`travelmode=walking`） |
| 定位最近 AED | `navigator.geolocation`（高精度、10 秒 timeout）；成功：藍點「你嘅位置」＋地圖飛去 zoom 15＋列表按距離重排；失敗／不支援：提示並用預設參考點（中環 22.2819, 114.1582） |
| 18 區快速跳轉 | 下拉選 18 區（HAD 行政區代號 A–T，顯示每區 AED 數）→ 列表只列該區、地圖飛去該區 AED 中位座標；「全部 18 區」返回全港 |
| 快速篩選 | `24 小時開放`（4,276）／`公眾可用`（4,755）／`地面層`（3,257）／`已收藏`（數量徽章）；可疊加；「清除篩選」一次過還原 |
| 最近 AED 卡片 | 排名、狀態點、名稱、收藏星、徽章、步行距離 `約 320 m · 步行 4 分鐘`、地址、詳細位置、服務時間、Google 地圖步行連結、地圖查看；揀中展開可操作者／可取得者／型號／備註／資料來源 |
| 收藏 | `localStorage` key `aedpulse-hk:favourites:v1`，重新載入仍保留；`已收藏` 篩選只顯示收藏 AED |
| 搜尋 | 多字詞 AND 搜尋：名稱＋地址＋詳細位置＋18 區中／簡／英名；一撳 X 清除；無結果顯示空狀態＋「清除篩選」 |
| 999 / CPR 急救模式 | 全屏 modal（Esc／X／點背景閂）；`tel:999`；4 步可撳切換；110 BPM Web Audio 節拍器（高音 click＋低音 thump）、紅心 CSS 心跳（545.45ms）、按壓次數、計時；廣東話語音指導開關；重設 |
| 三語 | 繁中（預設）／简中／English，偏好存 `localStorage`；品牌中文名不變 |
| Light／Dark | 記住偏好，首屏前 inline script 套用 `.dark`；OSM 底圖用 CSS filter 轉深色、popup／leaflet 控件跟隨主題 |
| 質感 | 跟 `motion-design-skill`（150–520ms、`cubic-bezier(0.2,0,0,1)`、`cubic-bezier(0.16,1,0.3,1)`）：統計卡 stagger `riseIn`、pin drop／選取脈衝、聚類 hover 放大、卡片 hover 微升、popup `popIn`、急救掣心跳脈衝、CPR 紅心 `cprBeat`；全部支援 `prefers-reduced-motion` |

---

## 數據管道（全部真實官方數據，無虛構）

### 來源

| 來源 | URL | 格式 | 筆數 |
| --- | --- | --- | --- |
| 消防處 FSD「AED Anywhere」（繁中） | `https://es.hkfsd.gov.hk/aed_api/export_aed.php?lang=TC` | UTF-8 CSV（BOM、13 欄） | 4,831 行 → **4,830** 有效 |
| 民眾安全服務隊 CAS AED 名單（繁中） | `https://www.cas.gov.hk/datagovhk/cas-aed-tc.csv` | **Big5/CP950** CSV（10 欄） | **4** |
| 民政事務總署 HAD 18 區分界 | `https://www.had.gov.hk/psi/hong-kong-administrative-boundaries/hksar_18_district_boundary.json` | GeoJSON（約 800 KB，簡化至 59 KB） | 18 區 |

### 解析與正規化（`src/lib/aed/parse.ts`）

- **編碼**：先試嚴格 UTF-8，失敗即用 `TextDecoder("big5")` 解 CAS CSV（Node 22 full-ICU 同瀏覽器都支援）。
- **CSV parser**：自寫 RFC 4180 parser，處理引號、`""`、引號內換行、CRLF/LF。
- **CAS 欄名錯體**：CAS TC CSV 第 4 欄重複咗「詳細位置」（實際係 latitude），第 5 欄叫「經度」但實際係 longitude 之前嘅 lat；所以 CAS 按**欄位次序**讀：`name, address, detail, lat, lng, public, operator, access, brand, model`。
- **24 小時判定（FSD `Service Hour Remark`）**：
  - 空白／`N/A`／`NA`／`Nil`／`-`／`沒有備註`／`無` → 無時間限制 → **24 小時**；
  - 短字串 `24小時`／`24hrs`／`24 hours` → **24 小時**；
  - 其他一律當**限時開放**，原文顯示（例如「上午7時正至晚上11時正」、「酒店開放的日子」、「所有圖書館在下列公眾假期全日休息…」）；
  - 長句入面提到「24小時保安當值」**唔會**當 24 小時。
- **公眾可用**：`Whether the AED can be used by anyone` == `Yes`（否 → `isPublic: false`，地圖用灰色 pin）。
- **地面層**：`Ground level categories` == `Street level`（CAS 冇此欄，預設 `false`；合併去 FSD 記錄時用 FSD 值）。
- **CAS 中文政策欄**：`僅限受過訓練的人員` → `Trained Personnel Only`、`任何人` → `Anyone`。
- **HTML entities／全形空格**：`&quot;`、`&amp;`、`&#34;`、`\u3000` 等清理乾淨。
- **座標**：保留 6 位小數（約 0.11 m）；香港邊界（22.15–22.65°N、113.8–114.5°E）以外或 (0,0) 剔除（實測 1 筆：黃竹坑醫院 0,0）。
- **18 區分類**：HAD 官方分界 GeoJSON 用 Douglas–Peucker 簡化（ε=0.0002°，約 22 m，2,759 點）做 point-in-polygon；3 個邊境管制站點（深圳灣口岸 ×2、皇崗口岸）喺 polygonal 範圍外，用最近區界 bbox 歸入元朗區（落馬洲屬元朗）。

### 重複合併（`src/lib/aed/dedupe.ts`）

1. 同一個 `Service Hour Remark` 之下，**距離 ≤ 25 m**、名稱相似（相等或包含，≥3 字）、地址相似、詳細位置相似（**樓層感知**：先抽樓層 token，`一樓` ≠ `十一樓`；括號內備註如 `茶水間(近蒸爐位置)` 視為唔同 AED）→ 合併。
2. 名稱、地址、詳細位置、服務時間**完全正規化相等**（即使座標偏移，例如重複申報）→ 合併。
3. 合併後：`sources` 合併成 `["fsd","cas"]`；`isPublic` 取任何一個 `true`、`streetLevel` 取任何一個 `true`、`is24h` 取全部 `true`（保守）；主記錄揀最開放嗰條（公眾 → 24h → 地面層 → 資料最齊）。
4. 實測結果：**4,834 筆 → 4,813 部 AED**（合併 21 筆重複，其中 2 部出現喺 FSD＋CAS 兩個來源：民眾安全服務隊總部、民眾安全服務隊港島訓練中心；2 個 CAS 營地只有 CAS 資料）。

### API `/api/aeds`（`src/app/api/aeds/route.ts`）

- Node.js runtime、`preferredRegion = "hkg1"`、`vercel.json` `regions: ["hkg1"]`、`maxDuration: 60`。
- 伺服器快取：`fetch(url, { next: { revalidate: 3600 } })`（Next Data Cache）＋ module-level 記憶體 TTL 1 小時；回應 header `Cache-Control: public, s-maxage=3600, stale-while-revalidate=3600`。
- 上游失敗（HTTP 非 200／超時 20 秒／FSD 少過 1,000 行／CAS 空）→ 先用最後一次成功 live payload，否則用**內置官方快照** `src/lib/aed/snapshot/aeds.snapshot.json`（同一條 parse→dedupe pipeline 產生）。
- 回應 shape：

```jsonc
{
  "source": "live",              // "live" | "fallback"
  "fetchedAt": "2026-12-28T01:29:13.996Z",
  "generatedAt": "2026-12-28T01:29:13.996Z",
  "counts": {
    "total": 4813,
    "sources": { "fsd": 4830, "cas": 4 },   // 每來源有效記錄數
    "mergedDuplicates": 21,
    "droppedInvalid": 1,
    "is24h": 4276,
    "isPublic": 4755,
    "streetLevel": 3257,
    "byDistrict": { "A": 337, "B": 250, "...": 0, "T": 305 }
  },
  "aeds": [
    {
      "id": "aed-4a4bcafb",
      "name": "中環站",
      "address": "中環站",
      "detail": "3號月台 (近月台監察亭)",
      "lat": 22.281695,
      "lng": 114.158281,
      "district": "A",
      "is24h": true,
      "isPublic": true,
      "streetLevel": false,
      "serviceHours": "",
      "operator": "Anyone",
      "access": "Anyone",
      "brand": "Physio Control",
      "model": "Lifepak CR2",
      "remark": "",
      "sources": ["fsd"]
    }
  ]
}
```

- 快照重生成：`npm run data:snapshot`（`tsx scripts/build-snapshot.ts`，實時抓 FSD＋CAS 再行同一條 pipeline）；18 區分界重生成：`npm run data:districts`（`python3 scripts/build-districts.py`，抓 HAD GeoJSON 再簡化）。
- 避免 React #418 hydration mismatch：SSR 期間唔用 `toLocaleString`／`localeCompare('zh-HK')`；數字格式化用固定 regex 千分位（`format.ts`），時間用 UTC+8 手算，排序 tie-break 用 id 字串比較。

---

## 測試與驗證

| 檢查 | 結果 |
| --- | --- |
| `npx tsc --noEmit` | ✅ 0 errors |
| `npm run lint`（ESLint 9 + next/core-web-vitals + next/typescript） | ✅ 0 errors / 0 warnings |
| `npm run build`（Next.js 15.5.29） | ✅ 編譯成功，`/` First Load JS **141 kB** |
| `npm test`（Vitest） | ✅ **7 files · 76 tests passed** |
| `npm run test:e2e`（Playwright） | ✅ **18 passed**：6 場景 × 3 視口（1440×900／980×1400／390×844） |
| 上線 `scripts/shoot-live.mjs` | ✅ **LIVE CHECK: ALL OK**（見下） |

### Vitest 覆蓋（`tests/`）

- `csv.test.ts`：UTF-8 BOM／Big5 fallback 解碼（用官方 CAS 檔案真實 Big5 bytes）；CSV 引號、逗號、雙引號、引號內換行、CRLF。
- `parse.test.ts`：24 小時判定（空白／N/A／Nil／-／沒有備註／無／24小時／24hrs／24 hours vs 真實服務時間 vs 長句「24小時保安」）；公眾可用、地面層；FSD 欄位解析、座標驗證、無效座標剔除；CAS 欄名錯體按 index 解析；中文政策欄翻譯；穩定 hash id。
- `dedupe.test.ts`：haversine 距離；中文數字樓層；樓層簽名（一樓 vs 十一樓）；括號備註視為唔同 AED；25 m 合併規則、跨樓層唔合併、唔同服務時間唔合併、座標漂移但完全同名同址同位置合併；FSD＋CAS 合併 `sources: ["fsd","cas"]`；最開放主記錄。
- `distance.test.ts`：1.25 街道係數、10 m rounding、80 m/min ETA（最少 1 分鐘）、距離格式、排序與 tie-break、唔 mutate 輸入、Google Maps 連結。
- `cpr.test.ts`：110 BPM → 545.45 ms；`beatCountAt`／`beatIndexAt`／`beatPhaseAt`／`msUntilNextBeat`；`mm:ss` 格式；4 步 CPR 內容（TC/SC/EN + 廣東話 speech）。
- `districts.test.ts`：18 區代碼 A–T；18 區分界 polygon 載入；地標分類（中環、尖沙咀、灣仔、東區、南區、沙田、元朗、CAS 總部／大灘／圓墩）；邊境點 fallback。
- `feed.test.ts`：快照 source=fallback、每來源 counts、總數一致性、18 區齊全、兩個多來源 AED、兩個 CAS-only 營地、真實 AED 旗幟、限時備註、非公眾數目、小型 fixture 走完整 live pipeline、`AEDPULSE_FORCE_SNAPSHOT=1`。

### Playwright E2E（`e2e/smoke.spec.ts`，每個視口 6 個場景）

1. 頁面載入：左上角中文品牌 (`x<120, y<90`)、`data-mode="fallback"`、快照提示、5 張統計卡數字、Leaflet 聚類＋圖磚、預設中環最近 AED（`約 10 m · 步行 1 分鐘`）、零 console／hydration／pageerror、零橫向溢出。
2. 快速篩選（4,276 → 4,234 → 2,906）、18 區跳轉（中西區 146、沙田 385）、搜尋「旺角」41 筆、清除、空狀態＋清除。
3. 卡片選取 → 高亮＋Leaflet popup（詳細位置＋步行連結）、收藏＋`localStorage` 重載後保留、取消收藏、地圖聚類放大再點 pin 出 popup。
4. Geolocation（尖沙咀）→ 排序變尖沙咀站、藍點「你嘅位置」、GPS 狀態文字。
5. 三語（英文／簡中／繁中）品牌不變、Dark mode 切換。
6. 999／CPR：4 步、`tel:999`、切換步驟、節拍器啟動（按壓次數增加、紅心 `data-beating="true"`）、停止後不再增加、語音開關、重設、Esc 關閉、重開自動重設。

### 上線實測（`BASE=https://aedpulse-hk.vercel.app node scripts/shoot-live.mjs`）

- API `/api/aeds`：HTTP 200、`source: "live"`、`fetchedAt 2026-12-28T01:34:19Z`（09:34 HKT）、**4,813** 部 AED（消防處 4,830 ＋ 民安隊 4 − 21 重複；1 無效座標剔除）、18 區齊全（`byDistrict` A–T）、`aeds.length === counts.total`、**1,817,791 bytes**、199 ms、**`x-vercel-id: pdx1::hkg1::…`**（function 喺 **hkg1** 執行）、`x-vercel-cache: HIT`（Vercel edge 把 `Cache-Control` 正規化做 `public`；本地 `next start` 實測 `public, s-maxage=3600, stale-while-revalidate=3600`，第二次請求 16 ms）。
- 三視口（1440×900、980×1400、390×844）：全部 HTTP 200、`mode: live`、無快照提示、**0 console error、0 hydration warning、0 pageerror、0 橫向溢出**；品牌 `🫀 香港 AED 急救雷達 · AEDPulse HK` 喺左上（桌面 left 70 / top 10；手機 left 58 / top 19）；58 個聚類＋圖磚、24 張 AED 卡；預設中環最近 AED 係「中環站」，`約 10 m · 步行 1 分鐘`。
- 桌面操作全過：`24 小時開放` → 顯示 4,276；18 區中西區 → 337（第一位中西區中環站）；搜尋「旺角」→ 41（第一位「旺角(柏景灣)總站」）；撳第一張卡 → Leaflet popup「詳細位置：3號月台 (近月台監察亭)」＋ Google 地圖步行路線；收藏 → `fav-count 1`；EN → 品牌不變、`24-hour access`；Dark → `html.dark`；999／CPR 模式 → 4 步、`tel:999`、節拍器 1.3 秒後按壓 3 下、紅心 `data-beating="true"`、閂到 modal。
- 截圖：`downloads/aedpulse-hk-desktop.png`（1440×900 viewport，2x = 2880×1800）、`downloads/aedpulse-hk-mobile.png`（390×844，2x = 780×1688）、`downloads/aedpulse-hk-tablet.png`（980×1400）；同一套 copy 去 `docs/` 俾 README 用。完整報告：`work/aed/live-report.json`。

---

## 技術棧與專案結構

Next.js 15.5.29（App Router）＋ React 19 ＋ TypeScript 5.9 strict ＋ Tailwind CSS 3.4 ＋ Leaflet 1.9.4／react-leaflet 5／leaflet.markercluster ＋ lucide-react；Vitest 5 ＋ Playwright 1.65。

```
aedpulse-hk/
├─ src/
│  ├─ app/
│  │  ├─ api/aeds/route.ts          # GET /api/aeds（hkg1、1 小時快取）
│  │  ├─ globals.css                # 主題、Leaflet skin、pin／cluster／CPR 動效
│  │  ├─ layout.tsx                 # metadata、theme init script
│  │  └─ page.tsx
│  ├─ components/
│  │  ├─ AedPulseApp.tsx            # state orchestration（篩選／GPS／收藏／地圖 focus）
│  │  ├─ Header.tsx                 # 中文品牌、live 徽章、999 掣、三語、主題
│  │  ├─ StatStrip.tsx              # 5 張統計卡
│  │  ├─ Toolbar.tsx                # 搜尋、GPS、18 區、快速篩選、結果數
│  │  ├─ AedsMap.tsx                # react-leaflet + markercluster + popup + 用戶位置
│  │  ├─ AedList.tsx                # 最近 AED 卡片、收藏、載入更多
│  │  ├─ EmergencyModal.tsx         # 999／CPR 模式、Web Audio 節拍器、語音
│  │  └─ Footer.tsx
│  └─ lib/aed/
│     ├─ types.ts · csv.ts · parse.ts · dedupe.ts · districtGeo.ts · districts.ts · districts.geo.json
│     ├─ build.ts · feed.ts · distance.ts · cpr.ts · i18n.ts · format.ts · favourites.ts
│     └─ snapshot/aeds.snapshot.json   # 內置官方快照（fallback，~1.8 MB）
├─ tests/                           # Vitest（76 tests）
├─ e2e/smoke.spec.ts                # Playwright（6 場景 × 3 視口）
├─ scripts/
│  ├─ build-snapshot.ts             # 由官方 live 數據重建快照
│  ├─ build-districts.py            # 由 HAD GeoJSON 重建簡化 18 區分界
│  ├─ shoot.mjs                     # 本地 3 視口截圖 QA
│  └─ shoot-live.mjs                # 上線全套驗證＋截圖
├─ docs/                            # README 截圖
├─ vercel.json                      # regions: ["hkg1"]、API maxDuration 60
└─ next.config.ts · tailwind.config.ts · tsconfig.json · eslint.config.mjs · playwright.config.ts · vitest.config.mts
```

## 本機開發

```bash
npm install
npm run dev            # http://localhost:3000（預設 live 抓官方 CSV，快取 1 小時）
AEDPULSE_FORCE_SNAPSHOT=1 npm run dev   # 強制用內置快照（離線／穩定測試）
npm run typecheck && npm run lint && npm test && npm run build
npm run test:e2e       # Playwright（會自己起 snapshot 模式 server 喺 3502）
npm run data:snapshot  # 重建 src/lib/aed/snapshot/aeds.snapshot.json
```

## 資料來源與免責聲明

- 消防處「AED Anywhere」：<https://es.hkfsd.gov.hk/aed_api/export_aed.php?lang=TC>
- 民眾安全服務隊 AED 名單：<https://www.cas.gov.hk/datagovhk/cas-aed-tc.csv>
- 民政事務總署 18 區分界：<https://www.had.gov.hk/psi/hong-kong-administrative-boundaries/hksar_18_district_boundary.json>
- 底圖：© OpenStreetMap contributors。
- **僅供參考**：AED 位置由機構自行申報，或會有延誤／出入；去到現場請留意實際情況並跟從 AED 語音指示。**緊急情況請立即致電 999。**

## License

MIT © 2026 Jacky · 奇神小工具 <https://jackyson.great-site.net/>

Live: <https://aedpulse-hk.vercel.app> · Source: <https://github.com/jackyson123/aedpulse-hk>
