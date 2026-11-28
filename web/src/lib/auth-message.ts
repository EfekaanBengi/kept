/** The text the wallet signs to sign in. Built the same way on issue and on verify. */
export function signInMessage(host: string, wallet: string, nonce: string, expiresAt: string) {
  return [
    `${host} adresinde Kept'e giriş yap.`,
    "Bu imza işlem değildir ve ücret almaz.",
    "",
    `Cüzdan: ${wallet}`,
    `Kod: ${nonce}`,
    `Geçerlilik: ${expiresAt}`,
  ].join("\n");
}

export const NICKNAME_PATTERN = /^[a-z0-9_]{3,20}$/;
