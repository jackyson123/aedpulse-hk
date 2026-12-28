import { describe, expect, it } from "vitest";
import {
  cleanText,
  hashId,
  is24HourRemark,
  isNullishRemark,
  isPublicUse,
  isStreetLevel,
  isValidHkCoordinate,
  normalizeAccess,
  normalizeOperator,
  parseBuffer,
  parseCasCsv,
  parseFsdCsv,
} from "@/lib/aed/parse";

export const FSD_HEADER =
  '"AED Name","AED Address","Detailed location of the AED installed","Location Google Map coordinate: latitude","Location Google Map coordinate: longitude","Whether the AED can be used by anyone","Person allowed to operate the AED","Person who has access to the AED","Ground level categories","Service Hour Remark","AED brand","AED model","AED remark"';

describe("cleanText", () => {
  it("collapses whitespace, normalises full-width spaces and decodes entities", () => {
    expect(cleanText("  地下\u3000大堂 &quot;A&quot; &amp; B  ")).toBe('地下 大堂 "A" & B');
    expect(cleanText("line1\r\nline2")).toBe("line1 line2");
    expect(cleanText(null)).toBe("");
  });
});

describe("is24HourRemark", () => {
  it("treats blank and N/A-style remarks as 24 hours", () => {
    for (const v of ["", "  ", "N/A", "NA", "Nil", "-", "沒有備註", "無"]) {
      expect(isNullishRemark(v)).toBe(true);
      expect(is24HourRemark(v)).toBe(true);
    }
  });

  it("accepts short explicit 24h remarks (TC and EN)", () => {
    for (const v of ["24小時", "24hrs", "24 hrs", "24 hours", "24hour"]) {
      expect(is24HourRemark(v)).toBe(true);
    }
  });

  it("treats real opening-hour restrictions as not 24h", () => {
    expect(is24HourRemark("上午7時正至晚上11時正")).toBe(false);
    expect(is24HourRemark("每日上午7時至晚上11時")).toBe(false);
    expect(is24HourRemark("酒店開放的日子")).toBe(false);
    expect(is24HourRemark("維護中")).toBe(false);
    expect(is24HourRemark("公眾假期除外")).toBe(false);
  });

  it("does not treat long sentences mentioning 24-hour security as 24h", () => {
    expect(
      is24HourRemark("西營盤社區綜合大樓有24小時保安當值，如需在非辦公時間借用自動心臟除顫器，請致電23109099。"),
    ).toBe(false);
  });
});

describe("flag helpers", () => {
  it("isPublicUse only accepts Yes", () => {
    expect(isPublicUse("Yes")).toBe(true);
    expect(isPublicUse(" yes ")).toBe(true);
    expect(isPublicUse("No")).toBe(false);
    expect(isPublicUse("")).toBe(false);
  });

  it("isStreetLevel detects Street level vs Non-street level", () => {
    expect(isStreetLevel("Street level")).toBe(true);
    expect(isStreetLevel("Non-street level")).toBe(false);
    expect(isStreetLevel("")).toBe(false);
  });

  it("maps CAS Chinese operator/access values to the FSD English vocabulary", () => {
    expect(normalizeOperator("僅限受過訓練的人員")).toBe("Trained Personnel Only");
    expect(normalizeOperator("任何人")).toBe("Anyone");
    expect(normalizeAccess("任何人")).toBe("Anyone");
    expect(normalizeOperator("Anyone")).toBe("Anyone");
  });

  it("validates Hong Kong coordinates", () => {
    expect(isValidHkCoordinate(22.3003, 114.1800)).toBe(true);
    expect(isValidHkCoordinate(0, 0)).toBe(false);
    expect(isValidHkCoordinate(22.4984, 113.9504)).toBe(true); // Shenzhen Bay Port
    expect(isValidHkCoordinate(Number.NaN, 114)).toBe(false);
  });
});

