"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { useAuth } from "@/components/auth";
import { SignInGate } from "@/components/sign-in-gate";
import { NICKNAME_PATTERN } from "@/lib/auth-message";
import { t } from "@/lib/i18n";

/** Only same-site paths are allowed as the return target. */
function nextPath(): string {
  const next = new URLSearchParams(window.location.search).get("next") ?? "/";
  return next.startsWith("/") && !next.startsWith("//") ? next : "/";
}

export default function OnboardingPage() {
  const { me, refresh } = useAuth();
  const router = useRouter();
  const [nickname, setNickname] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (me?.nickname) router.replace(nextPath());
  }, [me, router]);

  const value = nickname.trim().toLowerCase();
  const valid = NICKNAME_PATTERN.test(value);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!valid) return;
    setSaving(true);
    setError(null);
    const res = await fetch("/api/me/nickname", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ nickname: value }),
    });
    if (res.ok) {
      await refresh();
    } else {
      setError((await res.json().catch(() => null))?.error ?? t("Could not save"));
      setSaving(false);
    }
  }

  return (
    <section className="mx-auto flex w-full max-w-md flex-col gap-4">
      <h1 className="text-2xl font-bold">{t("Choose your nickname")}</h1>
      <SignInGate reason={t("Sign in to choose a nickname.")}>
        <form onSubmit={submit} className="card flex flex-col gap-3">
          <label htmlFor="nickname" className="text-sm font-medium">
            {t("Nickname")}
          </label>
          <input
            id="nickname"
            className="input"
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={20}
            placeholder={t("example_name")}
          />
          <p className="text-sm text-muted">
            {t("3-20 characters: lowercase letters, digits and _. It can't be changed later.")}
          </p>
          {error && <p role="alert" className="text-sm text-danger">{error}</p>}
          <button type="submit" disabled={!valid || saving} className="btn-primary">
            {saving ? t("Saving…") : t("Continue")}
          </button>
        </form>
      </SignInGate>
    </section>
  );
}
