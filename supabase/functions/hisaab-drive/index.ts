import { createClient } from "npm:@supabase/supabase-js@2";
import {
  createPkcePair,
  decryptRefreshToken,
  driveSnapshotJson,
  googleAuthorizationUrl,
  publicError,
  randomBase64Url,
  safeHisaabReturnUrl,
  sha256Hex
} from "../_shared/drive-core.mjs";

const CONNECTIONS = "hisaab_drive_connections";
const OAUTH_STATES = "hisaab_drive_oauth_states";
const MAX_SNAPSHOT_BYTES = 20 * 1024 * 1024;
const BACKUP_MIME = "application/json";
const BACKUP_NAME = "Hisaab Backup.json";

function env(name: string): string {
  return Deno.env.get(name) || "";
}

function appOrigin(): string {
  try { return new URL(env("HISAAB_APP_ORIGIN")).origin; }
  catch (_) { return ""; }
}

function corsHeaders(origin: string | null): HeadersInit {
  const allowed = appOrigin();
  return {
    "Access-Control-Allow-Origin": allowed && origin === allowed ? allowed : "null",
    "Access-Control-Allow-Headers": "authorization, apikey, x-client-info, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin"
  };
}

function json(body: unknown, status = 200, origin: string | null = null): Response {
  return new Response(JSON.stringify(body) ?? "null", {
    status,
    headers: { ...corsHeaders(origin), "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }
  });
}

function adminClient() {
  const url = env("SUPABASE_URL"), key = env("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) throw new Error("Supabase function secrets are incomplete");
  return createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
}

async function authenticatedUser(request: Request) {
  const authorization = request.headers.get("Authorization") || "";
  const match = /^Bearer\s+(.+)$/i.exec(authorization);
  const token = match && match[1];
  const url = env("SUPABASE_URL"), anonKey = env("SUPABASE_ANON_KEY");
  if (!token || !url || !anonKey) return null;
  const client = createClient(url, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { headers: { Authorization: `Bearer ${token}` } }
  });
  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user || !data.user.id) return null;
  return data.user;
}

function requiredOAuthConfiguration() {
  const clientId = env("GOOGLE_CLIENT_ID");
  const clientSecret = env("GOOGLE_CLIENT_SECRET");
  const tokenKey = env("GOOGLE_DRIVE_TOKEN_ENCRYPTION_KEY");
  const supabaseUrl = env("SUPABASE_URL").replace(/\/+$/, "");
  const app = appOrigin();
  if (!clientId || !clientSecret || !tokenKey || !supabaseUrl || !app) {
    throw new Error("Google Drive OAuth is not configured for this Supabase project");
  }
  return {
    clientId,
    clientSecret,
    tokenKey,
    redirectUri: `${supabaseUrl}/functions/v1/hisaab-drive-callback`
  };
}

function sanitizedRow(row: any) {
  return {
    id: row.id,
    email: row.google_email,
    lastSyncedAt: row.last_synced_at || null,
    lastAttemptAt: row.last_attempt_at || null,
    status: row.last_error_code ? "error" : row.last_synced_at ? "synced" : "waiting",
    lastErrorCode: row.last_error_code || null,
    lastError: row.last_error_code ? publicError(row.last_error_code) : null
  };
}

function driveErrorCode(status: number, providerError = ""): string {
  if (providerError === "invalid_grant") return "REAUTH_REQUIRED";
  if (status === 401) return "TOKEN_REFRESH_FAILED";
  if (status === 403) return "DRIVE_PERMISSION";
  if (status === 404 || status === 410) return "DRIVE_FILE_MISSING";
  if (status === 429) return "RATE_LIMITED";
  return "DRIVE_UPLOAD_FAILED";
}

async function responseJson(response: Response): Promise<any> {
  try { return await response.json(); } catch (_) { return {}; }
}

async function refreshAccessToken(refreshToken: string, config: ReturnType<typeof requiredOAuthConfiguration>): Promise<string> {
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: config.clientId,
      client_secret: config.clientSecret,
      grant_type: "refresh_token",
      refresh_token: refreshToken
    })
  });
  const body = await responseJson(response);
  if (!response.ok || typeof body.access_token !== "string" || !body.access_token) {
    throw Object.assign(new Error("Google access token refresh failed"), {
      mirrorCode: driveErrorCode(response.status, String(body.error || ""))
    });
  }
  return body.access_token;
}

