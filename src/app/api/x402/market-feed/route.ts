import { NextRequest, NextResponse } from "next/server";
import { FALLBACK_SPLITS } from "@/lib/fallback";
import { fetchHorizonTx, fetchSplitFromTx, lookupRule, readProtocolState } from "@/lib/stellar";
import { explorerTx, SAMPLE_ROUTES } from "@/lib/stellar-config";
import { publicResourceUrl } from "@/lib/public-url";
import {
  buildPaymentRequired,
  encodePaymentRequiredHeader,
  marketFeedPayload,
  rememberPayment,
} from "@/lib/x402";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const muxed = request.nextUrl.searchParams.get("route") ?? SAMPLE_ROUTES[0].muxedAddress;
  const paymentRequired = buildPaymentRequired(publicResourceUrl(request), muxed);
  return paymentRequiredResponse(paymentRequired);
}

export async function POST(request: NextRequest) {
  const muxed = request.nextUrl.searchParams.get("route") ?? SAMPLE_ROUTES[0].muxedAddress;
  const paymentRequired = buildPaymentRequired(publicResourceUrl(request), muxed);

  const header =
    request.headers.get("payment-signature") ||
    request.headers.get("PAYMENT-SIGNATURE") ||
    request.headers.get("x-payment");
  let txHash = request.headers.get("x-tx-hash") ?? undefined;

  if (header) {
    try {
      const decoded = header.trim().startsWith("{")
        ? JSON.parse(header)
        : JSON.parse(Buffer.from(header, "base64").toString("utf8"));
      txHash = decoded.txHash || decoded.transaction || decoded.payload?.txHash || txHash;
    } catch {
      txHash = header;
    }
  }

  if (!txHash) {
    try {
      const body = (await request.json()) as { txHash?: string };
      txHash = body.txHash;
    } catch {
      // no JSON body
    }
  }

  if (!txHash) {
    return paymentRequiredResponse(paymentRequired);
  }

  try {
    const tx = await fetchHorizonTx(txHash);
    if (!tx.successful) {
      return NextResponse.json({ error: "Transaction was not successful" }, { status: 402 });
    }
    if (!rememberPayment(txHash)) {
      return NextResponse.json({ error: "Payment transaction already redeemed" }, { status: 409 });
    }

    const route = SAMPLE_ROUTES.find((item) => item.muxedAddress === muxed) ?? SAMPLE_ROUTES[0];
    const fromTx = await fetchSplitFromTx(txHash).catch(() => null);
    const state = await readProtocolState(true).catch(() => null);
    const matching =
      fromTx ??
      [...(state?.splits ?? [])].reverse().find((split) => split.payer === tx.source_account) ??
      FALLBACK_SPLITS.find((split) => split.txHash === txHash) ??
      null;
    const rule = await lookupRule(route.muxedId).catch(() => null);

    return NextResponse.json(
      {
        unlocked: true,
        feed: marketFeedPayload(),
        settlement: {
          txHash,
          explorer: explorerTx(txHash),
          ledger: tx.ledger,
          payer: tx.source_account,
          route: route.muxedAddress,
          split: matching,
          rule,
        },
      },
      {
        headers: {
          "PAYMENT-RESPONSE": Buffer.from(
            JSON.stringify({ success: true, transaction: txHash, network: "stellar:testnet" }),
          ).toString("base64"),
        },
      },
    );
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Unable to verify payment",
        paymentRequired,
      },
      { status: 402 },
    );
  }
}

function paymentRequiredResponse(paymentRequired: ReturnType<typeof buildPaymentRequired>) {
  return NextResponse.json(paymentRequired, {
    status: 402,
    headers: {
      "PAYMENT-REQUIRED": encodePaymentRequiredHeader(paymentRequired),
      "Cache-Control": "no-store",
    },
  });
}
