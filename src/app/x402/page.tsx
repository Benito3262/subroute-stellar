"use client";

import { useState } from "react";
import { PageHeader } from "@/components/ui";
import { SAMPLE_ROUTES, stroopsToXlm } from "@/lib/stellar-config";

export default function X402Page() {
  const [route, setRoute] = useState<string>(SAMPLE_ROUTES[0].muxedAddress);
  const [challenge, setChallenge] = useState<unknown>(null);
  const [headers, setHeaders] = useState<string>("");
  const [unlocked, setUnlocked] = useState<unknown>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const selected = SAMPLE_ROUTES.find((item) => item.muxedAddress === route) ?? SAMPLE_ROUTES[0];

  async function sendRequest() {
    setBusy(true);
    setUnlocked(null);
    setStatus(null);
    try {
      const res = await fetch(`/api/x402/market-feed?route=${encodeURIComponent(route)}`);
      const data = await res.json();
      setChallenge(data);
      const paymentHeader = res.headers.get("PAYMENT-REQUIRED") ?? "";
      setHeaders(`HTTP ${res.status}\nPAYMENT-REQUIRED: ${paymentHeader.slice(0, 72)}…`);
      setStatus("402 Payment Required — pay the W... route to unlock the feed.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Request failed");
    } finally {
      setBusy(false);
    }
  }

  async function payAndUnlock() {
    setBusy(true);
    setStatus("Settling atomic split on Testnet…");
    try {
      await fetch("/api/sandbox/fund", { method: "POST" });
      window.dispatchEvent(new Event("subroute:sandbox"));
      const paid = await fetch("/api/sandbox/execute", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "route",
          muxedId: selected.muxedId,
          amount: selected.x402PriceStroops,
          memoRef: `x402-${Date.now()}`,
        }),
      }).then((r) => r.json());
      if (paid.error) throw new Error(paid.error);

      const unlockedRes = await fetch(`/api/x402/market-feed?route=${encodeURIComponent(route)}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "PAYMENT-SIGNATURE": btoa(JSON.stringify({ txHash: paid.hash })),
        },
        body: JSON.stringify({ txHash: paid.hash }),
      });
      const data = await unlockedRes.json();
      if (!unlockedRes.ok) throw new Error(data.error || "Unlock failed");
      setUnlocked(data);
      setStatus("200 OK — payment verified and feed unlocked.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Payment failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeader
        kicker="Live x402 playground"
        title="Pay a W... route, unlock the API."
        copy="Send a request, inspect the real 402 challenge, settle an on-chain split through the sandbox wallet, then read the unlocked payload."
      />

      <div className="grid gap-4 xl:grid-cols-[0.9fr_1.1fr]">
        <section className="panel p-5 min-w-0">
          <label className="text-xs text-[#8d97a6]">
            Paywalled endpoint
            <div className="mt-1 rounded-xl bg-[#0c1016] border border-white/8 px-3 py-2 text-sm">GET /api/x402/market-feed</div>
          </label>
          <label className="mt-4 block text-xs text-[#8d97a6]">
            W... route
            <select
              className="mt-1 w-full rounded-xl bg-[#0c1016] border border-white/8 px-3 py-2 text-sm"
              value={route}
              onChange={(e) => setRoute(e.target.value)}
            >
              {SAMPLE_ROUTES.map((item) => (
                <option key={item.muxedAddress} value={item.muxedAddress}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
          <div className="mt-3 mono text-[11px] break-all text-[#9bb7ff]">{selected.muxedAddress}</div>
          <div className="mt-2 text-xs text-[#8d97a6]">Price {stroopsToXlm(selected.x402PriceStroops)} XLM</div>
          <div className="mt-5 flex flex-wrap gap-2">
            <button disabled={busy} onClick={() => void sendRequest()} className="rounded-full border border-white/10 px-4 py-2 text-sm">
              Send request
            </button>
            <button disabled={busy} onClick={() => void payAndUnlock()} className="rounded-full bg-[#7ee0d0] text-[#08110f] px-4 py-2 text-sm font-medium">
              Pay & split on Testnet
            </button>
          </div>
          {status ? <p className="mt-3 text-sm text-[#8d97a6]">{status}</p> : null}
        </section>

        <section className="space-y-4 min-w-0">
          <div className="panel p-5 min-w-0">
            <h2 className="text-sm font-medium">402 challenge</h2>
            <pre className="mt-3 max-w-full overflow-auto rounded-2xl bg-[#0c1016] p-3 text-[11px] leading-5 text-[#c9d3df] mono whitespace-pre-wrap break-all">
              {headers || "Send a request to inspect the payment requirements."}
              {"\n\n"}
              {challenge ? JSON.stringify(challenge, null, 2) : ""}
            </pre>
          </div>
          <div className="panel p-5 min-w-0">
            <h2 className="text-sm font-medium">Unlocked payload</h2>
            <pre className="mt-3 max-w-full overflow-auto rounded-2xl bg-[#0c1016] p-3 text-[11px] leading-5 text-[#c9d3df] mono whitespace-pre-wrap break-all">
              {unlocked ? JSON.stringify(unlocked, null, 2) : "Pay the challenge to reveal the market feed and split receipt."}
            </pre>
            {unlocked && typeof unlocked === "object" && unlocked !== null && "settlement" in unlocked ? (
              <a
                className="mt-3 inline-block text-sm text-[#7ee0d0]"
                href={(unlocked as { settlement: { explorer: string } }).settlement.explorer}
                target="_blank"
                rel="noreferrer"
              >
                Open Stellar Expert receipt
              </a>
            ) : null}
          </div>
        </section>
      </div>
    </div>
  );
}
