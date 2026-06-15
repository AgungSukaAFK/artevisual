# Dokumentasi Sistem — Arte Visual

> Dokumen referensi alur sistem & struktur database aplikasi **Arte Visual**, sebuah platform pemesanan jasa fotografi/videografi (booking, pembayaran, pengiriman hasil, dan komunikasi klien–admin).
> Disusun sebagai sumber acuan akurat untuk penulisan skripsi. Semua nama tabel/kolom, constraint, dan alur di bawah diambil langsung dari kode aplikasi dan skema database produksi.

---

## 1. Gambaran Umum

Arte Visual adalah aplikasi web (Progressive-style, mobile-first) untuk **studio jasa foto/video** yang memungkinkan:

- **Klien**: melihat paket, melakukan pemesanan (booking) lengkap dengan lokasi acara (peta), membayar via payment gateway, memantau status pesanan, menerima hasil (link Google Drive), menjadwalkan pertemuan (meeting), serta berkomunikasi langsung dengan admin lewat fitur diskusi/chat.
- **Admin**: mengelola paket, pesanan, klien, galeri, mengirim email blast promosi, menerbitkan invoice (DP/pelunasan/lembur), mengelola pertemuan, dan mengirimkan hasil.
- **Owner**: akses laporan/dashboard analitik dengan cakupan halaman terbatas (read-oriented).

Alur bisnis inti: **Registrasi → Pilih Paket → Booking → Invoice → Pembayaran (Midtrans) → Konfirmasi otomatis (webhook) → Pengerjaan → Pengiriman hasil (Drive) → Selesai**, dengan kanal komunikasi diskusi dan penjadwalan meeting di sepanjang proses.

---

## 2. Arsitektur & Teknologi

| Lapisan | Teknologi |
|---|---|
| Frontend & Backend (fullstack) | **Next.js 16.2.6** (App Router, Turbopack), **React 19.2** |
| Bahasa | TypeScript |
| Autentikasi | Supabase Auth (email/password, JWT, cookie-based SSR via `@supabase/ssr`) |
| Database | Supabase **PostgreSQL 17** (dengan Row Level Security / RLS) |
| Penyimpanan file | Supabase Storage (bucket `gallery_media`, `discussion-attachments`) |
| Server-side logic | Supabase **Edge Functions** (Deno) — integrasi Midtrans |
| Payment Gateway | **Midtrans** (Snap, mode sandbox) |
| Email | **Resend** (email blast + unsubscribe) |
| Peta & Geocoding | **Leaflet** / React-Leaflet + **OpenStreetMap Nominatim** (via API Route internal) |
| UI | Tailwind CSS, shadcn/ui, Radix UI, lucide-react, sonner (toast) |
| Tema | next-themes (light/dark) |

### Pola arsitektur
- **App Router** dengan **Route Groups** memisahkan area berdasarkan peran: `(auth)`, `(client)`, `(admin)`.
- **Proxy** (`proxy.ts`, sebelumnya konvensi `middleware` — di Next.js 16 diganti jadi *proxy*) menangani proteksi route & redirect berbasis peran di server sebelum render.
- **3 klien Supabase**:
  - `lib/supabase/client.ts` — browser (anon key).
  - `lib/supabase/server.ts` — server component (cookie-based).
  - `lib/supabase/admin.ts` — service role (server-only, bypass RLS untuk operasi admin seperti email blast).
- **API Routes** internal (`app/api/geocode`, `app/api/geocode/reverse`) memproksikan Nominatim agar tidak terekspos langsung ke klien.

---

## 3. Aktor & Manajemen Peran (Role)

Peran disimpan di `profiles.role` dengan empat nilai (dibatasi CHECK constraint):

| Role | Deskripsi | Akses |
|---|---|---|
| `client` | Pelanggan/pengguna jasa | Area `(client)`: home, calendar, packages, gallery, booking, orders, invoices, discussion, settings |
| `admin` | Pengelola studio | Seluruh area `(admin)`: dashboard, bookings, packages, gallery, users, email, settings |
| `owner` | Pemilik studio | Area `(admin)` **terbatas**: hanya `/admin`, `/admin/bookings`, `/admin/users`, `/admin/email` (orientasi laporan) |
| `banned` | Akun diblokir | Tidak punya akses ke area terproteksi |

### Alur autentikasi & otorisasi (di `proxy.ts`)
1. Setiap request ke route terproteksi diperiksa: `supabase.auth.getUser()`.
2. **Belum login** + akses area client/admin → redirect `/login`.
3. **Sudah login** + buka `/login` atau `/register` → redirect ke `/` (splash) yang lalu mengarahkan sesuai peran.
4. Pada root `/`: `admin`/`owner` → `/admin`, `client` → `/home`.
5. Guard peran: client tidak boleh masuk area admin (dan sebaliknya); `owner` dibatasi ke `OWNER_ALLOWED_PATHS`.

