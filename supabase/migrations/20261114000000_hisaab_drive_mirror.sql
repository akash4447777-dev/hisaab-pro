-- Private Google Drive mirrors for Hisaab. These tables are backend-only:
-- browser clients must use the Edge Functions and must never read token rows.
create table if not exists public.hisaab_drive_connections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  google_subject text not null check (length(google_subject) between 1 and 255),
  google_email text not null check (length(google_email) between 3 and 320),
  refresh_token_ciphertext text,
  backup_file_id text,
  last_sync_revision text,
  last_content_sha256 text,
  last_attempt_at timestamptz,
  last_synced_at timestamptz,
  last_drive_modified_at text,
  last_error_code text,
  last_error text,
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint hisaab_drive_connections_google_account unique (user_id, google_subject),
  constraint hisaab_drive_connections_token_state check
    ((enabled and refresh_token_ciphertext is not null) or (not enabled and refresh_token_ciphertext is null))
);

create index if not exists hisaab_drive_connections_user_enabled_idx
  on public.hisaab_drive_connections (user_id, created_at)
  where enabled;

create table if not exists public.hisaab_drive_oauth_states (
  state_sha256 text primary key check (length(state_sha256) = 64),
  user_id uuid not null references auth.users(id) on delete cascade,
  code_verifier text not null check (length(code_verifier) between 43 and 128),
  return_url text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  consumed_at timestamptz,
  check (expires_at > created_at)
);

create index if not exists hisaab_drive_oauth_states_expiry_idx
  on public.hisaab_drive_oauth_states (expires_at);

alter table public.hisaab_drive_connections enable row level security;
alter table public.hisaab_drive_oauth_states enable row level security;

-- No client-side RLS policies: all reads/writes are made by the authenticated
-- Edge Functions with service_role after validating the Hisaab JWT/state.
revoke all on table public.hisaab_drive_connections from public, anon, authenticated;
revoke all on table public.hisaab_drive_oauth_states from public, anon, authenticated;
grant select, insert, update, delete on table public.hisaab_drive_connections to service_role;
grant select, insert, update, delete on table public.hisaab_drive_oauth_states to service_role;
