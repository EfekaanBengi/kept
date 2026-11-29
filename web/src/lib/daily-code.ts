import "server-only";
import { createHmac } from "node:crypto";
import { t, type Locale } from "./i18n";

/** Hand gestures used as the daily code. None of them needs the face or body in the photo. */
export const GESTURES = ["thumbs_up", "peace_sign", "open_palm", "index_up", "fist"] as const;
export type Gesture = (typeof GESTURES)[number];

/** UI label (an English `t()` key). */
export const GESTURE_LABEL: Record<Gesture, string> = {
  thumbs_up: "a thumbs-up 👍",
  peace_sign: "a peace sign ✌️",
  open_palm: "an open palm ✋",
  index_up: "one finger pointing up ☝️",
  fist: "a closed fist ✊",
};

export type DailyCode = { gesture: Gesture; instruction: string };

/**
 * Per-member gesture for one day (SPEC §4): HMAC_SHA256(SERVER_SECRET, group:day:user).
 * Different for every member and day, so an old or borrowed photo does not fit.
 */
export function dailyCode(group: string, day: number, user: string, locale: Locale = "en"): DailyCode {
  const secret = process.env.SERVER_SECRET;
  if (!secret || secret.length < 32) throw new Error("SERVER_SECRET must be at least 32 characters");
  const h = createHmac("sha256", secret).update(`${group}:${day}:${user}`).digest();
  const gesture = GESTURES[h[0] % GESTURES.length];
  return {
    gesture,
    instruction: t("Show {gesture} next to your task", { gesture: t(GESTURE_LABEL[gesture], undefined, locale) }, locale),
  };
}