### Pembuatan profil otomatis
Saat user baru terdaftar di `auth.users`, trigger **`on_auth_user_created`** menjalankan fungsi **`handle_new_user()`** (SECURITY DEFINER) yang otomatis menyisipkan baris ke `public.profiles` dengan `id`, `email`, `full_name` (dari metadata), dan `role` (default `client`).

---

## 4. Peta Routing & Fitur

### Area `(auth)`
| Route | Fungsi |
|---|---|
| `/login` | Login email/password |
| `/register` | Registrasi akun klien |

### Area `(client)`
| Route | Fungsi |
|---|---|
| `/home` | Beranda klien (ringkasan) |
| `/calendar` | Kalender acara/booking |
| `/packages` | Daftar paket jasa |
| `/gallery` | Galeri portofolio |
| `/booking` | Form pemesanan (pilih paket, tanggal/jam, lokasi via peta, kontak, akun IG) |
| `/orders` | Daftar pesanan klien |
| `/orders/[id]` | Detail pesanan |
| `/orders/payment` | Halaman pembayaran (Midtrans Snap) |
| `/invoices` | Daftar invoice |
| `/invoices/[id]` | Detail invoice |
| `/discussion` | Chat/diskusi dengan admin |
| `/settings` | Pengaturan akun (termasuk opt-in email) |

### Area `(admin)`
| Route | Fungsi |
|---|---|
| `/admin` | Dashboard/laporan (statistik booking, revenue, paket terlaris, dll.) |
| `/admin/bookings` | Manajemen pesanan |
| `/admin/orders/[id]` | Detail & pengelolaan pesanan (ubah status, invoice, drive, meeting) |
| `/admin/packages` | Manajemen paket |
| `/admin/gallery` | Manajemen galeri |
| `/admin/users` | Manajemen klien |
| `/admin/email` | Email blast promosi |
| `/admin/settings` | Pengaturan |

### Publik / lainnya
| Route | Fungsi |
|---|---|
| `/` | Splash + pengarah berbasis peran |
| `/unsubscribe/[token]` | Berhenti langganan email (pakai `profiles.unsubscribe_token`) |
| `/api/geocode`, `/api/geocode/reverse` | Proksi geocoding OpenStreetMap Nominatim |

---

## 5. Alur Bisnis Utama (Sequence)

### 5.1 Registrasi
`Register` → Supabase Auth membuat `auth.users` → trigger `handle_new_user()` membuat `profiles` (role `client`).

### 5.2 Pemesanan (Booking)
1. Klien pilih paket di `/packages`, lalu isi form `/booking`: tanggal acara (`event_date`), jam (`event_time`/`end_time`), lokasi teks + koordinat (`latitude`, `longitude` via Leaflet), nomor telepon (`phone_number`, `is_whatsapp`), akun Instagram (`instagram_accounts` JSONB).
2. Sistem membuat baris `bookings` dengan `status = 'pending'`, `total_amount` mengacu harga paket.

### 5.3 Penerbitan Invoice (oleh Admin)
Di `/admin/orders/[id]`, admin menerbitkan `invoices`. Tipe invoice (`invoice_type`):
- `dp` — uang muka (dengan `dp_percentage`).
- `pelunasan` — pelunasan sisa.
- `lembur` — biaya tambahan jam lebih (wajib `overtime_hours`, `overtime_rate`, dan `notes` — divalidasi CHECK constraint).

### 5.4 Pembayaran (Midtrans)
1. Klien membuka `/orders/payment`. Frontend memanggil Edge Function **`midtrans-token`** (via `invokeEdgeFunction` dengan JWT user).
2. `midtrans-token` membuat transaksi Snap ke Midtrans, menyimpan baris `payments` (`snap_token`, `midtrans_order_id`, `payment_type`, `status='pending'`, terkait `booking_id`/`invoice_id`), lalu mengembalikan `snap_token`.
3. Klien menyelesaikan pembayaran lewat Snap UI Midtrans.
4. Midtrans mengirim **callback** ke Edge Function **`midtrans-webhook`** (di-deploy `--no-verify-jwt` karena callback tidak membawa JWT Supabase). Webhook:
   - Update `payments.status` = status transaksi (`settlement`/`capture`/dll).
   - Jika `settlement`/`capture`: update `bookings.status` → `dp_paid` (jika `payment_type='dp'`) atau `fully_paid`; update `invoices.status='paid'` + tautkan `payment_id`.
