"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import { AnimatedNumber } from "@/components/animated-number";
import { CopyPill } from "@/components/copy-pill";
import { FlowVisualizer } from "@/components/flow-visualizer";
import { SplitBar } from "@/components/split-bar";
import { EmptyState } from "@/components/ui";
import { VolumeChart } from "@/components/volume-chart";
import { formatXlm, shortenAddress } from "@/lib/format";
import { explorerTx, SAMPLE_ROUTES } from "@/lib/stellar-config";
import type { RoutesResponse, SplitsResponse } from "@/lib/types";

export default function DashboardPage() {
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
  const featured = routes?.rules?.[0] ?? {
    ...SAMPLE_ROUTES[0],
    recipients: SAMPLE_ROUTES[0].recipients.map((item) => ({ ...item })),
    muxedAddress: SAMPLE_ROUTES[0].muxedAddress,
    label: SAMPLE_ROUTES[0].label,
  };
  const routeNames = useMemo(() => {
    const map = new Map<string, string>();
    for (const rule of routes?.rules ?? []) map.set(rule.muxed_id, rule.label);
    return map;
  }, [routes]);

  return (
    <div className="space-y-6">
      <section className="grid gap-4 xl:grid-cols-[1.05fr_0.95fr]">
        <div className="glass p-6 lg:p-7">
          <div className="text-sm text-teal-300">Settled on Stellar</div>
          <div className="mt-3 font-display text-4xl font-semibold tracking-tight md:text-5xl">
            {stats ? <AnimatedNumber value={Number(stats.total_routed) / 10_000_000} decimals={2} suffix=" XLM" /> : "—"}
          </div>
          <p className="mt-3 max-w-xl text-sm leading-6 text-slate-400">
            One payment address. Every recipient is paid in the same ledger close.
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            <Link href="/routes" className="btn-primary text-sm">
              Create Split
            </Link>
            <Link href="/x402" className="btn-secondary text-sm">
              Try x402 Paywall
            </Link>
          </div>
        </div>
        <div className="glass p-4">
          <div className="mb-3 flex items-center justify-between px-1">
            <div className="text-sm font-medium">{featured.label}</div>
            <CopyPill value={featured.muxedAddress ?? SAMPLE_ROUTES[0].muxedAddress} />
          </div>
          <FlowVisualizer
            address={featured.muxedAddress ?? SAMPLE_ROUTES[0].muxedAddress}
            recipients={featured.recipients}
          />
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Metric label="Total routed" value={stats ? Number(stats.total_routed) / 10_000_000 : 0} suffix=" XLM" decimals={2} />
        <Metric label="Active routes" value={stats?.rule_count ?? 0} />
        <Metric label="Atomic settlements" value={stats?.split_count ?? 0} />
        <Metric label="Settlement speed" value={5} prefix="~" suffix="s" />
      </section>

      <section className="glass p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold tracking-tight">Volume and split breakdown</h2>
          <span className="text-xs text-slate-400">{routes?.source === "chain" ? "Live from Testnet" : "Latest snapshot"}</span>
        </div>
        <VolumeChart rules={routes?.rules ?? []} splits={splits?.splits ?? []} />
      </section>

      <section className="grid gap-4 xl:grid-cols-[1.15fr_0.85fr]">
        <div className="glass p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold tracking-tight">Active routes</h2>
            <Link href="/routes" className="text-sm text-teal-300">
              Manage splits
            </Link>
          </div>
          <div className="space-y-3">
            {(routes?.rules ?? []).map((rule) => (
              <motion.div
                key={rule.muxed_id}
                whileHover={{ y: -3 }}
                className="rounded-2xl border border-white/8 bg-white/[0.03] p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-medium">{rule.label}</div>
                    <div className="mt-1 text-xs text-slate-400">{rule.recipients.length} recipients</div>
                  </div>
                  <div className="text-right text-sm tabular-nums text-slate-200">
                    {formatXlm(rule.total_routed)} XLM
                  </div>
                </div>
                <div className="mt-3">
                  <SplitBar segments={rule.recipients} showLabels />
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  {rule.muxedAddress ? <CopyPill value={rule.muxedAddress} /> : null}
                  <div className="flex gap-2">
                    <Link href={`/inspector?address=${rule.muxedAddress ?? ""}`} className="text-xs text-slate-300 hover:text-white">
                      Inspect
                    </Link>
                    <Link href={`/x402?route=${encodeURIComponent(rule.muxedAddress ?? "")}`} className="text-xs text-teal-300">
                      Pay
                    </Link>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>

        <div className="glass p-5">
          <h2 className="font-display text-lg font-semibold tracking-tight">Recent settlements</h2>
          <div className="mt-4 space-y-3">
            {(splits?.splits ?? []).length ? (
              (splits?.splits ?? []).map((split) => (
                <div key={`${split.muxed_id}-${split.ledger}-${split.memo_ref}`} className="rounded-2xl border border-white/8 bg-white/[0.03] p-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium">
                        {routeNames.get(split.muxed_id) ?? "Split settlement"}
                      </div>
                      <div className="mt-1 text-xs text-slate-400">{shortenAddress(split.payer)}</div>
                    </div>
                    <div className="text-sm tabular-nums">{formatXlm(split.amount)} XLM</div>
                  </div>
                  {split.txHash ? (
                    <a
                      href={explorerTx(split.txHash)}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-2 inline-flex items-center gap-1 text-xs text-teal-300"
                    >
                      View on Stellar Expert
                      <ArrowUpRight size={12} />
                    </a>
                  ) : null}
                </div>
              ))
            ) : (
              <EmptyState title="No settlements yet" copy="Pay a route to see the first atomic split land here." />
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

function Metric({
  label,
  value,
  suffix = "",
  prefix = "",
  decimals = 0,
}: {
  label: string;
  value: number;
  suffix?: string;
  prefix?: string;
  decimals?: number;
}) {
  return (
    <div className="glass p-4">
      <div className="text-xs text-slate-400">{label}</div>
      <div className="mt-2 font-display text-2xl font-semibold tracking-tight">
        {prefix}
        <AnimatedNumber value={value} decimals={decimals} suffix={suffix} />
      </div>
    </div>
  );
}
