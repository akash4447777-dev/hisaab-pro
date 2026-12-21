# Private Google Drive mirrors for Hisaab

> **Prototype status (2026-11-14):** the browser UI, Edge Function and migration are local, unverified code. Nothing has been deployed; no Supabase setting, OAuth application, Hisaab business data or Google Drive file has been changed. The app currently defaults to the GitHub Pages production origin. The origin and first-account authorization still need the product owner’s confirmation before release.

## What this prototype mirrors—and does not

For a signed-in Hisaab user, v3.50 uses the same authenticated Supabase account that backs Hisaab cloud sync. The selected-scope connection flow can link multiple individual Google accounts. After Hisaab confirms its existing cloud sync, the browser automatically queues an update (about 100 ms later) to one private app-created `Hisaab Backup.json` in each linked Drive account; the normal cloud-save debounce and network/Google response still apply. The JSON is the current canonical `hisaab_data.payload`: Settings (with demo/theme values removed), Employees, Salary records, Canteen entries/rates/log and parties, Attendance records/rules, Stock inventory/history, company logo, and inline Canteen/Stock photos. It is an at-rest backup, not a collaborative document. The app does not scan or adopt arbitrary existing Drive files, download Drive edits, delete a backup on unlink, copy locally-generated PDFs/CSVs/XLSX reports, or copy browser-only seasonal animation preferences/history. Hisaab checks its own file metadata and re-uploads the confirmed Supabase snapshot if that file changes; manual edits to the mirror are not preserved. The private backup is created with the OAuth `drive.file` scope and may be visible to the Hisaab integration in Drive; this is not intended to mean only the Google user can ever access it. It is not end-to-end encrypted in Drive.

**Chosen behavior:** Supabase/Hisaab remains authoritative; Drive is an automatic one-way backup. Each linked Google account receives the same latest confirmed business snapshot. Hisaab never imports Drive edits automatically; use Hisaab's explicit restore flow. The panel must be online, and a Google account must first be linked with OAuth. While offline or while the existing cloud merge has an unresolved conflict, the Drive mirror waits; the latest confirmed snapshot is picked up after sync/reconnect.

**Coverage limitation:** The mirror serializes the whole canonical `hisaab_data.payload` (excluding sync metadata, demo flags and device theme), so new modules and inline file bytes are included automatically when they are stored in that payload. It does not capture data/files kept only outside that payload—such as unsynced changes on a different browser, local recovery snapshots, device-only animation preferences, or generated downloads/future external file storage. Therefore automatic backup of confirmed panel data is implemented locally, but this is not yet a guarantee for literally every Hisaab file or browser-only item.

## Remaining security/product decisions

- Confirm the canonical app origin and production publication/versioning approach. The current browser build accepts exactly `https://akash4447777-dev.github.io/hisaab-pro/`; preview hosts, custom domains, localhost and `file://` are rejected. `HISAAB_APP_ORIGIN` must match exactly `https://akash4447777-dev.github.io`.
- Confirm the chosen Google consent screen, privacy/retention notice and approval of one app-private Drive backup per Google account. `drive.file` avoids whole-drive access and can create/update only app-created/selected files, but linking accounts requires Google OAuth consent and the corresponding Google Cloud project configuration.
- Backup contents are readable JSON to anyone with access to the linked Google Drive account; OAuth refresh tokens are encrypted separately. App-level data encryption would require a recoverable key design and is not currently implemented.
- Decide how to cover unsynced local records, local-only animation preferences, generated/exported financial reports and any future file/blob storage outside the JSON payload. The current scope excludes those explicit cases; no migration or complete migration guarantee should be inferred.

## Local files in this prototype

- `supabase/migrations/20261114000000_hisaab_drive_mirror.sql` adds private per-Hisaab-user OAuth connections and one-use, time-limited PKCE OAuth state. Client roles do not receive table access.
- `supabase/functions/_shared/drive-core.mjs` contains PKCE, origin checks, AES-GCM token encryption, payload sanitization/serialization, and public error helpers.
- `supabase/functions/hisaab-drive/index.ts` starts OAuth, lists the signed-in user’s connections, uploads the canonical sanitized Hisaab snapshot to every linked account, and unlinks one account.
- `supabase/functions/hisaab-drive-callback/index.ts` consumes OAuth state once, exchanges the code with PKCE, checks the Google identity, encrypts/stores that user’s refresh token, and redirects to Hisaab.
- `supabase/config.toml` disables JWT verification only for the public OAuth callback; all authenticated Drive API actions still require a valid Supabase session.
- `hisaab_v3.html` and `Hisaab-Pro-v3.50.html` add Settings controls and post-confirmed-sync mirroring. `Hisaab-Pro-v3.49.html` is still the immutable release baseline.

## Secrets/configuration required before a real connection

1. Apply the SQL migration through review/normal Supabase migration workflow. It has **not** been applied.
2. Deploy both Supabase Edge Functions and configure `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, a fresh random 32-byte `GOOGLE_DRIVE_TOKEN_ENCRYPTION_KEY` (base64 or hex, generated and stored securely), `HISAAB_APP_ORIGIN=https://akash4447777-dev.github.io`, and the project’s Supabase URL/service-role environment. **Never** put the service-role key, Google client secret, refresh token, or encryption key in the browser, Git, or chat. Google OAuth redirect URI must be `https://kulryzyvcdilckrlxavo.supabase.co/functions/v1/hisaab-drive-callback` and exactly match the Google Cloud client.
3. Configure the Google OAuth consent screen/client and test-user/verification policy. Grant only the scopes requested by the code (`openid`, `email`, `drive.file`); no Supabase Auth Google login setting is needed for this separate Drive linking flow.
4. Publish and test the new app release at the confirmed exact HTTPS origin. Log into the same Hisaab cloud account used by its records, link each Google account separately, inspect each Drive-created JSON file, and test unlink/relink, revoked access, expiry, per-account failure/retry and data recovery before enabling it for users.

No Google credentials or production data are included in this repository. Review the helper/function code and run the local suites before any deploy; real OAuth and Drive upload cannot run without the above owner-approved setup and a browser-authorized Google test account.
