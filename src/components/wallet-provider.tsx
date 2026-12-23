"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

type WalletKind = "sandbox" | "varial" | null;

type WalletState = {
  kind: WalletKind;
  publicKey: string | null;
  balance: string | null;
  connecting: boolean;
  error: string | null;
  connectSandbox: () => Promise<void>;
  connectVarial: () => Promise<void>;
  disconnect: () => void;
  refreshBalance: () => Promise<void>;
};

const WalletContext = createContext<WalletState | null>(null);

export function WalletProvider({ children }: { children: ReactNode }) {
  const [kind, setKind] = useState<WalletKind>(null);
  const [publicKey, setPublicKey] = useState<string | null>(null);
  const [balance, setBalance] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refreshBalance = useCallback(async () => {
    if (!publicKey) return;
    try {
      if (kind === "sandbox") {
        const res = await fetch(`/api/sandbox/fund`);
        if (res.ok) {
          const data = await res.json();
          if (data.publicKey) setPublicKey(data.publicKey);
          setBalance(data.balance);
        }
        return;
      }
      const horizon = await fetch(`https://horizon-testnet.stellar.org/accounts/${publicKey}`);
      if (!horizon.ok) {
        setBalance("0");
        return;
      }
      const account = await horizon.json();
      const native = account.balances?.find((b: { asset_type: string }) => b.asset_type === "native");
      setBalance(native?.balance ?? "0");
    } catch {
      setBalance(null);
    }
  }, [kind, publicKey]);

  const connectSandbox = useCallback(async () => {
    setConnecting(true);
    setError(null);
    try {
      const res = await fetch("/api/sandbox/fund", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Unable to fund Testnet wallet");
      setKind("sandbox");
      setPublicKey(data.publicKey);
      setBalance(data.balance);
      localStorage.setItem("subroute.wallet", JSON.stringify({ kind: "sandbox", publicKey: data.publicKey }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to create a Testnet wallet");
    } finally {
      setConnecting(false);
    }
  }, []);

  const connectVarial = useCallback(async () => {
    setConnecting(true);
    setError(null);
    try {
      const varial = await import("@stellar/varial-sdk");
      const connected = await varial.isConnected();
      if (!connected.isConnected) {
        throw new Error("Install Varial or Freighter to connect a Stellar wallet.");
      }
      const access = await varial.requestAccess();
      if (access.error || !access.address) {
        throw new Error(access.error?.message || "Wallet connection was cancelled");
      }
      setKind("varial");
      setPublicKey(access.address);
      localStorage.setItem("subroute.wallet", JSON.stringify({ kind: "varial", publicKey: access.address }));
      const horizon = await fetch(`https://horizon-testnet.stellar.org/accounts/${access.address}`);
      if (horizon.ok) {
        const account = await horizon.json();
        const native = account.balances?.find((b: { asset_type: string }) => b.asset_type === "native");
        setBalance(native?.balance ?? "0");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Wallet connection failed");
    } finally {
      setConnecting(false);
    }
  }, []);

  const disconnect = useCallback(() => {
    setKind(null);
    setPublicKey(null);
    setBalance(null);
    localStorage.removeItem("subroute.wallet");
  }, []);

  useEffect(() => {
    const raw = localStorage.getItem("subroute.wallet");
    void (async () => {
      try {
        const existing = await fetch("/api/sandbox/fund").then((r) => r.json());
        if (existing.publicKey) {
          setKind("sandbox");
          setPublicKey(existing.publicKey);
          setBalance(existing.balance);
          localStorage.setItem(
            "subroute.wallet",
            JSON.stringify({ kind: "sandbox", publicKey: existing.publicKey }),
          );
          return;
        }
      } catch {
        // fall through to saved wallet
      }
      if (!raw) return;
      try {
        const saved = JSON.parse(raw) as { kind: WalletKind; publicKey: string };
        if (saved.kind === "varial" && saved.publicKey) {
          setKind("varial");
          setPublicKey(saved.publicKey);
        }
      } catch {
        localStorage.removeItem("subroute.wallet");
      }
    })();
  }, []);

  useEffect(() => {
    if (publicKey && kind === "varial") {
      void Promise.resolve().then(() => refreshBalance());
    }
  }, [kind, publicKey, refreshBalance]);

  useEffect(() => {
    const onSandbox = () => {
      void fetch("/api/sandbox/fund")
        .then((r) => r.json())
        .then((data) => {
          if (!data.publicKey) return;
          setKind("sandbox");
          setPublicKey(data.publicKey);
          setBalance(data.balance);
          localStorage.setItem(
            "subroute.wallet",
            JSON.stringify({ kind: "sandbox", publicKey: data.publicKey }),
          );
        })
        .catch(() => undefined);
    };
    window.addEventListener("subroute:sandbox", onSandbox);
    return () => window.removeEventListener("subroute:sandbox", onSandbox);
  }, []);

  const value = useMemo(
    () => ({
      kind,
      publicKey,
      balance,
      connecting,
      error,
      connectSandbox,
      connectVarial,
      disconnect,
      refreshBalance,
    }),
    [kind, publicKey, balance, connecting, error, connectSandbox, connectVarial, disconnect, refreshBalance],
  );

  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>;
}

export function useWallet() {
  const ctx = useContext(WalletContext);
  if (!ctx) throw new Error("useWallet must be used within WalletProvider");
  return ctx;
}
