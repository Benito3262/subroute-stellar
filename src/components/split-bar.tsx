"use client";

import { motion } from "framer-motion";
import { SPLIT_COLORS, bpsToPercent } from "@/lib/format";

export function SplitBar({
  segments,
  showLabels = false,
}: {
  segments: Array<{ bps: number; role?: string }>;
  showLabels?: boolean;
}) {
  const total = segments.reduce((sum, item) => sum + item.bps, 0) || 1;

  return (
    <div>
      <div className="flex h-2.5 overflow-hidden rounded-full bg-white/8">
        {segments.map((segment, index) => (
          <motion.div
            key={`${segment.role ?? "share"}-${index}`}
            initial={{ width: 0 }}
            animate={{ width: `${(segment.bps / total) * 100}%` }}
            transition={{ type: "spring", stiffness: 120, damping: 20 }}
            style={{ background: SPLIT_COLORS[index % SPLIT_COLORS.length] }}
          />
        ))}
      </div>
      {showLabels ? (
        <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-400">
          {segments.map((segment, index) => (
            <span key={`${segment.role ?? "share"}-${index}`} className="inline-flex items-center gap-1.5">
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ background: SPLIT_COLORS[index % SPLIT_COLORS.length] }}
              />
              <span className="capitalize">{segment.role ?? "share"}</span>
              <span className="tabular-nums text-slate-200">{bpsToPercent(segment.bps)}</span>
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}
