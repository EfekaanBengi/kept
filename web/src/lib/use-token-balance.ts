"use client";

import { getAccount, getAssociatedTokenAddressSync } from "@solana/spl-token";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { useCallback, useEffect, useState } from "react";
import { MINT } from "./use-program";

/** SOL (lamports) and test USDC (base units) of the connected wallet. */
export function useBalances() {
  const { connection } = useConnection();
  const { publicKey } = useWallet();
  const [balances, setBalances] = useState<{ sol: number; usdc: number } | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!publicKey) return;
    let live = true;
    const ata = getAssociatedTokenAddressSync(MINT, publicKey);
    Promise.all([
      connection.getBalance(publicKey, "confirmed"),
      getAccount(connection, ata, "confirmed").then((a) => Number(a.amount), () => 0),
    ])
      .then(([sol, usdc]) => live && setBalances({ sol, usdc }))
      .catch(() => live && setBalances(null));
    return () => {
      live = false;
    };
  }, [connection, publicKey, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { balances: publicKey ? balances : null, reload };
}
