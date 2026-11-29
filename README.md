<p align="center">
  <img src="docs/assets/banner.jpg" alt="Kept — Keep your promise, or pay for it." width="100%" />
</p>

<h1 align="center">Kept — Keep your promise, or pay for it.</h1>

<p align="center">
  <b>Friends stake SOL on a shared habit, prove it daily with AI-checked photos, and those who keep their word split the pot.</b>
</p>

<p align="center">
  <a href="https://keptsol.vercel.app"><b>Live demo</b></a> ·
  <a href="docs/assets/kept-demo.mp4"><b>Demo video</b></a> ·
  <a href="https://explorer.solana.com/address/7VuSMEPNctqjXAtm9DsFoeJyGHXrs45BkvrxP9jvdtJK?cluster=devnet"><b>Program on Explorer</b></a> ·
  <a href="#try-it-in-two-minutes">Try it</a> ·
  <a href="#the-solana-program">Program</a> ·
  <a href="#architecture">Architecture</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Solana-devnet-14F195?style=flat-square&logo=solana&logoColor=white" alt="Solana devnet" />
  <img src="https://img.shields.io/badge/Anchor-1.2.2-512BD4?style=flat-square" alt="Anchor 1.2.2" />
  <img src="https://img.shields.io/badge/Rust-program-000000?style=flat-square&logo=rust" alt="Rust" />
  <img src="https://img.shields.io/badge/Next.js-16-000000?style=flat-square&logo=nextdotjs" alt="Next.js 16" />
  <img src="https://img.shields.io/badge/TypeScript-strict-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Supabase-Postgres_%2B_Storage-3ECF8E?style=flat-square&logo=supabase&logoColor=white" alt="Supabase" />
  <img src="https://img.shields.io/badge/Gemini-vision-4285F4?style=flat-square&logo=google&logoColor=white" alt="Gemini" />
  <img src="https://img.shields.io/badge/program_tests-37_passing-22c58b?style=flat-square" alt="37 program tests passing" />
</p>

---

## The problem

"I'll study every day until finals." "I'll run every morning." Promises like these usually last about three days.

| Friction | What it causes |
| --- | --- |
| **Nothing is at stake** | Skipping a day costs nothing, so the habit quietly dies. |
| **Nobody really checks** | Group chats run on trust and screenshots; "I did it, trust me" is the norm. |
| **Someone has to hold the money** | Friendly bets need a person to collect and pay out, and to be trusted to do it fairly. |
| **Proof is easy to fake** | An old photo or a picture from the internet passes as "today". |

---

## The Kept solution

Kept turns a promise between friends into a small, fair contract on Solana.

- A group picks a habit (study, read, work out, anything) and a **fixed entry fee in SOL**.
- Everyone joins before the start; entries are locked in a **vault owned by the program**, with no house and no admin.
- Every day, each member gets a **secret hand sign** (👍 ✌️ ✋ ☝️ ✊) and takes a **live photo** of the task with that sign. No face needed.
- **Gemini reports what it sees; strict rules in code decide.** Only then does the server co-sign the check-in on-chain.
- Friends can **flag** a photo with a reason; with enough support a **human moderator** rules, and the AI only advises.
- When the group ends, **those who kept their word split the pot**. If nobody did, everyone gets their entry back.

> **The money is held by a program, the rules are fixed at creation, and every check-in is a signed on-chain record.**

### Habit apps vs. Kept

| | Typical habit app or group chat | Kept |
| --- | --- | --- |
| **Stakes** | None, or points and streaks | Real SOL, the same entry for everyone |
| **Who holds the money** | A friend, or nobody | A program-owned vault (PDA) |
| **Proof** | Tick a box or post any photo | Live in-app photo with a per-member, per-day secret hand sign |
| **Verification** | Honour system | AI observes, code decides, attestor co-signs on-chain |
| **Disputes** | Arguments in the chat | Reasoned flags, a vote threshold, a human moderator with a deadline |
| **Payout** | Manual, if at all | One tap; finishers split the vault, or everyone is refunded |

```mermaid
flowchart LR
    A["Members join<br/>same entry in SOL"] --> V[("Program vault<br/>PDA")]
    B["Daily photo<br/>+ secret hand sign"] --> G["Gemini<br/>observes"]
    G --> C{"Rules in code<br/>decide"}
    C -- approved --> S["Server co-signs<br/>check-in on-chain"]
    C -- rejected --> R["Retake<br/>(attempt limit)"]
    S --> F["Friends may flag<br/>with a reason"]
    F --> M["Human moderator<br/>rules (AI advises)"]
    V --> W["Claims open:<br/>finishers split the pot"]
```

