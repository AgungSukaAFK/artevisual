-- Migration 0001 hanya mengizinkan role 'admin' membaca email_campaigns.
-- Owner butuh akses baca yang sama untuk fitur cetak laporan email blast
-- (query dari client, bukan service role), sehingga tanpa policy ini hasil
-- query selalu kosong bagi owner meski datanya ada.
--
-- Aditif: policy RLS bersifat permissive (OR), policy admin yang sudah ada
-- tidak terpengaruh. Owner tetap tidak diberi INSERT/UPDATE/DELETE.

drop policy if exists "owner_read_email_campaigns" on public.email_campaigns;
create policy "owner_read_email_campaigns"
  on public.email_campaigns
  for select
  to authenticated
  using (public.is_owner());
