import { NextResponse } from "next/server";
import { TransactionBuilder, rpc, scValToNative } from "@stellar/stellar-sdk";
import { getServer } from "@/lib/stellar";
import { explorerTx, NETWORK_PASSPHRASE } from "@/lib/stellar-config";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const { signedXdr } = (await request.json()) as { signedXdr?: string };
    if (!signedXdr) {
      return NextResponse.json({ error: "signedXdr is required" }, { status: 400 });
    }
    const server = getServer();
    const tx = TransactionBuilder.fromXDR(signedXdr, NETWORK_PASSPHRASE);
    const sent = await server.sendTransaction(tx);
    if (sent.status === "ERROR") {
      throw new Error("Network rejected the signed transaction");
    }
    for (let i = 0; i < 20; i++) {
      await new Promise((resolve) => setTimeout(resolve, 1000));
      const result = await server.getTransaction(sent.hash);
      if (result.status === "SUCCESS") {
        return NextResponse.json({
          hash: sent.hash,
          explorer: explorerTx(sent.hash),
          returnValue: result.returnValue ? serialize(scValToNative(result.returnValue)) : null,
        });
      }
      if (result.status === "FAILED") {
        throw new Error(`Transaction failed: ${sent.hash}`);
      }
    }
    return NextResponse.json({ hash: sent.hash, explorer: explorerTx(sent.hash), pending: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Submit failed" },
      { status: 500 },
    );
  }
}

function serialize(value: unknown): unknown {
  return JSON.parse(
    JSON.stringify(value, (_key, current) => (typeof current === "bigint" ? current.toString() : current)),
  );
}

void rpc;
