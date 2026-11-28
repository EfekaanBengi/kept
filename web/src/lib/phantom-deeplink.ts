"use client";

/**
 * Phantom deeplinks (https://docs.phantom.com/phantom-deeplinks): lets iPhone
 * Safari, which cannot see the Phantom app, connect and sign by switching to
 * Phantom and back. Every call leaves the page, so the work that follows a
 * signature is described up front as a `Pending` action and finished by the
 * /phantom/[id] callback page.
 */
import {
  BaseMessageSignerWalletAdapter,
  WalletName,
  WalletNotConnectedError,
  WalletReadyState,
  type TransactionOrVersionedTransaction,
} from "@solana/wallet-adapter-base";
import { PublicKey, Transaction, type TransactionVersion } from "@solana/web3.js";
import bs58 from "bs58";
import nacl from "tweetnacl";
import { t } from "./i18n";

const BASE = "https://phantom.com/ul/v1";
const STATE_KEY = "kept:phantom";
const PENDING_KEY = "kept:phantom:pending";

/** What to do once Phantom returns. Set by the caller right before signing. */
export type Pending =
  | { kind: "connect"; returnPath: string }
  | { kind: "signIn"; returnPath: string; wallet: string; nonce: string }
  | {
      kind: "tx";
      returnPath: string;
      label: string;
      /** Private-group invite to keep in this browser once the group exists. */
      invite?: { group: string; code: string };
      /** Check-in to mark confirmed once the transaction lands. */
      confirmCheckin?: { group: string; day: number };
      /** Flag reason to store once the flag transaction lands. */
      flagReason?: { checkin: string; reason: string };
    };

type State = {
  dappSecret: string; // base58 x25519 secret key; kept from connect onward
  sharedSecret?: string; // base58
  session?: string;
  publicKey?: string;
};

function load<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}
const save = (key: string, value: unknown) => localStorage.setItem(key, JSON.stringify(value));

let nextPending: Pending | null = null;
/** Describe what happens after the next signature (deeplink mode only). */
export function setNextPending(pending: Pending) {
  nextPending = pending;
}

/** True while a request sent to Phantom has not been finished by the callback page. */
export function hasPending(): boolean {
  return load(PENDING_KEY) !== null;
}

export function takePending(id: string): Pending | null {
  const stored = load<{ id: string; pending: Pending }>(PENDING_KEY);
  if (!stored || stored.id !== id) return null;
  localStorage.removeItem(PENDING_KEY);
  return stored.pending;
}

export function loadState(): State | null {
  return load<State>(STATE_KEY);
}

export function saveConnection(phantomPublicKey: string, data: string, nonce: string) {
  const state = loadState();
  if (!state) throw new Error(t("Connection info not found, connect again"));
  const shared = nacl.box.before(bs58.decode(phantomPublicKey), bs58.decode(state.dappSecret));
  const opened = nacl.box.open.after(bs58.decode(data), bs58.decode(nonce), shared);
  if (!opened) throw new Error(t("Couldn't decode Phantom's response"));
  const { public_key, session } = JSON.parse(new TextDecoder().decode(opened));
  save(STATE_KEY, { ...state, sharedSecret: bs58.encode(shared), session, publicKey: public_key });
  return public_key as string;
}

export function decryptResponse<T>(data: string, nonce: string): T {
  const state = loadState();
  if (!state?.sharedSecret) throw new Error(t("Session not found, connect again"));
  const opened = nacl.box.open.after(bs58.decode(data), bs58.decode(nonce), bs58.decode(state.sharedSecret));
  if (!opened) throw new Error(t("Couldn't decode Phantom's response"));
  return JSON.parse(new TextDecoder().decode(opened)) as T;
}

/** Event the confirm sheet listens to; detail is { url, label }. */
export const OPEN_EVENT = "kept:phantom-open";
let rejectOpen: ((e: Error) => void) | null = null;

/** Called by the confirm sheet when the user closes it without going to Phantom. */
export function cancelPhantomOpen() {
  localStorage.removeItem(PENDING_KEY);
  rejectOpen?.(new Error("User rejected the request"));
  rejectOpen = null;
}

/**
 * Leaves the page for Phantom. iOS opens the app from a universal link only
 * during a fresh tap, and signing usually follows network calls, so unless
 * `direct` is set the link is shown on a confirm sheet for the user to tap.
 * The promise only settles if the user cancels.
 */
function go(method: string, params: Record<string, string>, pending: Pending, direct = false): Promise<never> {
  const id = bs58.encode(nacl.randomBytes(8));
  save(PENDING_KEY, { id, pending });
  const url = new URL(`${BASE}/${method}`);
  url.search = new URLSearchParams({ ...params, redirect_link: `${location.origin}/phantom/${id}` }).toString();
  if (direct) {
    window.location.assign(url.href);
    return new Promise<never>(() => {});
  }
  return new Promise<never>((_, reject) => {
    rejectOpen = reject;
    window.dispatchEvent(new CustomEvent(OPEN_EVENT, { detail: { url: url.href, label: pending.kind === "signIn" ? "Sign-in signature" : pending.kind === "tx" ? pending.label : "Connection" } }));
  });
}

