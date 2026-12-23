import { NextResponse } from "next/server";
import { FALLBACK_SPLITS } from "@/lib/fallback";
import { readProtocolState } from "@/lib/stellar";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const state = await readProtocolState();
    return NextResponse.json({
      source: "chain",
      splits: [...state.splits].reverse(),
      fetchedAt: new Date().toISOString(),
    });
  } catch (error) {
    return NextResponse.json({
      source: "cache",
      splits: [...FALLBACK_SPLITS].reverse(),
      fetchedAt: new Date().toISOString(),
      warning: error instanceof Error ? error.message : "RPC unavailable",
    });
  }
}
