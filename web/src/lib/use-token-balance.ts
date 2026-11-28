"use client";

import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { useCallback, useEffect, useState } from "react";

/** SOL balance (lamports) of the connected wallet. */
export function useBalances() {
  const { connection } = useConnection();
  const { publicKey } = useWallet();
  const [balances, setBalances] = useState<{ sol: number } | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!publicKey) return;
    let live = true;
    connection
      .getBalance(publicKey, "confirmed")
      .then((sol) => live && setBalances({ sol }))
      .catch(() => live && setBalances(null));
    return () => {
      live = false;
    };
  }, [connection, publicKey, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { balances: publicKey ? balances : null, reload };
}