---

## How a challenge works

### 01 — Create
Pick a category and write the task ("Study for an hour with your notes in view"). Set the entry fee, number of days, jokers (days you may skip), member limit and start time. One wallet approval creates the group on-chain; its rules can never change. The task text lives in Supabase, and its hash is fixed on-chain, so edited metadata is ignored.

### 02 — Join
Share the invite link. It is also a **Solana Action**, so it can unfurl as a one-tap **Blink**. Joining moves the entry fee into the group's vault. Joining closes at the start time. Private groups are joined with an invite code that **never appears on-chain**.

### 03 — Check in every day
The app shows today's code, for example *"Show a thumbs-up 👍 next to your task"*. The photo is taken live in the app (no gallery uploads). The server re-encodes it, rejects near-duplicates, enforces an attempt limit and asks Gemini what it sees. Code approves only if the hand sign matches, the task is visible, it is not a photo of a screen or a stock image, and confidence is at least 0.7. The server then co-signs the `submit_checkin` transaction and the member signs and pays the fee.

### 04 — Keep each other honest
Members can flag a check-in with a reason. It becomes **disputed** only with real support: at least 2 flags and either a majority of the other members or 5 flags. Only the moderator can reject it, within two day-lengths; with no ruling, the check-in stands. The AI suggestion is advice only and never signs anything.

### 05 — Claim
Claims open two day-lengths after the end (time for disputes). Finishers each claim `total_deposited / finishers`; if nobody finished, everyone claims their entry back. Afterwards, **Get my deposit back** closes the member's records and returns their rent; the creator can then close the group.

```mermaid
stateDiagram-v2
    [*] --> Upcoming: create_group
    Upcoming --> Upcoming: join_group
    Upcoming --> Cancelled: cancel_group (creator)
    Upcoming --> Active: start time
    Active --> Active: submit_checkin / flag_checkin
    Active --> Review: end of last day
    Review --> Review: resolve_dispute (moderator)
    Review --> Claimable: end + 2 day-lengths
    Cancelled --> Claimable: immediately (refunds)
    Claimable --> Closed: claim, close_member, close_flag, close_group
    Closed --> [*]
```

---

## Screenshots

| Explore | A real check-in, approved | Winners split the pot |
| --- | --- | --- |
| <img src="docs/assets/explore.jpg" alt="Explore page with open groups" /> | <img src="docs/assets/checkin-approved.jpg" alt="Check-in approved by the AI" /> | <img src="docs/assets/claim.jpg" alt="Claiming the payout" /> |

🎬 **[Watch the 2½-minute demo video](docs/assets/kept-demo.mp4)**

---

## Try it in two minutes

1. Open **https://keptsol.vercel.app** on your phone or laptop.
2. In Phantom, go to **Settings → Developer Settings → Testnet Mode** and pick **Solana Devnet** (otherwise signing fails with `-32603`).
3. **Connect wallet**, sign the free sign-in message (not a transaction) and choose a nickname.
4. No devnet SOL? **Profile → Get devnet SOL**.
5. Join a group on **Explore** before it starts, or create your own.
6. Once it starts, tap **📸 Take today's photo** and show the day's hand sign next to your task.
7. When it ends, tap **💰 Claim my share**, then **Get my deposit back**.

On iPhone Safari, each signature opens the Phantom app and returns. Android uses Mobile Wallet Adapter. The UI switches between **English and Turkish** and follows the device's **light/dark** theme (or pick one in Profile).

---

## Product surface

| Screen | What it does | Backed by |
| --- | --- | --- |
| **Explore** | Open groups with search, spots left, start countdown, *Full* and *Joining closed* states | Program accounts + hash-verified metadata |
| **Create** | Category, task, entry fee, days, jokers, limit, start, public or private | `create_group` + `/api/groups/metadata` |
| **Group** | Rules, pot, members' progress, invite link and Blink URL, join, cancel | Program accounts, Solana Actions |
| **Check-in** | Today's secret hand sign, live camera, AI check, wallet signature | `/api/checkin` → Gemini → `submit_checkin` |
| **Photos** | The group's recent photos with flagging (reason required) | Private Supabase Storage via signed URLs, `flag_checkin` |
| **Review** | Moderator queue with flag reasons and AI advice | `resolve_dispute` |
| **Results / Claim** | Winners, payout, claim, deposit refund | `claim`, `close_member`, `close_flag` |
| **Profile** | Nickname, devnet SOL, faucet, theme and language | Session cookie, `/api/faucet` |

---

