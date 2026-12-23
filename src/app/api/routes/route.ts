import { NextResponse } from "next/server";
import { FALLBACK_RULES, FALLBACK_STATS } from "@/lib/fallback";
import { readProtocolState } from "@/lib/stellar";
import { CONTRACT_ID } from "@/lib/stellar-config";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const state = await readProtocolState();
    return NextResponse.json({
      source: "chain",
      contractId: CONTRACT_ID,
      stats: state.stats,
      rules: state.rules,
      fetchedAt: new Date().toISOString(),
    });
  } catch (error) {
    return NextResponse.json({
      source: "cache",
      contractId: CONTRACT_ID,
      stats: FALLBACK_STATS,
      rules: FALLBACK_RULES,
      fetchedAt: new Date().toISOString(),
      warning: error instanceof Error ? error.message : "RPC unavailable",
    });
  }
}
