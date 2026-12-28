/** Resuscitation Council recommended chest-compression rate for adult CPR. */
export const CPR_BPM = 110;
export const CPR_BEAT_INTERVAL_MS = 60000 / CPR_BPM; // 545.4545… ms

/** Beats that have elapsed since t=0 (beat 1 lands on t=0). */
export function beatCountAt(elapsedMs: number, bpm: number = CPR_BPM): number {
  if (elapsedMs < 0) return 0;
  return Math.floor(elapsedMs / (60000 / bpm)) + 1;
}

/** 0-based index of the current beat. */
export function beatIndexAt(elapsedMs: number, bpm: number = CPR_BPM): number {
  if (elapsedMs < 0) return 0;
  return Math.floor(elapsedMs / (60000 / bpm));
}

/** Phase inside the current beat interval, 0 → 1. */
export function beatPhaseAt(elapsedMs: number, bpm: number = CPR_BPM): number {
  if (elapsedMs < 0) return 0;
  const interval = 60000 / bpm;
  return (elapsedMs % interval) / interval;
}

/** Milliseconds until the next beat (used by the Web Audio look-ahead scheduler). */
export function msUntilNextBeat(elapsedMs: number, bpm: number = CPR_BPM): number {
  const interval = 60000 / bpm;
  const mod = ((elapsedMs % interval) + interval) % interval;
  return mod === 0 ? interval : interval - mod;
}

/** mm:ss elapsed display. */
export function formatElapsed(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export type CprStepId = "check" | "call" | "compress" | "aed";

export interface CprStep {
  id: CprStepId;
  icon: string;
  title: { tc: string; sc: string; en: string };
  body: { tc: string; sc: string; en: string };
  /** Spoken Cantonese guidance (zh-HK speechSynthesis). */
  speech: string;
}

export const CPR_STEPS: CprStep[] = [
  {
    id: "check",
    icon: "👋",
    title: { tc: "檢查反應同呼吸", sc: "检查反应和呼吸", en: "Check response & breathing" },
    body: {
      tc: "輕拍病人雙肩、大聲叫佢。睇下胸口有冇正常呼吸（最多 10 秒）。冇反應、冇正常呼吸＝即係心跳驟停。",
      sc: "轻拍病人双肩、大声叫醒他。观察胸口是否有正常呼吸（最多 10 秒）。没反应、没有正常呼吸＝心脏骤停。",
      en: "Tap their shoulders and shout. Look for normal breathing for up to 10 seconds. No response and no normal breathing means cardiac arrest.",
    },
    speech: "檢查病人有冇反應同呼吸。輕拍佢雙肩，大聲叫佢，睇下胸口有冇正常呼吸，最多十秒。",
  },
  {
    id: "call",
    icon: "📞",
    title: { tc: "搵人打 999 兼拎 AED", sc: "找人打 999 并拿 AED", en: "Call 999 & fetch an AED" },
    body: {
      tc: "大聲叫「有人暈咗，快啲打 999，攞 AED！」指明現場某人去打 999、某人去攞最近嘅 AED，開免提跟住接線生指示做。",
      sc: "大声喊「有人晕倒，快打 999，拿 AED！」指定现场某人打 999、某人去拿最近的 AED，开免提按接线员指示做。",
      en: "Shout for someone specific to call 999 on speakerphone and someone else to fetch the nearest AED. Follow the dispatcher's instructions.",
    },
    speech: "大聲叫救命，指定一個人打九九九，開免提，再叫另一個人去攞最近嘅 AED。",
  },
  {
    id: "compress",
    icon: "🫀",
    title: { tc: "胸外按壓", sc: "胸外按压", en: "Chest compressions" },
    body: {
      tc: "掌根放喺胸口正中（兩乳連線中間），雙手交疊手指扣實，手肘伸直用上半身重量壓。每分鐘 100–120 下（呢個節拍器係 110 BPM），壓深 5–6 厘米，每次要完全回彈。AED 到之前唔好停。",
      sc: "掌根放在胸口正中（两乳连线中间），双手交叠手指扣紧，手肘伸直用上半身重量下压。每分钟 100–120 下（这个节拍器是 110 BPM），压深 5–6 厘米，每次完全回弹。AED 到达前不要停。",
      en: "Place the heel of your hand in the centre of the chest, stack both hands, lock elbows and push hard with your body weight. 100–120 per minute (this metronome is 110 BPM), 5–6 cm deep, full recoil each time. Do not stop until the AED arrives.",
    },
    speech: "掌根放喺胸口正中，雙手交疊，手肘伸直，用力壓，快啲壓，跟住節拍每分鐘一百一十下，壓深五至六厘米，每次要完全回彈。唔好停。",
  },
  {
    id: "aed",
    icon: "⚡",
    title: { tc: "開機貼電極片", sc: "开机贴电极片", en: "Turn on AED & attach pads" },
    body: {
      tc: "開著 AED，跟住語音指示：撕開電極片，一塊貼右上胸、一塊貼左下側胸（腋下）。插好插頭，叫所有人行開，分析心律時唔好掂病人；建議電擊就撳掣，然後即刻繼續按壓。",
      sc: "开启 AED，按语音指示：撕开电极片，一片贴右上胸、一片贴左下侧胸（腋下）。插好插头，叫所有人离开，分析心律时不要触碰病人；建议电击就按下按钮，然后立刻继续按压。",
      en: "Turn on the AED and follow its voice prompts: attach one pad to the upper right chest and the other to the lower left side. Plug in the connector, tell everyone to stand clear while it analyses, press the shock button if advised, then resume compressions immediately.",
    },
    speech: "開著 AED，跟住語音指示，貼上電極片，一塊喺右上胸，一塊喺左下側胸。叫所有人行開，分析心律嘅時候唔好掂病人。",
  },
];
