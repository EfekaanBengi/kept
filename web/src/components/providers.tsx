"use client";

import "@solana/wallet-adapter-react-ui/styles.css";
import type { Adapter } from "@solana/wallet-adapter-base";
import { ConnectionProvider, WalletProvider } from "@solana/wallet-adapter-react";
import { WalletModalProvider } from "@solana/wallet-adapter-react-ui";
import { useState, type ReactNode } from "react";
import { needsDeeplink, PhantomDeeplinkAdapter } from "@/lib/phantom-deeplink";
import { AuthProvider } from "./auth";
import { LocaleProvider } from "./locale";
import { PhantomSheet } from "./phantom-sheet";

const endpoint = process.env.NEXT_PUBLIC_SOLANA_RPC_URL || "https://api.devnet.solana.com";

/**
 * Phantom and Solflare register through the Wallet Standard and Android gets the
 * Mobile Wallet Adapter automatically. iPhone Safari sees no wallet, so there
 * Phantom is reached through deeplinks instead.
 */
export function Providers({ children }: { children: ReactNode }) {
  const [wallets] = useState<Adapter[]>(() => (needsDeeplink() ? [new PhantomDeeplinkAdapter()] : []));
  return (
    <ConnectionProvider endpoint={endpoint}>
      <WalletProvider wallets={wallets} autoConnect>
        <WalletModalProvider>
          <AuthProvider>
            <LocaleProvider>{children}</LocaleProvider>
            {wallets.length > 0 && <PhantomSheet />}
          </AuthProvider>
        </WalletModalProvider>
      </WalletProvider>
    </ConnectionProvider>
  );
}
