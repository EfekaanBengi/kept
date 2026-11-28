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
Web app setup arrives in PLAN step 3.

## Status
- [x] Anchor program written and type-checked (`cargo check -p kept`)
- [x] Program tests
- [x] Devnet deploy + seed (program `7VuSMEPNctqjXAtm9DsFoeJyGHXrs45BkvrxP9jvdtJK`)
- [ ] Web app
- [ ] Verifier + camera
- [ ] Blinks
- [ ] Vercel deploy

## Known limitations
See `docs/SPEC.md` §7.
