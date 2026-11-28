"use client";

import bs58 from "bs58";
import { useWallet } from "@solana/wallet-adapter-react";
import { usePathname, useRouter } from "next/navigation";
import { t } from "@/lib/i18n";
import { setNextPending } from "@/lib/phantom-deeplink";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

type Me = { wallet: string; nickname: string | null };
type AuthState = {
  status: "loading" | "signedOut" | "signedIn";
  me: Me | null;
  busy: boolean;
  error: string | null;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

async function readError(res: Response): Promise<string> {
  const body = await res.json().catch(() => null);
  return body?.error ?? t("Something went wrong");
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const { publicKey, signMessage, disconnect } = useWallet();
  const [me, setMe] = useState<Me | null>(null);
  const [status, setStatus] = useState<AuthState["status"]>("loading");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const res = await fetch("/api/me", { cache: "no-store" });
    if (res.ok) {
      setMe(await res.json());
      setStatus("signedIn");
    } else {
      setMe(null);
      setStatus("signedOut");
    }
  }, []);

  useEffect(() => {
    // Initial session check; state is set once the request resolves.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh();
  }, [refresh]);

  const signOut = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setMe(null);
    setStatus("signedOut");
  }, []);

  // A session belongs to one wallet: switching wallets in the extension signs out.
  const connected = publicKey?.toBase58() ?? null;
  useEffect(() => {
    if (!me || !connected || connected === me.wallet) return;
    void fetch("/api/auth/logout", { method: "POST" }).then(() => {
      setMe(null);
      setStatus("signedOut");
    });
  }, [me, connected]);

  const signIn = useCallback(async () => {
    if (!publicKey) return setError(t("Connect your wallet first"));
    if (!signMessage) return setError(t("This wallet can't sign messages"));
    setBusy(true);
    setError(null);
    try {
      const wallet = publicKey.toBase58();
      const nonceRes = await fetch(`/api/auth/nonce?wallet=${wallet}`, { cache: "no-store" });
      if (!nonceRes.ok) throw new Error(await readError(nonceRes));
      const { nonce, message } = await nonceRes.json();
      // On iPhone Safari the signature comes back to /phantom/[id], which finishes sign-in.
      setNextPending({ kind: "signIn", wallet, nonce, returnPath: location.pathname + location.search });
      const signature = await signMessage(new TextEncoder().encode(message));
      const verifyRes = await fetch("/api/auth/verify", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ wallet, nonce, signature: bs58.encode(signature) }),
      });
      if (!verifyRes.ok) throw new Error(await readError(verifyRes));
      await refresh();
    } catch (e) {
      const text = e instanceof Error ? e.message : "";
      setError(/reject|declin|cancel/i.test(text) ? t("Signature cancelled") : text || t("Could not sign in"));
    } finally {
      setBusy(false);
    }
  }, [publicKey, signMessage, refresh]);

  const fullSignOut = useCallback(async () => {
    await signOut();
    await disconnect().catch(() => undefined);
  }, [signOut, disconnect]);

  const value = useMemo<AuthState>(
    () => ({ status, me, busy, error, signIn, signOut: fullSignOut, refresh }),
    [status, me, busy, error, signIn, fullSignOut, refresh]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/** Sends signed-in users without a nickname to /onboarding. Render inside <Suspense>. */
export function OnboardingRedirect() {
  const { status, me } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  useEffect(() => {
    if (status === "signedIn" && me && !me.nickname && pathname !== "/onboarding") {
      router.replace(`/onboarding?next=${encodeURIComponent(pathname)}`);
    }
  }, [status, me, pathname, router]);
  return null;
}

export function useAuth(): AuthState {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside AuthProvider");
  return value;
}

export const shortAddress = (address: string) => `${address.slice(0, 4)}…${address.slice(-4)}`;
