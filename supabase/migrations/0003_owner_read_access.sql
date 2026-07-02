-- Owner adalah peran read-only untuk laporan/dashboard.
-- Migration 0002 hanya menambah 'owner' ke CHECK constraint role, TANPA
-- membuat RLS policy apa pun. Akibatnya owner tidak bisa membaca data laporan
-- (bookings/invoices/profiles) sehingga dashboard owner menampilkan 0 semua.
--
-- Migration ini menambahkan policy SELECT (baca saja) untuk owner. Bersifat
-- ADITIF: policy RLS bersifat permissive (OR), jadi policy client/admin yang
-- sudah ada tidak terpengaruh. Owner tetap tidak diberi INSERT/UPDATE/DELETE.

-- Helper: apakah user saat ini berperan owner.
-- SECURITY DEFINER agar tidak memicu rekursi RLS saat dievaluasi di policy
-- tabel profiles (pola sama seperti is_admin()).
create or replace function public.is_owner()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'owner'
  );
$$;

grant execute on function public.is_owner() to authenticated;

-- bookings: owner boleh baca semua (dashboard, /admin/bookings, /admin/users).
drop policy if exists "owner_read_bookings" on public.bookings;
create policy "owner_read_bookings"
  on public.bookings
  for select
  to authenticated
  using (public.is_owner());

-- invoices: owner boleh baca semua (revenue, outstanding, overdue).
drop policy if exists "owner_read_invoices" on public.invoices;
create policy "owner_read_invoices"
  on public.invoices
  for select
  to authenticated
  using (public.is_owner());

-- profiles: owner boleh baca semua profil (jumlah klien, daftar klien).
drop policy if exists "owner_read_profiles" on public.profiles;
create policy "owner_read_profiles"
  on public.profiles
  for select
  to authenticated
  using (public.is_owner());