async function googleRequest(url: string, token: string, init: RequestInit = {}): Promise<Response> {
  return await fetch(url, {
    ...init,
    headers: {
      ...(init.headers || {}),
      Authorization: `Bearer ${token}`
    }
  });
}

async function readDriveFile(fileId: string, accessToken: string): Promise<any | null> {
  const query = new URLSearchParams({ fields: "id,name,mimeType,trashed,appProperties,modifiedTime" });
  const response = await googleRequest(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?${query}`,
    accessToken
  );
  if (response.status === 404) return null;
  if (!response.ok) {
    throw Object.assign(new Error("Google Drive file check failed"), { mirrorCode: driveErrorCode(response.status) });
  }
  return await responseJson(response);
}

async function generateDriveFileId(accessToken: string): Promise<string> {
  const query = new URLSearchParams({ count: "1", space: "drive", type: "files" });
  const response = await googleRequest(`https://www.googleapis.com/drive/v3/files/generateIds?${query}`, accessToken);
  const body = await responseJson(response);
  if (!response.ok || !Array.isArray(body.ids) || typeof body.ids[0] !== "string" || !body.ids[0]) {
    throw Object.assign(new Error("Google Drive could not reserve a retry-safe backup ID"), { mirrorCode: driveErrorCode(response.status) });
  }
  return body.ids[0];
}

async function saveConnection(admin: any, userId: string, connectionId: string, values: Record<string, unknown>) {
  const { error } = await admin.from(CONNECTIONS).update({ ...values, updated_at: new Date().toISOString() })
    .eq("id", connectionId).eq("user_id", userId).eq("enabled", true);
  if (error) throw new Error("Google Drive connection status could not be saved");
}

async function uploadResumable(
  fileId: string,
  fileName: string,
  connectionId: string,
  bytes: Uint8Array,
  accessToken: string,
  isCreate: boolean
): Promise<any> {
  const endpoint = isCreate
    ? "https://www.googleapis.com/upload/drive/v3/files"
    : `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(fileId)}`;
  const query = new URLSearchParams({ uploadType: "resumable", fields: "id,name,mimeType,size,modifiedTime" });
  const metadata: Record<string, unknown> = isCreate
    ? {
        id: fileId,
        name: fileName,
        mimeType: BACKUP_MIME,
        description: "Private JSON mirror created by Hisaab Pro. Do not edit this file; use Hisaab's explicit JSON restore to recover it.",
        appProperties: { hisaab_app: "hisaab-pro", hisaab_connection_id: connectionId, backup_format: "1" }
      }
    : { name: fileName, mimeType: BACKUP_MIME };
  const start = await googleRequest(`${endpoint}?${query}`, accessToken, {
    method: isCreate ? "POST" : "PATCH",
    headers: {
      "Content-Type": "application/json; charset=UTF-8",
      "X-Upload-Content-Type": "application/json",
      "X-Upload-Content-Length": String(bytes.byteLength)
    },
    body: JSON.stringify(metadata)
  });
  if (!start.ok) {
    const body = await responseJson(start);
    if (start.status === 409 && isCreate) {
      const existing = await readDriveFile(fileId, accessToken);
      if (existing && existing.appProperties?.hisaab_app === "hisaab-pro" &&
          existing.appProperties?.hisaab_connection_id === connectionId && !existing.trashed) {
        return await uploadResumable(fileId, fileName, connectionId, bytes, accessToken, false);
      }
    }
    throw Object.assign(new Error("Google Drive upload session could not be created"), {
      mirrorCode: driveErrorCode(start.status, String(body.error || ""))
    });
  }
  const location = start.headers.get("Location");
  if (!location) throw Object.assign(new Error("Google Drive did not return an upload session"), { mirrorCode: "DRIVE_UPLOAD_FAILED" });
  let session: URL;
  try { session = new URL(location); } catch (_) { throw Object.assign(new Error("Google Drive returned an invalid upload session"), { mirrorCode: "DRIVE_UPLOAD_FAILED" }); }
  if (session.protocol !== "https:" || !/(^|\.)googleapis\.com$/i.test(session.hostname)) {
    throw Object.assign(new Error("Google Drive returned an untrusted upload host"), { mirrorCode: "DRIVE_UPLOAD_FAILED" });
  }
  const finish = await googleRequest(session.toString(), accessToken, {
    method: "PUT",
    headers: { "Content-Type": "application/json; charset=UTF-8" },
    body: bytes
  });
  if (!finish.ok) {
    const body = await responseJson(finish);
    throw Object.assign(new Error("Google Drive did not confirm the backup upload"), {
      mirrorCode: driveErrorCode(finish.status, String(body.error || ""))
    });
  }
  const saved = await responseJson(finish);
  if (saved.id && saved.id !== fileId) throw Object.assign(new Error("Google Drive returned an unexpected backup ID"), { mirrorCode: "DRIVE_UPLOAD_FAILED" });
  return { ...saved, id: fileId, name: saved.name || fileName };
}

async function syncOneConnection(admin: any, userId: string, connection: any, bytes: Uint8Array, hash: string, revision: string, config: ReturnType<typeof requiredOAuthConfiguration>) {
  const now = new Date().toISOString();
  try {
    await saveConnection(admin, userId, connection.id, {
      last_attempt_at: now,
      last_error_code: null,
      last_error: null
    });
    const tokenContext = String(userId) + ":" + connection.google_subject;
    const refreshToken = await decryptRefreshToken(connection.refresh_token_ciphertext, config.tokenKey, tokenContext);
    const accessToken = await refreshAccessToken(refreshToken, config);
    let fileId: string | null = connection.backup_file_id || null;
    let checkedFileId: string | null = null;
    let currentFile: any | null = null;

    if (fileId) {
      currentFile = await readDriveFile(fileId, accessToken);
      checkedFileId = fileId;
      const owned = currentFile && !currentFile.trashed && currentFile.appProperties?.hisaab_app === "hisaab-pro" &&
        currentFile.appProperties?.hisaab_connection_id === connection.id;
      if (!owned && connection.last_content_sha256) {
        fileId = null;
        currentFile = null;
        checkedFileId = null;
        await saveConnection(admin, userId, connection.id, {
          backup_file_id: null,
          last_content_sha256: null,
          last_sync_revision: null,
          last_drive_modified_at: null
        });
      }
      // A reserved-but-not-uploaded file ID is retained for a safe retry.
    }

    if (fileId && currentFile && connection.last_content_sha256 === hash &&
        connection.last_drive_modified_at && currentFile.modifiedTime === connection.last_drive_modified_at) {
      await saveConnection(admin, userId, connection.id, {
        last_attempt_at: now,
        last_error_code: null,
        last_error: null
      });
      return { id: connection.id, email: connection.google_email, status: "synced", lastSyncedAt: connection.last_synced_at || now, changed: false };
    }

    if (!fileId) {
      fileId = await generateDriveFileId(accessToken);
      // Persist the Google-reserved ID before any upload. Retrying after a lost
      // response uses the same ID and cannot create a second Hisaab backup.
      await saveConnection(admin, userId, connection.id, {
        backup_file_id: fileId,
        last_content_sha256: null,
        last_sync_revision: null,
        last_drive_modified_at: null
      });
      currentFile = null;
      checkedFileId = null;
    }

    if (checkedFileId !== fileId) currentFile = await readDriveFile(fileId, accessToken);
    const isCreate = !currentFile;
    if (currentFile && (currentFile.trashed || currentFile.appProperties?.hisaab_app !== "hisaab-pro" ||
        currentFile.appProperties?.hisaab_connection_id !== connection.id)) {
      fileId = await generateDriveFileId(accessToken);
      await saveConnection(admin, userId, connection.id, {
        backup_file_id: fileId,
        last_content_sha256: null,
        last_sync_revision: null,
        last_drive_modified_at: null
      });
      const saved = await uploadResumable(fileId, BACKUP_NAME, connection.id, bytes, accessToken, true);
      const syncedAt = new Date().toISOString();
      await saveConnection(admin, userId, connection.id, {
        backup_file_id: saved.id,
        last_content_sha256: hash,
        last_sync_revision: revision,
        last_attempt_at: now,
        last_synced_at: syncedAt,
        last_drive_modified_at: typeof saved.modifiedTime === "string" ? saved.modifiedTime : null,
        last_error_code: null,
        last_error: null
      });
      return { id: connection.id, email: connection.google_email, status: "synced", lastSyncedAt: syncedAt, changed: true };
    }

    const saved = await uploadResumable(fileId, BACKUP_NAME, connection.id, bytes, accessToken, isCreate);
    const syncedAt = new Date().toISOString();
    await saveConnection(admin, userId, connection.id, {
      backup_file_id: saved.id,
      last_content_sha256: hash,
      last_sync_revision: revision,
      last_attempt_at: now,
      last_synced_at: syncedAt,
      last_drive_modified_at: typeof saved.modifiedTime === "string" ? saved.modifiedTime : null,
      last_error_code: null,
      last_error: null
    });
    return { id: connection.id, email: connection.google_email, status: "synced", lastSyncedAt: syncedAt, changed: true };
  } catch (error: any) {
    const code = typeof error?.mirrorCode === "string" ? error.mirrorCode : "DRIVE_UPLOAD_FAILED";
    const message = publicError(code);
    try {
      await saveConnection(admin, userId, connection.id, {
        last_attempt_at: now,
        last_error_code: code,
        last_error: message
      });
    } catch (_) { /* never replace the original safe error */ }
    return { id: connection.id, email: connection.google_email, status: "error", errorCode: code, error: message, changed: false };
  }
}

async function mirrorUser(admin: any, userId: string, onlyConnectionId: string | null = null) {
  const config = requiredOAuthConfiguration();
  let query = admin.from(CONNECTIONS).select("id,user_id,google_subject,google_email,refresh_token_ciphertext,backup_file_id,last_content_sha256,last_sync_revision,last_synced_at,last_drive_modified_at,enabled")
    .eq("user_id", userId).eq("enabled", true).order("created_at", { ascending: true });
  if (onlyConnectionId) query = query.eq("id", onlyConnectionId);
  const { data: connections, error: connectionsError } = await query;
  if (connectionsError) throw new Error("Google Drive connections could not be read");
  if (!connections?.length) return { accounts: [], ok: true, skipped: "no-connections" };

  const { data: cloudRow, error: cloudError } = await admin.from("hisaab_data").select("payload,updated_at")
    .eq("user_id", userId).maybeSingle();
  if (cloudError) throw new Error("Hisaab cloud data could not be read; Drive was not changed");
  if (!cloudRow) {
    return { accounts: connections.map((row: any) => ({ ...sanitizedRow(row), status: "waiting", lastError: publicError("NO_CLOUD_DATA") })), ok: true, skipped: "no-cloud-data" };
  }

  let snapshot: string;
  try { snapshot = driveSnapshotJson(cloudRow.payload); }
  catch (_) {
    for (const row of connections) {
      try { await saveConnection(admin, userId, row.id, { last_error_code: "INVALID_BACKUP", last_error: publicError("INVALID_BACKUP"), last_attempt_at: new Date().toISOString() }); } catch (_) {}
    }
    return { accounts: connections.map((row: any) => ({ id: row.id, email: row.google_email, status: "error", errorCode: "INVALID_BACKUP", error: publicError("INVALID_BACKUP"), changed: false })), ok: false };
  }
  const bytes = new TextEncoder().encode(snapshot);
  if (bytes.byteLength > MAX_SNAPSHOT_BYTES) {
    for (const row of connections) {
      try { await saveConnection(admin, userId, row.id, { last_error_code: "TOO_LARGE", last_error: publicError("TOO_LARGE"), last_attempt_at: new Date().toISOString() }); } catch (_) {}
    }
    return { accounts: connections.map((row: any) => ({ id: row.id, email: row.google_email, status: "error", errorCode: "TOO_LARGE", error: publicError("TOO_LARGE"), changed: false })), ok: false };
  }
  const hash = await sha256Hex(bytes);
  const revision = String(cloudRow.payload?._sync?.revision || cloudRow.updated_at || hash).slice(0, 200);
  const accounts: any[] = [];
  for (const connection of connections) {
    accounts.push(await syncOneConnection(admin, userId, connection, bytes, hash, revision, config));
  }
  return { accounts, ok: accounts.every((account: any) => account.status === "synced") };
}

async function startConnection(admin: any, userId: string, body: any) {
  const config = requiredOAuthConfiguration();
  const returnUrl = safeHisaabReturnUrl(body.returnUrl, env("HISAAB_APP_ORIGIN"));
  const state = randomBase64Url(32);
  const stateHash = await sha256Hex(state);
  const { verifier, challenge } = await createPkcePair();
  const now = Date.now();
  try { await admin.from(OAUTH_STATES).delete().lt("expires_at", new Date(now - 24 * 60 * 60 * 1000).toISOString()); } catch (_) {}
  const { error } = await admin.from(OAUTH_STATES).insert({
    state_sha256: stateHash,
    user_id: userId,
    code_verifier: verifier,
    return_url: returnUrl,
    created_at: new Date(now).toISOString(),
    expires_at: new Date(now + 10 * 60 * 1000).toISOString()
  });
  if (error) throw new Error("Could not create a secure Google sign-in state");
  const authorizationUrl = googleAuthorizationUrl({
    clientId: config.clientId,
    redirectUri: config.redirectUri,
    state,
    challenge
  });
  return { authorizationUrl };
}

async function listConnections(admin: any, userId: string) {
  const { data, error } = await admin.from(CONNECTIONS)
    .select("id,google_email,last_synced_at,last_attempt_at,last_error_code,enabled,created_at")
    .eq("user_id", userId).eq("enabled", true).order("created_at", { ascending: true });
  if (error) throw new Error("Google Drive connection status could not be read");
  return { connections: (data || []).map(sanitizedRow), ok: true };
}

async function unlinkConnection(admin: any, userId: string, connectionId: string) {
  if (!connectionId || connectionId.length > 100) throw new Error("Choose a Google account to disconnect");
  const { data: connection, error } = await admin.from(CONNECTIONS)
    .select("id,google_subject,refresh_token_ciphertext,enabled").eq("id", connectionId).eq("user_id", userId).eq("enabled", true).maybeSingle();
  if (error || !connection) throw new Error("Google Drive account was not found for this Hisaab login");
  const config = requiredOAuthConfiguration();
  const tokenContext = String(userId) + ":" + connection.google_subject;
  const refreshToken = await decryptRefreshToken(connection.refresh_token_ciphertext, config.tokenKey, tokenContext);
  const response = await fetch("https://oauth2.googleapis.com/revoke", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ token: refreshToken })
  });
  if (!response.ok) throw new Error("Google authorization revocation was not confirmed; account remains connected. Retry disconnect while online.");
  const { error: updateError } = await admin.from(CONNECTIONS).update({
    enabled: false,
    refresh_token_ciphertext: null,
    last_error_code: null,
    last_error: null,
    updated_at: new Date().toISOString()
  }).eq("id", connectionId).eq("user_id", userId).eq("enabled", true);
  if (updateError) throw new Error("Google token was revoked, but the connection record could not be updated. Refresh Settings before retrying.");
  // The app-owned Drive JSON file is intentionally left in the user's Drive.
  return { ok: true, fileKept: true };
}

