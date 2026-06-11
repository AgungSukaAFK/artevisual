-- Email Blasting feature
-- Jalankan di Supabase Dashboard → SQL Editor (atau via CLI migrate).

-- 1. Kolom opt-in & token unsubscribe di profiles -----------------------------
alter table public.profiles
  add column if not exists email_opt_in boolean not null default true,
  add column if not exists unsubscribe_token uuid not null default gen_random_uuid();

-- Pastikan token unik supaya bisa dipakai sebagai identifier publik.
create unique index if not exists profiles_unsubscribe_token_key
  on public.profiles (unsubscribe_token);

-- 2. Riwayat campaign email ---------------------------------------------------
create table if not exists public.email_campaigns (
  id              uuid primary key default gen_random_uuid(),
  subject         text not null,
  body            text not null,
  recipient_count integer not null default 0,
  sent_count      integer not null default 0,
  failed_count    integer not null default 0,
  created_by      uuid references public.profiles (id) on delete set null,
  created_at      timestamptz not null default now()
);

alter table public.email_campaigns enable row level security;

-- Hanya admin yang boleh melihat riwayat campaign.
-- (Penulisan campaign dilakukan server-side dengan service role yang bypass RLS.)
drop policy if exists "Admin can read campaigns" on public.email_campaigns;
create policy "Admin can read campaigns"
  on public.email_campaigns
  for select
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'admin'
    )
  );
