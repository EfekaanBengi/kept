#!/bin/sh
# Program tests. Run inside the toolchain container:
#   docker exec soz-dev sh /work/scripts/test.sh
# Surfpool is started here in offline mode; with the validator that `anchor test`
# starts by itself, the suite failed during setup ("Blockhash not found").
cd "$(dirname "$0")/.." || exit 1
surfpool start --offline --no-tui --no-studio --no-deploy \
  --log-path /tmp/surfpool-logs >/tmp/surfpool.log 2>&1 &
SURFPOOL=$!
trap 'kill $SURFPOOL 2>/dev/null' EXIT
i=0
until solana cluster-version -u http://127.0.0.1:8899 >/dev/null 2>&1; do
  i=$((i + 1))
  if [ "$i" -gt 60 ]; then
    echo "surfpool did not start"
    tail -n 20 /tmp/surfpool.log
    exit 1
  fi
  sleep 1
done
anchor test --skip-local-validator
