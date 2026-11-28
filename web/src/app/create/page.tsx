"use client";

import { BN } from "@anchor-lang/core";
import { TOKEN_PROGRAM_ID } from "@solana/spl-token";
import { useWallet } from "@solana/wallet-adapter-react";
import { PublicKey } from "@solana/web3.js";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { SignInGate } from "@/components/sign-in-gate";
import { t } from "@/lib/i18n";
import { CATEGORIES, type Category } from "@/lib/categories";
import { setNextPending } from "@/lib/phantom-deeplink";
import { duration } from "@/lib/format";
import { postJson, txError } from "@/lib/use-api";
import {
  DEMO_MODE,
  hexToBytes,
  newInviteCode,
  saveInvite,
  sha256,
  useKeptProgram,
  vaultPda,
} from "@/lib/use-program";

const DAY_LENGTHS = DEMO_MODE ? [60, 300, 3600, 86400] : [86400];

/** datetime-local value for `minutes` from now, in local time. */
function localInput(minutes: number): string {
  const d = new Date(Date.now() + minutes * 60_000);
  d.setSeconds(0, 0);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

function randomGroupId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return new BN(bytes, "le").toString();
}

type MetaResponse = { group: string; metadataHash: string; attestor: string; moderator: string; mint: string };

export default function CreatePage() {
  const program = useKeptProgram();
  const { publicKey } = useWallet();
  const router = useRouter();
  const [form, setForm] = useState({
    title: "",
    task: t(CATEGORIES.study.task),
    category: "study" as Category,
    entry: "5",
    days: "7",
    jokers: "1",
    maxMembers: "10",
    dayLength: String(DAY_LENGTHS[DEMO_MODE ? 1 : 0]),
    start: "",
    isPublic: true,
  });

  // The default start depends on the current time, so it is set in the browser.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setForm((f) => (f.start ? f : { ...f, start: localInput(DEMO_MODE ? 5 : 60) }));
  }, []);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const set = (key: keyof typeof form) => (value: string | boolean) =>
    setForm((f) => ({ ...f, [key]: value }));

  const days = Number(form.days);
  const jokers = Number(form.jokers);
  const required = days - jokers;

  function validate(): string | null {
    if (form.title.trim().length < 3) return t("Title must be at least 3 characters");
    if (form.task.trim().length < 3) return t("Task must be at least 3 characters");
    const entry = Number(form.entry);
    if (!(entry >= 1 && entry <= 1000)) return t("Entry fee must be 1-1000 USDC");
    if (!Number.isInteger(days) || days < 1 || days > 30) return t("Days must be 1-30");
    if (!Number.isInteger(jokers) || jokers < 0 || required < 1) return t("Jokers must be fewer than days");
    const max = Number(form.maxMembers);
    if (!Number.isInteger(max) || max < 2 || max > 300) return t("Member limit must be 2-300");
    const start = new Date(form.start).getTime();
    if (!Number.isFinite(start) || start < Date.now() + 60_000) return t("Start must be at least 1 minute from now");
    return null;
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const problem = validate();
    if (problem) return setError(problem);
    if (!program || !publicKey) return setError(t("Connect your wallet"));
    setBusy(true);
    setError(null);
    try {
      const groupId = randomGroupId();
      const meta = await postJson<MetaResponse>("/api/groups/metadata", {
        groupId,
        title: form.title.trim(),
        task: form.task.trim(),
        category: form.category,
        isPublic: form.isPublic,
      });
      const group = new PublicKey(meta.group);
      const code = form.isPublic ? null : newInviteCode();
      const inviteHash = code ? await sha256(code) : new Array(32).fill(0);
      setNextPending({
        kind: "tx",
        label: "Create group",
        returnPath: `/g/${meta.group}?created=1`,
        invite: code ? { group: meta.group, code } : undefined,
      });
      await program.methods
        .createGroup(
          new BN(groupId),
          new BN(Math.round(Number(form.entry) * 1_000_000)),
          new BN(Math.floor(new Date(form.start).getTime() / 1000)),
          new BN(Number(form.dayLength)),
          days,
          required,
          Number(form.maxMembers),
          form.isPublic,
          inviteHash,
          new PublicKey(meta.attestor),
          new PublicKey(meta.moderator),
          hexToBytes(meta.metadataHash)
        )
        .accountsPartial({
          creator: publicKey,
          group,
          mint: new PublicKey(meta.mint),
          vault: vaultPda(group),
          tokenProgram: TOKEN_PROGRAM_ID,
        })
        .rpc();
      if (code) saveInvite(meta.group, code);
      router.push(`/g/${meta.group}?created=1`);
    } catch (e) {
      setError(e instanceof Error && !/Transaction|Simulation|0x/.test(e.message) && e.message.length < 80 ? e.message : txError(e));
      setBusy(false);
    }
  }

  return (
    <section className="mx-auto flex w-full max-w-xl flex-col gap-4">
      <h1 className="text-2xl font-bold">{t("Create a group")}</h1>
      <SignInGate reason={t("Sign in to create a group.")}>
        <form onSubmit={submit} className="card flex flex-col gap-4">
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-sm font-medium">{t("What are you promising?")}</legend>
            <div className="grid grid-cols-2 gap-2">
              {(Object.keys(CATEGORIES) as Category[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={form.category === key}
                  onClick={() =>
                    setForm((f) => ({
                      ...f,
                      category: key,
                      // Swap in the template unless the user wrote their own task.
                      task: Object.values(CATEGORIES).some((c) => t(c.task) === f.task) || !f.task ? t(CATEGORIES[key].task) : f.task,
                    }))
                  }
                  className={`min-h-12 rounded-xl border px-3 text-left text-sm font-medium ${
                    form.category === key ? "border-accent bg-accent-soft text-accent" : "border-line"
                  }`}
                >
                  {CATEGORIES[key].emoji} {t(CATEGORIES[key].label)}
                </button>
              ))}
            </div>
          </fieldset>
          <Field label={t("Title")} id="title">
            <input id="title" className="input" value={form.title} maxLength={60}
              onChange={(e) => set("title")(e.target.value)} placeholder={t("e.g. Study every day until finals")} />
          </Field>
          <Field label={t("Task (photos are checked against this)")} id="task">
            <input id="task" className="input" value={form.task} maxLength={200}
              onChange={(e) => set("task")(e.target.value)} placeholder={t("e.g. Play guitar for 30 minutes a day")} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t("Entry fee (USDC)")} id="entry">
              <input id="entry" className="input" inputMode="decimal" value={form.entry}
                onChange={(e) => set("entry")(e.target.value)} />
            </Field>
            <Field label={t("Member limit")} id="max">
              <input id="max" className="input" inputMode="numeric" value={form.maxMembers}
                onChange={(e) => set("maxMembers")(e.target.value)} />
            </Field>
            <Field label={t("Days")} id="days">
              <input id="days" className="input" inputMode="numeric" value={form.days}
                onChange={(e) => set("days")(e.target.value)} />
            </Field>
            <Field label={t("Jokers (days you can skip)")} id="jokers">
              <input id="jokers" className="input" inputMode="numeric" value={form.jokers}
                onChange={(e) => set("jokers")(e.target.value)} />
            </Field>
          </div>
          {DAY_LENGTHS.length > 1 && (
            <Field label={t("Day length (demo)")} id="dayLength">
              <select id="dayLength" className="input" value={form.dayLength}
                onChange={(e) => set("dayLength")(e.target.value)}>
                {DAY_LENGTHS.map((s) => (
                  <option key={s} value={s}>{duration(s)}</option>
                ))}
              </select>
            </Field>
          )}
          <Field label={t("Start")} id="start">
            <input id="start" type="datetime-local" className="input" value={form.start}
              onChange={(e) => set("start")(e.target.value)} />
          </Field>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-sm font-medium">{t("Who can join?")}</legend>
            <label className="flex min-h-11 items-center gap-3">
              <input type="radio" name="vis" checked={form.isPublic} onChange={() => set("isPublic")(true)} />
              {t("Anyone (listed on Explore)")}
            </label>
            <label className="flex min-h-11 items-center gap-3">
              <input type="radio" name="vis" checked={!form.isPublic} onChange={() => set("isPublic")(false)} />
              {t("Invite link only (friends)")}
            </label>
          </fieldset>
          {Number.isInteger(required) && required >= 1 && (
            <p className="text-sm text-muted">
              {t("Post a photo on at least {required} of {days} days to win. Nobody can join after the start.", { required, days })}
            </p>
          )}
          {error && <p role="alert" className="text-sm text-danger">{error}</p>}
          <button type="submit" disabled={busy} className="btn-primary">
            {busy ? t("Waiting for wallet approval…") : t("Create group")}
          </button>
        </form>
      </SignInGate>
    </section>
  );
}

function Field({ label, id, children }: { label: string; id: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium">{label}</label>
      {children}
    </div>
  );
}
