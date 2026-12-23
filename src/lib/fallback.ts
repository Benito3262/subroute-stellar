import { CONTRACT_ID, SAMPLE_ROUTES, SPLIT_TXS } from "./stellar-config";
import type { GlobalStats, SplitRecord, SplitRule } from "./types";

export const FALLBACK_STATS: GlobalStats = {
  total_routed: "350000000",
  split_count: 2,
  rule_count: 3,
  tenant_count: 2,
};

export const FALLBACK_RULES: SplitRule[] = SAMPLE_ROUTES.map((route) => ({
  owner: "GAEIE33S3QDBMGBQAU56N3CXJ3BFZGGB33LC4AQ4Y263MN7W7GZP5HOZ",
  tenant_id: route.tenantId,
  rule_id: route.ruleId,
  muxed_id: route.muxedId,
  label: route.label,
  recipients: route.recipients.map((r) => ({ ...r })),
  active: true,
  created_ledger: 6408081,
  updated_ledger: 6408081,
  total_routed: route.muxedId === "4294967297" ? "250000000" : route.muxedId === "8589934593" ? "100000000" : "0",
  split_count: route.muxedId === "4294967298" ? 0 : 1,
  muxedAddress: route.muxedAddress,
}));

export const FALLBACK_SPLITS: SplitRecord[] = [
  {
    muxed_id: "4294967297",
    tenant_id: 1,
    rule_id: 1,
    payer: "GC7GDGXDZTLHKMZHLSJNOYRQLF4QB75FTCI5KRKQFQBLULF6IJARDLKZ",
    token: "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC",
    amount: "250000000",
    memo_ref: "atlas-studio-demo-1",
    ledger: 6408085,
    timestamp: 1798064083,
    txHash: SPLIT_TXS.atlasStudio,
    muxedAddress: SAMPLE_ROUTES[0].muxedAddress,
    payouts: [
      { address: "GASQMNXIHEPOTBES3RE64WDERB4FNZF6H3AYIUD2QWHURPCFZSBTEWAW", amount: "175000000", bps: 7000, role: "primary" },
      { address: "GDRXN5OU7IEA7I4JDJT7PAHDF7AUYXNPUSLNRQDSWE4AQ2Z6354SWVF2", amount: "50000000", bps: 2000, role: "affiliate" },
      { address: "GDUGGFKD3WNRSC7KQZMLFRNKVK6VDJTUHFZMYWS5HPCWKVEZIGMYBQNX", amount: "25000000", bps: 1000, role: "treasury" },
    ],
  },
  {
    muxed_id: "8589934593",
    tenant_id: 2,
    rule_id: 1,
    payer: "GC7GDGXDZTLHKMZHLSJNOYRQLF4QB75FTCI5KRKQFQBLULF6IJARDLKZ",
    token: "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC",
    amount: "100000000",
    memo_ref: "northwind-market-demo-1",
    ledger: 6408086,
    timestamp: 1798064088,
    txHash: SPLIT_TXS.northwind,
    muxedAddress: SAMPLE_ROUTES[2].muxedAddress,
    payouts: [
      { address: "GDXETYKE52Z3JCNYRHTUQOJYDP7ANT22MRGMJXQ4NWHASWBWWNK5GDEH", amount: "60000000", bps: 6000, role: "primary" },
      { address: "GBM5DY57UFHNXGW72KQLCDVWWDJURS4V6DPQ2THOGQGAS7ZVR5R2ZXSM", amount: "25000000", bps: 2500, role: "collaborator" },
      { address: "GCYGIOGQFXWPHONO4GZI3FAH5GZ27H3HGMAJNGFYTNTZPW52C2CINJSP", amount: "15000000", bps: 1500, role: "treasury" },
    ],
  },
];

export { CONTRACT_ID };
