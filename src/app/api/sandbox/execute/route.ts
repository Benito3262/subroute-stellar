import { NextResponse } from "next/server";
import { requireSandbox } from "@/lib/sandbox-store";
import {
  defaultToken,
  invokeWrite,
  lookupRule,
  scAddress,
  scI128,
  scRecipients,
  scString,
  scU32,
  scU64,
} from "@/lib/stellar";
import { explorerTx, NATIVE_XLM_SAC } from "@/lib/stellar-config";
import type { SplitRecipient } from "@/lib/types";

export const dynamic = "force-dynamic";

type ExecuteBody = {
  action?: "route" | "register";
  muxedId?: string;
  amount?: string;
  memoRef?: string;
  token?: string;
  tenantId?: number;
  ruleId?: number;
  label?: string;
  recipients?: SplitRecipient[];
};

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as ExecuteBody;
    const wallet = await requireSandbox();
    if (!wallet) {
      return NextResponse.json({ error: "Sandbox wallet unavailable" }, { status: 500 });
    }

    if (body.action === "register") {
      if (
        body.tenantId === undefined ||
        body.ruleId === undefined ||
        !body.label ||
        !body.recipients?.length
      ) {
        return NextResponse.json({ error: "Missing register_rule fields" }, { status: 400 });
      }
      const result = await invokeWrite(wallet.secret, "register_rule", [
        scAddress(wallet.publicKey),
        scU32(body.tenantId),
        scU32(body.ruleId),
        scString(body.label),
        scRecipients(body.recipients),
      ]);
      return NextResponse.json({
        hash: result.hash,
        explorer: explorerTx(result.hash),
        returnValue: serialize(result.returnValue),
        payer: wallet.publicKey,
      });
    }

    if (!body.muxedId || !body.amount) {
      return NextResponse.json({ error: "muxedId and amount are required" }, { status: 400 });
    }

    const result = await invokeWrite(wallet.secret, "route_payment", [
      scAddress(wallet.publicKey),
      scAddress(body.token || defaultToken() || NATIVE_XLM_SAC),
      scU64(body.muxedId),
      scI128(body.amount),
      scString(body.memoRef || `sandbox-${Date.now()}`),
    ]);

    const rule = await lookupRule(body.muxedId).catch(() => null);
    return NextResponse.json({
      hash: result.hash,
      explorer: explorerTx(result.hash),
      split: serialize(result.returnValue),
      rule,
      payer: wallet.publicKey,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Sandbox execution failed" },
      { status: 500 },
    );
  }
}

function serialize(value: unknown): unknown {
  return JSON.parse(
    JSON.stringify(value, (_key, current) => (typeof current === "bigint" ? current.toString() : current)),
  );
}
