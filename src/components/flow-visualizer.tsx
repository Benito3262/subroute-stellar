"use client";

import { motion } from "framer-motion";
import { SPLIT_COLORS, bpsToPercent, shortenAddress } from "@/lib/format";
import type { SplitRecipient } from "@/lib/types";

export function FlowVisualizer({
  address,
  recipients,
  amountLabel = "Incoming payment",
}: {
  address: string;
  recipients: SplitRecipient[];
  amountLabel?: string;
}) {
  const nodes = recipients.slice(0, 3);
  const ys = nodes.length === 2 ? [78, 182] : [58, 130, 202];

  return (
    <div className="relative overflow-hidden rounded-[22px] border border-white/8 bg-[#070b14]/70 p-3">
      <svg viewBox="0 0 640 260" className="h-[240px] w-full" role="img" aria-label="Payment split flow">
        <defs>
          <linearGradient id="flow-line" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#2DD4BF" stopOpacity="0.15" />
            <stop offset="100%" stopColor="#6366F1" stopOpacity="0.7" />
          </linearGradient>
        </defs>

        <path d="M118 130 C 180 130, 200 130, 248 130" stroke="url(#flow-line)" strokeWidth="2" fill="none" />
        {nodes.map((_, index) => (
          <path
            key={`path-${index}`}
            d={`M392 130 C 450 130, 470 ${ys[index]}, 522 ${ys[index]}`}
            stroke={SPLIT_COLORS[index]}
            strokeOpacity="0.45"
            strokeWidth="2"
            fill="none"
          />
        ))}

        <motion.circle
          r="4.5"
          fill="#2DD4BF"
          initial={{ cx: 118, cy: 130, opacity: 0 }}
          animate={{ cx: [118, 248], cy: 130, opacity: [0, 1, 1, 0] }}
          transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
        />
        {nodes.map((_, index) => (
          <motion.circle
            key={`pulse-${index}`}
            r="4"
            fill={SPLIT_COLORS[index]}
            initial={{ cx: 392, cy: 130, opacity: 0 }}
            animate={{ cx: [392, 522], cy: [130, ys[index]], opacity: [0, 1, 1, 0] }}
            transition={{ duration: 1.9, delay: 0.35 + index * 0.18, repeat: Infinity, ease: "easeInOut" }}
          />
        ))}

        <Node x={28} y={96} w={90} h={68} title="Payer" subtitle={amountLabel} accent="#2DD4BF" />
        <Node x={248} y={88} w={144} h={84} title="Payment address" subtitle={shortenAddress(address, 6, 4)} accent="#6366F1" />
        {nodes.map((recipient, index) => (
          <Node
            key={`${recipient.role}-${index}`}
            x={522}
            y={ys[index] - 28}
            w={96}
            h={56}
            title={recipient.role}
            subtitle={bpsToPercent(recipient.bps)}
            accent={SPLIT_COLORS[index]}
          />
        ))}
      </svg>
    </div>
  );
}

function Node({
  x,
  y,
  w,
  h,
  title,
  subtitle,
  accent,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  title: string;
  subtitle: string;
  accent: string;
}) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx="16" fill="rgba(15,23,42,0.92)" stroke="rgba(255,255,255,0.1)" />
      <rect x={x} y={y} width="4" height={h} rx="2" fill={accent} />
      <text x={x + 16} y={y + 26} fill="#F8FAFC" fontSize="12" fontWeight="600">
        {title}
      </text>
      <text x={x + 16} y={y + 44} fill="#94A3B8" fontSize="11">
        {subtitle}
      </text>
    </g>
  );
}
