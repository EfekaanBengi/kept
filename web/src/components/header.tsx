"use client";

import { WalletReadyState } from "@solana/wallet-adapter-base";
import { useWallet } from "@solana/wallet-adapter-react";
import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";
import Link from "next/link";
import { useSyncExternalStore } from "react";
import { shortAddress, useAuth } from "./auth";
import { TopNav } from "./nav";
import { LanguageSwitch } from "./locale";
import { ThemeToggle } from "./theme";
import { t } from "@/lib/i18n";

const subscribe = () => () => {};
const isMobile = () => /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

/** Opens the current page inside Phantom's in-app browser. */
function phantomLink(): string {
  const url = encodeURIComponent(window.location.href);
  const ref = encodeURIComponent(window.location.origin);
  return `https://phantom.app/ul/browse/${url}?ref=${ref}`;
}

export function Header() {
  const { wallets, connected } = useWallet();
  const { status, me, busy, signIn } = useAuth();
  const mobile = useSyncExternalStore(subscribe, isMobile, () => false);
  const hasWallet = wallets.some(
    (w) => w.readyState === WalletReadyState.Installed || w.readyState === WalletReadyState.Loadable
  );

  let action;
  if (mobile && !hasWallet) {
    action = (
      <a href={phantomLink()} className="btn-primary">
        {t("Open in Phantom")}
      </a>
    );
  } else if (connected && status === "signedOut") {
    // The connected wallet stays visible, and its menu can switch or disconnect it.
    action = (
      <div className="flex items-center gap-2">
        <div className="header-wallet">
          <WalletMultiButton />
        </div>
        <button type="button" onClick={signIn} disabled={busy} className="btn-primary">
          {busy ? t("Waiting for signature…") : t("Sign in")}
        </button>
      </div>
    );
  } else if (status === "signedIn" && me) {
    action = (
      <Link href="/profile" className="rounded-full bg-accent-soft px-3 py-2 text-sm font-semibold text-accent">
        {me.nickname ?? shortAddress(me.wallet)}
      </Link>
    );
  } else {
    action = <WalletMultiButton>{t("Connect wallet")}</WalletMultiButton>;
  }

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-surface/95 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-3 px-4">
        <div className="flex items-center gap-6">
          <Link href="/" className="text-xl font-extrabold tracking-tight">
            Kept<span className="text-accent">.</span>
          </Link>
          <TopNav />
        </div>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <LanguageSwitch />
          {action}
        </div>
      </div>
    </header>
  );
}
