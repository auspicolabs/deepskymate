import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from "node:crypto";

const PREFIX = "v1";

function masterKeyBytes(): Buffer {
  const raw = process.env.APP_SECRETS_MASTER_KEY?.trim();
  if (!raw) {
    throw new Error("APP_SECRETS_MASTER_KEY is not configured.");
  }
  // Accept base64 32-byte keys or any passphrase (derived).
  try {
    const asB64 = Buffer.from(raw, "base64");
    if (asB64.length === 32) return asB64;
  } catch {
    // fall through
  }
  return scryptSync(raw, "dss-app-secrets-v1", 32);
}

export function encryptSecret(plaintext: string): string {
  const key = masterKeyBytes();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [PREFIX, iv.toString("base64url"), tag.toString("base64url"), encrypted.toString("base64url")].join(":");
}

export function decryptSecret(ciphertext: string): string {
  const parts = ciphertext.split(":");
  if (parts.length !== 4 || parts[0] !== PREFIX) {
    throw new Error("Unsupported secret ciphertext format.");
  }
  const [, ivB64, tagB64, dataB64] = parts;
  const key = masterKeyBytes();
  const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(ivB64!, "base64url"));
  decipher.setAuthTag(Buffer.from(tagB64!, "base64url"));
  const plain = Buffer.concat([decipher.update(Buffer.from(dataB64!, "base64url")), decipher.final()]);
  return plain.toString("utf8");
}

export function secretHint(value: string): string {
  const trimmed = value.trim();
  if (trimmed.length <= 4) return "****";
  return `••••${trimmed.slice(-4)}`;
}

export function hasMasterKey(): boolean {
  return Boolean(process.env.APP_SECRETS_MASTER_KEY?.trim());
}
