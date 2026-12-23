"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { AddressField } from "@/components/address-field";
import { CopyPill } from "@/components/copy-pill";
import { SplitBar } from "@/components/split-bar";
import { PageHeader } from "@/components/ui";
import { SAMPLE_ROUTES } from "@/lib/stellar-config";

type InspectResult = {
  address: string;
  checksumValid: boolean;
  versionByte: number;
  payloadHex: string;
  contractId: string;
  matchesRouter: boolean;
  muxedId: string;
  tenantId: number;
  ruleId: number;
  highBits: string;
  lowBits: string;
  rule: { label: string; recipients: Array<{ role: string; bps: number; address: string }> } | null;
  lookupError?: string;
  error?: string;
};

const CHIPS = [
  { label: "Atlas Studio", address: SAMPLE_ROUTES[0].muxedAddress },
  { label: "Atlas API", address: SAMPLE_ROUTES[1].muxedAddress },
  { label: "Northwind", address: SAMPLE_ROUTES[2].muxedAddress },
];

export default function DecoderPage() {
  return (
    <Suspense fallback={<div className="text-sm text-slate-400">Loading decoder…</div>}>
      <DecoderInner />
    </Suspense>
  );
}

function DecoderInner() {
  const params = useSearchParams();
  const [address, setAddress] = useState(params.get("address") || SAMPLE_ROUTES[0].muxedAddress);
  const [result, setResult] = useState<InspectResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function inspect(value = address) {
    setError(null);
    const res = await fetch(`/api/inspect?address=${encodeURIComponent(value)}`);
    const data = await res.json();
    if (!res.ok) {
      setResult(null);
      setError(data.error?.includes("Invalid") ? "That address could not be decoded." : data.error || "Unable to decode address");
      return;
    }
    setResult(data);
  }

  useEffect(() => {
    let cancelled = false;
    void fetch(`/api/inspect?address=${encodeURIComponent(address)}`)
      .then(async (res) => {
        const data = await res.json();
        if (cancelled) return;
        if (!res.ok) {
          setResult(null);
          setError(data.error?.includes("Invalid") ? "That address could not be decoded." : data.error || "Unable to decode address");
          return;
        }
        setResult(data);
      })
      .catch(() => {
        if (!cancelled) setError("Unable to decode address");
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div>
      <PageHeader
        title="Decode a payment address"
        copy="Paste a SubRoute address to verify it and recover the tenant, rule, and live split."
      />

      <div className="glass p-5">
        <div className="flex flex-col gap-3 lg:flex-row">
          <AddressField
            className="flex-1"
            value={address}
            onChange={setAddress}
            placeholder="Paste a payment address"
          />
          <button onClick={() => void inspect()} className="btn-primary text-sm">
            Decode
          </button>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {CHIPS.map((route) => (
            <button
              key={route.address}
              onClick={() => {
                setAddress(route.address);
                void inspect(route.address);
              }}
              className={`rounded-full border px-3 py-1 text-xs ${
                address === route.address
                  ? "border-teal-300/40 bg-teal-300/10 text-teal-200"
                  : "border-white/10 text-slate-400 hover:text-white"
              }`}
            >
              {route.label}
            </button>
          ))}
        </div>
        {error ? <p className="mt-3 text-sm text-rose-300">{error}</p> : null}
      </div>

      {result ? (
        <div className="mt-4 grid gap-4 xl:grid-cols-[1.15fr_0.85fr]">
          <section className="glass p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-lg font-semibold tracking-tight">Address anatomy</h2>
              <span className="rounded-full bg-emerald-400/10 px-2.5 py-1 text-xs text-emerald-300">
                {result.checksumValid ? "Verified" : "Invalid"}
              </span>
            </div>
            <div className="mt-4 flex h-12 overflow-hidden rounded-2xl border border-white/8">
              <Segment width="8%" color="#2DD4BF" label="W" />
              <Segment width="52%" color="#6366F1" label="Contract" />
              <Segment width="16%" color="#38BDF8" label="Tenant" />
              <Segment width="16%" color="#F59E0B" label="Rule" />
              <Segment width="8%" color="#F472B6" label="CRC" />
            </div>
            <dl className="mt-5 grid gap-3 sm:grid-cols-2">
              <Fact label="Version" value="W" />
              <Fact label="Checksum" value={result.checksumValid ? "CRC16 verified" : "Failed"} />
              <div className="sm:col-span-2">
                <div className="text-xs text-slate-400">Base contract</div>
                <div className="mt-1">
                  <CopyPill value={result.contractId} lead={6} tail={4} />
                </div>
              </div>
              <Fact label="Tenant ID" value={String(result.tenantId)} />
              <Fact label="Rule ID" value={String(result.ruleId)} />
            </dl>
            <div className="mt-5 grid gap-3">
              <BitRow label="Tenant · high 32 bits" bits={result.highBits} />
              <BitRow label="Rule · low 32 bits" bits={result.lowBits} />
            </div>
          </section>

          <section className="glass p-5">
            <h2 className="font-display text-lg font-semibold tracking-tight">Linked split</h2>
            {result.rule ? (
              <div className="mt-4">
                <div className="font-medium">{result.rule.label}</div>
                <div className="mt-4">
                  <SplitBar segments={result.rule.recipients} showLabels />
                </div>
                <div className="mt-4 space-y-2">
                  {result.rule.recipients.map((recipient) => (
                    <div key={recipient.address} className="flex items-center justify-between gap-3 rounded-xl border border-white/8 px-3 py-2">
                      <span className="text-sm capitalize">{recipient.role}</span>
                      <CopyPill value={recipient.address} />
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <p className="mt-3 text-sm text-slate-400">{result.lookupError || "No split is stored for this address."}</p>
            )}
          </section>
        </div>
      ) : null}
    </div>
  );
}

function Segment({ width, color, label }: { width: string; color: string; label: string }) {
  return (
    <div className="grid place-items-center text-[10px] font-medium text-[#041016]" style={{ width, background: color }}>
      {label}
    </div>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-xs text-slate-400">{label}</div>
      <div className="mt-1 text-sm tabular-nums">{value}</div>
    </div>
  );
}

function BitRow({ label, bits }: { label: string; bits: string }) {
  return (
    <div>
      <div className="text-xs text-slate-400">{label}</div>
      <div className="mt-2 grid grid-cols-8 gap-1">
        {bits.match(/.{1,4}/g)?.map((chunk, index) => (
          <div key={`${chunk}-${index}`} className="rounded-md bg-white/5 px-1 py-1 text-center mono text-[10px] text-slate-300">
            {chunk}
          </div>
        ))}
      </div>
    </div>
  );
}