function encrypted(payload: Record<string, unknown>) {
  const state = loadState();
  if (!state?.sharedSecret || !state.session) throw new WalletNotConnectedError();
  const nonce = nacl.randomBytes(24);
  const box = nacl.box.after(
    new TextEncoder().encode(JSON.stringify({ ...payload, session: state.session })),
    nonce,
    bs58.decode(state.sharedSecret)
  );
  return {
    dapp_encryption_public_key: bs58.encode(nacl.box.keyPair.fromSecretKey(bs58.decode(state.dappSecret)).publicKey),
    nonce: bs58.encode(nonce),
    payload: bs58.encode(box),
  };
}

const currentPath = () => location.pathname + location.search;

function takeNextPending(fallback: Pending): Pending {
  const pending = nextPending ?? fallback;
  nextPending = null;
  return pending;
}

/** iPhone/iPad browsers other than Phantom's own, where no wallet is injected. */
export function needsDeeplink(): boolean {
  if (typeof window === "undefined") return false;
  const ios = /iPhone|iPad|iPod/i.test(navigator.userAgent);
  const w = window as unknown as { phantom?: { solana?: unknown }; solana?: { isPhantom?: boolean } };
  return ios && !w.phantom?.solana && !w.solana?.isPhantom;
}

// Leaving for Phantom must follow a tap: iOS also only opens the app from a
// universal link the user started.
let lastGesture = 0;
if (typeof document !== "undefined") {
  const mark = () => {
    lastGesture = Date.now();
  };
  document.addEventListener("pointerdown", mark, true);
  document.addEventListener("keydown", mark, true);
}
function recentGesture(): boolean {
  const activation = (navigator as Navigator & { userActivation?: { isActive: boolean } }).userActivation;
  return !!activation?.isActive || Date.now() - lastGesture < 4000;
}
const onCallbackPage = () => location.pathname.startsWith("/phantom/");

export const PhantomDeeplinkName = "Phantom" as WalletName<"Phantom">;

const ICON =
  "data:image/svg+xml;base64," +
  btoa(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><rect width="128" height="128" rx="28" fill="#AB9FF2"/><path fill="#fff" d="M28 86c10 0 18-14 22-22 5-11 16-26 34-26 17 0 24 13 24 25 0 15-10 27-20 27-4 0-6-2-6-6 0 4-4 8-9 8-4 0-6-3-6-6 0 4-5 6-9 6-6 0-10-5-30-6Z"/><circle cx="72" cy="60" r="5" fill="#AB9FF2"/><circle cx="90" cy="60" r="5" fill="#AB9FF2"/></svg>'
  );

export class PhantomDeeplinkAdapter extends BaseMessageSignerWalletAdapter<"Phantom"> {
  name = PhantomDeeplinkName;
  url = "https://phantom.com";
  icon = ICON;
  readyState = WalletReadyState.Loadable;
  supportedTransactionVersions: ReadonlySet<TransactionVersion> = new Set(["legacy"] as const);
  private _publicKey: PublicKey | null = null;
  private _connecting = false;

  get publicKey() {
    return this._publicKey;
  }
  get connecting() {
    return this._connecting;
  }

  /**
   * The wallet provider calls this on every page load. It only restores a saved
   * session: leaving for Phantom here would bounce the user back from every
   * callback page, and overwrite the key the pending connect response needs.
   */
  async autoConnect(): Promise<void> {
    if (this.restore()) return;
    // Selecting the wallet in the modal also arrives here, right after a tap.
    if (recentGesture() && !onCallbackPage()) await this.connect();
  }

  async connect(): Promise<void> {
    if (this.restore()) return;
    if (onCallbackPage() || !recentGesture()) return;
    this._connecting = true;
    const dapp = nacl.box.keyPair();
    save(STATE_KEY, { dappSecret: bs58.encode(dapp.secretKey) } satisfies State);
    return go(
      "connect",
      {
        app_url: location.origin,
        dapp_encryption_public_key: bs58.encode(dapp.publicKey),
        cluster: "devnet",
      },
      { kind: "connect", returnPath: currentPath() },
      true // connect only runs right after a tap (see recentGesture)
    );
  }

  /** Restores a saved session (sessions do not expire). */
  private restore(): boolean {
    const state = loadState();
    if (!state?.session || !state.publicKey) return false;
    this._publicKey = new PublicKey(state.publicKey);
    this.emit("connect", this._publicKey);
    return true;
  }

  async disconnect(): Promise<void> {
    // Forget the session locally; Phantom keeps nothing that can sign without the user.
    localStorage.removeItem(STATE_KEY);
    this._publicKey = null;
    this.emit("disconnect");
  }

  async signMessage(message: Uint8Array): Promise<Uint8Array> {
    if (!this._publicKey) throw new WalletNotConnectedError();
    const pending = takeNextPending({ kind: "tx", returnPath: currentPath(), label: "Signature" });
    return go("signMessage", encrypted({ message: bs58.encode(message) }), pending);
  }

  async signTransaction<T extends TransactionOrVersionedTransaction<this["supportedTransactionVersions"]>>(
    transaction: T
  ): Promise<T> {
    if (!this._publicKey) throw new WalletNotConnectedError();
    const tx = transaction as unknown as Transaction;
    const serialized = tx.serialize({ requireAllSignatures: false, verifySignatures: false });
    const pending = takeNextPending({ kind: "tx", returnPath: currentPath(), label: "Transaction" });
    return go("signTransaction", encrypted({ transaction: bs58.encode(serialized) }), pending);
  }
}