5. **`midtrans-check-status`** — Edge Function untuk polling/sinkronisasi status manual dari Midtrans bila webhook terlambat.

### 5.5 Pengerjaan & Status Pesanan
Admin mengubah status pesanan. Setelah `dp_paid`/`fully_paid`, fitur **drive** dan **meeting** terbuka (lihat lifecycle §7).

### 5.6 Pengiriman Hasil (Drive)
Admin menambahkan `booking_drives` (nama drive, jumlah foto/video, ukuran, `drive_url` Google Drive). Klien mengakses dari detail pesanan. Tersedia saat status `dp_paid`/`fully_paid`/`completed`.

### 5.7 Penjadwalan Pertemuan (Meeting)
`meetings` dapat dibuat oleh `client` atau `admin` (`created_by`), tipe `online`/`offline`, dengan lifecycle status `requested` → `confirmed`/`cancelled`/`done`. Tersedia saat status `dp_paid`/`fully_paid`/`completed`.

### 5.8 Diskusi / Chat
- Setiap klien punya satu `conversations` (`getOrCreateConversation`).
- `messages` mendukung teks dan/atau lampiran (`attachment_url`, tipe `image`/`file` ke bucket `discussion-attachments`), serta **berbagi kartu** referensi: `booking_id`, `invoice_id`, `package_id`.
- Trigger **`touch_conversation_after_message`** memperbarui `conversations.last_message_at` & `updated_at` setiap ada pesan baru.

### 5.9 Email Blast (Admin)
- Admin menulis kampanye di `/admin/email`. Sistem mengirim email lewat **Resend** ke klien yang `email_opt_in = true`.
- Setiap email menyertakan link **unsubscribe** berbasis `profiles.unsubscribe_token` (route `/unsubscribe/[token]`).
- Rekap disimpan di `email_campaigns` (`recipient_count`, `sent_count`, `failed_count`, `created_by`).

### 5.10 Galeri
Admin mengunggah media (`gallery`, tipe `image`/`video` ke bucket `gallery_media`), `is_active` mengatur tampil/sembunyi di galeri publik klien.

---

## 6. Struktur Database

Database PostgreSQL dengan **11 tabel** di schema `public`. Semua primary key bertipe `uuid` (default `gen_random_uuid()`), kecuali `profiles.id` yang merujuk `auth.users.id`. **RLS aktif di semua tabel.**

### 6.1 `profiles` — Profil pengguna (ekstensi dari `auth.users`)
| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | uuid PK | FK → `auth.users.id` (ON DELETE CASCADE) |
| `email` | text NOT NULL | |
| `full_name` | text | |
| `role` | text default `client` | CHECK: `client`/`admin`/`owner`/`banned` |
| `phone_number` | text | |
| `created_at` | timestamptz NOT NULL | |
| `email_opt_in` | boolean NOT NULL default true | Persetujuan email promosi |
| `unsubscribe_token` | uuid NOT NULL default gen_random_uuid() | Token unsubscribe |

### 6.2 `packages` — Paket jasa
| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | uuid PK | |
| `name` | text NOT NULL | |
| `description` | text | |
| `price` | numeric NOT NULL | Harga jual |
| `original_price` | numeric | Harga coret (promo) |
| `badge` | text | Label (mis. "Terlaris") |
| `image_url` | text | |
| `features` | jsonb default `[]` | Daftar fitur paket |
| `is_active` | boolean default true | |
| `created_at` | timestamptz NOT NULL | |

### 6.3 `bookings` — Pesanan
| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | uuid PK | |
| `client_id` | uuid NOT NULL | FK → `profiles` (CASCADE) |
| `package_id` | uuid NOT NULL | FK → `packages` (RESTRICT) |
| `event_date` | date NOT NULL | Tanggal acara |
| `event_time` | time | Jam mulai |
| `end_time` | time | Jam selesai |
| `location` | text NOT NULL | Alamat acara |
| `latitude` / `longitude` | numeric | Koordinat peta |
| `phone_number` | text | |
| `is_whatsapp` | boolean default false | |
| `instagram_accounts` | jsonb default `[]` | |
| `status` | text default `pending` | CHECK: lihat §7 |
| `notes` | text | |
| `total_amount` | numeric default 0 | Total tagihan |
| `closed_at` | timestamptz | Waktu pesanan ditutup |
| `created_at` | timestamptz NOT NULL | |

