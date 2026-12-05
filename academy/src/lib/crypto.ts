import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

/**
 * AES-256-GCM encryption for stored credentials.
 * CREDENTIALS_ENCRYPTION_KEY: any strong secret (32+ chars). It is hashed to a 256-bit key.
 * Losing the key makes stored credentials unreadable; they must then be re-entered.
 */
function key() {
  const secret = process.env.CREDENTIALS_ENCRYPTION_KEY;
  if (!secret || secret.length < 32) throw new Error("CREDENTIALS_ENCRYPTION_KEY must be set (at least 32 characters).");
  return createHash("sha256").update(secret).digest();
}

export function encrypt(plain: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  const enc = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), enc].map((b) => b.toString("base64")).join(".");
}

export function decrypt(payload: string): string {
  const [iv, tag, enc] = payload.split(".").map((p) => Buffer.from(p, "base64"));
  const d = createDecipheriv("aes-256-gcm", key(), iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(enc), d.final()]).toString("utf8");
}

export const encryptionConfigured = () => Boolean(process.env.CREDENTIALS_ENCRYPTION_KEY && process.env.CREDENTIALS_ENCRYPTION_KEY.length >= 32);
