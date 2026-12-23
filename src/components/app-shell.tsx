"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import {
  Activity,
  Compass,
  LayoutGrid,
  ScanSearch,
  Wallet,
} from "lucide-react";
import { useWallet } from "./wallet-provider";

const NAV = [
  { href: "/", label: "Overview", icon: LayoutGrid },
  { href: "/routes", label: "Routes", icon: Compass },
  { href: "/inspector", label: "Inspector", icon: ScanSearch },
  { href: "/x402", label: "x402", icon: Activity },
  { href: "/profile", label: "Profile", icon: Wallet },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const wallet = useWallet();

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[240px_1fr]">
      <aside className="border-b border-white/8 lg:border-b-0 lg:border-r lg:min-h-screen px-4 py-5 flex lg:flex-col gap-6">
        <Link href="/" className="flex items-center gap-3 px-2">
          <div className="h-9 w-9 rounded-xl bg-[#7ee0d0] text-[#08110f] grid place-items-center font-semibold">
            S
          </div>
          <div>
            <div className="text-sm font-semibold tracking-tight">SubRoute</div>
            <div className="text-[11px] text-[#8d97a6]">CAP-0084 · x402</div>
          </div>
        </Link>

        <nav className="flex lg:flex-col gap-1 overflow-x-auto flex-wrap lg:flex-nowrap">
          {NAV.map((item) => {
            const active = pathname === item.href;
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`relative flex items-center gap-2 rounded-xl px-3 py-2 text-sm transition ${
                  active ? "text-white" : "text-[#8d97a6] hover:text-white"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="nav-pill"
                    className="absolute inset-0 rounded-xl bg-white/6 border border-white/8"
                    transition={{ type: "spring", stiffness: 380, damping: 32 }}
                  />
                )}
                <Icon size={16} className="relative" />
                <span className="relative">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="hidden lg:block mt-auto panel p-3">
          <div className="text-[11px] uppercase tracking-[0.16em] text-[#8d97a6]">Network</div>
          <div className="mt-1 text-sm">Stellar Testnet</div>
          <div className="mt-3 text-[11px] text-[#8d97a6]">
            {wallet.publicKey ? shorten(wallet.publicKey) : "No wallet connected"}
          </div>
        </div>
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-20 backdrop-blur-xl bg-[#08090c]/80 border-b border-white/8 px-5 py-3 flex items-center justify-between gap-3">
          <div className="text-sm text-[#8d97a6]">Protocol 30 · Bell · single-contract split router</div>
          <div className="flex items-center gap-2">
            <span className="hidden sm:inline-flex items-center gap-2 rounded-full border border-white/8 px-3 py-1 text-xs text-[#8d97a6]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#8ee0a8]" />
              Testnet live
            </span>
            {wallet.publicKey ? (
              <Link href="/profile" className="rounded-full bg-white/6 border border-white/8 px-3 py-1.5 text-xs mono">
                {shorten(wallet.publicKey)}
              </Link>
            ) : (
              <button
                onClick={() => void wallet.connectSandbox()}
                className="rounded-full bg-[#7ee0d0] text-[#08110f] px-3 py-1.5 text-xs font-medium"
              >
                {wallet.connecting ? "Funding…" : "Sandbox wallet"}
              </button>
            )}
          </div>
        </header>
        <motion.main
          key={pathname}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22 }}
          className="px-5 py-6 lg:px-8 lg:py-8"
        >
          {children}
        </motion.main>
      </div>
    </div>
  );
}

function shorten(value: string) {
  return `${value.slice(0, 4)}…${value.slice(-4)}`;
}
