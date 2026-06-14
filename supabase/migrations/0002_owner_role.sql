-- Tambah role owner pada profiles.role check constraint.
-- Menjaga kompatibilitas dengan role existing yang dipakai aplikasi.

alter table public.profiles
  drop constraint if exists profiles_role_check;

alter table public.profiles
  add constraint profiles_role_check
  check (role in ('client', 'admin', 'owner', 'banned'));