## The Solana program

Program ID (devnet): [`7VuSMEPNctqjXAtm9DsFoeJyGHXrs45BkvrxP9jvdtJK`](https://explorer.solana.com/address/7VuSMEPNctqjXAtm9DsFoeJyGHXrs45BkvrxP9jvdtJK?cluster=devnet) · Source: [`programs/kept/src/lib.rs`](programs/kept/src/lib.rs) · Tests: [`tests/kept.ts`](tests/kept.ts)

### Accounts

| Account | Seeds | Holds |
| --- | --- | --- |
| **Group** | `["group", creator, group_id]` | Rules (entry, start, day length, days, required check-ins, limit), attestor, moderator, invite key, metadata hash, counters |
| **Vault** | `["vault", group]` | The entries, in lamports. A system account only the program can sign for |
| **Member** | `["member", group, user]` | Check-in count, last day, completed, claimed |
| **Checkin** | `["checkin", member, day]` | Photo hash, time, flag count, disputed / resolved / rejected |
| **Flag** | `["flag", checkin, flagger]` | One flag per member per check-in |

### Instructions

| Instruction | Who | What it enforces |
| --- | --- | --- |
| `create_group` | Anyone | Valid rules; entry ≥ the vault's rent-exempt minimum; start in the future |
| `join_group` | Member | Before the start; not full; not the moderator; private groups need the invite keypair's signature |
| `submit_checkin` | Member **+ attestor** | Both sign; only the current day; one per day; marks completion at the required count |
| `flag_checkin` | Another member | Within one day-length; dispute at ≥ 2 flags and a majority (or 5 flags) |
| `resolve_dispute` | Moderator | Disputed only; before the deadline; a rejection rolls back the counters |
| `claim` | Member | After disputes close; finishers split the pot, or everyone is refunded; no double claims |
| `cancel_group` | Creator | Before the start; every member can then claim their entry back |
| `close_member` | Member | After claims open and after their claim; closes their member and check-in accounts |
| `close_flag` | Flagger | After claims open; the flag must point at this group's check-in |
| `close_group` | Creator | No members left and the vault is empty |

All arithmetic is checked; transfers out of the vault are signed by the vault PDA; the last claimant also receives the rounding remainder so the vault ends at exactly zero.

---

## Architecture

```mermaid
flowchart TB
    subgraph Client["Browser (Next.js, mobile-first)"]
        UI["Pages + camera<br/>EN/TR, light/dark"]
        W["Wallet Standard · Phantom deeplinks · MWA"]
    end
    subgraph Server["Next.js API routes (Vercel)"]
        AUTH["Sign-in: signed nonce → session cookie"]
        CHK["Check-in verifier<br/>re-encode · dHash · attempt limit"]
        ATT["Attestor co-signer"]
        ACT["Solana Actions / Blinks"]
        FAU["Devnet SOL faucet"]
    end
    subgraph Data["Supabase"]
        PG[("Postgres<br/>profiles · group_meta · checkins · flags")]
        ST[("Private Storage<br/>check-in photos")]
    end
    GEM["Gemini vision<br/>observes only"]
    SOL[("Solana devnet<br/>Kept program")]
    UI --> W --> SOL
    UI --> AUTH & CHK & ACT
    CHK --> GEM
    CHK --> PG & ST
    CHK --> ATT --> SOL
    ACT --> SOL
    FAU --> SOL
```

**In the browser:** pages, the live camera (`getUserMedia` + canvas, no file input), wallet signing, and reading program accounts.

**On the server:** sign-in sessions, the daily hand-sign code (`HMAC_SHA256(SERVER_SECRET, group:day:user)`, never sent ahead of time), photo checks, the attestor key, flag reasons, moderator advice, the faucet and the Blink endpoints. The server accepts only groups whose attestor and moderator match its configuration.

**On-chain:** the money, the rules, every check-in, flag, ruling and payout.

---

## Trust model and scope

| Party | Can | Cannot |
| --- | --- | --- |
| **Program** | Hold the entries; enforce rules, deadlines and payouts | Be changed per group after creation |
| **Attestor (server key)** | Co-sign a check-in after the photo passes | Check in alone (the member must sign), move funds, or touch the vault |
| **Gemini** | Report what it sees in a photo; suggest a ruling | Approve a check-in or sign anything; code decides |
| **Moderator** | Reject a *disputed* check-in before its deadline | Act on an undisputed photo, join groups, or move funds |
| **Members** | Join, check in, flag with a reason, claim | Dispute alone (≥ 2 flags needed) or claim twice |
| **Supabase** | Store metadata, photos and attempts (RLS on, server-only access) | Change a group's rules; edited metadata fails the on-chain hash check |

Scope and known limits (MVP, devnet):
- One trusted moderator and one attestor; production would use several independent ones.
- The in-app camera is a UI restriction; the per-member daily hand sign, session and attempt limit make cheating harder but cannot rule out staged or generated images.
- If the verifier or Gemini is down, members may miss days through no fault of their own; jokers only partly cover this.
- Colluding wallets can force a review but not a rejection; with no ruling, a bad photo stays valid. Groups of two cannot dispute.
- Deposit refunds close at most 20 check-ins and 8 flags per transaction; very long groups leave the rest open.
- The public devnet RPC is rate-limited (HTTP 429). Entries are devnet SOL, which has no value.

---

## Run locally

**Requirements:** Docker (for the Rust/Solana/Anchor toolchain), Node 22+, a Supabase project and a Gemini API key.

**Program** (in Docker):
```bash
docker build -t soz-dev:1.2.2 docker
docker run -d --name soz-dev -v "$PWD":/work soz-dev:1.2.2 sleep infinity
docker exec soz-dev sh -c "cd /work && anchor build"
docker exec soz-dev sh /work/scripts/test.sh     # 37 tests on an offline Surfpool validator
```

**Supabase:** create a project and run [`supabase/schema.sql`](supabase/schema.sql) in the SQL editor.

**Web:**
```bash
cp .env.example web/.env.local                   # then fill in the values below
cd web && npm install
npm run dev -- --experimental-https              # the camera needs HTTPS
npx tsc --noEmit && npm run lint && npm run build
```
After a program change, run `npm run copy-idl` in `web/`. Vercel deploys `main` automatically (root directory `web`).

**Demo data:** `npm install && npm run seed` (or `npm run seed -- --live-only` for a fresh live group before a demo).

## Configuration

| Variable | Where | Purpose |
| --- | --- | --- |
| `SERVER_SECRET` | server | HMAC key for the daily hand-sign codes |
| `SESSION_SECRET` | server | Signs the session cookie |
| `ATTESTOR_SECRET_KEY` | server | Co-signs approved check-ins |
| `FAUCET_SECRET_KEY` | server | Pays out devnet SOL from `/api/faucet` |
| `MODERATOR_PUBKEY` | server + client | The only wallet that can rule on disputes |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | server | Postgres + Storage (service role never reaches the browser) |
| `VISION_PROVIDER`, `VISION_API_KEY`, `VISION_MODEL`, `VISION_FALLBACK_MODEL` | server | Gemini photo checks |
| `SOLANA_RPC_URL`, `PROGRAM_ID`, `DEMO_MODE` | server + client (`NEXT_PUBLIC_*`) | Cluster, program and demo-length days |

See [`.env.example`](.env.example) for the full list.

## Repository map

```
programs/kept/src/lib.rs         Anchor program: accounts, instructions, errors
tests/kept.ts                    37 program tests (Surfpool)
web/src/app/                     Pages: explore, create, group, check-in, photos, review, profile
web/src/app/api/                 Sign-in, check-in verifier, feed, flags, review, faucet, Blinks
web/src/lib/vision.ts            Gemini prompt, strict JSON schema, decide() rule
web/src/lib/daily-code.ts        Per-member daily hand sign (HMAC)
web/src/lib/checkin-tx.ts        Attestor-co-signed check-in transaction
web/src/lib/invite.ts            Invite keypair derived from the invite code
web/src/lib/phantom-deeplink.ts  iPhone Phantom approve-and-return flow
web/src/lib/i18n.ts              English / Turkish strings
supabase/schema.sql              Tables, RLS, private photo bucket
scripts/seed.ts                  Demo wallets and groups on devnet
docker/Dockerfile                Rust, Agave, Anchor 1.2.2, Surfpool, Node
docs/SPEC.md                     Full specification
```

## Technology stack

| Layer | Technology |
| --- | --- |
| Chain | Solana devnet, Anchor 1.2.2 (Rust), native SOL vault PDAs |
| Web | Next.js 16 (App Router, React Compiler), TypeScript, Tailwind CSS 4 |
| Wallets | Solana Wallet Adapter (Wallet Standard), Phantom deeplinks (iPhone), Mobile Wallet Adapter (Android) |
| Actions | Solana Actions / Blinks (`@solana/actions`) |
| Data | Supabase Postgres + private Storage, Row Level Security |
| AI | Gemini vision with a strict JSON schema; the decision is made in code |
| Tooling | Docker, Surfpool, Vercel |
