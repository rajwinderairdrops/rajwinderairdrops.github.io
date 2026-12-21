-- ============================================================================
-- Hone & Season — Supabase schema
--
-- Apply this in your own Supabase project (free tier):
--   1. Create a project at https://supabase.com/dashboard
--   2. SQL Editor -> New query -> paste this file -> Run
--   3. Copy Project URL and the anon public key into your environment:
--        SUPABASE_URL=...
--        SUPABASE_ANON_KEY=...
--   4. Rebuild the site. Comments appear automatically when those are set.
--
-- Security model:
--   * The anon key is public by design. It can only INSERT pending comments
--     and SELECT approved ones. It cannot update, delete, or read unapproved rows.
--   * Moderation is done by you in the Supabase table editor (or with the
--     service role key, which never goes near the browser).
-- ============================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------- comments
create table if not exists public.comments (
  id           uuid primary key default gen_random_uuid(),
  post_slug    text        not null check (char_length(post_slug) between 1 and 200),
  author_name  text        not null check (char_length(author_name) between 1 and 60),
  body         text        not null check (char_length(body) between 2 and 2000),
  status       text        not null default 'pending'
                           check (status in ('pending', 'approved', 'spam')),
  ip_hash      text,
  created_at   timestamptz not null default now()
);

create index if not exists comments_post_slug_idx
  on public.comments (post_slug, status, created_at);

alter table public.comments enable row level security;

-- Anyone may read approved comments.
drop policy if exists "comments read approved" on public.comments;
create policy "comments read approved"
  on public.comments for select
  to anon, authenticated
  using (status = 'approved');

-- Anyone may submit a comment, but only as 'pending'.
drop policy if exists "comments insert pending" on public.comments;
create policy "comments insert pending"
  on public.comments for insert
  to anon, authenticated
  with check (status = 'pending');

-- No update/delete policy is defined, so neither anon nor authenticated can
-- modify or remove rows. Use the service role key from the dashboard.

-- Basic flood control: refuse more than 5 submissions per IP hash per 10 minutes.
create or replace function public.comments_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  recent int;
begin
  if new.ip_hash is null then
    return new;
  end if;
  select count(*) into recent
  from public.comments
  where ip_hash = new.ip_hash
    and created_at > now() - interval '10 minutes';
  if recent >= 5 then
    raise exception 'Rate limit exceeded. Please try again later.';
  end if;
  return new;
end;
$$;

drop trigger if exists comments_rate_limit_trg on public.comments;
create trigger comments_rate_limit_trg
  before insert on public.comments
  for each row execute function public.comments_rate_limit();

-- --------------------------------------------------------------- newsletter
create table if not exists public.newsletter_subscribers (
  id         uuid primary key default gen_random_uuid(),
  email      text        not null check (position('@' in email) > 1 and char_length(email) < 320),
  source     text        default 'site',
  created_at timestamptz not null default now(),
  unique (email)
);

alter table public.newsletter_subscribers enable row level security;

drop policy if exists "newsletter insert" on public.newsletter_subscribers;
create policy "newsletter insert"
  on public.newsletter_subscribers for insert
  to anon, authenticated
  with check (true);

-- No select policy: subscribers are not readable with the anon key.

-- ------------------------------------------------------------ moderation view
create or replace view public.comments_pending as
  select id, post_slug, author_name, body, created_at
  from public.comments
  where status = 'pending'
  order by created_at asc;
