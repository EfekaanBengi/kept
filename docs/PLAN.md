# Build plan

Work one step at a time. Each step ends with its "Done when" checks passing; stop and report after each step. Paste the step's prompt into Claude Code to start it.

## Step 0 — Toolchain (manual, ~10 min)
Install Rust, Solana CLI (Agave) and Anchor 1.2.x (`avm install 1.2.2 && avm use 1.2.2`), Node 20+.
```
solana-keygen new            # skip if ~/.config/solana/id.json exists
solana config set --url devnet
npm install
anchor keys sync             # writes the real program ID into lib.rs and Anchor.toml
anchor build
```
Copy the new program ID into `.env.example` / `web/.env.local` if it changed.
**Done when:** `anchor build` succeeds.

## Step 1 — Program tests
> Read CLAUDE.md and docs/SPEC.md §3. The program in `programs/kept/src/lib.rs` is already written and type-checks. Write `tests/kept.ts` covering every case in SPEC §3 "Required tests". Use the local validator via `anchor test`, a short `day_length` (2–3 s) and real waits to move between days; create a mock mint and token accounts with `@solana/spl-token`. Fix any program bug the tests expose, keeping the invariants in CLAUDE.md. Stop when all tests pass.

**Done when:** `anchor test` passes all cases.

## Step 2 — Devnet deploy + seed
> Deploy the program to devnet (`anchor deploy --provider.cluster devnet`). Write `scripts/seed.ts` per SPEC §6: create the mock USDC mint (6 decimals), create 3 demo keypairs under `keys/` (gitignored), airdrop SOL, mint 100 tokens each, and create the two public demo groups described in SPEC §6, using the attestor keypair from env. Support `--live-only` to create just a new live group. Print the mint, group and demo wallet addresses.

**Done when:** seed runs end to end on devnet and prints addresses.

## Step 3 — Web scaffold + wallet
> Create the Next.js app in `web/` (App Router, TS, Tailwind). Add wallet-adapter (Phantom, Solflare) on devnet, a header with the connect button, the SPEC §4 "Sign-in and profile" routes, the nickname page, the SPEC §5 navigation shell (mobile-first), and a typed program client generated from `target/idl/kept.json` and `target/types/kept.ts` (copy them into `web/src/idl/` via an npm script). Turkish UI copy. Run `supabase/schema.sql` first (tell me if I need to run it). Other pages stay placeholders.

**Done when:** `npx tsc --noEmit && npm run lint && npm run build` pass in `web/` and a new wallet can connect, sign in and pick a nickname.

## Step 4 — Groups: create, explore, join, detail
> Implement SPEC §5 pages 2–4, the `/groups`, `/join` and `/profile` routes, and the API routes `POST /api/groups/metadata` and `GET /api/groups`, with the trusted-group check. Joining calls `join_group` from the browser wallet; private groups take an invite code from the URL. Show pot, members and progress read from chain.

**Done when:** I can create a group, see it on Explore, join it from a second wallet, and see the pot update.

## Step 5 — Daily code + camera + verifier
> Implement SPEC §4 "Daily code", `POST /api/checkin`, the vision prompt, pHash duplicate check, attestor partial signing, the session check, the attempt limit, the trusted-group check, and SPEC §5 page 5 (camera with getUserMedia, no file input). The vision provider is chosen by env. The code makes the decision, not the model.

**Done when:** a correct photo produces an on-chain check-in; a photo without the code and a non-gym photo are rejected with a reason.

## Step 6 — Feed, flag, results, claim
> Implement SPEC §5 pages 6–7: the feed of check-ins still open for flagging, with a flag button (`flag_checkin`) that asks for a reason, the SPEC §4 "Disputes" routes, the moderator page `/review` (`resolve_dispute`, with the AI suggestion), and the results page with `claim` and Explorer links.

**Done when:** full demo flow from SPEC §6 works on devnet in demo mode.

## Step 7 — Blinks
> Implement the Solana Actions join endpoints, `actions.json` and CORS per SPEC §4, plus a "share invite" button that copies the dial.to link.

**Done when:** the invite link opens in dial.to and joining works from there.

## Step 8 — Deploy + polish
> Deploy `web/` to Vercel with env vars, test the camera flow on a phone inside Phantom's in-app browser, and write README sections: setup, env, architecture, known limitations (SPEC §7).

**Done when:** the live URL runs the demo on phone and desktop.
