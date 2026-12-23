"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Wallet, Zap } from "lucide-react";
import { useWallet } from "./wallet-provider";

export function WalletModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const wallet = useWallet();

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          className="fixed inset-0 z-50 grid place-items-center bg-[#020617]/70 px-4 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            className="glass w-full max-w-md p-6"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="font-display text-xl font-semibold tracking-tight">Connect wallet</div>
            <p className="mt-2 text-sm leading-6 text-slate-400">
              Use Varial or Freighter, or create a funded Testnet wallet to publish splits and settle payments.
            </p>
            <div className="mt-5 grid gap-3">
              <button
                className="glass-soft flex items-center gap-3 px-4 py-3 text-left"
                onClick={() => {
                  void wallet.connectVarial().then(onClose);
                }}
              >
                <span className="grid h-10 w-10 place-items-center rounded-2xl bg-indigo-500/15 text-indigo-300">
                  <Wallet size={18} />
                </span>
                <span>
                  <span className="block text-sm font-medium">Varial / Freighter</span>
                  <span className="block text-xs text-slate-400">Sign with your Stellar wallet</span>
                </span>
              </button>
              <button
                className="glass-soft flex items-center gap-3 px-4 py-3 text-left"
                onClick={() => {
                  void wallet.connectSandbox().then(onClose);
                }}
              >
                <span className="grid h-10 w-10 place-items-center rounded-2xl bg-teal-400/15 text-teal-300">
                  <Zap size={18} />
                </span>
                <span>
                  <span className="block text-sm font-medium">
                    {wallet.connecting ? "Funding wallet…" : "Instant Testnet Wallet"}
                  </span>
                  <span className="block text-xs text-slate-400">Create and fund a Testnet account</span>
                </span>
              </button>
            </div>
            {wallet.error ? <p className="mt-3 text-sm text-rose-300">{wallet.error}</p> : null}
            <button className="mt-5 text-sm text-slate-400 hover:text-white" onClick={onClose}>
              Cancel
            </button>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
