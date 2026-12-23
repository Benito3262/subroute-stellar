"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { motion } from "framer-motion";
import { Menu, X } from "lucide-react";
import { CopyPill } from "./copy-pill";
import { SubRouteLogo } from "./logo";
import { WalletModal } from "./wallet-modal";
import { useWallet } from "./wallet-provider";

const NAV = [
  { href: "/", label: "Dashboard" },
  { href: "/routes", label: "Splits" },
  { href: "/inspector", label: "Decoder" },
  { href: "/x402", label: "x402" },
  { href: "/profile", label: "Wallet" },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const wallet = useWallet();
  const [walletOpen, setWalletOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-white/8 bg-[#070b14]/75 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 lg:px-6">
          <div className="flex min-w-0 items-center gap-6">
            <Link href="/" className="flex items-center gap-2.5">
              <SubRouteLogo />
              <span className="font-display text-base font-semibold tracking-tight">SubRoute</span>
            </Link>
            <nav className="hidden items-center gap-1 md:flex">
              {NAV.map((item) => {
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`relative rounded-full px-3 py-1.5 text-sm transition ${
                      active ? "text-white" : "text-slate-400 hover:text-white"
                    }`}
                  >
                    {active ? (
                      <motion.span
                        layoutId="nav-pill"
                        className="absolute inset-0 rounded-full bg-white/8 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
                        transition={{ type: "spring", stiffness: 380, damping: 32 }}
                      />
                    ) : null}
                    <span className="relative">{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs text-slate-300 sm:inline-flex">
              <span className="pulse-dot" />
              Testnet
            </span>
            {wallet.publicKey ? (
              <Link href="/profile" className="hidden sm:block">
                <CopyPill value={wallet.publicKey} />
              </Link>
            ) : (
              <button className="btn-primary !px-3.5 !py-2 text-sm" onClick={() => setWalletOpen(true)}>
                Connect Wallet
              </button>
            )}
            <button
              className="grid h-10 w-10 place-items-center rounded-full border border-white/10 md:hidden"
              onClick={() => setMenuOpen((open) => !open)}
              aria-label="Toggle navigation"
            >
              {menuOpen ? <X size={16} /> : <Menu size={16} />}
            </button>
          </div>
        </div>
        {menuOpen ? (
          <div className="border-t border-white/8 px-4 py-3 md:hidden">
            <div className="grid gap-1">
              {NAV.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMenuOpen(false)}
                  className={`rounded-xl px-3 py-2 text-sm ${pathname === item.href ? "bg-white/8 text-white" : "text-slate-400"}`}
                >
                  {item.label}
                </Link>
              ))}
            </div>
          </div>
        ) : null}
      </header>

      <motion.main
        key={pathname}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.24 }}
        className="mx-auto w-full max-w-7xl px-4 py-7 lg:px-6 lg:py-9"
      >
        {children}
      </motion.main>

      <WalletModal open={walletOpen} onClose={() => setWalletOpen(false)} />
    </div>
  );
}
