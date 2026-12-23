"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { CopyPill } from "@/components/copy-pill";
import { SplitBar } from "@/components/split-bar";
import { PageHeader } from "@/components/ui";
import { formatXlm } from "@/lib/format";
import { SAMPLE_ROUTES } from "@/lib/stellar-config";

type Tab = "challenge" | "receipt" | "unlocked";

export default function X402Page() {
  return (
    <Suspense fallback={<div className="text-sm text-slate-400">Loading paywall…</div>}>
      <X402Inner />
    </Suspense>
  );
}

function X402Inner() {
  const params = useSearchParams();
  const initial = params.get("route") || SAMPLE_ROUTES[0].muxedAddress;
  const [route, setRoute] = useState<string>(
    SAMPLE_ROUTES.some((item) => item.muxedAddress === initial) ? initial : SAMPLE_ROUTES[0].muxedAddress,
  );
  const [challenge, setChallenge] = useState<unknown>(null);
  const [receipt, setReceipt] = useState<unknown>(null);
  const [unlocked, setUnlocked] = useState<unknown>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<Tab>("challenge");
  const [step, setStep] = useState(0);

  const selected = SAMPLE_ROUTES.find((item) => item.muxedAddress === route) ?? SAMPLE_ROUTES[0];
  const viewer = useMemo(() => {
    if (tab === "receipt") return receipt;
    if (tab === "unlocked") return unlocked;
    return challenge;
  }, [tab, challenge, receipt, unlocked]);

  async function sendRequest() {
    setBusy(true);
    setUnlocked(null);
    setReceipt(null);
    setStatus(null);
    try {
      const res = await fetch(`/api/x402/market-feed?route=${encodeURIComponent(route)}`);
      const data = await res.json();
      setChallenge(data);
      setTab("challenge");
      setStep(1);
      setStatus("Payment required. Settle the split to unlock the feed.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Request failed");
    } finally {
      setBusy(false);
    }
  }

  async function payAndUnlock() {
    setBusy(true);
    setStep(2);
    setStatus("Settling the split on Testnet…");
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
          memoRef: `x402-${crypto.randomUUID()}`,
        }),
      }).then((r) => r.json());
      if (paid.error) throw new Error(paid.error);
      setReceipt({
        hash: paid.hash,
        explorer: paid.explorer,
        payer: paid.payer,
        split: paid.split,
      });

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
      setTab("unlocked");
      setStep(3);
      setStatus("Payment verified. The feed is unlocked.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Payment failed");
    } finally {
      setBusy(false);
    }
  }

  const explorer =
    unlocked && typeof unlocked === "object" && unlocked !== null && "settlement" in unlocked
      ? (unlocked as { settlement: { explorer: string } }).settlement.explorer
      : receipt && typeof receipt === "object" && receipt !== null && "explorer" in receipt
        ? (receipt as { explorer: string }).explorer
        : null;

  return (
    <div>
      <PageHeader
        title="Paywalled API"
        copy="Request a protected endpoint, settle the split, and read the unlocked response."
      />

      <div className="grid gap-4 xl:grid-cols-[0.92fr_1.08fr]">
        <section className="glass min-w-0 p-5">
          <div className="text-xs text-slate-400">Endpoint</div>
          <div className="mt-1 rounded-2xl border border-white/8 bg-[#070b14]/70 px-3 py-2 text-sm">
            GET /api/x402/market-feed
          </div>

          <label className="mt-4 block text-xs text-slate-400">
            Split route
            <select className="field mt-1" value={route} onChange={(e) => setRoute(e.target.value)}>
              {SAMPLE_ROUTES.map((item) => (
                <option key={item.muxedAddress} value={item.muxedAddress}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>

          <div className="mt-4 rounded-2xl border border-white/8 bg-white/[0.03] p-3">
            <div className="flex items-center justify-between gap-3">
              <CopyPill value={selected.muxedAddress} />
              <span className="rounded-full bg-amber-400/10 px-2.5 py-1 text-xs tabular-nums text-amber-200">
                {formatXlm(selected.x402PriceStroops)} XLM
              </span>
            </div>
            <div className="mt-3">
              <SplitBar segments={selected.recipients.map((item) => ({ ...item }))} showLabels />
            </div>
          </div>

          <ol className="mt-5 space-y-2">
            {[
              { id: 1, label: "Request endpoint" },
              { id: 2, label: "Pay and settle split" },
              { id: 3, label: "Unlocked response" },
            ].map((item) => (
              <li key={item.id} className="flex items-center gap-3 rounded-2xl border border-white/8 px-3 py-2">
                <span
                  className={`grid h-7 w-7 place-items-center rounded-full text-xs ${
                    step >= item.id ? "bg-teal-300 text-teal-950" : "bg-white/8 text-slate-400"
                  }`}
                >
                  {item.id}
                </span>
                <span className="text-sm">{item.label}</span>
                {step === item.id && busy ? (
                  <motion.span
                    className="ml-auto h-2 w-2 rounded-full bg-amber-300"
                    animate={{ opacity: [0.3, 1, 0.3] }}
                    transition={{ duration: 1.1, repeat: Infinity }}
                  />
                ) : null}
              </li>
            ))}
          </ol>

          <div className="mt-5 flex flex-wrap gap-2">
            <button disabled={busy} onClick={() => void sendRequest()} className="btn-secondary text-sm">
              Request Endpoint
            </button>
            <button disabled={busy} onClick={() => void payAndUnlock()} className="btn-primary text-sm">
              Pay & Settle Split
            </button>
          </div>
          {status ? <p className="mt-3 text-sm text-slate-400">{status}</p> : null}
        </section>

        <section className="glass min-w-0 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex gap-1 rounded-full bg-white/[0.04] p-1">
              {(
                [
                  ["challenge", "Challenge 402"],
                  ["receipt", "Settlement Receipt"],
                  ["unlocked", "Unlocked JSON"],
                ] as Array<[Tab, string]>
              ).map(([id, label]) => (
                <button
                  key={id}
                  onClick={() => setTab(id)}
                  className={`relative rounded-full px-3 py-1.5 text-xs ${tab === id ? "text-white" : "text-slate-400"}`}
                >
                  {tab === id ? (
                    <motion.span layoutId="x402-tab" className="absolute inset-0 rounded-full bg-white/10" />
                  ) : null}
                  <span className="relative">{label}</span>
                </button>
              ))}
            </div>
            <button
              className="text-xs text-slate-400 hover:text-white"
              onClick={() => {
                if (viewer) void navigator.clipboard.writeText(JSON.stringify(viewer, null, 2));
              }}
            >
              Copy
            </button>
          </div>
          <pre className="mt-4 max-h-[520px] max-w-full overflow-auto rounded-2xl bg-[#070b14]/80 p-4 text-[11px] leading-5 text-slate-300 mono whitespace-pre-wrap break-all">
            {viewer ? JSON.stringify(viewer, null, 2) : "Request the endpoint to inspect the payment challenge."}
          </pre>
          {explorer ? (
            <a className="mt-3 inline-block text-sm text-teal-300" href={explorer} target="_blank" rel="noreferrer">
              Open Stellar Expert receipt
            </a>
          ) : null}
        </section>
      </div>
    </div>
  );
}
