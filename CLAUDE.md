# Söz — group commitment pools on Solana

Hackathon project. Fixed-entry groups, one photo check-in per day, members who finish split the vault. Full spec: `docs/SPEC.md`. Build plan: `docs/PLAN.md`. Do not read either file in full; open only the section the current task needs.

## Layout
- `programs/soz/` — Anchor program (Rust, anchor-lang 1.2.x)
- `tests/` — program tests (TypeScript)
- `web/` — Next.js (App Router, TS, Tailwind): UI + `app/api/*` (verifier, daily code, attestor, Blinks)
- `scripts/seed.ts` — mock USDC mint, demo wallets, demo group
- Network: **devnet only**

## Commands
- Program: `anchor build` then `anchor test`
- Quick Rust check: `cargo check -p soz`
- Web: `cd web && npx tsc --noEmit && npm run lint && npm run build`
- Dev server: `cd web && npm run dev -- --experimental-https` (camera needs HTTPS)
- Seed: `npx tsx scripts/seed.ts`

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
- Join only while `now < start_ts`. Check-in only for the current day and `day < total_days`.
- `submit_checkin` requires signatures from both `user` and `group.attestor`.
- When `checkin_count` reaches `required_checkins`: `completed = true`, `completed_count += 1`.
- Flag: majority excluding the owner (`flag_count * 2 > member_count - 1`) rejects the check-in and rolls counters back.
- Claim opens at `end + day_length`. If `completed_count > 0`, only completers claim `total_deposited / completed_count`; if `0`, every member gets `entry_amount` back. No double claims.
- Use `checked_*` arithmetic everywhere; return an error on overflow.
- Vault transfers are signed by the group PDA.

## Web/API rules
- Camera: `getUserMedia` + canvas only. Never use `<input type="file">` (it opens the gallery).
- The code decides approval, not the model: `finger_count == code && is_gym_environment && !is_screen_photo && !is_printed_or_stock && confidence >= 0.7`.
- Daily code: first byte of HMAC_SHA256(SERVER_SECRET, `group:day`) % 5 + 1. The secret never reaches the client.
- Attestor key and API keys are server-only (`import "server-only"`). Never commit `.env`; add new variables to `.env.example`.
- UI copy is in Turkish; code, comments and docs are in English.

## Demo mode
`DEMO_MODE=true` → `day_length = 60` seconds (1 minute = 1 day).
