/**
 * Edge-Runtime & Node-compatible Domain Lock + Signed HMAC-SHA256 License Validation.
 * Safe-by-default: never deletes data; blocks unauthorized production copies cleanly.
 */

export interface LicensePayload {
  tenant: string;
  domains: string[];
  exp: number; // Unix timestamp in seconds
  edition?: string;
  issuedAt?: number;
}

export interface AuthCheckResult {
  allowed: boolean;
  mode: "DEV_BYPASS" | "LICENSE_VERIFIED" | "DOMAIN_VERIFIED" | "OPEN_PILOT" | "BLOCKED";
  reason?: string;
  tenant?: string;
}

// Built-in authorized production domains for Arba Aratzot 37 (prevents unauthorized cloning to other domains)
const BUILTIN_ALLOWED_DOMAINS = [
  "vaad-bayit-brown.vercel.app",
  "*.vaad-bayit-brown.vercel.app",
];

// Verification key: prefer SHCHENIM_LICENSE_SECRET env var, fallback to internal Shchenim salt
const INTERNAL_VERIFY_SALT = "shch-ip-v1-a8f4c291e7b03d5594c12a7e8f3b6d04";

function getLicenseVerifySecret(): string {
  return (process.env.SHCHENIM_LICENSE_SECRET || INTERNAL_VERIFY_SALT).trim();
}

export function normalizeHost(rawHost: string): string {
  return rawHost.trim().toLowerCase().replace(/:\d+$/, "");
}

export function isLocalDevHost(host: string): boolean {
  const h = normalizeHost(host);
  return (
    h === "localhost" ||
    h === "127.0.0.1" ||
    h === "::1" ||
    h.endsWith(".local")
  );
}

export function matchesDomainPattern(host: string, pattern: string): boolean {
  const h = normalizeHost(host);
  const p = pattern.trim().toLowerCase().replace(/:\d+$/, "");
  if (!p) return false;
  if (p === "*") return true;
  if (p.startsWith("*.")) {
    const suffix = p.slice(2);
    return h === suffix || h.endsWith(`.${suffix}`);
  }
  return h === p;
}

function base64UrlToUint8Array(input: string): Uint8Array {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (input.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function verifySignedLicenseToken(
  token: string,
  host: string
): Promise<{ valid: boolean; reason?: string; payload?: LicensePayload }> {
  const parts = token.trim().split(".");
  if (parts.length !== 3 || parts[0] !== "SHCH1") {
    return { valid: false, reason: "INVALID_LICENSE_FORMAT" };
  }
  const [, payloadB64, sigB64] = parts;

  try {
    const encoder = new TextEncoder();
    const keyData = encoder.encode(getLicenseVerifySecret());
    const cryptoKey = await crypto.subtle.importKey(
      "raw",
      keyData,
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["verify"]
    );
    const sigBytes = base64UrlToUint8Array(sigB64);
    const dataBytes = encoder.encode(`SHCH1.${payloadB64}`);
    const ok = await crypto.subtle.verify(
      "HMAC",
      cryptoKey,
      sigBytes.buffer as ArrayBuffer,
      dataBytes.buffer as ArrayBuffer
    );
    if (!ok) {
      return { valid: false, reason: "INVALID_LICENSE_SIGNATURE" };
    }

    const decodedJson = new TextDecoder().decode(base64UrlToUint8Array(payloadB64));
    const payload = JSON.parse(decodedJson) as LicensePayload;

    const nowSec = Math.floor(Date.now() / 1000);
    if (!payload.exp || payload.exp < nowSec) {
      return { valid: false, reason: "LICENSE_EXPIRED" };
    }

    if (
      Array.isArray(payload.domains) &&
      payload.domains.length > 0 &&
      !payload.domains.some((d) => matchesDomainPattern(host, d))
    ) {
      return { valid: false, reason: "LICENSE_DOMAIN_MISMATCH" };
    }

    return { valid: true, payload };
  } catch {
    return { valid: false, reason: "LICENSE_PARSE_ERROR" };
  }
}

export async function verifyRequestAuthorization(rawHost: string): Promise<AuthCheckResult> {
  const host = normalizeHost(rawHost);

  // Local development always runs smoothly
  if (process.env.NODE_ENV !== "production" || isLocalDevHost(host)) {
    return { allowed: true, mode: "DEV_BYPASS" };
  }

  const licenseKey = (process.env.SHCHENIM_LICENSE_KEY || "").trim();
  const enforceLicense = process.env.SHCHENIM_ENFORCE_LICENSE === "true";

  // 1. If a signed license key is configured (or strictly enforced), validate it cryptographically
  if (licenseKey || enforceLicense) {
    if (!licenseKey) {
      return { allowed: false, mode: "BLOCKED", reason: "MISSING_LICENSE_KEY" };
    }
    const lic = await verifySignedLicenseToken(licenseKey, host);
    if (!lic.valid) {
      return { allowed: false, mode: "BLOCKED", reason: lic.reason };
    }
    return {
      allowed: true,
      mode: "LICENSE_VERIFIED",
      tenant: lic.payload?.tenant,
    };
  }

  // 2. Domain Lock check (combines env ALLOWED_DOMAINS + built-in authorized Arba Aratzot 37 domain)
  const envDomains = (process.env.ALLOWED_DOMAINS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const allowedList = envDomains.length > 0 ? envDomains : BUILTIN_ALLOWED_DOMAINS;

  if (!allowedList.some((pattern) => matchesDomainPattern(host, pattern))) {
    return { allowed: false, mode: "BLOCKED", reason: "UNAUTHORIZED_DOMAIN" };
  }

  return { allowed: true, mode: "DOMAIN_VERIFIED", tenant: "arba-aratzot-37" };
}
