import { NextResponse } from "next/server";
import { getAedFeed, REVALIDATE_SECONDS } from "@/lib/aed/feed";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const preferredRegion = "hkg1";

export async function GET() {
  const feed = await getAedFeed();
  return NextResponse.json(feed, {
    headers: {
      "Cache-Control": `public, s-maxage=${REVALIDATE_SECONDS}, stale-while-revalidate=${REVALIDATE_SECONDS}`,
    },
  });
}
