# Kept

Group commitment pools on Solana. Everyone pays the same entry fee, posts one verified photo per day, and the members who keep their promise split the pot. No house cut; the program holds the funds and the rules are fixed at creation.

- Spec: `docs/SPEC.md`
- Build plan: `docs/PLAN.md`
- Agent rules: `CLAUDE.md`

## Quick start
```
npm install
anchor keys sync
anchor build
anchor test
```
Live (devnet demo): https://keptsol.vercel.app (Vercel deploys `main` automatically; root directory `web`).

Web app: copy `web/.env.local` values per `.env.example`, then `cd web && npm install && npm run dev -- --experimental-https`.

## Status
- [x] Anchor program written and type-checked (`cargo check -p kept`)
- [x] Program tests
- [x] Devnet deploy + seed (program `7VuSMEPNctqjXAtm9DsFoeJyGHXrs45BkvrxP9jvdtJK`)
- [x] Web app scaffold: wallet, sign-in, nickname, navigation
- [x] Groups: create, explore, join, detail, my groups, profile, test USDC faucet
- [x] Verifier + camera: per-member daily pose, live camera, Gemini check, attestor-signed check-in
- [x] Feed with reasoned flags, moderator review with AI advice, results and claim
- [x] Blinks: Solana Actions join endpoint and actions.json (invite links unfurl as Blinks)
- [x] Vercel deploy (camera and phone test still to do)

## Known limitations
See `docs/SPEC.md` §7.
