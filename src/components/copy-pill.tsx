"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { shortenAddress } from "@/lib/format";

export function CopyPill({
  value,
  lead = 5,
  tail = 4,
  className = "",
}: {
  value: string;
  lead?: number;
  tail?: number;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    if (!value) return;
    await navigator.clipboard.writeText(value);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1400);
  }

  return (
    <button
      type="button"
      onClick={() => void copy()}
      className={`inline-flex max-w-full items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-xs text-slate-200 transition hover:border-teal-300/40 hover:bg-white/[0.07] ${className}`}
      title="Copy address"
    >
      <span className="mono truncate">{shortenAddress(value, lead, tail)}</span>
      {copied ? <Check size={12} className="text-teal-300" /> : <Copy size={12} className="text-slate-400" />}
    </button>
  );
}
