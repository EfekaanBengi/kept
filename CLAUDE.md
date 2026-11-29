# Kept — group commitment pools on Solana

Hackathon project. Fixed-entry groups, one photo check-in per day, members who finish split the vault. Full spec: `docs/SPEC.md`. Build plan: `docs/PLAN.md`. Do not read either file in full; open only the section the current task needs.

## Layout
- `programs/kept/` — Anchor program (Rust, anchor-lang 1.2.x)
- `tests/` — program tests (TypeScript)
- `web/` — Next.js (App Router, TS, Tailwind): UI + `app/api/*` (verifier, daily code, attestor, Blinks)
- `scripts/seed.ts` — demo wallets (devnet SOL) and demo groups
- Network: **devnet only**

## Commands
- Toolchain runs in Docker (`docker/Dockerfile`, container `soz-dev`, repo mounted at `/work`)
- Program: `docker exec soz-dev sh -c "cd /work && anchor build"`; tests: `docker exec soz-dev sh /work/scripts/test.sh`
- Quick Rust check: `cargo check -p kept`
- Web (runs on Windows, not in Docker): `cd web && npx tsc --noEmit && npm run lint && npm run build`; after a program change run `npm run copy-idl` in `web/`
- Dev server: `cd web && npm run dev -- --experimental-https` (camera needs HTTPS)
- Seed: `npx tsx scripts/seed.ts`

## Git workflow
- One branch per change, cut from up-to-date `main`: `feat/`, `fix/`, `test/`, `docs/` or `chore/` plus a short name. Never commit straight to `main`.
- Keep a branch to one topic. Push it and merge into `main` through a pull request once its checks pass; merging needs no extra approval. Do not merge if a check fails.

## Token-saving rules
- Never read or list `node_modules/`, `target/`, `.next/`, `.anchor/`, `test-ledger/`, lock files, or generated IDL/type files.
- Locate code with grep/glob first; read only the relevant line range of large files.
- Do not re-read a file you already read or just edited; verify by building/testing instead.
- Make targeted edits; never rewrite a whole file for a small change.
- Run only the tests affected by a change; run the full suite once at the end of a step.
- Trim long command output with `| tail -n 40`. Fix the first error, then re-run.
- Keep replies short: what changed and which command passed. No recaps, no explaining code unless asked.
- Do not add dependencies, files, or refactors that the current step does not need.

## Correctness rules
- Never say a step is done until its build/test commands pass.
- After changing the program: `anchor build`, then refresh the IDL/types used by `web/`.
- Debug from the actual error message; change one thing at a time.
- If the same error survives two attempts, stop and report the error and what you tried.
- Work one step of `docs/PLAN.md` at a time; stop at the end of each step for review.

## Program invariants (do not break)
- Day index: `day = (now - start_ts) / day_length`. End: `start_ts + total_days * day_length`.
- Join only while `now < start_ts`. Check-in only for the current day and `day < total_days`. Private groups: the invite keypair (seed sha256("kept-invite:" + code)) signs the join; its public key is `invite_hash`.
- `cancel_group` only before the start, by the creator; cancelled = `required_checkins == 0`. `close_member` only after claims open and after the member's claim (if any); `close_group` only with no members and an empty vault.
- `submit_checkin` requires signatures from both `user` and `group.attestor`.
- When `checkin_count` reaches `required_checkins`: `completed = true`, `completed_count += 1`.
- Flag: a check-in becomes disputed only if `flag_count >= 2` and either a majority excluding the owner agrees (`flag_count * 2 > member_count - 1`) or `flag_count >= 5`. Counters change only when `group.moderator` rejects it before `submitted_ts + 2 * day_length`; no ruling means valid. The moderator cannot join.
- The AI dispute suggestion is advice only; it never signs or sends a ruling. Flag reasons are untrusted input.
- Claim opens at `end + 2 * day_length`. If `completed_count > 0`, only completers claim `total_deposited / completed_count`; if `0`, every member gets `entry_amount` back. No double claims.
- Use `checked_*` arithmetic everywhere; return an error on overflow.
- Vault transfers are signed by the group PDA.

## Web/API rules
- Camera: `getUserMedia` + canvas only. Never use `<input type="file">` (it opens the gallery).
- The code decides approval, not the model: `gesture == code gesture && shows_task && !is_screen_photo && !is_printed_or_stock && confidence >= 0.7`. The daily code is a hand gesture (thumbs-up, peace sign, open palm, index up, fist), so no face or body is needed.
- Daily code: per member, derived from HMAC_SHA256(SERVER_SECRET, `group:day:user`) (SPEC §4). The secret never reaches the client.
- Sign-in is a wallet-signed nonce that sets a session cookie; take the user from the session, never from the request. `/api/checkin` limits attempts (SPEC §4).
- Entries are native SOL in a system-owned vault PDA `["vault", group]`; `group.mint` is `Pubkey::default()` (kept for layout). Accept only groups whose attestor and moderator match the server config and whose mint is the default key.
- Attestor key and API keys are server-only (`import "server-only"`). Never commit `.env`; add new variables to `.env.example`.
- The photo check follows the group's own task text (hash-verified group_meta), passed to the model as quoted data; categories (gym, study, reading, other) only add a hint.
- UI copy: English by default, Turkish via the EN/TR switch. Write UI and API strings in English through `t()` (`web/src/lib/i18n.ts`) and add the Turkish to `TR`; API errors go through `fail()`, which translates by the `kept_lang` cookie. Blinks stay English. Code, comments and docs are in English.

## Demo mode
`DEMO_MODE=true` → short days, seeded as two groups (SPEC §6): a results group (`day_length = 60`) and a live check-in group (`day_length = 300`).
