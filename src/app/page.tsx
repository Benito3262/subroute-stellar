"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { PageHeader, StatCard, shorten } from "@/components/ui";
import { explorerTx, stroopsToXlm } from "@/lib/stellar-config";
import type { RoutesResponse, SplitsResponse } from "@/lib/types";

export default function OverviewPage() {
  const [routes, setRoutes] = useState<RoutesResponse | null>(null);
  const [splits, setSplits] = useState<SplitsResponse | null>(null);

  useEffect(() => {
    void Promise.all([
      fetch("/api/routes").then((r) => r.json()),
      fetch("/api/splits").then((r) => r.json()),
    ]).then(([routeData, splitData]) => {
      setRoutes(routeData);
      setSplits(splitData);
    });
  }, []);

  const stats = routes?.stats;

  return (
    <div>
      <PageHeader
        kicker="Overview"
        title="One contract. Unlimited tenant routes."
        copy="SubRoute packs a 64-bit tenant and rule into a CAP-0084 W... address, then settles x402 payments with an atomic on-chain split."
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total routed" value={stats ? `${stroopsToXlm(stats.total_routed)} XLM` : "—"} hint="Native SAC on Testnet" />
        <StatCard label="Active W... routes" value={stats ? String(stats.rule_count) : "—"} hint={`${stats?.tenant_count ?? 0} tenants`} />
        <StatCard label="Splits settled" value={stats ? String(stats.split_count) : "—"} hint="Atomic ledger close" />
        <StatCard label="Avg finality" value="~5s" hint="Stellar Testnet close" />
      </div>

      <div className="mt-6 grid gap-4 xl:grid-cols-[1.1fr_0.9fr]">
        <section className="panel p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-medium">Featured live routes</h2>
            <Link href="/routes" className="text-xs text-[#7ee0d0]">Open console</Link>
          </div>
          <div className="mt-4 space-y-3">
            {(routes?.rules ?? []).map((rule) => (
              <Link
                key={rule.muxed_id}
                href={`/inspector?address=${rule.muxedAddress ?? ""}`}
                className="block rounded-2xl border border-white/8 bg-white/2 p-4 hover:border-[#7ee0d0]/40 transition"
              >
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="font-medium">{rule.label}</div>
                    <div className="mt-1 text-xs text-[#8d97a6]">
                      tenant {rule.tenant_id} · rule {rule.rule_id}
                    </div>
                  </div>
                  <div className="text-right text-xs text-[#8d97a6]">
                    {stroopsToXlm(rule.total_routed)} XLM
                  </div>
                </div>
                <div className="mt-3 mono text-[11px] text-[#9bb7ff] break-all">{rule.muxedAddress}</div>
              </Link>
            ))}
          </div>
        </section>

        <section className="panel p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-medium">Recent settlements</h2>
            <span className="text-xs text-[#8d97a6]">{routes?.source === "chain" ? "Live RPC" : "Cached"}</span>
          </div>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs text-[#8d97a6]">
                <tr>
                  <th className="pb-2 font-medium">Route</th>
                  <th className="pb-2 font-medium">Amount</th>
                  <th className="pb-2 font-medium">Memo</th>
                </tr>
              </thead>
              <tbody>
                {(splits?.splits ?? []).map((split) => (
                  <tr key={`${split.muxed_id}-${split.ledger}-${split.memo_ref}`} className="border-t border-white/6">
                    <td className="py-3">
                      <div>t{split.tenant_id}/r{split.rule_id}</div>
                      <div className="text-xs text-[#8d97a6]">{shorten(split.payer)}</div>
                    </td>
                    <td className="py-3">{stroopsToXlm(split.amount)} XLM</td>
                    <td className="py-3 text-xs">
                      {split.txHash ? (
                        <a className="text-[#7ee0d0]" href={explorerTx(split.txHash)} target="_blank" rel="noreferrer">
                          {split.memo_ref}
                        </a>
                      ) : (
                        split.memo_ref
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
