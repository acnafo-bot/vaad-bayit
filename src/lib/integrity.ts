import fs from "fs";
import path from "path";
import crypto from "crypto";
import { INTEGRITY_MANIFEST } from "./integrity-manifest.generated";

export interface IntegrityCheckResult {
  ok: boolean;
  mode: "DEV_BYPASS" | "VERIFIED_SEAL" | "VERIFIED_DISK" | "TAMPERED";
  reason?: string;
}

const SEAL_SECRET = (
  process.env.SHCHENIM_INTEGRITY_SECRET ||
  "shch-int-v1-7c21f8e94b30d6a2519e4c7f8a12b603"
).trim();

let cachedResult: IntegrityCheckResult | null = null;

function timingSafeHexEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(Buffer.from(a, "utf8"), Buffer.from(b, "utf8"));
}

/**
 * Runtime Anti-Tampering check (cached per server instance for zero overhead).
 * - In development: always bypasses cleanly so live editing works uninterrupted.
 * - In production:
 *   1. Always verifies the cryptographic HMAC seal over INTEGRITY_MANIFEST.files.
 *   2. When source files exist on disk (self-hosted/cloned copy), also re-hashes
 *      each protected file to detect unauthorized source modifications.
 */
export function verifyCodeIntegrity(forceRecheck = false): IntegrityCheckResult {
  if (process.env.NODE_ENV !== "production" && !forceRecheck) {
    return { ok: true, mode: "DEV_BYPASS" };
  }
  if (cachedResult && !forceRecheck) {
    return cachedResult;
  }

  // 1. Verify HMAC seal on the manifest itself
  const canonical = JSON.stringify(INTEGRITY_MANIFEST.files);
  const expectedSeal = crypto
    .createHmac("sha256", SEAL_SECRET)
    .update(canonical, "utf8")
    .digest("hex");

  if (!timingSafeHexEqual(expectedSeal, INTEGRITY_MANIFEST.seal)) {
    cachedResult = { ok: false, mode: "TAMPERED", reason: "INVALID_INTEGRITY_SEAL" };
    return cachedResult;
  }

  // 2. If running with src/ on disk (e.g., cloned local/VPS node server), verify source hashes
  const root = process.cwd();
  const entries = Object.entries(INTEGRITY_MANIFEST.files);
  let checkedDisk = false;

  for (const [relPath, expectedHash] of entries) {
    const absPath = path.join(root, relPath);
    if (!fs.existsSync(absPath)) continue;
    checkedDisk = true;
    const raw = fs.readFileSync(absPath, "utf8").replace(/\r\n/g, "\n");
    const actualHash = crypto.createHash("sha256").update(raw, "utf8").digest("hex");
    if (!timingSafeHexEqual(actualHash, expectedHash)) {
      cachedResult = {
        ok: false,
        mode: "TAMPERED",
        reason: `FILE_MODIFIED:${relPath}`,
      };
      return cachedResult;
    }
  }

  cachedResult = {
    ok: true,
    mode: checkedDisk ? "VERIFIED_DISK" : "VERIFIED_SEAL",
  };
  return cachedResult;
}
