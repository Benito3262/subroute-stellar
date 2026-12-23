"use client";

import { useEffect, useState } from "react";
import { AnimatedNumber } from "@/components/animated-number";
import { CopyPill } from "@/components/copy-pill";
import { EmptyState, PageHeader } from "@/components/ui";
import { useWallet } from "@/components/wallet-provider";
import { formatXlm, shortenAddress } from "@/lib/format";
import { explorerAccount, explorerTx } from "@/lib/stellar-config";
import type { SplitRecord, SplitRule } from "@/lib/types";

export default function WalletPage() {
  const wallet = useWallet();
  const [rules, setRules] = useState<SplitRule[]>([]);
  const [splits, setSplits] = useState<SplitRecord[]>([]);
  const [payTx, setPayTx] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void Promise.all([
      fetch("/api/routes").then((r) => r.json()),
      fetch("/api/splits").then((r) => r.json()),
    ]).then(([routeData, splitData]) => {
      setRules(routeData.rules ?? []);
      setSplits(splitData.splits ?? []);
    });
  }, [payTx]);

  const myRules = rules.filter((rule) => rule.owner === wallet.publicKey);
  const mySplits = splits.filter((split) => split.payer === wallet.publicKey);
  const balance = Number(wallet.balance ?? 0);

  async function sendTestPayment() {
    setBusy(true);
    setStatus("Sending a Testnet payment…");
    try {
      if (wallet.kind !== "sandbox") await wallet.connectSandbox();
      const res = await fetch("/api/sandbox/execute", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "route",
          muxedId: "4294967297",
          amount: "10000000",
          memoRef: `wallet-${crypto.randomUUID()}`,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Payment failed");
      setPayTx(data.explorer);
      setStatus("Settled 1.00 XLM through Atlas Studio Revenue.");
      await wallet.refreshBalance();
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Payment failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeader
        title="Wallet"
        copy="Connect a Stellar wallet or create a funded Testnet account to publish splits and settle payments."
      />

      <section className="glass p-6">
        <div className="text-sm text-slate-400">Available balance</div>
        <div className="mt-2 font-display text-4xl font-semibold tracking-tight">
          {wallet.balance ? <AnimatedNumber value={balance} decimals={2} suffix=" XLM" /> : "—"}
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {wallet.publicKey ? <CopyPill value={wallet.publicKey} lead={6} tail={4} /> : <span className="text-sm text-slate-400">No wallet connected</span>}
          {wallet.publicKey ? (
            <a className="text-xs text-teal-300" href={explorerAccount(wallet.publicKey)} target="_blank" rel="noreferrer">
              View account
            </a>
          ) : null}
        </div>
        <div className="mt-5 flex flex-wrap gap-2">
          <button onClick={() => void wallet.connectVarial()} className="btn-primary text-sm">
            Connect Varial / Freighter
          </button>
          <button onClick={() => void wallet.connectSandbox()} className="btn-secondary text-sm">
            {wallet.connecting ? "Funding wallet…" : "Instant Testnet Wallet"}
          </button>
          {wallet.publicKey ? (
            <button onClick={wallet.disconnect} className="btn-secondary text-sm">
              Disconnect
            </button>
          ) : null}
        </div>
        {wallet.error ? <p className="mt-3 text-sm text-rose-300">{wallet.error}</p> : null}
      </section>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <section className="glass p-5">
          <h2 className="font-display text-lg font-semibold tracking-tight">Send Test Payment</h2>
          <p className="mt-2 text-sm leading-6 text-slate-400">
            Route 1.00 XLM through Atlas Studio Revenue and watch the split settle on Testnet.
          </p>
          <button disabled={busy} onClick={() => void sendTestPayment()} className="btn-primary mt-4 text-sm">
            {busy ? "Settling…" : "Send Test Payment"}
          </button>
          {status ? <p className="mt-3 text-sm text-slate-400">{status}</p> : null}
          {payTx ? (
            <a className="mt-2 inline-block text-sm text-teal-300" href={payTx} target="_blank" rel="noreferrer">
              View settlement
            </a>
          ) : null}
        </section>

        <section className="glass p-5">
          <h2 className="font-display text-lg font-semibold tracking-tight">Published splits</h2>
          <div className="mt-3 space-y-2">
            {myRules.length ? (
              myRules.map((rule) => (
                <div key={rule.muxed_id} className="flex items-center justify-between gap-3 rounded-xl border border-white/8 px-3 py-2">
                  <span className="text-sm">{rule.label}</span>
                  {rule.muxedAddress ? <CopyPill value={rule.muxedAddress} /> : null}
                </div>
              ))
            ) : (
              <EmptyState title="No splits yet" copy="Publish a split from this wallet to see it here." />
            )}
          </div>
        </section>
      </div>

      <section className="glass mt-4 p-5">
        <h2 className="font-display text-lg font-semibold tracking-tight">Settlement history</h2>
        <div className="mt-3 space-y-2">
          {mySplits.length ? (
            mySplits.map((split) => (
              <div key={`${split.ledger}-${split.memo_ref}`} className="flex items-center justify-between gap-3 rounded-xl border border-white/8 px-3 py-2 text-sm">
                <div>
                  <div className="tabular-nums">{formatXlm(split.amount)} XLM</div>
                  <div className="text-xs text-slate-400">{shortenAddress(split.payer)}</div>
                </div>
                {split.txHash ? (
                  <a className="text-xs text-teal-300" href={explorerTx(split.txHash)} target="_blank" rel="noreferrer">
                    Stellar Expert
                  </a>
                ) : (
                  <span className="text-xs text-slate-400">Settled</span>
                )}
              </div>
            ))
          ) : (
            <EmptyState title="No settlements yet" copy="Payments from this wallet will appear here." />
          )}
        </div>
      </section>
    </div>
  );
}
