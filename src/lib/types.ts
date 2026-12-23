export type SplitRecipient = {
  address: string;
  bps: number;
  role: string;
};

export type SplitRule = {
  owner: string;
  tenant_id: number;
  rule_id: number;
  muxed_id: string;
  label: string;
  recipients: SplitRecipient[];
  active: boolean;
  created_ledger: number;
  updated_ledger: number;
  total_routed: string;
  split_count: number;
  muxedAddress?: string;
};

export type Payout = {
  address: string;
  amount: string;
  bps: number;
  role: string;
};

export type SplitRecord = {
  muxed_id: string;
  tenant_id: number;
  rule_id: number;
  payer: string;
  token: string;
  amount: string;
  memo_ref: string;
  ledger: number;
  timestamp: number;
  payouts: Payout[];
  txHash?: string;
  muxedAddress?: string;
};

export type GlobalStats = {
  total_routed: string;
  split_count: number;
  rule_count: number;
  tenant_count: number;
};

export type RoutesResponse = {
  source: "chain" | "cache";
  contractId: string;
  stats: GlobalStats;
  rules: SplitRule[];
  fetchedAt: string;
};

export type SplitsResponse = {
  source: "chain" | "cache";
  splits: SplitRecord[];
  fetchedAt: string;
};
