import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://aedpulse-hk.vercel.app"),
  title: "🫀 香港 AED 急救雷達 · AEDPulse HK",
  description:
    "全港 AED 自動體外心臟去顫器互動地圖：合併消防處「AED Anywhere」同民眾安全服務隊開放數據，4,800+ 部 AED、24 小時開放／公眾可用／地面層篩選、18 區快速跳轉、定位最近 AED 步行距離同 ETA，仲有 110 BPM CPR 急救節拍器同廣東話語音指導。",
  applicationName: "AEDPulse HK",
  authors: [{ name: "Jacky", url: "https://jackyson.great-site.net/" }],
  keywords: [
    "香港 AED",
    "AED 地圖",
    "AEDPulse HK",
    "自動體外心臟去顫器",
    "心臟驟停",
    "CPR",
    "心肺復甦法",
    "急救",
    "消防處 AED Anywhere",
    "民眾安全服務隊",
    "999",
    "Hong Kong AED",
    "defibrillator map",
    "CPR metronome",
    "open data",
  ],
  icons: {
    icon: [{ url: "/icon.svg", type: "image/svg+xml" }],
  },
  openGraph: {
    title: "🫀 香港 AED 急救雷達 · AEDPulse HK",
    description:
      "全港 4,800+ 部 AED 互動地圖：24 小時開放／公眾可用／地面層篩選、18 區跳轉、最近 AED 步行導航，加 110 BPM CPR 急救節拍器。",
    type: "website",
    locale: "zh_HK",
    siteName: "AEDPulse HK",
  },
  twitter: {
    card: "summary_large_image",
    title: "🫀 香港 AED 急救雷達 · AEDPulse HK",
    description: "全港 AED 互動地圖 × 最近 AED 導航 × 110 BPM CPR 節拍器。",
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: "#f6f7f9",
  width: "device-width",
  initialScale: 1,
};

const themeInitScript = `try{var t=localStorage.getItem('aedpulse-hk:theme');if(t==='dark'||(!t&&window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark');}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-HK" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-screen font-sans antialiased">{children}</body>
    </html>
  );
}