describe("parseFsdCsv", () => {
  const csv = [
    FSD_HEADER,
    '"消防處總部大廈","九龍尖沙咀東部康莊道1號消防處總部大廈","正門入口外",22.3003503,114.1800602,Yes,Anyone,Anyone,"Street level",,Philips,FR3,',
    '"某商場","九龍旺角某街1號","UG層客戶服務處旁",22.3192,114.1694,Yes,Trained Personnel Only,"Accompanied By Staff only","Non-street level","上午7時正至晚上11時正",Cardiac Science,"Powerheart G5","請跟從調派後指引"',
    '"員工專用 AED","新界沙田某路2號","辦公室內",22.38,114.19,No,Staff only,Staff only,"Non-street level","",,,',
    '"壞資料","香港","",0,0,Yes,Anyone,Anyone,"Street level","",,,',
  ].join("\n");

  it("parses all valid rows and drops the invalid coordinate record", () => {
    const res = parseFsdCsv(csv);
    expect(res.totalRows).toBe(4);
    expect(res.droppedInvalid).toBe(1);
    expect(res.aeds).toHaveLength(3);
  });

  it("normalises fields, flags, district and source", () => {
    const [hq, mall, staff] = parseFsdCsv(csv).aeds;
    expect(hq.name).toBe("消防處總部大廈");
    expect(hq.detail).toBe("正門入口外");
    expect(hq.lat).toBe(22.30035);
    expect(hq.lng).toBe(114.18006);
    expect(hq.district).toBe("E"); // Tsim Sha Tsui East → Yau Tsim Mong
    expect(hq.is24h).toBe(true);
    expect(hq.isPublic).toBe(true);
    expect(hq.streetLevel).toBe(true);
    expect(hq.serviceHours).toBe("");
    expect(hq.brand).toBe("Philips");
    expect(hq.model).toBe("FR3");
    expect(hq.source).toBe("fsd");
    expect(hq.sources).toEqual(["fsd"]);

    expect(mall.is24h).toBe(false);
    expect(mall.serviceHours).toBe("上午7時正至晚上11時正");
    expect(mall.isPublic).toBe(true);
    expect(mall.streetLevel).toBe(false);
    expect(mall.operator).toBe("Trained Personnel Only");
    expect(mall.access).toBe("Accompanied By Staff only");
    expect(mall.remark).toBe("請跟從調派後指引");
    expect(mall.district).toBe("E");

    expect(staff.isPublic).toBe(false);
    expect(staff.is24h).toBe(true);
    expect(staff.operator).toBe("Staff only");
  });

  it("produces stable ids from identity fields", () => {
    const a = parseFsdCsv(csv).aeds[0];
    const b = parseFsdCsv(csv).aeds[0];
    expect(a.id).toBe(b.id);
    expect(a.id).toMatch(/^aed-[0-9a-f]{8}$/);
    expect(a.id).not.toBe(parseFsdCsv(csv).aeds[1].id);
  });
});

describe("parseCasCsv", () => {
  // Shaped like the official CAS TC CSV: the 4th header is duplicated and column 5 is
  // labelled "longitude" but actually holds the latitude (index 3 = lat, index 4 = lng).
  const csv = [
    "自動心臟除顫器名稱,自動心臟除顫器地址,已安裝自動心臟除顫器的詳細位置,已安裝自動心臟除顫器的詳細位置,位置 Google 地圖坐標：經度,自動心臟除顫器是否可供任何人使用,允許操作自動心臟除顫器的人員,有權訪問自動心臟除顫器的人員,自動心臟除顫器品牌,自動心臟除顫器型號",
    "民眾安全服務隊總部,九龍油麻地渡華路8號,地下大堂接待處,22.30909339,114.162472,Yes,僅限受過訓練的人員,任何人,Philips,HeartStart FRx",
    "民眾安全服務隊大灘訓練營,西貢大灘,行政樓,22.4359707,114.3335859,Yes,僅限受過訓練的人員,任何人,Heart Guardian ,HR-701 Plus",
    "壞資料,香港,大堂,not-a-number,114.1,Yes,任何人,任何人,,",
  ].join("\r\n");

  it("reads the mislabelled columns by index", () => {
    const res = parseCasCsv(csv);
    expect(res.totalRows).toBe(3);
    expect(res.droppedInvalid).toBe(1);
    expect(res.aeds).toHaveLength(2);
    const hq = res.aeds[0];
    expect(hq.name).toBe("民眾安全服務隊總部");
    expect(hq.address).toBe("九龍油麻地渡華路8號");
    expect(hq.detail).toBe("地下大堂接待處");
    expect(hq.lat).toBe(22.309093);
    expect(hq.lng).toBe(114.162472);
    expect(hq.district).toBe("E");
    expect(hq.isPublic).toBe(true);
    expect(hq.is24h).toBe(true);
    expect(hq.streetLevel).toBe(false);
    expect(hq.operator).toBe("Trained Personnel Only");
    expect(hq.access).toBe("Anyone");
    expect(hq.brand).toBe("Philips");
    expect(hq.model).toBe("HeartStart FRx");
    expect(hq.sources).toEqual(["cas"]);
    const camp = res.aeds[1];
    expect(camp.brand).toBe("Heart Guardian");
    expect(camp.model).toBe("HR-701 Plus");
    expect(camp.district).toBe("P"); // Tai Tan, Sai Kung → Tai Po
  });

  it("parseBuffer decodes a UTF-8 buffer and parses the same rows", () => {
    const utf8 = new TextEncoder().encode(
      "名稱,地址,位置,位置,經度,公開,操作,取用,品牌,型號\r\n民眾安全服務隊總部,九龍油麻地渡華路8號,地下大堂接待處,22.30909339,114.162472,Yes,僅限受過訓練的人員,任何人,Philips,HeartStart FRx\r\n",
    );
    const res = parseBuffer("cas", utf8);
    expect(res.aeds).toHaveLength(1);
    expect(res.aeds[0].name).toBe("民眾安全服務隊總部");
  });
});

describe("hashId", () => {
  it("is deterministic and different for different inputs", () => {
    expect(hashId(["a", "b"])).toBe(hashId(["a", "b"]));
    expect(hashId(["a", "b"])).not.toBe(hashId(["a", "c"]));
  });
});
