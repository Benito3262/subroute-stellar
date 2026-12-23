"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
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

export default function InspectorPage() {
  return (
    <Suspense fallback={<div className="text-sm text-[#8d97a6]">Loading inspector…</div>}>
      <InspectorInner />
    </Suspense>
  );
}

function InspectorInner() {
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
      setError(data.error || "Unable to decode address");
      return;
    }
    setResult(data);
  }

  useEffect(() => {
    void inspect(address);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div>
      <PageHeader
        kicker="CAP-0084 inspector"
        title="Decode a W... muxed contract address."
        copy="Paste any Protocol 30 muxed contract strkey to verify the checksum, recover the base C... router, and split the 64-bit ID into tenant and rule."
      />

      <div className="panel p-5">
        <div className="flex flex-col gap-3 lg:flex-row">
          <input
            className="flex-1 rounded-xl bg-[#0c1016] border border-white/8 px-3 py-2 text-sm mono"
            value={address}
            onChange={(e) => setAddress(e.target.value.trim())}
          />
          <button onClick={() => void inspect()} className="rounded-full bg-[#7ee0d0] text-[#08110f] px-4 py-2 text-sm font-medium">
            Inspect
          </button>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {SAMPLE_ROUTES.map((route) => (
            <button
              key={route.muxedAddress}
              onClick={() => {
                setAddress(route.muxedAddress);
                void inspect(route.muxedAddress);
              }}
              className="rounded-full border border-white/8 px-3 py-1 text-xs text-[#8d97a6] hover:text-white"
            >
              {route.label}
            </button>
          ))}
        </div>
        {error ? <p className="mt-3 text-sm text-[#ff8b8b]">{error}</p> : null}
      </div>

      {result ? (
        <div className="mt-4 grid gap-4 xl:grid-cols-2">
          <section className="panel p-5">
            <h2 className="text-sm font-medium">Decoded identity</h2>
            <dl className="mt-4 space-y-3 text-sm">
              <Row label="Checksum" value={result.checksumValid ? "Valid CRC16-XMODEM" : "Invalid"} />
              <Row label="Version byte" value={`0x${result.versionByte.toString(16)}`} />
              <Row label="Base contract" value={result.contractId} mono />
              <Row label="Muxed ID" value={result.muxedId} />
              <Row label="Tenant ID" value={String(result.tenantId)} />
              <Row label="Rule ID" value={String(result.ruleId)} />
            </dl>
          </section>
          <section className="panel p-5">
            <h2 className="text-sm font-medium">64-bit layout</h2>
            <div className="mt-4 grid gap-3">
              <BitRow label="tenant_id · high 32" bits={result.highBits} />
              <BitRow label="rule_id · low 32" bits={result.lowBits} />
            </div>
            <div className="mt-4 text-xs text-[#8d97a6] break-all mono">{result.payloadHex}</div>
          </section>
          <section className="panel p-5 xl:col-span-2">
            <h2 className="text-sm font-medium">On-chain rule lookup</h2>
            {result.rule ? (
              <div className="mt-3">
                <div className="font-medium">{result.rule.label}</div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {result.rule.recipients.map((recipient) => (
                    <span key={recipient.address} className="rounded-full bg-white/5 px-3 py-1 text-xs text-[#8d97a6]">
                      {recipient.role} · {recipient.bps} bps
                    </span>
                  ))}
                </div>
              </div>
            ) : (
              <p className="mt-3 text-sm text-[#8d97a6]">{result.lookupError || "No rule stored for this muxed ID."}</p>
            )}
          </section>
        </div>
      ) : null}
    </div>
  );
}

function Row({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div>
      <div className="text-xs text-[#8d97a6]">{label}</div>
      <div className={`mt-1 break-all ${mono ? "mono text-xs text-[#9bb7ff]" : ""}`}>{value}</div>
    </div>
  );
}

function BitRow({ label, bits }: { label: string; bits: string }) {
  return (
    <div>
      <div className="text-xs text-[#8d97a6]">{label}</div>
      <div className="mt-2 grid grid-cols-8 gap-1">
        {bits.match(/.{1,4}/g)?.map((chunk, index) => (
          <div key={`${chunk}-${index}`} className="rounded-md bg-white/5 px-1 py-1 text-center mono text-[10px]">
            {chunk}
          </div>
        ))}
      </div>
    </div>
  );
}
