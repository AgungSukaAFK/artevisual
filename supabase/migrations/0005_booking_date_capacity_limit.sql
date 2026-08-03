-- Revisi: batasi maksimal 3 booking berstatus 'confirmed' per tanggal acara.
-- Begitu sebuah tanggal sudah punya 3 booking confirmed, booking baru pada
-- tanggal itu tidak boleh dibuat, dan admin tidak boleh mengonfirmasi booking
-- lain (mis. dari 'pending') pada tanggal yang sama.
--
-- Ditegakkan di level database (trigger) supaya berlaku untuk semua jalur
-- (client insert, admin update status), tidak hanya validasi di frontend.

-- Helper: hitung jumlah booking 'confirmed' pada suatu tanggal, opsional
-- exclude satu booking id (dipakai saat UPDATE agar tidak menghitung diri
-- sendiri). SECURITY DEFINER supaya bisa dipanggil client (RLS bookings
-- membatasi SELECT hanya ke booking miliknya sendiri) untuk validasi
-- proaktif di form, tanpa membocorkan detail booking milik klien lain.
create or replace function public.confirmed_bookings_count(
  p_date date,
  p_exclude_id uuid default null
)
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select count(*)::integer
  from public.bookings
  where event_date = p_date
    and status = 'confirmed'
    and (p_exclude_id is null or id <> p_exclude_id);
$$;

grant execute on function public.confirmed_bookings_count(date, uuid) to authenticated;

-- Trigger: tolak INSERT booking baru jika tanggalnya sudah punya 3 booking
-- confirmed, dan tolak UPDATE yang mengubah status jadi 'confirmed' (atau
-- mengubah event_date booking yang sudah confirmed) jika tanggal tujuan
-- sudah punya 3 booking confirmed lain.
create or replace function public.enforce_booking_date_capacity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if TG_OP = 'INSERT' then
    if public.confirmed_bookings_count(NEW.event_date) >= 3 then
      raise exception
        'Tanggal % sudah penuh: sudah ada 3 pesanan yang dikonfirmasi admin pada tanggal tersebut. Silakan pilih tanggal lain.',
        to_char(NEW.event_date, 'DD-MM-YYYY')
        using errcode = 'P0001';
    end if;
  elsif TG_OP = 'UPDATE' then
    if NEW.status = 'confirmed'
       and (OLD.status is distinct from 'confirmed' or OLD.event_date is distinct from NEW.event_date)
       and public.confirmed_bookings_count(NEW.event_date, NEW.id) >= 3 then
      raise exception
        'Tidak dapat mengonfirmasi: tanggal % sudah punya 3 pesanan lain yang dikonfirmasi.',
        to_char(NEW.event_date, 'DD-MM-YYYY')
        using errcode = 'P0001';
    end if;
  end if;

  return NEW;
end;
$$;

drop trigger if exists trg_enforce_booking_date_capacity on public.bookings;
create trigger trg_enforce_booking_date_capacity
  before insert or update on public.bookings
  for each row
  execute function public.enforce_booking_date_capacity();