Deno.serve(async (request: Request) => {
  const origin = request.headers.get("Origin");
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(origin) });
  if (origin && origin !== appOrigin()) return json({ error: "Origin not allowed" }, 403, origin);
  if (request.method !== "POST") return json({ error: "Use POST" }, 405, origin);
  try {
    const user = await authenticatedUser(request);
    if (!user) return json({ error: "Hisaab sign-in required" }, 401, origin);
    const body = await request.json().catch(() => ({}));
    const admin = adminClient();
    if (body.action === "connect") return json(await startConnection(admin, user.id, body), 200, origin);
    if (body.action === "connections") return json(await listConnections(admin, user.id), 200, origin);
    if (body.action === "mirror") {
      const result = await mirrorUser(admin, user.id, typeof body.connectionId === "string" ? body.connectionId : null);
      return json(result, 200, origin);
    }
    if (body.action === "unlink") return json(await unlinkConnection(admin, user.id, String(body.connectionId || "")), 200, origin);
    return json({ error: "Unknown Hisaab Drive action" }, 400, origin);
  } catch (error: any) {
    // Do not log request URLs, OAuth codes, JWTs, Google tokens, payloads or files.
    const message = String(error?.message || "Google Drive mirror request failed");
    const status = message.includes("not configured") || message.includes("incomplete") ? 503 : 400;
    return json({ error: message }, status, origin);
  }
});