### 6.4 `invoices` — Tagihan
| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | uuid PK | |
| `booking_id` | uuid NOT NULL | FK → `bookings` (CASCADE) |
| `payment_id` | uuid | FK → `payments` (CASCADE); diisi saat lunas |
| `invoice_number` | text | |
| `invoice_type` | text NOT NULL default `pelunasan` | CHECK: `dp`/`pelunasan`/`lembur` |
| `amount` | numeric NOT NULL | |
| `status` | text NOT NULL default `unpaid` | CHECK: `unpaid`/`paid`/`cancelled` |
| `dp_percentage` | integer | Untuk tipe `dp` |
| `overtime_hours` | integer | Untuk tipe `lembur` (wajib) |
| `overtime_rate` | numeric | Untuk tipe `lembur` (wajib) |
| `notes` | text | Wajib untuk tipe `lembur` |
| `created_at` | timestamptz NOT NULL | |

> CHECK khusus: jika `invoice_type='lembur'`, maka `overtime_hours>0`, `overtime_rate>0`, dan `notes` tidak boleh kosong.

### 6.5 `payments` — Transaksi pembayaran (Midtrans)
| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | uuid PK | |
| `booking_id` | uuid NOT NULL | FK → `bookings` (CASCADE) |
| `invoice_id` | uuid | FK → `invoices` (SET NULL) |
| `amount` | numeric | |
| `payment_type` | text | mis. `dp` / lainnya |
| `midtrans_order_id` | text | ID order Midtrans |
| `snap_token` | text | Token Snap |
| `status` | text NOT NULL default `pending` | Status dari Midtrans (`settlement`, `capture`, dll.) |
| `created_at` | timestamptz NOT NULL | |

### 6.6 `booking_drives` — Pengiriman hasil
| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | uuid PK | |
| `booking_id` | uuid NOT NULL | FK → `bookings` (CASCADE) |
| `drive_name` | text NOT NULL | |
| `photo_count` / `video_count` | integer default 0 | |
| `file_size` | text | |
| `drive_url` | text NOT NULL | Link Google Drive |
| `created_at` / `updated_at` | timestamptz default now() | |

### 6.7 `meetings` — Pertemuan
| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | uuid PK | |
| `booking_id` | uuid NOT NULL | FK → `bookings` (CASCADE) |
| `meeting_type` | text NOT NULL | CHECK: `online`/`offline` |
| `status` | text NOT NULL default `requested` | CHECK: `requested`/`confirmed`/`cancelled`/`done` |
| `scheduled_at` | text | Jadwal |
| `admin_notes` / `client_notes` | text | |
| `created_by` | text NOT NULL | CHECK: `client`/`admin` |
| `created_at` / `updated_at` | timestamptz default now() | |

### 6.8 `conversations` — Percakapan (1 per klien)
| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | uuid PK | |
| `client_id` | uuid NOT NULL | FK → `profiles` (CASCADE) |
| `last_message_at` | timestamptz NOT NULL default now() | Diperbarui trigger |
| `created_at` / `updated_at` | timestamptz NOT NULL default now() | |

### 6.9 `messages` — Pesan chat
| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | uuid PK | |
| `conversation_id` | uuid NOT NULL | FK → `conversations` (CASCADE) |
| `sender_id` | uuid NOT NULL | FK → `profiles` (CASCADE) |
| `content` | text | Isi pesan |
| `attachment_url` | text | Lampiran (bucket `discussion-attachments`) |
| `attachment_type` | text | CHECK: `image`/`file` |
| `attachment_name` | text | |
| `booking_id` | uuid | FK → `bookings` (SET NULL) — kartu referensi |
| `invoice_id` | uuid | FK → `invoices` (SET NULL) — kartu referensi |
| `package_id` | uuid | FK → `packages` (SET NULL) — kartu referensi |
| `is_read` | boolean default false | |
| `created_at` | timestamptz NOT NULL | |

> CHECK: pesan harus punya minimal salah satu dari — `content` non-kosong, `attachment_url`, `booking_id`, `invoice_id`, atau `package_id`.

### 6.10 `gallery` — Portofolio
| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | uuid PK | |
| `media_url` | text NOT NULL | Bucket `gallery_media` |
| `media_type` | text default `image` | CHECK: `image`/`video` |
| `caption` | text | |
| `is_active` | boolean default true | |
| `created_at` | timestamptz NOT NULL | |

### 6.11 `email_campaigns` — Riwayat email blast
| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | uuid PK | |
| `subject` / `body` | text NOT NULL | |
| `recipient_count` / `sent_count` / `failed_count` | integer default 0 | |
| `created_by` | uuid | FK → `profiles` (SET NULL) |
| `created_at` | timestamptz NOT NULL | |

