"use client";

import { useEffect, useState } from "react";
import { PageHeader, StatCard, shorten } from "@/components/ui";
import { useWallet } from "@/components/wallet-provider";
import { explorerAccount, explorerTx, stroopsToXlm } from "@/lib/stellar-config";
import type { SplitRecord, SplitRule } from "@/lib/types";

export default function ProfilePage() {
  const wallet = useWallet();
  const [rules, setRules] = useState<SplitRule[]>([]);
  const [splits, setSplits] = useState<SplitRecord[]>([]);
  const [demoTx, setDemoTx] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    void Promise.all([
      fetch("/api/routes").then((r) => r.json()),
      fetch("/api/splits").then((r) => r.json()),
    ]).then(([routeData, splitData]) => {
      setRules(routeData.rules ?? []);
      setSplits(splitData.splits ?? []);
    });
  }, []);

  const myRules = rules.filter((rule) => rule.owner === wallet.publicKey);
  const mySplits = splits.filter((split) => split.payer === wallet.publicKey);

  async function runDemoSplit() {
    setStatus("Executing a live Testnet split…");
    try {
      if (wallet.kind !== "sandbox") await wallet.connectSandbox();
      const res = await fetch("/api/sandbox/execute", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "route",
          muxedId: "4294967297",
          amount: "10000000",
          memoRef: `profile-${Date.now()}`,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Split failed");
      setDemoTx(data.explorer);
      setStatus(`Settled ${stroopsToXlm("10000000")} XLM through Atlas Studio Revenue.`);
      await wallet.refreshBalance();
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Demo split failed");
    }
  }

  return (
    <div>
      <PageHeader
        kicker="Wallet & account"
        title="Connect on-site, or use the Testnet sandbox."
        copy="Varial / Freighter opens as a browser popup. Judges can skip the extension and fund a Friendbot sandbox wallet in one click."
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard label="Connection" value={wallet.kind ?? "Disconnected"} />
        <StatCard label="XLM balance" value={wallet.balance ?? "—"} />
        <StatCard label="Account" value={wallet.publicKey ? shorten(wallet.publicKey, 5) : "—"} />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <section className="panel p-5">
          <h2 className="text-sm font-medium">Connect</h2>
          <div className="mt-4 flex flex-wrap gap-2">
            <button onClick={() => void wallet.connectVarial()} className="rounded-full bg-[#7ee0d0] text-[#08110f] px-4 py-2 text-sm font-medium">
              Connect Varial / Freighter
            </button>
            <button onClick={() => void wallet.connectSandbox()} className="rounded-full border border-white/10 px-4 py-2 text-sm">
              {wallet.connecting ? "Funding sandbox…" : "Create sandbox wallet"}
            </button>
            {wallet.publicKey ? (
              <button onClick={wallet.disconnect} className="rounded-full border border-white/10 px-4 py-2 text-sm">
                Disconnect
              </button>
            ) : null}
          </div>
          {wallet.error ? <p className="mt-3 text-sm text-[#ff8b8b]">{wallet.error}</p> : null}
          {wallet.publicKey ? (
            <a className="mt-3 inline-block text-sm text-[#7ee0d0] break-all" href={explorerAccount(wallet.publicKey)} target="_blank" rel="noreferrer">
              {wallet.publicKey}
            </a>
          ) : null}

          <div className="mt-6">
            <button onClick={() => void runDemoSplit()} className="rounded-full bg-white text-[#08110f] px-4 py-2 text-sm font-medium">
              Execute 1-click Testnet split
            </button>
            {status ? <p className="mt-3 text-sm text-[#8d97a6]">{status}</p> : null}
            {demoTx ? (
              <a className="mt-2 inline-block text-sm text-[#7ee0d0]" href={demoTx} target="_blank" rel="noreferrer">
                View settlement
              </a>
            ) : null}
          </div>
        </section>

        <section className="panel p-5">
          <h2 className="text-sm font-medium">Created routes</h2>
          <div className="mt-3 space-y-2">
            {myRules.length ? (
              myRules.map((rule) => (
                <div key={rule.muxed_id} className="rounded-xl border border-white/8 px-3 py-2 text-sm">
                  {rule.label}
                  <div className="mono text-[11px] text-[#8d97a6] break-all">{rule.muxedAddress}</div>
                </div>
              ))
            ) : (
              <p className="text-sm text-[#8d97a6]">No routes registered by this wallet yet.</p>
            )}
          </div>
          <h2 className="mt-6 text-sm font-medium">Personal history</h2>
          <div className="mt-3 space-y-2">
            {mySplits.length ? (
              mySplits.map((split) => (
                <div key={`${split.ledger}-${split.memo_ref}`} className="flex items-center justify-between text-sm">
                  <span>{split.memo_ref}</span>
                  {split.txHash ? (
                    <a className="text-[#7ee0d0] text-xs" href={explorerTx(split.txHash)} target="_blank" rel="noreferrer">
                      receipt
                    </a>
                  ) : (
                    <span className="text-xs text-[#8d97a6]">{stroopsToXlm(split.amount)} XLM</span>
                  )}
                </div>
              ))
            ) : (
              <p className="text-sm text-[#8d97a6]">No settlements from this wallet yet.</p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
