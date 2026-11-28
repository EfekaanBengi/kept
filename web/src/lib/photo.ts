import "server-only";
import { createHash } from "node:crypto";
import sharp from "sharp";

export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;
/** Max Hamming distance (of 64 bits) at which two photos count as the same picture. */
export const DUPLICATE_DISTANCE = 6;

/**
 * Normalises an upload: honours EXIF rotation, strips metadata, caps the size.
 * The on-chain photo hash is the SHA-256 of these stored bytes.
 */
export async function normalisePhoto(input: Buffer): Promise<{ jpeg: Buffer; sha256: string; phash: string }> {
  const jpeg = await sharp(input, { failOn: "error" })
    .rotate()
    .resize({ width: 1280, height: 1280, fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: 82, mozjpeg: true })
    .toBuffer();
  return { jpeg, sha256: createHash("sha256").update(jpeg).digest("hex"), phash: await dHash(jpeg) };
}

/** 64-bit difference hash as 16 hex chars: survives resizing and recompression. */
async function dHash(image: Buffer): Promise<string> {
  const px = await sharp(image).grayscale().resize(9, 8, { fit: "fill" }).raw().toBuffer();
  let hex = "";
  for (let y = 0; y < 8; y++) {
    let row = 0;
    for (let x = 0; x < 8; x++) row = (row << 1) | (px[y * 9 + x] > px[y * 9 + x + 1] ? 1 : 0);
    hex += row.toString(16).padStart(2, "0");
  }
  return hex;
}

export function hamming(a: string, b: string): number {
  let n = 0;
  for (let i = 0; i < 16; i += 2) {
    let v = parseInt(a.slice(i, i + 2), 16) ^ parseInt(b.slice(i, i + 2), 16);
    while (v) {
      n += v & 1;
      v >>= 1;
    }
  }
  return n;
}