### 6.12 Relasi (ERD ringkas)
```
auth.users 1───1 profiles
profiles 1───* bookings (client_id)
profiles 1───1 conversations (client_id)
profiles 1───* messages (sender_id)
profiles 1───* email_campaigns (created_by)
packages 1───* bookings (package_id)
bookings 1───* invoices
bookings 1───* payments
bookings 1───* booking_drives
bookings 1───* meetings
invoices 1───* payments (invoice_id)   ; payments 1───1 invoices (payment_id saat lunas)
conversations 1───* messages
messages *───0..1 bookings / invoices / packages  (kartu referensi)
```

---

## 7. Lifecycle Status

### Status Booking (`bookings.status`)
```
pending → confirmed → awaiting_payment → dp_paid → fully_paid → completed
                                                              ↘ cancelled
```
- `pending`: baru dibuat klien.
- `confirmed`: dikonfirmasi admin.
- `awaiting_payment`: menunggu pembayaran.
- `dp_paid`: DP lunas (membuka fitur drive & meeting).
- `fully_paid`: lunas penuh.
- `completed`: pesanan selesai/ditutup (`closed_at`).
- `cancelled`: dibatalkan.

> Aturan di UI admin: pesanan hanya bisa di-*close* saat `dp_paid`/`fully_paid`; fitur **drive** & **meeting** aktif pada `dp_paid`/`fully_paid`/`completed`; status tidak bisa naju bila masih ada invoice belum `paid`.

### Status Invoice (`invoices.status`)
`unpaid` → `paid` (oleh webhook Midtrans) / `cancelled`.

### Status Payment (`payments.status`)
`pending` → status Midtrans: `settlement` / `capture` (sukses) / `deny` / `cancel` / `expire` (gagal).

### Status Meeting (`meetings.status`)
`requested` → `confirmed` / `cancelled` → `done`.

---

## 8. Keamanan (RLS & Edge Functions)

- **Row Level Security aktif di seluruh tabel `public`** — klien hanya bisa membaca/menulis datanya sendiri (mis. `bookings.client_id = auth.uid()`), admin/owner punya akses lebih luas lewat pengecekan `profiles.role`.
- **Storage policies**: `gallery_media` (upload/hapus hanya admin; baca publik), `discussion-attachments` (upload hanya user login; baca untuk yang berhak).
- **Edge Functions (Deno)** memakai `SUPABASE_SERVICE_ROLE_KEY` (bypass RLS) untuk operasi sistem:
  - `midtrans-token` — buat transaksi Snap + simpan `payments`.
  - `midtrans-webhook` — terima callback Midtrans, update status (`--no-verify-jwt`).
  - `midtrans-check-status` — sinkronisasi status manual.
  - Secret kustom: `MIDTRANS_SERVER_KEY`.
- **Service role** di sisi Next.js (`lib/supabase/admin.ts`) hanya dipakai di server (mis. email blast) — tidak pernah diekspos ke browser.

---

## 9. Variabel Lingkungan (Konfigurasi)

| Variabel | Pemakaian |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | URL project Supabase (publik) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Anon key (publik) |
| `SUPABASE_SERVICE_ROLE_KEY` | Service role (server-only) |
| `NEXT_PUBLIC_MIDTRANS_CLIENT_KEY` | Client key Midtrans (publik) |
| `NEXT_PUBLIC_MIDTRANS_ENV` | `sandbox` / `production` |
| `RESEND_API_KEY` | Kunci API Resend (server) |
| `EMAIL_FROM` | Alamat pengirim email |
| `MIDTRANS_SERVER_KEY` | *(secret Edge Function, bukan env Next.js)* |

---

## 10. Catatan untuk Penulisan Skripsi

- **Metode pengembangan**: aplikasi monolitik fullstack berbasis Next.js App Router dengan BaaS (Supabase) — cocok dibahas dengan pendekatan *client-server* + *serverless function* untuk integrasi pembayaran.
- **Diagram yang relevan**: Use Case (per peran §3–4), Activity/Sequence (alur §5, terutama pembayaran 5.4), ERD (§6.12), dan State Diagram (lifecycle §7).
- **Keunggulan teknis yang bisa diangkat**: RLS sebagai mekanisme keamanan data multi-tenant, webhook asinkron untuk rekonsiliasi pembayaran, real-time chat dengan berbagi kartu entitas, dan integrasi peta untuk lokasi acara.
- Istilah peran: gunakan **client/admin/owner** sesuai konstanta sistem agar konsisten dengan kode.

> *Dokumen ini dihasilkan dari analisis langsung atas kode sumber dan skema database. Jika ada perubahan skema di kemudian hari, perbarui bagian §6–§7 agar tetap akurat.*
