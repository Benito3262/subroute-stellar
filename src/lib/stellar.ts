import {
  Address,
  Contract,
  Keypair,
  Networks,
  TransactionBuilder,
  nativeToScVal,
  rpc,
  scValToNative,
  xdr,
} from "@stellar/stellar-sdk";
import {
  CONTRACT_ID,
  FRIENDBOT_URL,
  HORIZON_URL,
  NATIVE_XLM_SAC,
  NETWORK_PASSPHRASE,
  SAMPLE_ROUTES,
  SOROBAN_RPC_URL,
} from "./stellar-config";
import { encodeMuxedContract } from "./muxed";
import type { GlobalStats, SplitRecord, SplitRecipient, SplitRule } from "./types";

const READ_SOURCE = "GAEIE33S3QDBMGBQAU56N3CXJ3BFZGGB33LC4AQ4Y263MN7W7GZP5HOZ";

let cache:
  | {
      at: number;
      stats: GlobalStats;
      rules: SplitRule[];
      splits: SplitRecord[];
    }
  | undefined;

export function getServer() {
  return new rpc.Server(SOROBAN_RPC_URL, { allowHttp: false });
}

export function withMuxedAddress<T extends { muxed_id: string | number | bigint }>(item: T) {
  return {
    ...item,
    muxedAddress: encodeMuxedContract(CONTRACT_ID, BigInt(item.muxed_id)),
  };
}

export async function simulateRead(method: string, args: xdr.ScVal[] = []) {
  const server = getServer();
  const account = await server.getAccount(READ_SOURCE);
  const contract = new Contract(CONTRACT_ID);
  const tx = new TransactionBuilder(account, {
    fee: "1000000",
    networkPassphrase: NETWORK_PASSPHRASE,
  })
    .addOperation(contract.call(method, ...args))
    .setTimeout(30)
    .build();

  const sim = await server.simulateTransaction(tx);
  if (rpc.Api.isSimulationError(sim)) {
    throw new Error(sim.error);
  }
  if (!sim.result?.retval) {
    throw new Error(`No return value from ${method}`);
  }
  return scValToNative(sim.result.retval);
}

export async function invokeWrite(
  secret: string,
  method: string,
  args: xdr.ScVal[],
): Promise<{ hash: string; returnValue: unknown }> {
  const server = getServer();
  const keypair = Keypair.fromSecret(secret);
  const account = await server.getAccount(keypair.publicKey());
  const contract = new Contract(CONTRACT_ID);
  const tx = new TransactionBuilder(account, {
    fee: "10000000",
    networkPassphrase: NETWORK_PASSPHRASE,
  })
    .addOperation(contract.call(method, ...args))
    .setTimeout(60)
    .build();

  const prepared = await server.prepareTransaction(tx);
  prepared.sign(keypair);
  const sent = await server.sendTransaction(prepared);
  if (sent.status === "ERROR") {
    throw new Error(`Transaction rejected: ${JSON.stringify(sent.errorResult ?? sent)}`);
  }

  const hash = sent.hash;
  for (let i = 0; i < 20; i++) {
    await sleep(1000);
    const result = await server.getTransaction(hash);
    if (result.status === "SUCCESS") {
      return {
        hash,
        returnValue: result.returnValue ? scValToNative(result.returnValue) : null,
      };
    }
    if (result.status === "FAILED") {
      throw new Error(`Transaction failed: ${hash}`);
    }
  }
  throw new Error(`Timed out waiting for ${hash}`);
}

export function scAddress(address: string) {
  return new Address(address).toScVal();
}

export function scU32(value: number) {
  return nativeToScVal(value, { type: "u32" });
}

export function scU64(value: string | number | bigint) {
  return nativeToScVal(BigInt(value), { type: "u64" });
}

export function scI128(value: string | number | bigint) {
  return nativeToScVal(BigInt(value), { type: "i128" });
}

export function scString(value: string) {
  return nativeToScVal(value, { type: "string" });
}

export function scRecipients(recipients: SplitRecipient[]) {
  return nativeToScVal(
    recipients.map((recipient) => ({
      address: recipient.address,
      bps: recipient.bps,
      role: recipient.role,
    })),
  );
}

export async function readProtocolState(force = false) {
  if (!force && cache && Date.now() - cache.at < 8_000) {
    return cache;
  }
  const [statsRaw, rulesRaw, splitsRaw] = await Promise.all([
    simulateRead("get_stats"),
    simulateRead("list_rules", [scU32(32)]),
    simulateRead("list_recent_splits", [scU32(24)]),
  ]);

  const stats = normalizeStats(statsRaw);
  const rules = (rulesRaw as unknown[]).map((rule) => withMuxedAddress(normalizeRule(rule)));
  const splits = (splitsRaw as unknown[]).map((split) => withMuxedAddress(normalizeSplit(split)));
  cache = { at: Date.now(), stats, rules, splits };
  return cache;
}

