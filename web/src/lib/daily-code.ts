import "server-only";
import { createHmac } from "node:crypto";
import { t, type Locale } from "./i18n";

export const HAND_POSITIONS = ["above_head", "beside_face", "chest"] as const;
export type HandPosition = (typeof HAND_POSITIONS)[number];

const POSITION_TEXT: Record<HandPosition, string> = {
  above_head: "Hold your hand above your head",
  beside_face: "Hold your hand beside your face",
  chest: "Hold your hand at chest height",
};

export type DailyCode = { fingerCount: number; handPosition: HandPosition; instruction: string };

/**
 * Per-member pose for one day (SPEC §4): HMAC_SHA256(SERVER_SECRET, group:day:user).
 * Different for every member, so one member's photo does not fit another's code.
 */
export function dailyCode(group: string, day: number, user: string, locale: Locale = "en"): DailyCode {
  const secret = process.env.SERVER_SECRET;
  if (!secret || secret.length < 32) throw new Error("SERVER_SECRET must be at least 32 characters");
  const h = createHmac("sha256", secret).update(`${group}:${day}:${user}`).digest();
  const fingerCount = (h[0] % 5) + 1;
  const handPosition = HAND_POSITIONS[h[1] % 3];
  return {
    fingerCount,
    handPosition,
    instruction: t(fingerCount === 1 ? "{position} and show 1 finger" : "{position} and show {n} fingers", {
      position: t(POSITION_TEXT[handPosition], undefined, locale),
      n: fingerCount,
    }, locale),
  };
}
