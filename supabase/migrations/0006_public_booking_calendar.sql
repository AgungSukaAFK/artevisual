-- Klien butuh melihat kepadatan jadwal di semua tanggal (transparansi),
-- bukan cuma booking miliknya sendiri. RLS bookings membatasi SELECT klien
-- hanya ke baris miliknya, jadi query langsung ke tabel bookings tidak akan
-- menampilkan booking klien lain. Function ini (SECURITY DEFINER, sama pola
-- dengan confirmed_bookings_count di 0005) hanya membocorkan event_date +
-- status booking dalam rentang tanggal, tanpa id/paket/nama klien lain.
create or replace function public.calendar_booking_days(
  p_from date,
  p_to date
)
returns table (event_date date, status text)
language sql
stable
security definer
set search_path = public
as $$
  select event_date, status
  from public.bookings
  where event_date >= p_from
    and event_date <= p_to;
$$;

grant execute on function public.calendar_booking_days(date, date) to authenticated;
