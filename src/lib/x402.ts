import { CONTRACT_ID, NATIVE_XLM_SAC, SAMPLE_ROUTES } from "./stellar-config";
import { decodeMuxedContract } from "./muxed";

export type PaymentRequired = {
  x402Version: 2;
  error: string;
  resource: {
    url: string;
    description: string;
    mimeType: string;
    serviceName: string;
    tags: string[];
  };
  accepts: Array<{
    scheme: string;
    network: string;
    amount: string;
    asset: string;
    payTo: string;
    maxTimeoutSeconds: number;
    extra: Record<string, unknown>;
  }>;
};

const usedPayments = new Set<string>();

export function buildPaymentRequired(resourceUrl: string, muxedAddress?: string): PaymentRequired {
  const route =
    SAMPLE_ROUTES.find((item) => item.muxedAddress === muxedAddress) ?? SAMPLE_ROUTES[0];
  const decoded = decodeMuxedContract(route.muxedAddress);

  return {
    x402Version: 2,
    error: "PAYMENT-SIGNATURE header or verified Testnet tx hash is required",
    resource: {
      url: resourceUrl,
      description: "Live Stellar Testnet market feed unlocked by a SubRoute atomic split",
      mimeType: "application/json",
      serviceName: "SubRoute Feed",
      tags: ["x402", "stellar", "market-data"],
    },
    accepts: [
      {
        scheme: "exact",
        network: "stellar:testnet",
        amount: route.x402PriceStroops,
        asset: NATIVE_XLM_SAC,
        payTo: route.muxedAddress,
        maxTimeoutSeconds: 60,
        extra: {
          areFeesSponsored: false,
          assetSymbol: "XLM",
          contractId: CONTRACT_ID,
          muxedId: route.muxedId,
          tenantId: decoded.tenantId,
          ruleId: decoded.ruleId,
          settlement: "route_payment",
          label: route.label,
        },
      },
    ],
  };
}

export function encodePaymentRequiredHeader(payload: PaymentRequired) {
  return Buffer.from(JSON.stringify(payload), "utf8").toString("base64");
}

export function rememberPayment(txHash: string) {
  if (usedPayments.has(txHash)) {
    return false;
  }
  usedPayments.add(txHash);
  return true;
}

export function marketFeedPayload() {
  return {
    venue: "SubRoute Testnet Feed",
    asOf: new Date().toISOString(),
    pairs: [
      { symbol: "XLM-USDC", bid: "0.4128", ask: "0.4131", change24h: "+1.84%" },
      { symbol: "USDC-EURC", bid: "0.9214", ask: "0.9218", change24h: "-0.12%" },
      { symbol: "XLM-EURC", bid: "0.3802", ask: "0.3807", change24h: "+0.66%" },
    ],
    note: "Unlocked after a verified Stellar Testnet split settled through the SubRoute router.",
  };
}
