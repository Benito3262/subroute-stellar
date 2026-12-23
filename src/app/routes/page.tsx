"use client";

import { useEffect, useMemo, useState } from "react";
import { PageHeader } from "@/components/ui";
import { useWallet } from "@/components/wallet-provider";
import { encodeMuxedContract, packMuxedId } from "@/lib/muxed";
import { CONTRACT_ID, explorerTx } from "@/lib/stellar-config";
import type { SplitRecipient, SplitRule } from "@/lib/types";

const emptyRecipient = (): SplitRecipient => ({ address: "", bps: 0, role: "collaborator" });

export default function RoutesPage() {
  const wallet = useWallet();
  const [rules, setRules] = useState<SplitRule[]>([]);
  const [tenantId, setTenantId] = useState(3);
  const [ruleId, setRuleId] = useState(1);
  const [label, setLabel] = useState("Harbor Creator Split");
  const [recipients, setRecipients] = useState<SplitRecipient[]>([
    { address: "", bps: 7000, role: "primary" },
    { address: "", bps: 2000, role: "affiliate" },
    { address: "", bps: 1000, role: "treasury" },
  ]);
  const [status, setStatus] = useState<string | null>(null);
  const [tx, setTx] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void fetch("/api/routes")
      .then((r) => r.json())
      .then((data) => setRules(data.rules ?? []));
  }, []);

  const bpsTotal = recipients.reduce((sum, item) => sum + Number(item.bps || 0), 0);
  const preview = useMemo(() => {
    try {
      return encodeMuxedContract(CONTRACT_ID, packMuxedId(tenantId, ruleId));
    } catch {
      return "";
    }
  }, [tenantId, ruleId]);

  function updateRecipient(index: number, patch: Partial<SplitRecipient>) {
    setRecipients((current) => current.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  }

  async function register(useSandbox: boolean) {
    setBusy(true);
    setStatus(null);
    setTx(null);
    try {
      if (bpsTotal !== 10000) throw new Error("Recipient bps must sum to 10,000");
      if (recipients.some((item) => !item.address.startsWith("G") && !item.address.startsWith("C"))) {
        throw new Error("Each recipient needs a G... or C... address");
      }

      if (useSandbox || wallet.kind === "sandbox" || !wallet.publicKey) {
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
        if (!res.ok) throw new Error(data.error || "Register failed");
        setTx(data.explorer);
        setStatus("Route registered on Stellar Testnet.");
      } else {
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
        setStatus("Route registered with the connected wallet.");
      }

      const refreshed = await fetch("/api/routes").then((r) => r.json());
      setRules(refreshed.rules ?? []);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Unable to register route");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeader
        kicker="Merchant console"
        title="Build a split rule and mint its W... route."
        copy="Allocate 10,000 bps across collaborators, preview the deterministic muxed address, then register the rule on the shared router."
      />

      <div className="grid gap-4 xl:grid-cols-[1.05fr_0.95fr]">
        <section className="panel p-5">
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="text-xs text-[#8d97a6]">
              Tenant ID
              <input className="mt-1 w-full rounded-xl bg-[#0c1016] border border-white/8 px-3 py-2 text-sm text-white" type="number" value={tenantId} onChange={(e) => setTenantId(Number(e.target.value))} />
            </label>
            <label className="text-xs text-[#8d97a6]">
              Rule ID
              <input className="mt-1 w-full rounded-xl bg-[#0c1016] border border-white/8 px-3 py-2 text-sm text-white" type="number" value={ruleId} onChange={(e) => setRuleId(Number(e.target.value))} />
            </label>
            <label className="text-xs text-[#8d97a6]">
              Label
              <input className="mt-1 w-full rounded-xl bg-[#0c1016] border border-white/8 px-3 py-2 text-sm text-white" value={label} onChange={(e) => setLabel(e.target.value)} />
            </label>
          </div>

          <div className="mt-5 space-y-3">
            {recipients.map((recipient, index) => (
              <div key={index} className="rounded-2xl border border-white/8 p-3">
                <div className="grid gap-2 sm:grid-cols-[1fr_90px_120px]">
                  <input
                    placeholder="Recipient G... or C..."
                    className="rounded-xl bg-[#0c1016] border border-white/8 px-3 py-2 text-sm"
                    value={recipient.address}
                    onChange={(e) => updateRecipient(index, { address: e.target.value.trim() })}
                  />
                  <input
                    type="number"
                    className="rounded-xl bg-[#0c1016] border border-white/8 px-3 py-2 text-sm"
                    value={recipient.bps}
                    onChange={(e) => updateRecipient(index, { bps: Number(e.target.value) })}
                  />
                  <input
                    className="rounded-xl bg-[#0c1016] border border-white/8 px-3 py-2 text-sm"
                    value={recipient.role}
                    onChange={(e) => updateRecipient(index, { role: e.target.value })}
                  />
                </div>
                <div className="mt-2 h-1.5 rounded-full bg-white/6 overflow-hidden">
                  <div className="h-full bg-[#7ee0d0]" style={{ width: `${Math.min(100, recipient.bps / 100)}%` }} />
                </div>
              </div>
            ))}
          </div>

          <div className="mt-3 flex items-center justify-between text-xs">
            <button className="text-[#7ee0d0]" onClick={() => setRecipients((current) => [...current, emptyRecipient()])}>
              Add recipient
            </button>
            <span className={bpsTotal === 10000 ? "text-[#8ee0a8]" : "text-[#ff8b8b]"}>{bpsTotal} / 10,000 bps</span>
          </div>

          <div className="mt-5 rounded-2xl bg-[#0c1016] border border-white/8 p-3">
            <div className="text-[11px] uppercase tracking-[0.16em] text-[#8d97a6]">Deterministic W... preview</div>
            <div className="mt-2 mono text-xs break-all text-[#9bb7ff]">{preview}</div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <button
              disabled={busy}
              onClick={() => void register(false)}
              className="rounded-full bg-[#7ee0d0] text-[#08110f] px-4 py-2 text-sm font-medium disabled:opacity-60"
            >
              {busy ? "Submitting…" : "Register with wallet"}
            </button>
            <button
              disabled={busy}
              onClick={() => void register(true)}
              className="rounded-full border border-white/10 px-4 py-2 text-sm"
            >
              1-click Testnet sandbox
            </button>
          </div>
          {status ? <p className="mt-3 text-sm text-[#8d97a6]">{status}</p> : null}
          {tx ? (
            <a className="mt-2 inline-block text-sm text-[#7ee0d0]" href={tx} target="_blank" rel="noreferrer">
              View transaction
            </a>
          ) : null}
        </section>

        <section className="panel p-5">
          <h2 className="text-sm font-medium">Registered routes</h2>
          <div className="mt-4 space-y-3">
            {rules.map((rule) => (
              <div key={rule.muxed_id} className="rounded-2xl border border-white/8 p-4">
                <div className="flex justify-between gap-3">
                  <div className="font-medium">{rule.label}</div>
                  <div className="text-xs text-[#8d97a6]">{rule.recipients.length} recipients</div>
                </div>
                <div className="mt-2 mono text-[11px] break-all text-[#9bb7ff]">{rule.muxedAddress}</div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {rule.recipients.map((recipient) => (
                    <span key={recipient.address} className="rounded-full bg-white/5 px-2 py-1 text-[11px] text-[#8d97a6]">
                      {recipient.role} {(recipient.bps / 100).toFixed(0)}%
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
