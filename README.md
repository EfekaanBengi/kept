# Kept

Group commitment pools on Solana. Everyone in a group pays the same entry fee into a program vault and posts one verified photo per day. The members who keep their promise split the pot. There is no house cut: the program holds the funds, and the rules are fixed when the group is created.

**Live demo (devnet):** https://keptsol.vercel.app

## Try it (judges)
1. Use Phantom (or any Wallet Standard wallet). In Phantom, open **Settings → Developer Settings → Testnet Mode** and pick **Solana Devnet**. Without this, signing fails with error `-32603`.
2. Open the site, connect, sign the sign-in message (it is not a transaction and costs nothing) and choose a nickname.
3. Open **Profile → Get devnet SOL** if your wallet has less than 0.1 devnet SOL.
4. Join a group on **Keşfet** or create one. Pick a category (study, reading, gym or other) and write the task.
5. Once the group starts, tap **📸 Take today's photo** and take a live photo of your task with your hand making the day's gesture (for example 👍). Your face does not need to be in it.
6. Members can flag photos with a reason in **🖼️ Fotoğraflar ve itiraz**. After the group ends, completers claim their share with **Payımı al**.

On iPhone Safari, the app hands each signature to the Phantom app and returns afterwards. On Android, it uses Mobile Wallet Adapter.

## How it works
| Step | What happens |
| --- | --- |
| Create | The creator fixes the entry fee, start time, number of days, required check-ins and the task. The task text and category are stored off-chain, and their sha256 hash is stored on-chain, so the server ignores metadata that does not match. |
| Join | Members join and pay the fee into the group's PDA vault, only before the start time. |
| Daily code | Each member gets their own daily hand gesture (👍 ✌️ ✋ ☝️ ✊), derived from `HMAC_SHA256(SERVER_SECRET, group:day:user)`. No face or body needed. |
| Check-in | The browser camera takes the photo (no gallery upload). The server re-encodes it, rejects near-duplicates (dHash) and limits attempts. Gemini *reports* what it sees, and code decides: pose matches, task visible, not a screen or stock photo, and confidence at least 0.7. The server then co-signs `submit_checkin` as attestor, and the user signs and pays the fee. |
| Disputes | Members flag with a reason. A check-in becomes disputed at 2 or more flags plus either a majority of voters or 5 or more flags. Only the moderator can reject it, within 2 days. With no ruling, it stays valid. The AI gives the moderator advice only. |
| Claim | Claims open 2 days after the end. Completers split `total_deposited / completed_count`. If nobody completed, everyone gets the entry fee back. |

## Architecture
```
Browser (Next.js, mobile-first, Turkish UI)
  │  wallet adapter / Phantom deeplinks
  ├──► Solana devnet: program `kept` (Anchor)   7VuSMEPNctqjXAtm9DsFoeJyGHXrs45BkvrxP9jvdtJK
  └──► Next.js API routes (Vercel)
         ├─ sign-in (signed nonce → HttpOnly session cookie)
         ├─ daily code, check-in verifier (Gemini), attestor co-sign
         ├─ feed, flag reasons, moderator review, test faucet
         ├─ Solana Actions / Blinks: /api/actions/join/[group], /actions.json
         └─ Supabase (Postgres + private storage, service role only)
```

| Path | Contents |
| --- | --- |
| `programs/kept/` | Anchor program. Accounts: Group, Member, Checkin, Flag. Instructions: create, join, check-in, flag, resolve, claim. |
| `tests/kept.ts` | Program tests (29) |
| `web/` | Next.js 16 app: UI and API routes |
| `scripts/seed.ts` | Demo wallets and demo groups on devnet |
| `supabase/schema.sql` | Tables and the private `checkins` bucket |
| `docker/Dockerfile` | Rust, Solana (Agave), Anchor 1.2.2, Surfpool and Node toolchain |
| `docs/SPEC.md`, `docs/PLAN.md` | Full spec and build plan |

## Run it yourself
**Program** (in Docker):
```
docker build -t soz-dev:1.2.2 docker
docker run -d --name soz-dev -v "$PWD":/work soz-dev:1.2.2 sleep infinity
docker exec soz-dev sh -c "cd /work && anchor build"
docker exec soz-dev sh /work/scripts/test.sh     # offline Surfpool + anchor test
```

**Supabase:** create a project and run `supabase/schema.sql` in the SQL editor.

**Environment:** copy `.env.example` to `.env` (scripts) and `web/.env.local` (app), then fill them in:
- secrets: `SERVER_SECRET`, `SESSION_SECRET`
- keys: the attestor and faucet keys
- Supabase: the URL and service role key
- Gemini: the `VISION_*` variables
- moderator: `MODERATOR_PUBKEY`

**Demo data:**
```
npm install
npm run seed              # demo wallets, results group + live group
npm run seed -- --live-only   # refresh only the live check-in group before a demo
```

**Web:**
```
cd web
npm install
npm run dev -- --experimental-https   # camera needs HTTPS
npx tsc --noEmit && npm run lint && npm run build
```
After a program change, run `npm run copy-idl` in `web/`. Vercel deploys `main` automatically, with root directory `web`.

## Demo script (about 2 minutes)
1. **Problem (15 s):** promises to friends are easy to break. Kept puts money behind them, held by a program and not by a person.
2. **Results group (30 s):** open the seeded results group to show completers, missers, the vault total and **Payımı al**.
3. **Create (20 s):** pick "Ders çalışma", write the task and show the invite link and Solana Action URL.
4. **Check-in (40 s):** open the live group and show the personal daily pose. Take the photo and watch the AI check, then the wallet signature and the on-chain record.
5. **Trust (15 s):** flag a photo with a reason, then show the moderator view with the AI advice. The AI never decides alone.

Before a demo: run `npm run seed -- --live-only`, check that Phantom is in Testnet Mode on Devnet, and check that the wallet has devnet SOL.

## Security and known limitations
- The attestor key and API keys live only on the server. The server accepts only groups whose attestor and moderator match its config.
- For check-ins, the model only reports observations, and rules in code approve. Flags only send a photo to a human moderator, who cannot act on an undisputed photo. In disputes, the model only advises. Task text and flag reasons go to the model as quoted, untrusted data.
- The MVP has one trusted moderator. The program stops that wallet from joining, but not the same person using another wallet. Production would use independent reviewers.
- The in-app camera is a UI restriction only, and the API cannot prove a photo is live. The per-member pose, session and attempt limit make cheating harder, but do not rule out pre-taken, edited or generated images.
- If the verifier (or the Gemini API) is down, members can miss days through no fault of their own. The MVP uses a single attestor.
- Members get their account rent back with **Get my deposit back** after claiming; the creator can close the group once everyone has. Flag records are closed in the same step.
- Colluding or multi-wallet members can force a review but not a rejection. In large groups, 5 wallets are enough to force one. If the moderator is absent, bad photos stay valid. The 2-vote minimum disables flagging in groups of 2.
- The public devnet RPC is rate-limited (HTTP 429). Set a dedicated RPC URL for heavier use. The dial.to Blink preview is currently paused, so the app copies a `solana-action:` URL instead.
- Devnet only; entries are devnet SOL, which has no value.
