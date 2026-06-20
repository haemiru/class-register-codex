import { createHash, createHmac, randomBytes } from "node:crypto";
import { env } from "./env";

export function createLookupToken(seed?: string) {
  const token = seed
    ? createHmac("sha256", env().PII_HASH_PEPPER).update(`lookup:${seed}`).digest("base64url")
    : randomBytes(32).toString("base64url");
  return { token, hash: hashLookupToken(token) };
}

export function hashLookupToken(token: string) {
  return createHash("sha256").update(`${env().PII_HASH_PEPPER}:${token}`).digest("hex");
}

export function stableHash(value: unknown) {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

export function maskEmail(email: string) {
  const [name, domain] = email.split("@");
  return `${name.slice(0, 2)}***@${domain}`;
}