export async function lookupRule(muxedId: string | bigint) {
  const raw = await simulateRead("get_rule", [scU64(muxedId)]);
  return withMuxedAddress(normalizeRule(raw));
}

export async function fundWithFriendbot(publicKey: string) {
  const url = `${FRIENDBOT_URL}?addr=${encodeURIComponent(publicKey)}`;
  const res = await fetch(url, { method: "GET" });
  if (!res.ok) {
    const body = await res.text();
    if (!body.includes("createAccountAlreadyExist") && res.status !== 400) {
      throw new Error(`Friendbot failed: ${res.status} ${body}`);
    }
  }
  return getNativeBalance(publicKey);
}

export async function getNativeBalance(publicKey: string): Promise<string> {
  const res = await fetch(`${HORIZON_URL}/accounts/${publicKey}`);
  if (!res.ok) {
    return "0";
  }
  const data = (await res.json()) as { balances?: Array<{ asset_type: string; balance: string }> };
  const native = data.balances?.find((b) => b.asset_type === "native");
  return native?.balance ?? "0";
}

export async function fetchSplitFromTx(hash: string) {
  const server = getServer();
  for (let attempt = 0; attempt < 12; attempt++) {
    const result = await server.getTransaction(hash);
    if (result.status === "SUCCESS" && result.returnValue) {
      return withMuxedAddress(normalizeSplit(scValToNative(result.returnValue)));
    }
    if (result.status === "FAILED") {
      throw new Error(`Transaction failed: ${hash}`);
    }
    await sleep(1000);
  }
  return null;
}

export async function fetchHorizonTx(hash: string) {
  for (let attempt = 0; attempt < 12; attempt++) {
    const res = await fetch(`${HORIZON_URL}/transactions/${hash}`);
    if (res.ok) {
      return (await res.json()) as {
        successful: boolean;
        hash: string;
        source_account: string;
        ledger: number;
        created_at: string;
      };
    }
    await sleep(1000);
  }
  throw new Error("Transaction not found on Testnet Horizon");
}

export function defaultToken() {
  return NATIVE_XLM_SAC;
}

export function sampleRouteByMuxed(muxedAddress: string) {
  return SAMPLE_ROUTES.find((route) => route.muxedAddress === muxedAddress);
}

function normalizeStats(raw: unknown): GlobalStats {
  const value = raw as Record<string, unknown>;
  return {
    total_routed: String(value.total_routed ?? "0"),
    split_count: Number(value.split_count ?? 0),
    rule_count: Number(value.rule_count ?? 0),
    tenant_count: Number(value.tenant_count ?? 0),
  };
}

function normalizeRule(raw: unknown): SplitRule {
  const value = raw as Record<string, unknown>;
  const recipients = Array.isArray(value.recipients)
    ? value.recipients.map((recipient) => {
        const item = recipient as Record<string, unknown>;
        return {
          address: String(item.address),
          bps: Number(item.bps),
          role: String(item.role),
        };
      })
    : [];
  return {
    owner: String(value.owner),
    tenant_id: Number(value.tenant_id),
    rule_id: Number(value.rule_id),
    muxed_id: String(value.muxed_id),
    label: String(value.label),
    recipients,
    active: Boolean(value.active),
    created_ledger: Number(value.created_ledger),
    updated_ledger: Number(value.updated_ledger),
    total_routed: String(value.total_routed ?? "0"),
    split_count: Number(value.split_count ?? 0),
  };
}

function normalizeSplit(raw: unknown): SplitRecord {
  const value = raw as Record<string, unknown>;
  const payouts = Array.isArray(value.payouts)
    ? value.payouts.map((payout) => {
        const item = payout as Record<string, unknown>;
        return {
          address: String(item.address),
          amount: String(item.amount),
          bps: Number(item.bps),
          role: String(item.role),
        };
      })
    : [];
  return {
    muxed_id: String(value.muxed_id),
    tenant_id: Number(value.tenant_id),
    rule_id: Number(value.rule_id),
    payer: String(value.payer),
    token: String(value.token),
    amount: String(value.amount),
    memo_ref: String(value.memo_ref),
    ledger: Number(value.ledger),
    timestamp: Number(value.timestamp),
    payouts,
  };
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export { NETWORK_PASSPHRASE, Networks };
