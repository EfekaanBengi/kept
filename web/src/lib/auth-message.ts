/**
 * The text the wallet signs to sign in. Built the same way on issue and on verify.
 * Plain ASCII on purpose: Phantom's mobile deeplink signMessage failed with
 * "Unexpected error" (-32603) on the earlier Turkish, multi-line wording.
 */
export function signInMessage(host: string, wallet: string, nonce: string, expiresAt: string) {
  return `Kept sign-in for ${host}. Wallet ${wallet}. Code ${nonce}. Valid until ${expiresAt}. No fee, not a transaction.`;
}

export const NICKNAME_PATTERN = /^[a-z0-9_]{3,20}$/;
