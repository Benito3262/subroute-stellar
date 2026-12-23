"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import QRCode from "qrcode";
import { AddressField } from "@/components/address-field";
import { CopyPill } from "@/components/copy-pill";
import { SplitBar } from "@/components/split-bar";
import { PageHeader } from "@/components/ui";
import { useWallet } from "@/components/wallet-provider";
import { SPLIT_COLORS, formatXlm } from "@/lib/format";
import { encodeMuxedContract, packMuxedId } from "@/lib/muxed";
import { CONTRACT_ID, SAMPLE_ROUTES } from "@/lib/stellar-config";
import type { SplitRecipient, SplitRule } from "@/lib/types";

const emptyRecipient = (): SplitRecipient => ({ address: "", bps: 0, role: "collaborator" });

export default function SplitsPage() {
  const wallet = useWallet();
  const [rules, setRules] = useState<SplitRule[]>([]);
  const [tenantId, setTenantId] = useState(3);
  const [ruleId, setRuleId] = useState(1);
  const [label, setLabel] = useState("Harbor Creator Split");
  const [recipients, setRecipients] = useState<SplitRecipient[]>(
    SAMPLE_ROUTES[0].recipients.map((item) => ({ ...item })),
  );
  const [status, setStatus] = useState<string | null>(null);
  const [tx, setTx] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const [qr, setQr] = useState<string>("");

  useEffect(() => {
    void fetch("/api/routes")
      .then((r) => r.json())
      .then((data) => {
        const nextRules = (data.rules ?? []) as SplitRule[];
        setRules(nextRules);
        const used = new Set(nextRules.map((rule) => `${rule.tenant_id}:${rule.rule_id}`));
        const nextTenant = 3;
        let nextRule = 1;
        while (used.has(`${nextTenant}:${nextRule}`)) nextRule += 1;
        setTenantId(nextTenant);
        setRuleId(nextRule);
      });
  }, []);

  const bpsTotal = recipients.reduce((sum, item) => sum + Number(item.bps || 0), 0);
  const preview = useMemo(() => {
    try {
      return encodeMuxedContract(CONTRACT_ID, packMuxedId(tenantId, ruleId));
    } catch {
      return "";
    }
  }, [tenantId, ruleId]);

  useEffect(() => {
    if (!preview) return;
    void QRCode.toDataURL(preview, {
      margin: 1,
      width: 168,
      color: { dark: "#07111f", light: "#f8fafc" },
    }).then(setQr);
  }, [preview]);

  function updateRecipient(index: number, patch: Partial<SplitRecipient>) {
    setRecipients((current) => current.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  }

  function rebalance(index: number, nextBps: number) {
    setRecipients((current) => {
      const copy = current.map((item) => ({ ...item }));
      copy[index].bps = Math.max(0, Math.min(10000, nextBps));
      return copy;
    });
  }

  async function publish() {
    setBusy(true);
    setStatus(null);
    setTx(null);
    try {
      if (bpsTotal !== 10000) throw new Error("Shares must add up to 100%");
      if (recipients.some((item) => !item.address.startsWith("G") && !item.address.startsWith("C"))) {
        throw new Error("Each recipient needs a Stellar account or contract address");
      }

      if (wallet.kind === "varial" && wallet.publicKey) {
        const built = await fetch("/api/tx/build", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            publicKey: wallet.publicKey,
            action: "register",
            tenantId,
            ruleId,
            label,
            recipients,
          }),
        }).then((r) => r.json());
        if (built.error) throw new Error(built.error);
        const varial = await import("@stellar/varial-sdk");
        const signed = await varial.signTransaction(built.xdr, {
          networkPassphrase: built.networkPassphrase,
          address: wallet.publicKey,
        });
        if (signed.error || !signed.signedTxXdr) {
          throw new Error(signed.error?.message || "Signature cancelled");
        }
        const submitted = await fetch("/api/tx/submit", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ signedXdr: signed.signedTxXdr }),
        }).then((r) => r.json());
        if (submitted.error) throw new Error(submitted.error);
        setTx(submitted.explorer);
        setStatus("Split published with your wallet.");
      } else {
        if (!wallet.publicKey) await wallet.connectSandbox();
        const res = await fetch("/api/sandbox/execute", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "register",
            tenantId,
            ruleId,
            label,
            recipients,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Unable to publish split");
        setTx(data.explorer);
        setStatus("Split published on Stellar Testnet.");
      }

      const refreshed = await fetch("/api/routes").then((r) => r.json());
      setRules(refreshed.rules ?? []);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Unable to publish split");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeader
        title="Build a split"
        copy="Name the route, set each recipient’s share, and publish a payment address that settles atomically."
      />

      <div className="grid gap-4 xl:grid-cols-[1.08fr_0.92fr]">
        <section className="glass p-5">
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="text-xs text-slate-400">
              Route name
              <input className="field mt-1" value={label} onChange={(e) => setLabel(e.target.value)} />
            </label>
            <label className="text-xs text-slate-400">
              Tenant ID
              <input className="field mt-1" type="number" value={tenantId} onChange={(e) => setTenantId(Number(e.target.value))} />
            </label>
            <label className="text-xs text-slate-400">
              Rule ID
              <input className="field mt-1" type="number" value={ruleId} onChange={(e) => setRuleId(Number(e.target.value))} />
            </label>
          </div>

          <div className="mt-5">
            <SplitBar segments={recipients} showLabels />
            <div className={`mt-2 text-xs tabular-nums ${bpsTotal === 10000 ? "text-emerald-300" : "text-rose-300"}`}>
              {(bpsTotal / 100).toFixed(1)}% allocated
            </div>
          </div>

          <div className="mt-4 space-y-2">
            {recipients.map((recipient, index) => (
              <div key={index} className="rounded-2xl border border-white/8 bg-white/[0.03] p-3">
                <div className="grid gap-2 sm:grid-cols-[1fr_116px_110px]">
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: SPLIT_COLORS[index % SPLIT_COLORS.length] }} />
                    <AddressField
                      placeholder="Recipient address"
                      value={recipient.address}
                      onChange={(address) => updateRecipient(index, { address })}
                    />
                  </div>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={10000}
                    aria-label="Share in basis points"
                    className="field bps-input tabular-nums text-center"
                    value={recipient.bps}
                    onChange={(e) => rebalance(index, Number(e.target.value))}
                  />
                  <input
                    className="field"
                    value={recipient.role}
                    onChange={(e) => updateRecipient(index, { role: e.target.value })}
                  />
                </div>
                <input
                  type="range"
                  min={0}
                  max={10000}
                  step={50}
                  value={recipient.bps}
                  onChange={(e) => rebalance(index, Number(e.target.value))}
                  className="mt-2 w-full"
                />
              </div>
            ))}
          </div>

          <div className="mt-3 flex items-center justify-between text-xs">
            <button className="text-teal-300" onClick={() => setRecipients((current) => [...current, emptyRecipient()])}>
              Add recipient
            </button>
            <span className="text-slate-400">Adjust shares until they total 100%</span>
          </div>

          <div className="mt-5 rounded-2xl border border-white/8 bg-[#070b14]/70 p-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-sm font-medium">Payment address</div>
                <p className="mt-1 text-xs text-slate-400">This address is derived from the tenant and rule IDs.</p>
              </div>
              <button className="text-xs text-teal-300" onClick={() => setShowQr((value) => !value)}>
                {showQr ? "Hide QR" : "Show QR"}
              </button>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              {preview ? <CopyPill value={preview} lead={6} tail={4} /> : null}
              {showQr && qr ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={qr} alt="Payment address QR code" className="h-28 w-28 rounded-xl bg-white p-1" />
              ) : null}
            </div>
          </div>

          <div className="mt-4">
            <button disabled={busy} onClick={() => void publish()} className="btn-primary text-sm">
              {busy ? "Publishing…" : "Publish Split"}
            </button>
          </div>
          {status ? <p className="mt-3 text-sm text-slate-400">{status}</p> : null}
          {tx ? (
            <a className="mt-2 inline-block text-sm text-teal-300" href={tx} target="_blank" rel="noreferrer">
              View transaction
            </a>
          ) : null}
        </section>

        <section className="glass p-5">
          <h2 className="font-display text-lg font-semibold tracking-tight">Your active splits</h2>
          <div className="mt-4 space-y-3">
            {rules.map((rule) => (
              <div key={rule.muxed_id} className="rounded-2xl border border-white/8 bg-white/[0.03] p-4">
                <div className="flex justify-between gap-3">
                  <div className="font-medium">{rule.label}</div>
                  <div className="text-xs text-slate-400">{rule.recipients.length} recipients</div>
                </div>
                <div className="mt-1 text-xs tabular-nums text-slate-400">{formatXlm(rule.total_routed)} XLM routed</div>
                <div className="mt-3">
                  <SplitBar segments={rule.recipients} showLabels />
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  {rule.muxedAddress ? <CopyPill value={rule.muxedAddress} /> : null}
                  <div className="flex gap-3 text-xs">
                    <Link href={`/inspector?address=${rule.muxedAddress ?? ""}`} className="text-slate-300 hover:text-white">
                      Inspect
                    </Link>
                    <Link href={`/x402?route=${encodeURIComponent(rule.muxedAddress ?? "")}`} className="text-teal-300">
                      Pay
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
