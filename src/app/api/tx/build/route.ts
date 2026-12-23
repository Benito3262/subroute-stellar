import { NextResponse } from "next/server";
import {
  Contract,
  Networks,
  TransactionBuilder,
  rpc,
} from "@stellar/stellar-sdk";
import {
  defaultToken,
  getServer,
  scAddress,
  scI128,
  scRecipients,
  scString,
  scU32,
  scU64,
} from "@/lib/stellar";
import { CONTRACT_ID, NETWORK_PASSPHRASE } from "@/lib/stellar-config";
import type { SplitRecipient } from "@/lib/types";

export const dynamic = "force-dynamic";

type BuildBody = {
  publicKey: string;
  action: "route" | "register";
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
    const body = (await request.json()) as BuildBody;
    if (!body.publicKey) {
      return NextResponse.json({ error: "publicKey is required" }, { status: 400 });
    }

    const server = getServer();
    const account = await server.getAccount(body.publicKey);
    const contract = new Contract(CONTRACT_ID);

    const args =
      body.action === "register"
        ? [
            scAddress(body.publicKey),
            scU32(body.tenantId ?? 0),
            scU32(body.ruleId ?? 0),
            scString(body.label ?? ""),
            scRecipients(body.recipients ?? []),
          ]
        : [
            scAddress(body.publicKey),
            scAddress(body.token || defaultToken()),
            scU64(body.muxedId ?? "0"),
            scI128(body.amount ?? "0"),
            scString(body.memoRef ?? `wallet-${Date.now()}`),
          ];

    const tx = new TransactionBuilder(account, {
      fee: "10000000",
      networkPassphrase: NETWORK_PASSPHRASE,
    })
      .addOperation(contract.call(body.action === "register" ? "register_rule" : "route_payment", ...args))
      .setTimeout(60)
      .build();

    const prepared = await server.prepareTransaction(tx);
    return NextResponse.json({
      xdr: prepared.toXDR(),
      networkPassphrase: Networks.TESTNET,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unable to build transaction" },
      { status: 500 },
    );
  }
}

export async function PUT() {
  return NextResponse.json({ ok: true, rpc: typeof rpc.Server });
}
