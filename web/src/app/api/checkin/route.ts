import { checkinContext } from "@/lib/checkin-context";
import { buildCheckinTx } from "@/lib/checkin-tx";
import { dailyCode } from "@/lib/daily-code";
import { fail, json, parseWallet, sameOrigin } from "@/lib/http";
import { DUPLICATE_DISTANCE, hamming, MAX_UPLOAD_BYTES, normalisePhoto } from "@/lib/photo";
import { getSessionWallet } from "@/lib/session";
import { supabase } from "@/lib/supabase";
import { decide, inspectPhoto } from "@/lib/vision";

export const maxDuration = 60;

const MAX_ATTEMPTS = 5;

/**
 * Verifies a check-in photo (SPEC §4) and, if it passes, returns a submit_checkin
 * transaction already signed by the attestor for the member to sign and send.
 */
export async function POST(request: Request) {
  if (!sameOrigin(request)) return fail(403, "Geçersiz istek");
  const wallet = await getSessionWallet();
  if (!wallet) return fail(401, "Giriş yapılmadı");

  const form = await request.formData().catch(() => null);
  const group = parseWallet(form?.get("group"));
  const day = Number(form?.get("day"));
  const photo = form?.get("photo");
  if (!group || !Number.isInteger(day) || !(photo instanceof File)) return fail(400, "Eksik bilgi");
  if (photo.size === 0 || photo.size > MAX_UPLOAD_BYTES) return fail(413, "Fotoğraf çok büyük");

  try {
    const c = await checkinContext(group, wallet);
    if (!c.ok) return fail(c.status, c.error);
    if (c.day !== day) return fail(409, "Gün değişti, sayfayı yenile");
    if (c.checkedInToday) return fail(409, "Bugünün fotoğrafını zaten gönderdin");

    // The attempt is recorded before the model is called, so the limit also caps cost.
    const db = supabase();
    const { count } = await db
      .from("checkin_attempts")
      .select("id", { count: "exact", head: true })
      .match({ group_pubkey: group, user_pubkey: wallet, day });
    if ((count ?? 0) >= MAX_ATTEMPTS) return fail(429, `Bugün için ${MAX_ATTEMPTS} deneme hakkın doldu`);
    await db.from("checkin_attempts").insert({ group_pubkey: group, user_pubkey: wallet, day });

    let normalised;
    try {
      normalised = await normalisePhoto(Buffer.from(await photo.arrayBuffer()));
    } catch {
      return fail(400, "Fotoğraf okunamadı");
    }
    const { jpeg, sha256, phash } = normalised;

    // Reject reused photos. This member's own pending tries for today don't count, so a retry works.
    const { data: earlier } = await db
      .from("checkins")
      .select("phash, user_pubkey, group_pubkey, day, status")
      .order("id", { ascending: false })
      .limit(5000);
    const duplicate = (earlier ?? []).some(
      (r) =>
        !(r.user_pubkey === wallet && r.group_pubkey === group && r.day === day && r.status === "pending") &&
        hamming(r.phash, phash) <= DUPLICATE_DISTANCE
    );
    if (duplicate) return json({ approved: false, reason: "Bu fotoğraf daha önce kullanılmış." });

    const code = dailyCode(group, day, wallet);
    let verdict;
    try {
      verdict = await inspectPhoto(jpeg, code.fingerCount, code.handPosition, c.task);
    } catch (e) {
      console.error("vision failed", e instanceof Error ? e.message : e);
      return fail(503, "Fotoğraf şu an kontrol edilemedi, biraz sonra tekrar dene");
    }
    const decision = decide(verdict, code.fingerCount, code.handPosition, c.task);
    if (!decision.approved) return json({ approved: false, reason: decision.reason });

    const path = `${group}/${wallet}/${day}-${sha256.slice(0, 16)}.jpg`;
    const upload = await db.storage.from("checkins").upload(path, jpeg, { contentType: "image/jpeg", upsert: true });
    if (upload.error) throw upload.error;
    const { error: insertError } = await db.from("checkins").upsert(
      { group_pubkey: group, user_pubkey: wallet, day, photo_path: path, sha256, phash, verdict, status: "pending" },
      { onConflict: "group_pubkey,user_pubkey,day,sha256" }
    );
    if (insertError) throw insertError;

    const transaction = await buildCheckinTx(c.group, c.user, day, sha256);
    return json({ approved: true, reason: decision.reason, transaction, day });
  } catch (e) {
    console.error("POST /api/checkin", e);
    return fail(500, "Check-in hazırlanamadı, tekrar dene");
  }
}
