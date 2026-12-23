import { NextRequest, NextResponse } from "next/server";
import { decodeMuxedContract, isValidMuxedContract } from "@/lib/muxed";
import { lookupRule } from "@/lib/stellar";
import { CONTRACT_ID } from "@/lib/stellar-config";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const address = request.nextUrl.searchParams.get("address")?.trim() ?? "";
  if (!address) {
    return NextResponse.json({ error: "address is required" }, { status: 400 });
  }
  if (!isValidMuxedContract(address)) {
    return NextResponse.json({ error: "Invalid CAP-0084 W... address", checksumValid: false }, { status: 400 });
  }

  const decoded = decodeMuxedContract(address);
  let rule = null;
  let lookupError: string | undefined;
  try {
    rule = await lookupRule(decoded.muxedId);
  } catch (error) {
    lookupError = error instanceof Error ? error.message : "Rule not found";
  }

  return NextResponse.json({
    address,
    checksumValid: decoded.checksumValid,
    versionByte: decoded.versionByte,
    payloadHex: decoded.payloadHex,
    contractId: decoded.contractId,
    expectedContractId: CONTRACT_ID,
    matchesRouter: decoded.contractId === CONTRACT_ID,
    muxedId: decoded.muxedId.toString(),
    tenantId: decoded.tenantId,
    ruleId: decoded.ruleId,
    highBits: decoded.muxedId.toString(2).padStart(64, "0").slice(0, 32),
    lowBits: decoded.muxedId.toString(2).padStart(64, "0").slice(32),
    rule,
    lookupError,
  });
}
