#!/usr/bin/env node
/**
 * Shchenim Signed License Issuer CLI
 * Usage:
 *   node scripts/issue-license.mjs --tenant "herzl-18" --domains "herzl18.vercel.app" --days 365
 * Optional env: SHCHENIM_LICENSE_SECRET (defaults to built-in verification salt)
 */
import crypto from "crypto";

const DEFAULT_SECRET = "shch-ip-v1-a8f4c291e7b03d5594c12a7e8f3b6d04";
const args = process.argv.slice(2);

function getArg(name, fallback = "") {
  const idx = args.indexOf(`--${name}`);
  return idx >= 0 && args[idx + 1] ? args[idx + 1] : fallback;
}

const tenant = getArg("tenant", "pilot-building");
const domainsRaw = getArg("domains", "");
const days = Number(getArg("days", "365"));
const edition = getArg("edition", "SHCHENIM-PILOT");
const secret = (process.env.SHCHENIM_LICENSE_SECRET || DEFAULT_SECRET).trim();

if (!domainsRaw) {
  console.error('Usage: node scripts/issue-license.mjs --tenant "name" --domains "app.vercel.app" --days 365');
  process.exit(1);
}

const domains = domainsRaw
  .split(",")
  .map((s) => s.trim().toLowerCase())
  .filter(Boolean);

const nowSec = Math.floor(Date.now() / 1000);
const payload = {
  tenant,
  domains,
  edition,
  issuedAt: nowSec,
  exp: nowSec + Math.max(1, days) * 86400,
};

const payloadB64 = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
const sigB64 = crypto
  .createHmac("sha256", secret)
  .update(`SHCH1.${payloadB64}`)
  .digest("base64url");

const token = `SHCH1.${payloadB64}.${sigB64}`;
console.log("\n=== SHCHENIM SIGNED LICENSE KEY ===");
console.log(`Tenant:   ${tenant}`);
console.log(`Domains:  ${domains.join(", ")}`);
console.log(`Expires:  ${new Date(payload.exp * 1000).toISOString()}`);
console.log(`\nSHCHENIM_LICENSE_KEY=${token}`);
console.log(`ALLOWED_DOMAINS=${domains.join(",")}`);
console.log("SHCHENIM_ENFORCE_LICENSE=true\n");
