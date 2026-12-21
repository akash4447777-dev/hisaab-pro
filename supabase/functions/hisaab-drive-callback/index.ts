import { createClient } from "npm:@supabase/supabase-js@2";
import {
  appendDriveResult,
  decryptRefreshToken,
  encryptRefreshToken,
  safeHisaabReturnUrl,
  sha256Hex
} from "../_shared/drive-core.mjs";

const CONNECTIONS = "hisaab_drive_connections";
const OAUTH_STATES = "hisaab_drive_oauth_states";

function env(name: string): string { return Deno.env.get(name) || ""; }

function adminClient() {
  const url = env("SUPABASE_URL"), key = env("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) throw new Error("Supabase callback configuration is incomplete");
  return createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
}

function oauthConfig() {
  const clientId = env("GOOGLE_CLIENT_ID"), clientSecret = env("GOOGLE_CLIENT_SECRET");
  const tokenKey = env("GOOGLE_DRIVE_TOKEN_ENCRYPTION_KEY");
  const supabaseUrl = env("SUPABASE_URL").replace(/\/+$/, "");
  if (!clientId || !clientSecret || !tokenKey || !supabaseUrl) throw new Error("Google OAuth is not configured");
  return { clientId, clientSecret, tokenKey, redirectUri: `${supabaseUrl}/functions/v1/hisaab-drive-callback` };
}

async function jsonOrEmpty(response: Response): Promise<any> {
  try { return await response.json(); } catch (_) { return {}; }
}

function errorPage(): Response {
  return new Response("Google Drive authorization could not be verified. Return to Hisaab and try connecting again.", {
    status: 400,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'"
    }
  });
}

function safeRedirect(returnUrl: string, result: "connected" | "error"): Response {
  return new Response(null, {
    status: 303,
    headers: {
      "Location": appendDriveResult(returnUrl, result),
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
      "X-Content-Type-Options": "nosniff"
    }
  });
}

async function callback(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const state = url.searchParams.get("state") || "";
  if (state.length < 20 || state.length > 300) return errorPage();
  let returnUrl = "";
  try {
    const admin = adminClient();
    const stateHash = await sha256Hex(state);
    const now = new Date().toISOString();
    const { data: stateRow, error: stateError } = await admin.from(OAUTH_STATES).update({ consumed_at: now })
      .eq("state_sha256", stateHash).is("consumed_at", null).gt("expires_at", now)
      .select("user_id,code_verifier,return_url").maybeSingle();
    if (stateError || !stateRow) return errorPage();
    returnUrl = safeHisaabReturnUrl(stateRow.return_url, env("HISAAB_APP_ORIGIN"));

    // Google can return an error with the original state after the user declines.
    if (url.searchParams.has("error")) {
      return safeRedirect(returnUrl, "error");
    }
    const code = url.searchParams.get("code") || "";
    if (!code || code.length > 4096) return safeRedirect(returnUrl, "error");

    const config = oauthConfig();
    const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: config.clientId,
        client_secret: config.clientSecret,
        code,
        code_verifier: stateRow.code_verifier,
        grant_type: "authorization_code",
        redirect_uri: config.redirectUri
      })
    });
    const tokens = await jsonOrEmpty(tokenResponse);
    if (!tokenResponse.ok || typeof tokens.access_token !== "string" || !tokens.access_token) {
      return safeRedirect(returnUrl, "error");
    }

    const profileResponse = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
      headers: { Authorization: `Bearer ${tokens.access_token}` }
    });
    const profile = await jsonOrEmpty(profileResponse);
    if (!profileResponse.ok || typeof profile.sub !== "string" || !profile.sub ||
        typeof profile.email !== "string" || !profile.email_verified) {
      return safeRedirect(returnUrl, "error");
    }

    const { data: existing, error: existingError } = await admin.from(CONNECTIONS)
      .select("id,refresh_token_ciphertext,backup_file_id,last_content_sha256,last_sync_revision,last_synced_at,last_drive_modified_at,created_at")
      .eq("user_id", stateRow.user_id).eq("google_subject", profile.sub).maybeSingle();
    if (existingError) return safeRedirect(returnUrl, "error");

    // Google may omit refresh_token on a subsequent consent. Reuse only this
    // same Hisaab user's already-encrypted token; never accept another account's.
    let encryptedToken = "";
    const tokenContext = String(stateRow.user_id) + ":" + profile.sub;
    if (typeof tokens.refresh_token === "string" && tokens.refresh_token) {
      encryptedToken = await encryptRefreshToken(tokens.refresh_token, config.tokenKey, tokenContext);
    } else if (existing?.refresh_token_ciphertext) {
      // Confirm the configured key and this exact Hisaab/Google identity before preserving the old token.
      await decryptRefreshToken(existing.refresh_token_ciphertext, config.tokenKey, tokenContext);
      encryptedToken = existing.refresh_token_ciphertext;
    } else {
      return safeRedirect(returnUrl, "error");
    }

    const connection = {
      ...(existing?.id ? { id: existing.id } : {}),
      user_id: stateRow.user_id,
      google_subject: profile.sub,
      google_email: profile.email.slice(0, 320),
      refresh_token_ciphertext: encryptedToken,
      backup_file_id: existing?.backup_file_id || null,
      last_content_sha256: existing?.last_content_sha256 || null,
      last_sync_revision: existing?.last_sync_revision || null,
      last_synced_at: existing?.last_synced_at || null,
      last_drive_modified_at: existing?.last_drive_modified_at || null,
      last_attempt_at: null,
      last_error_code: null,
      last_error: null,
      enabled: true,
      ...(existing?.created_at ? { created_at: existing.created_at } : {}),
      updated_at: new Date().toISOString()
    };
    const { error: saveError } = await admin.from(CONNECTIONS)
      .upsert(connection, { onConflict: "user_id,google_subject" });
    if (saveError) return safeRedirect(returnUrl, "error");

    // The app resumes its authenticated Hisaab session, lists this connection,
    // and mirrors the latest canonical Supabase snapshot after the redirect.
    return safeRedirect(returnUrl, "connected");
  } catch (_) {
    // Never reflect provider errors, authorization codes, states or tokens.
    if (returnUrl) return safeRedirect(returnUrl, "error");
    return errorPage();
  }
}

Deno.serve(async (request: Request) => {
  if (request.method !== "GET") return new Response("Method not allowed", { status: 405, headers: { Allow: "GET" } });
  return await callback(request);
});
