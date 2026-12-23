import { NextResponse } from "next/server";
import { getOrCreateSandbox } from "@/lib/sandbox-store";
import { explorerAccount } from "@/lib/stellar-config";

export const dynamic = "force-dynamic";

export async function POST() {
  try {
    const wallet = await getOrCreateSandbox(true);
    if (!wallet) {
      return NextResponse.json({ error: "Unable to create sandbox wallet" }, { status: 500 });
    }
    return NextResponse.json({
      publicKey: wallet.publicKey,
      balance: wallet.balance,
      created: wallet.created,
      explorer: explorerAccount(wallet.publicKey),
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unable to fund sandbox wallet" },
      { status: 500 },
    );
  }
}

export async function GET() {
  try {
    const { getOrCreateSandbox } = await import("@/lib/sandbox-store");
    const wallet = await getOrCreateSandbox(false);
    if (!wallet) {
      return NextResponse.json({ publicKey: null, balance: null, created: false });
    }
    return NextResponse.json({
      publicKey: wallet.publicKey,
      balance: wallet.balance,
      created: false,
      explorer: explorerAccount(wallet.publicKey),
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unable to read sandbox wallet" },
      { status: 500 },
    );
  }
}
