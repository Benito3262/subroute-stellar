export const SPLIT_COLORS = ["#2DD4BF", "#6366F1", "#F59E0B", "#38BDF8", "#F472B6", "#A3E635"];

export function shortenAddress(value: string, lead = 5, tail = 4) {
  if (!value) return "";
  if (value.length <= lead + tail + 1) return value;
  return `${value.slice(0, lead)}…${value.slice(-tail)}`;
}

export function formatXlm(stroops: string | number | bigint, digits = 2) {
  const value = Number(stroops) / 10_000_000;
  return value.toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: Math.max(digits, 2),
  });
}

export function bpsToPercent(bps: number) {
  return `${(bps / 100).toFixed(bps % 100 === 0 ? 0 : 1)}%`;
}

export function shortRouteName(label: string) {
  return label
    .replace(" Revenue", "")
    .replace(" Metering", "")
    .replace(" Marketplace", "");
}

export function settlementTitle(memo: string, routeLabel?: string) {
  if (routeLabel) return routeLabel;
  if (!memo) return "Settlement";
  return memo
    .replace(/[-_]/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}
