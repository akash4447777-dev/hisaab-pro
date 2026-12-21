export const DRIVE_SCOPE = "openid email https://www.googleapis.com/auth/drive.file";
const TOKEN_AAD = new TextEncoder().encode("hisaab-drive-refresh-token:v1");
const TOKEN_AAD_PREFIX = "hisaab-drive-refresh-token:v1:";

function tokenAad(context) {
  if (context === undefined || context === null || context === "") return TOKEN_AAD;
  if (typeof context !== "string" || context.length > 1000) throw new Error("Drive token context is invalid");
  return new TextEncoder().encode(TOKEN_AAD_PREFIX + context);
}

function bytesToBinary(bytes) {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return binary;
}

export function base64UrlEncode(bytes) {
  return btoa(bytesToBinary(bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

export function base64UrlDecode(value) {
  const normalized = String(value || "").replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
  const binary = atob(padded);
  return Uint8Array.from(binary, (ch) => ch.charCodeAt(0));
}

export function randomBase64Url(byteLength = 32) {
  if (!Number.isInteger(byteLength) || byteLength < 16 || byteLength > 128) throw new Error("Invalid random byte length");
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return base64UrlEncode(bytes);
}

export async function sha256Hex(value) {
  const bytes = value instanceof Uint8Array ? value : new TextEncoder().encode(String(value));
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  return Array.from(digest, (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function createPkcePair() {
  const verifier = randomBase64Url(32);
  const challenge = base64UrlEncode(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier))));
  return { verifier, challenge };
}

export function safeHisaabReturnUrl(value, allowedOrigin) {
  let candidate, expected;
  try {
    candidate = new URL(String(value || ""));
    expected = new URL(String(allowedOrigin || ""));
  } catch (_) { throw new Error("Hisaab return URL is invalid"); }
  if (expected.protocol !== "https:" || candidate.protocol !== "https:" || candidate.origin !== expected.origin ||
      candidate.username || candidate.password || candidate.search || candidate.hash) {
    throw new Error("Hisaab return URL is not allowed");
  }
  let path;
  try { path = decodeURIComponent(candidate.pathname); }
  catch (_) { throw new Error("Hisaab return path is not allowed"); }
  const basePath = "/hisaab-pro/";
  if (!path.startsWith(basePath) || path.includes("\\") || path.split("/").includes("..")) {
    throw new Error("Hisaab return path is not allowed");
  }
  const name = path.slice(basePath.length);
  if (name.includes("/") || !(name === "hisaab_v3.html" || /^Hisaab-Pro-v\d+\.\d+(?:\s*\(\d+\))?\.html$/i.test(name))) {
    throw new Error("Open the Hisaab panel from its HTTPS release page before connecting Drive");
  }
  return candidate.origin + candidate.pathname;
}

export function googleAuthorizationUrl({ clientId, redirectUri, state, challenge }) {
  if (!clientId || !redirectUri || !state || !challenge) throw new Error("Google OAuth configuration is incomplete");
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: DRIVE_SCOPE,
    access_type: "offline",
    prompt: "select_account consent",
    include_granted_scopes: "true",
    state,
    code_challenge: challenge,
    code_challenge_method: "S256"
  }).toString();
  return url.toString();
}

function tokenKeyBytes(value) {
  const material = String(value || "").trim();
  if (/^[0-9a-f]{64}$/i.test(material)) {
    return Uint8Array.from(material.match(/.{2}/g), (pair) => parseInt(pair, 16));
  }
  let key;
  try { key = base64UrlDecode(material); }
  catch (_) { throw new Error("Drive token-encryption key is invalid"); }
  if (key.length !== 32) throw new Error("Drive token-encryption key must decode to 32 bytes");
  return key;
}

async function importTokenKey(value) {
  return crypto.subtle.importKey("raw", tokenKeyBytes(value), { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
}

export async function encryptRefreshToken(token, keyMaterial, context) {
  if (typeof token !== "string" || !token) throw new Error("Refresh token is empty");
  const iv = new Uint8Array(12);
  crypto.getRandomValues(iv);
  const key = await importTokenKey(keyMaterial);
  const ciphertext = new Uint8Array(await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: tokenAad(context), tagLength: 128 }, key, new TextEncoder().encode(token)
  ));
  return "v1." + base64UrlEncode(iv) + "." + base64UrlEncode(ciphertext);
}

export async function decryptRefreshToken(encrypted, keyMaterial, context) {
  const parts = String(encrypted || "").split(".");
  if (parts.length !== 3 || parts[0] !== "v1") throw new Error("Encrypted Drive token format is invalid");
  const iv = base64UrlDecode(parts[1]), ciphertext = base64UrlDecode(parts[2]);
  if (iv.length !== 12 || ciphertext.length < 17) throw new Error("Encrypted Drive token is truncated");
  const key = await importTokenKey(keyMaterial);
  const clear = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv, additionalData: tokenAad(context), tagLength: 128 }, key, ciphertext
  );
  return new TextDecoder().decode(clear);
}

export function driveSnapshotJson(payload) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload) ||
      !Array.isArray(payload.workers) || !Array.isArray(payload.records)) {
    throw new Error("Hisaab cloud payload is invalid; Drive mirror was not changed");
  }
  const snapshot = JSON.parse(JSON.stringify(payload));
  delete snapshot._sync;
  if (snapshot.settings && typeof snapshot.settings === "object") {
    delete snapshot.settings.theme;
    delete snapshot.settings.demo;
  }
  if (snapshot.canteen && typeof snapshot.canteen === "object") delete snapshot.canteen.demo;
  return JSON.stringify(snapshot);
}

export function appendDriveResult(returnUrl, result) {
  const url = new URL(returnUrl);
  url.searchParams.set("hisaab_drive", result === "connected" ? "connected" : "error");
  return url.toString();
}

export function publicError(code) {
  const messages = {
    REAUTH_REQUIRED: "Google sign-in expired or was revoked. Reconnect this Google account.",
    DRIVE_PERMISSION: "Google Drive rejected the Hisaab backup. Check the Drive API and account permissions.",
    RATE_LIMITED: "Google Drive is rate-limiting this account. Hisaab will retry later.",
    DRIVE_FILE_MISSING: "The backup file was removed. Hisaab will create a fresh private copy.",
    INVALID_BACKUP: "The Hisaab cloud backup could not be validated; Google Drive was not changed.",
    TOO_LARGE: "The Hisaab backup is too large for the configured Drive mirror limit.",
    TOKEN_REFRESH_FAILED: "Google authorization could not be refreshed. Reconnect this account.",
    DRIVE_UPLOAD_FAILED: "Google Drive did not confirm the backup upload. Retry from Hisaab Settings.",
    NO_CLOUD_DATA: "Cloud data is not available yet. Sync Hisaab to Supabase first."
  };
  return messages[code] || "Google Drive mirror failed. Hisaab cloud data is unchanged; retry from Settings.";
}
