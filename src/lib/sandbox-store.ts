import { Keypair } from "@stellar/stellar-sdk";
import { cookies } from "next/headers";
import { fundWithFriendbot, getNativeBalance } from "./stellar";

type SandboxWallet = {
  publicKey: string;
  secret: string;
  createdAt: number;
};

const COOKIE = "subroute_sandbox";

export async function getOrCreateSandbox(createIfMissing = true) {
  const jar = await cookies();
  const existing = readWallet(jar.get(COOKIE)?.value);
  if (existing) {
    const balance = await getNativeBalance(existing.publicKey);
    return { ...existing, balance, created: false };
  }

  if (!createIfMissing) {
    return null;
  }

  const keypair = Keypair.random();
  const wallet: SandboxWallet = {
    publicKey: keypair.publicKey(),
    secret: keypair.secret(),
    createdAt: Date.now(),
  };
  jar.set(COOKIE, encodeWallet(wallet), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24,
  });
  const balance = await fundWithFriendbot(wallet.publicKey);
  return { ...wallet, balance, created: true };
}

export async function requireSandbox() {
  const existing = await getOrCreateSandbox(false);
  if (existing) {
    if (existing.balance === "0") {
      const balance = await fundWithFriendbot(existing.publicKey);
      return { ...existing, balance };
    }
    return existing;
  }
  return getOrCreateSandbox(true);
}

function encodeWallet(wallet: SandboxWallet) {
  return Buffer.from(JSON.stringify(wallet), "utf8").toString("base64url");
}

function readWallet(value?: string): SandboxWallet | null {
  if (!value) return null;
  try {
    const parsed = JSON.parse(Buffer.from(value, "base64url").toString("utf8")) as SandboxWallet;
    if (!parsed.publicKey || !parsed.secret) return null;
    return parsed;
  } catch {
    return null;
  }
}
