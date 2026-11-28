"use client";

import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { Transaction } from "@solana/web3.js";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { SignInGate } from "@/components/sign-in-gate";
import { t } from "@/lib/i18n";
import { countdown } from "@/lib/format";
import { setNextPending } from "@/lib/phantom-deeplink";
import { postJson, txError, useApi } from "@/lib/use-api";
import { useNow } from "@/lib/use-now";

type Code = {
  day: number;
  totalDays: number;
  dayEndsAt: number;
  checkedInToday: boolean;
  task: string;
  fingerCount: number;
  handPosition: string;
  instruction: string;
};
type Result = { approved: boolean; reason: string; transaction?: string; day?: number };
type Stage = "camera" | "preview" | "checking" | "rejected" | "signing" | "done";

const CAPTURE_MAX = 1280;

function CheckinCamera({ group }: { group: string }) {
  const { data: code, error: codeError, loading, reload } = useApi<Code>(`/api/groups/${group}/today-code`);
  const { connection } = useConnection();
  const { signTransaction } = useWallet();
  const now = useNow();
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [facing, setFacing] = useState<"environment" | "user">("environment");
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [stage, setStage] = useState<Stage>("camera");
  const [photo, setPhoto] = useState<{ blob: Blob; url: string } | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  // Live camera only: no file input, so photos cannot come from the gallery.
  useEffect(() => {
    if (stage !== "camera" || !code || code.checkedInToday) return;
    let cancelled = false;
    async function start() {
      if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
        setCameraError(t("The camera needs a secure (https) connection."));
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: facing }, width: { ideal: 1280 }, height: { ideal: 1280 } },
          audio: false,
        });
        if (cancelled) return stream.getTracks().forEach((t) => t.stop());
        streamRef.current = stream;
        setCameraError(null);
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => undefined);
        }
      } catch (e) {
        const name = e instanceof DOMException ? e.name : "";
        setCameraError(
          name === "NotAllowedError"
            ? t("Camera permission was denied. Allow camera access for this site in your browser settings.")
            : name === "NotFoundError"
              ? t("No camera found on this device.")
              : t("Couldn't open the camera.")
        );
      }
    }
    void start();
    return () => {
      cancelled = true;
      stop();
    };
  }, [stage, code, facing, stop]);

  function capture() {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const scale = Math.min(1, CAPTURE_MAX / Math.max(video.videoWidth, video.videoHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    canvas.getContext("2d")!.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        stop();
        setPhoto({ blob, url: URL.createObjectURL(blob) });
        setStage("preview");
      },
      "image/jpeg",
      0.85
    );
  }

  function retake() {
    if (photo) URL.revokeObjectURL(photo.url);
    setPhoto(null);
    setMessage(null);
    setStage("camera");
  }

  async function submit() {
    if (!photo || !code) return;
    setStage("checking");
    setMessage(null);
    const form = new FormData();
    form.set("group", group);
    form.set("day", String(code.day));
    form.set("photo", photo.blob, "checkin.jpg");
    let result: Result;
    try {
      const res = await fetch("/api/checkin", { method: "POST", body: form });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error ?? t("Could not send"));
      result = body as Result;
    } catch (e) {
      setMessage(e instanceof Error ? e.message : t("Could not send"));
      setStage("rejected");
      return;
    }
    if (!result.approved || !result.transaction) {
      setMessage(result.reason);
      setStage("rejected");
      return;
    }

    setStage("signing");
    setMessage(result.reason);
    try {
      if (!signTransaction) throw new Error(t("This wallet can't sign transactions"));
      const tx = Transaction.from(Uint8Array.from(atob(result.transaction), (c) => c.charCodeAt(0)));
      // iPhone Safari: Phantom signs, then /phantom/[id] sends and confirms.
      setNextPending({
        kind: "tx",
        label: "Check-in",
        returnPath: `/g/${group}`,
        confirmCheckin: { group, day: code.day },
      });
      const signed = await signTransaction(tx);
      const sig = await connection.sendRawTransaction(signed.serialize());
      const latest = await connection.getLatestBlockhash("confirmed");
      const confirmation = await connection.confirmTransaction({ signature: sig, ...latest }, "confirmed");
      if (confirmation.value.err) throw new Error(t("The transaction failed on-chain"));
      await postJson("/api/checkin/confirm", { group, day: code.day }).catch(() => undefined);
      setStage("done");
    } catch (e) {
      setMessage(txError(e));
      setStage("rejected");
    }
  }

  if (loading) return <p className="text-muted">{t("Getting today's code…")}</p>;
  if (codeError || !code) {
    return (
      <div className="card flex flex-col gap-3">
        <p role="alert" className="text-danger">{codeError ?? t("Couldn't get the code")}</p>
        <Link href={`/g/${group}`} className="btn-primary self-start">{t("Back to group")}</Link>
      </div>
    );
  }
  if (code.checkedInToday || stage === "done") {
    return (
      <div className="card flex flex-col gap-3">
        <p className="text-lg font-semibold text-accent">{t("Today's check-in is done ✓")}</p>
        <p className="text-sm text-muted">{t("Your photo is saved. See you tomorrow with a new code.")}</p>
        <Link href={`/g/${group}`} className="btn-primary self-start">{t("Back to group")}</Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="rounded-2xl bg-accent px-4 py-3 text-center text-white dark:text-black">
        <p className="text-xs font-medium uppercase tracking-wide opacity-80">
          {t("Day {n} · today's code", { n: code.day + 1 })}
        </p>
        <p className="text-xl font-bold leading-snug">{code.instruction}</p>
        {now > 0 && <p className="text-xs opacity-80">{t("Day ends in {time}", { time: countdown(code.dayEndsAt - now) })}</p>}
      </div>

      {stage === "camera" && (
        <>
          {cameraError ? (
            <div className="card flex flex-col gap-3">
              <p role="alert" className="text-danger">{cameraError}</p>
              <button type="button" className="btn-primary self-start" onClick={() => { setCameraError(null); reload(); }}>
                Tekrar dene
              </button>
            </div>
          ) : (
            <div className="relative overflow-hidden rounded-2xl bg-black" style={{ height: "min(58vh, 520px)" }}>
              <video ref={videoRef} playsInline muted autoPlay className="h-full w-full object-cover"
                style={{ transform: facing === "user" ? "scaleX(-1)" : undefined }} />
              <button type="button" onClick={() => setFacing((f) => (f === "environment" ? "user" : "environment"))}
                className="absolute top-3 right-3 min-h-11 rounded-full bg-black/60 px-4 text-sm font-medium text-white">
                {t("Flip camera")}
              </button>
            </div>
          )}
          <button type="button" onClick={capture} disabled={!!cameraError} className="btn-primary min-h-14 text-base">
            {t("Take photo")}
          </button>
          <p className="text-center text-xs text-muted">
            {t("Photos are taken live on this screen; no gallery uploads. Take it while doing the task: {task}.", { task: code.task })}
          </p>
        </>
      )}

      {photo && stage !== "camera" && (
        // eslint-disable-next-line @next/next/no-img-element -- local blob preview, not an optimisable image
        <img src={photo.url} alt={t("Captured photo")} className="w-full rounded-2xl object-cover" style={{ maxHeight: "50vh" }} />
      )}

      {stage === "preview" && (
        <div className="grid grid-cols-2 gap-3">
          <button type="button" onClick={retake} className="min-h-12 rounded-xl border border-line font-semibold">
            {t("Retake")}
          </button>
          <button type="button" onClick={submit} className="btn-primary min-h-12">
            {t("Submit")}
          </button>
        </div>
      )}
      {stage === "checking" && <p className="text-center text-muted">{t("Checking your photo…")}</p>}
      {stage === "signing" && (
        <p className="text-center text-muted">{t("Approved ✓ Now approve the check-in in your wallet…")}</p>
      )}
      {stage === "rejected" && (
        <div className="card flex flex-col gap-3">
          <p role="alert" className="text-danger">{message}</p>
          <button type="button" onClick={retake} className="btn-primary self-start">{t("Retake")}</button>
        </div>
      )}
    </div>
  );
}

export default function CheckinPage() {
  const { group } = useParams<{ group: string }>();
  return (
    <section className="mx-auto flex w-full max-w-md flex-col gap-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Check-in</h1>
        <Link href={`/g/${group}`} className="text-sm text-muted underline">{t("Back to group")}</Link>
      </div>
      <SignInGate reason={t("Sign in to post a photo.")}>
        <CheckinCamera group={group} />
      </SignInGate>
    </section>
  );
}
