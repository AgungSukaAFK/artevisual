# Dokumentasi Sistem — Arte Visual

> Dokumen referensi alur sistem & struktur database aplikasi **Arte Visual**, platform pemesanan jasa fotografi/videografi (booking, pembayaran, pengiriman hasil, dan komunikasi klien–admin).
> Disusun sebagai acuan akurat untuk penulisan skripsi (Use Case, Activity, Sequence, ERD, State Diagram). Semua nama tabel/kolom, constraint, route, dan aksi di bawah diverifikasi langsung dari kode sumber aplikasi (`app/`, `lib/`, `types/`, `proxy.ts`, `supabase/migrations/`).
>
> **Catatan keakuratan sumber:** folder `supabase/migrations/` di repo **hanya berisi 2 file** (`0001_email_blast.sql`, `0002_owner_role.sql`). DDL dasar tabel inti (`bookings`, `invoices`, `payments`, `gallery`, `conversations`, dll.) serta source code Edge Functions **tidak tersimpan di repo** (dibuat lewat Supabase SQL Editor / di-deploy terpisah). Karena itu skema di §6 **direkonstruksi dari definisi tipe TypeScript** (`types/index.ts`, `types/discussion.ts`) dan pemakaian kolom di kode — bukan dari file migration lengkap. Sebutkan ini apa adanya di skripsi.

---

## 1. Gambaran Umum

Arte Visual adalah aplikasi web (mobile-first) untuk **studio jasa foto/video** dengan tiga aktor:

- **Klien**: melihat paket, melakukan booking (lengkap dengan lokasi acara via peta), membayar via payment gateway, memantau status pesanan, menerima hasil (link Google Drive), me-*request* pertemuan (meeting), serta berkomunikasi dengan admin lewat fitur diskusi/chat.
- **Admin**: mengelola paket, pesanan, galeri, klien (termasuk blokir/pulihkan akun), mengirim email blast promosi, menerbitkan invoice (DP/pelunasan/lembur), mengelola meeting, dan mengirimkan hasil (drive).
- **Owner**: akses laporan/dashboard analitik dengan cakupan halaman terbatas dan **read-only** (tidak boleh aksi tulis seperti blokir akun).

Alur bisnis inti: **Registrasi → Pilih Paket → Booking → Konfirmasi Admin → Invoice → Pembayaran (Midtrans) → Konfirmasi otomatis (webhook) → Pengerjaan → Pengiriman hasil (Drive) → Selesai**, dengan kanal komunikasi diskusi dan penjadwalan meeting di sepanjang proses.

---

## 2. Arsitektur & Teknologi

| Lapisan | Teknologi |
|---|---|
| Frontend & Backend (fullstack) | **Next.js 16.2.6** (App Router, Turbopack), **React 19.2.4** |
| Bahasa | TypeScript |
| Autentikasi | Supabase Auth (email/password, JWT, cookie-based SSR via `@supabase/ssr`) |
| Database | Supabase **PostgreSQL** (dengan Row Level Security / RLS) |
| Penyimpanan file | Supabase Storage (bucket `gallery_media`, `discussion-attachments`) |
| Server-side logic | Supabase **Edge Functions** (Deno) — integrasi Midtrans |
| Payment Gateway | **Midtrans** (Snap; sandbox/production via env) |
| Email | **Resend** (email blast batch + unsubscribe) |
| Peta & Geocoding | **Leaflet** / React-Leaflet + **OpenStreetMap Nominatim** (via API Route internal) |
| Realtime | Supabase Realtime (chat live + **presence** "online users") |
| UI | Tailwind CSS v4, shadcn/ui, Radix UI, lucide-react, sonner (toast) |
| Tema | next-themes (light/dark) |

### Pola arsitektur
- **App Router** dengan **Route Groups** memisahkan area per peran: `(auth)`, `(client)`, `(admin)`.
- **Proxy** (`proxy.ts`; di Next.js 16 konvensi `middleware` lama diganti jadi *proxy*) menangani proteksi route & redirect berbasis peran di server sebelum render. Layout `(client)` dan `(admin)` juga melakukan guard peran kedua di server (defense-in-depth).
- **3 klien Supabase**:
  - `lib/supabase/client.ts` — browser (anon key).
  - `lib/supabase/server.ts` — server component (cookie-based).
  - `lib/supabase/admin.ts` — service role (server-only, bypass RLS untuk email blast & alur publik unsubscribe).
- **API Routes** internal (`app/api/geocode`, `app/api/geocode/reverse`) memproksikan Nominatim agar tidak terekspos langsung ke klien.
- **AuthContext** (`context/AuthContext.tsx`) — provider global: sesi, profil, role; menyinkronkan `user_metadata.role` agar konsisten dengan `profiles.role` (dipakai policy RLS); serta mengelola channel **presence** Realtime `online-users`.

---

## 3. Aktor & Manajemen Peran (Role)

Peran disimpan di `profiles.role` dengan empat nilai (dibatasi CHECK constraint — lihat `0002_owner_role.sql`):

| Role | Deskripsi | Akses |
|---|---|---|
| `client` | Pelanggan/pengguna jasa | Area `(client)`: home, calendar, packages, gallery, booking, orders, invoices, discussion, settings |
| `admin` | Pengelola studio | Seluruh area `(admin)`: dashboard, bookings, order-detail, packages, gallery, users, email, discussion, settings |
| `owner` | Pemilik studio | Area `(admin)` **terbatas & read-only**: hanya `/admin`, `/admin/bookings`, `/admin/users`, `/admin/email`, `/admin/settings` |
| `banned` | Akun diblokir | Diset admin dari `/admin/users`; pembatasan aksesnya bersandar pada RLS (peran bukan `client`/`admin`). **Catatan implementasi:** `proxy.ts` belum punya redirect khusus untuk `banned`, dan `Role` di `types/index.ts` hanya memuat `client\|admin\|owner` — jadi enforcement banned bertumpu pada RLS database, bukan guard route. |

> **Owner read-only**: di `/admin/users` tombol blokir/pulihkan **di-disable** dan berlabel "Read Only" saat role = owner. Owner tidak ditampilkan FAB diskusi.

### Alur autentikasi & otorisasi (`proxy.ts`)
1. Setiap request ke route terproteksi diperiksa via `supabase.auth.getUser()`.
2. **Belum login** + akses area client/admin → redirect `/login`.
3. **Sudah login** + buka `/login`/`/register` → redirect `/` (splash) yang mengarahkan sesuai peran.
4. Pada root `/`: `admin`/`owner` → `/admin`, `client` → `/home`.
5. Guard peran: client tidak boleh masuk area admin (→ `/home`) dan sebaliknya (→ `/admin`); `owner` di area admin dibatasi ke `OWNER_ALLOWED_PATHS` (di luar itu → `/admin`).

### Pembuatan profil otomatis (Registrasi)
Saat user baru daftar di `auth.users`, trigger **`on_auth_user_created`** menjalankan **`handle_new_user()`** (SECURITY DEFINER) yang menyisipkan baris ke `public.profiles` (`id`, `email`, `full_name` dari metadata, `role` default `client`). **Trigger tidak mengisi `phone_number`.** Karena itu halaman register juga:
- mengecek apakah profil sudah terbuat trigger; bila belum → **insert manual** sebagai fallback;
- bila sudah → **update `phone_number`** terpisah (karena trigger tidak menyetelnya).

---

## 4. Peta Routing & Fitur

### Area `(auth)`
| Route | Fungsi |
|---|---|
| `/login` | Login email/password (lalu baca `profiles.role`) |
| `/register` | Registrasi akun klien (nama, email, telepon, password ≥ 6) |

### Area `(client)`
| Route | Fungsi |
|---|---|
| `/home` | Beranda klien (ringkasan booking & invoice) |
| `/calendar` | Kalender acara/booking klien |
| `/packages` | Daftar paket jasa (read; tombol pesan → `/booking`) |
| `/gallery` | Galeri portofolio (item `is_active`) |
| `/booking` | Form pemesanan (pilih paket, tanggal/jam, lokasi via peta, telepon/WA, akun IG) |
| `/orders` | Daftar pesanan klien |
| `/orders/[id]` | Detail pesanan: status, invoice, drive (hasil), meeting (request/cancel), sinkronisasi status pembayaran |
| `/orders/payment` | Halaman pembayaran (Midtrans Snap) |
| `/invoices` | Daftar invoice klien |
| `/invoices/[id]` | Detail invoice |
| `/discussion` | Halaman chat/diskusi dengan admin |
| `/settings` | Pengaturan akun: edit profil (nama, telepon), toggle tema, logout |

> Diskusi juga selalu tersedia via **FAB (tombol mengambang)** di seluruh area client & admin (komponen `DiscussionFAB`); **tidak ditampilkan untuk owner**.

### Area `(admin)`
| Route | Fungsi |
|---|---|
| `/admin` | Dashboard/laporan analitik (statistik booking, revenue, paket terlaris, dll.) |
| `/admin/bookings` | Manajemen pesanan (list + cari + filter status) |
| `/admin/orders/[id]` | Detail & pengelolaan pesanan: ubah status, terbitkan/batalkan invoice, kelola drive, kelola meeting |
| `/admin/packages` | Manajemen paket (CRUD + aktif/nonaktif + upload gambar) |
| `/admin/gallery` | Manajemen galeri (CRUD + aktif/nonaktif + upload media) |
| `/admin/users` | Manajemen klien (cari/filter, lihat jumlah booking, **blokir/pulihkan akun**) |
| `/admin/discussion` | Diskusi klien — admin melihat & membalas **semua** percakapan masuk |
| `/admin/email` | Email blast promosi |
| `/admin/settings` | Pengaturan profil admin + tema + logout |

> **Owner** hanya melihat menu: Laporan (`/admin`), Pesanan, Klien, Email, Pengaturan (lihat `OWNER_NAV` di `components/layout/nav-items.ts`). Owner **tidak** punya menu Packages, Gallery, Discussion; akses ke order-detail/packages/gallery/discussion ditolak proxy.

### Publik / lainnya
| Route | Fungsi |
|---|---|
| `/` | Splash + pengarah berbasis peran |
| `/unsubscribe/[token]` | Berhenti langganan email — set `profiles.email_opt_in = false` via `profiles.unsubscribe_token` |
| `/api/geocode`, `/api/geocode/reverse` | Proksi geocoding OpenStreetMap Nominatim |

> **Catatan opt-in email:** halaman `/settings` **tidak** menyediakan toggle opt-in. `email_opt_in` default `true`; satu-satunya jalur opt-**out** untuk klien adalah link **unsubscribe** di email.

---

## 5. Alur Bisnis Utama (Sequence)

### 5.1 Registrasi
`Register` → `supabase.auth.signUp` (metadata: `full_name`, `role='client'`) → trigger `handle_new_user()` membuat `profiles` (fallback insert manual + update `phone_number` di sisi klien) → bila ada session langsung ke `/home`, bila perlu verifikasi email → `/login`.

### 5.2 Pemesanan (Booking) — oleh Klien
1. Klien membuka `/booking` (umumnya dari `/packages`), isi form: paket, **tanggal acara** (`event_date`), jam mulai/selesai (`event_time`/`end_time`), lokasi teks + koordinat (`latitude`/`longitude` via Leaflet `LocationPicker`), nomor telepon (`phone_number`, `is_whatsapp`), akun Instagram (`instagram_accounts`).
2. Sistem `insert` ke `bookings` dengan `status='pending'`, `total_amount` mengacu harga paket.

### 5.3 Pengelolaan Status Pesanan — oleh Admin (`/admin/orders/[id]`)
Aksi status (`updateStatus`):
- **Konfirmasi** → `status='confirmed'`.
- **Tandai Selesai** → `status='completed'` + set `closed_at`. **Guard:** ditolak bila masih ada invoice yang belum `paid`.
- **Batalkan** → `status='cancelled'`.

### 5.4 Penerbitan Invoice — oleh Admin
Admin menerbitkan `invoices` dari order-detail. `invoice_number` di-generate otomatis (`INV-<timestamp>`). Tipe (`invoice_type`):
- `dp` — uang muka (dengan `dp_percentage`).
- `pelunasan` — pelunasan sisa.
- `lembur` — biaya tambahan jam lebih (wajib `overtime_hours`, `overtime_rate`, `notes` — divalidasi CHECK constraint).

Admin juga dapat **membatalkan** invoice → `status='cancelled'`.

### 5.5 Pembayaran (Midtrans) — oleh Klien
1. Klien membuka `/orders/payment`, sistem memuat invoice terkait.
2. Frontend memanggil Edge Function **`midtrans-token`** (via `invokeEdgeFunction`, membawa JWT user) → membuat transaksi Snap + menyimpan baris `payments` → mengembalikan `snap_token`.
3. Halaman memuat **Snap.js** (`app.sandbox.midtrans.com` atau `app.midtrans.com` sesuai `NEXT_PUBLIC_MIDTRANS_ENV`) lalu memanggil `window.snap.pay(token, …)`.
4. Klien menyelesaikan pembayaran di Snap UI (callback `onSuccess`/`onPending`/`onError`).
5. Midtrans mengirim **callback** ke Edge Function **`midtrans-webhook`** (deploy `--no-verify-jwt`). Webhook:
   - Update `payments.status` (`settlement`/`capture`/dll.).
   - Jika sukses: update `bookings.status` → `dp_paid` (bila `payment_type='dp'`) atau `fully_paid`; update `invoices.status='paid'` + tautkan `payment_id`.
6. **`midtrans-check-status`** — Edge Function untuk sinkronisasi status manual. Di `/orders/[id]` klien, ini dipanggil otomatis (polling) untuk mendamaikan status bila webhook terlambat; juga ada aksi konfirmasi manual ("Pembayaran terkonfirmasi!").

### 5.6 Pengiriman Hasil (Drive) — oleh Admin
Admin menambah/ubah/hapus `booking_drives` (`drive_name`, `photo_count`, `video_count`, `file_size`, `drive_url` Google Drive). Klien mengakses dari detail pesanan. Tersedia saat status `dp_paid`/`fully_paid`/`completed`.

### 5.7 Penjadwalan Pertemuan (Meeting)
- **Klien** (`/orders/[id]`): `handleRequestMeeting` → `insert` `meetings` (`created_by='client'`, `status='requested'`); dapat membatalkan request miliknya (`handleCancelMeeting`).
- **Admin** (`/admin/orders/[id]`): `handleCreateMeeting` (`created_by='admin'`); konfirmasi (`status='confirmed'`); tandai selesai (`done`) atau batalkan (`cancelled`).
- Tipe `online`/`offline`. Tersedia saat status `dp_paid`/`fully_paid`/`completed`.

### 5.8 Diskusi / Chat (Realtime)
- Setiap klien punya satu `conversations` (`getOrCreateConversation`, unik per klien; ada retry anti-race).
- `messages` mendukung teks dan/atau lampiran (`attachment_url`, tipe `image`/`file` → bucket `discussion-attachments`), serta **berbagi kartu** referensi: `booking_id`, `invoice_id`, `package_id` (komponen `tag-picker`).
- Admin membalas dari `/admin/discussion` (atau FAB) — melihat daftar semua percakapan (`conversation-list`) lalu `chat-view`.
- **Realtime**: pesan live via Supabase Realtime; **presence** `online-users` (channel di AuthContext) menampilkan indikator online per peran.
- Trigger **`touch_conversation_after_message`** memperbarui `conversations.last_message_at` & `updated_at` tiap pesan baru.

### 5.9 Email Blast — oleh Admin (Server Action `sendEmailBlast`)
- Admin menulis kampanye di `/admin/email` (subjek ≥ 3 char, isi ≥ 10 char, opsi gambar URL https).
- Server Action memverifikasi pemanggil = admin, lalu (service role, bypass RLS) mengambil penerima `email_opt_in = true` dan `email` tidak null.
- Kirim via **Resend** secara **batch (maks 100/req)** dengan jeda ~600ms (anti rate-limit), validasi permissive (alamat bermasalah tidak menggagalkan batch).
- Tiap email menyertakan link **unsubscribe** (`/unsubscribe/<unsubscribe_token>`).
- Rekap disimpan di `email_campaigns` (`recipient_count`, `sent_count`, `failed_count`, `created_by`).

### 5.10 Galeri & Paket — oleh Admin
- **Galeri** (`/admin/gallery`): upload media ke bucket `gallery_media` → `insert` `gallery` (`media_type` `image`/`video`, `caption`, `category`); edit; toggle `is_active`; hapus (termasuk hapus file di storage).
- **Paket** (`/admin/packages`): CRUD `packages` (nama, harga, `original_price`, `badge`, `features`, gambar via bucket `gallery_media`); toggle `is_active`; hapus.

### 5.11 Manajemen Klien — oleh Admin (`/admin/users`)
- List akun non-admin/non-owner + jumlah booking per klien; cari (nama/email/HP) & filter status (aktif/banned).
- **Blokir** (`role → 'banned'`) / **Pulihkan** (`role → 'client'`). Owner = read-only.

---

## 6. Struktur Database

PostgreSQL, schema `public`, **11 tabel**. Semua PK bertipe `uuid` (default `gen_random_uuid()`), kecuali `profiles.id` yang merujuk `auth.users.id`. **RLS aktif di semua tabel.**

> Sumber rekonstruksi: `types/index.ts`, `types/discussion.ts`, pemakaian kolom di `app/`, dan migrations yang ada. Tipe data presisi (numeric vs int) mengikuti konvensi schema Supabase; verifikasi langsung di dashboard bila butuh exact type.

### 6.1 `profiles` — Profil pengguna (ekstensi `auth.users`)
| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | uuid PK | FK → `auth.users.id` (ON DELETE CASCADE) |
| `email` | text NOT NULL | unik |
| `full_name` | text | |
| `phone_number` | text | |
| `role` | text default `client` | CHECK: `client`/`admin`/`owner`/`banned` |
| `created_at` | timestamptz | |
| `email_opt_in` | boolean NOT NULL default true | Persetujuan email promosi |
| `unsubscribe_token` | uuid NOT NULL default gen_random_uuid() | UNIQUE; identifier publik unsubscribe |

### 6.2 `packages` — Paket jasa
| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | uuid PK | |
| `name` | text NOT NULL | |
| `description` | text | |
| `price` | numeric NOT NULL | Harga jual |
| `original_price` | numeric | Harga coret (promo) |
| `badge` | text | Label (mis. "Terlaris") |
| `image_url` | text | Disimpan di bucket `gallery_media` |
| `features` | jsonb default `[]` | Array string fitur |
| `is_active` | boolean default true | |
| `created_at` | timestamptz | |

### 6.3 `bookings` — Pesanan
| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | uuid PK | |
| `client_id` | uuid NOT NULL | FK → `profiles` (CASCADE) |
| `package_id` | uuid | FK → `packages` (RESTRICT) |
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
| `closed_at` | timestamptz | Diisi saat status → `completed` |
| `created_at` | timestamptz | |

### 6.4 `invoices` — Tagihan
| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | uuid PK | |
| `booking_id` | uuid NOT NULL | FK → `bookings` (CASCADE) |
| `payment_id` | uuid | FK → `payments` (SET NULL); diisi saat lunas |
| `invoice_number` | text | mis. `INV-<timestamp>` |
| `invoice_type` | text NOT NULL default `pelunasan` | CHECK: `dp`/`pelunasan`/`lembur` |
| `amount` | numeric NOT NULL | |
| `status` | text NOT NULL default `unpaid` | CHECK: `unpaid`/`paid`/`cancelled` |
| `is_sent` | boolean default false | Penanda invoice terkirim |
| `dp_percentage` | integer | Untuk tipe `dp` |
| `overtime_hours` | integer | Untuk tipe `lembur` (wajib) |
| `overtime_rate` | numeric | Untuk tipe `lembur` (wajib) |
| `notes` | text | Wajib untuk tipe `lembur` |
| `created_at` | timestamptz | |

> CHECK khusus: jika `invoice_type='lembur'` → `overtime_hours>0`, `overtime_rate>0`, dan `notes` tidak kosong.

### 6.5 `payments` — Transaksi pembayaran (Midtrans)
| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | uuid PK | |
| `booking_id` | uuid NOT NULL | FK → `bookings` (CASCADE) |
| `invoice_id` | uuid | FK → `invoices` (SET NULL) |
| `amount` | numeric | |
| `payment_type` | text | `dp` / `final` / `full` |
| `midtrans_order_id` | text | ID order Midtrans (UNIQUE) |
| `snap_token` | text | Token Snap |
| `status` | text NOT NULL default `pending` | Status Midtrans (`settlement`, `capture`, dll.) |
| `created_at` | timestamptz | |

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
| `client_id` | uuid NOT NULL UNIQUE | FK → `profiles` (CASCADE) |
| `last_message_at` | timestamptz NOT NULL default now() | Diperbarui trigger |
| `created_at` / `updated_at` | timestamptz NOT NULL default now() | |

### 6.9 `messages` — Pesan chat
| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | uuid PK | |
| `conversation_id` | uuid NOT NULL | FK → `conversations` (CASCADE) |
| `sender_id` | uuid NOT NULL | FK → `profiles` (CASCADE) |
| `content` | text | Isi pesan (nullable) |
| `attachment_url` | text | Lampiran (bucket `discussion-attachments`) |
| `attachment_type` | text | CHECK: `image`/`file` |
| `attachment_name` | text | |
| `booking_id` | uuid | FK → `bookings` (SET NULL) — kartu referensi |
| `invoice_id` | uuid | FK → `invoices` (SET NULL) — kartu referensi |
| `package_id` | uuid | FK → `packages` (SET NULL) — kartu referensi |
| `is_read` | boolean default false | |
| `created_at` | timestamptz | |

> CHECK (`messages_has_payload`): pesan harus punya minimal salah satu dari — `content` non-kosong, `attachment_url`, `booking_id`, `invoice_id`, atau `package_id`.

### 6.10 `gallery` — Portofolio
| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | uuid PK | |
| `media_url` | text NOT NULL | Bucket `gallery_media` |
| `media_type` | text default `image` | CHECK: `image`/`video` |
| `caption` | text | |
| `category` | text | Kategori/segmentasi galeri |
| `is_active` | boolean default true | Tampil/sembunyi di galeri publik |
| `created_at` | timestamptz | |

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
profiles 1───1 conversations (client_id)        ; client_id UNIQUE
profiles 1───* messages (sender_id)
profiles 1───* email_campaigns (created_by)
packages 1───* bookings (package_id)
bookings 1───* invoices
bookings 1───* payments
bookings 1───* booking_drives
bookings 1───* meetings
invoices 1───* payments (invoice_id)   ; invoices 1───0..1 payments (payment_id saat lunas)
conversations 1───* messages
messages *───0..1 bookings / invoices / packages  (kartu referensi)
```

---

## 7. Lifecycle Status

### Status Booking (`bookings.status`)
```
pending → confirmed → awaiting_payment → dp_paid → fully_paid → completed
   │                                                              
   └──────────────────────── cancelled ◄──────────────────────────
```
- `pending`: baru dibuat klien.
- `confirmed`: dikonfirmasi admin.
- `awaiting_payment`: menunggu pembayaran.
- `dp_paid`: DP lunas (membuka fitur drive & meeting) — diset webhook.
- `fully_paid`: lunas penuh — diset webhook.
- `completed`: pesanan selesai/ditutup (set `closed_at`).
- `cancelled`: dibatalkan.

> Aturan UI admin: pesanan hanya bisa *close* (→ `completed`) saat tidak ada invoice belum `paid`; fitur **drive** & **meeting** aktif pada `dp_paid`/`fully_paid`/`completed`.

### Status Invoice (`invoices.status`)
`unpaid` → `paid` (oleh webhook Midtrans) / `cancelled` (oleh admin).

### Status Payment (`payments.status`)
`pending` → status Midtrans: `settlement` / `capture` (sukses) atau `deny` / `cancel` / `expire` / `failure` (gagal).

### Status Meeting (`meetings.status`)
`requested` → `confirmed` → `done`; `requested`/`confirmed` → `cancelled`.

---

## 8. Keamanan (RLS & Edge Functions)

- **RLS aktif di seluruh tabel `public`** — klien hanya membaca/menulis datanya sendiri (mis. `bookings.client_id = auth.uid()`); admin/owner punya akses lebih luas via pengecekan `profiles.role` / fungsi `is_admin()` (SECURITY DEFINER, menghindari rekursi RLS). Sinkronisasi `user_metadata.role` di AuthContext mendukung policy yang membaca JWT metadata.
- **Storage policies**: `gallery_media` (upload/hapus admin; baca publik), `discussion-attachments` (upload user login; baca yang berhak).
- **Edge Functions (Deno)** memakai `SUPABASE_SERVICE_ROLE_KEY` (bypass RLS):
  - `midtrans-token` — buat transaksi Snap + simpan `payments`.
  - `midtrans-webhook` — terima callback Midtrans, update status (`--no-verify-jwt`).
  - `midtrans-check-status` — sinkronisasi status manual.
  - Secret kustom: `MIDTRANS_SERVER_KEY`.
- **Service role Next.js** (`lib/supabase/admin.ts`, `server-only`) hanya dipakai server (email blast, unsubscribe) — tidak pernah diekspos ke browser.

---

## 9. Variabel Lingkungan (Konfigurasi)

| Variabel | Pemakaian |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | URL project Supabase (publik) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Anon key (publik) |
| `SUPABASE_SERVICE_ROLE_KEY` | Service role (server-only) |
| `NEXT_PUBLIC_MIDTRANS_CLIENT_KEY` | Client key Midtrans (publik) |
| `NEXT_PUBLIC_MIDTRANS_ENV` | `sandbox` / `production` (menentukan URL Snap.js) |
| `RESEND_API_KEY` | Kunci API Resend (server) |
| `EMAIL_FROM` | Alamat pengirim email |
| `MIDTRANS_SERVER_KEY` | *(secret Edge Function, bukan env Next.js)* |

---

## 10. Dashboard / Laporan (`/admin`)

Dashboard membaca `bookings`, `invoices`, dan `profiles` lalu menghitung (dengan filter rentang waktu / `rangeDays`, atau "semua"):
- **Total booking** + breakdown status: `pending`, `confirmed`, `completed`, `cancelled`.
- **Total klien** (`profiles.role='client'`).
- **Revenue terbayar** (Σ `invoices.amount` yang `paid`).
- **Outstanding** (Σ invoice `unpaid`) & **overdue** (invoice `unpaid` berumur > 30 hari).
- **Rata-rata nilai order** (revenue / total booking).
- **Performa paket** (agregasi booking per paket → paket terlaris).
- **Booking terbaru** (6 terakhir).

Owner mengakses dashboard yang sama (read-only) dengan label menu "Laporan".

---

## 11. Ringkasan Use Case per Aktor (untuk Use Case Diagram)

### Klien (`client`)
- Registrasi akun · Login · Logout
- Edit profil (nama, telepon) · Ganti tema
- Lihat paket · Lihat galeri · Lihat kalender · Lihat beranda
- Buat booking (pilih paket, jadwal, lokasi peta, kontak, IG)
- Lihat daftar & detail pesanan
- Bayar invoice (Midtrans Snap) · Sinkron/konfirmasi status pembayaran
- Lihat daftar & detail invoice
- Lihat hasil (drive)
- Request meeting · Batalkan request meeting miliknya
- Diskusi/chat dengan admin (teks, lampiran, kartu referensi)
- Unsubscribe email (via link)

### Admin (`admin`)
- Login · Logout · Edit profil admin · Ganti tema
- Lihat dashboard/laporan
- Kelola pesanan: ubah status (confirm/complete/cancel)
- Terbitkan invoice (dp/pelunasan/lembur) · Batalkan invoice
- Kelola drive hasil (tambah/ubah/hapus)
- Kelola meeting (buat/konfirmasi/selesai/batalkan)
- CRUD paket (+ aktif/nonaktif, upload gambar)
- CRUD galeri (+ aktif/nonaktif, upload media)
- Kelola klien: cari/filter, blokir/pulihkan akun
- Diskusi: balas semua percakapan klien
- Kirim email blast (+ lihat rekap campaign)

### Owner (`owner`)
- Login · Logout · Edit profil · Ganti tema
- Lihat laporan/dashboard (read-only)
- Lihat pesanan (`/admin/bookings`) — read-only
- Lihat klien (`/admin/users`) — **read-only** (tidak bisa blokir)
- Lihat halaman email (`/admin/email`)
- *(Tidak punya: order-detail, packages, gallery, discussion)*

### Sistem (aktor non-manusia)
- Trigger `handle_new_user()` — buat profil saat signup
- Trigger `touch_conversation_after_message` — update `last_message_at`
- Edge Function `midtrans-token` — buat Snap token + simpan payment
- Edge Function `midtrans-webhook` — rekonsiliasi status pembayaran/booking/invoice
- Edge Function `midtrans-check-status` — sinkronisasi status manual
- Supabase Realtime — chat live + presence online users
- Resend — pengiriman email batch

---

## 12. Catatan untuk Penulisan Skripsi

- **Metode pengembangan**: aplikasi monolitik fullstack berbasis Next.js App Router dengan BaaS (Supabase) + serverless function (Edge Functions) untuk integrasi pembayaran — cocok dibahas dengan pendekatan *client-server* + *serverless*.
- **Diagram relevan**: Use Case (§11), Activity/Sequence (alur §5, terutama pembayaran §5.5 & booking §5.2), ERD (§6.12), State Diagram (lifecycle §7).
- **Keunggulan teknis**: RLS sebagai keamanan data multi-tenant; webhook asinkron untuk rekonsiliasi pembayaran + endpoint check-status sebagai fallback; real-time chat dengan presence & berbagi kartu entitas; integrasi peta untuk lokasi acara; email blast batch dengan unsubscribe.
- **Istilah peran**: gunakan `client`/`admin`/`owner`/`banned` sesuai konstanta sistem.
- **Batas implementasi yang jujur disebut**: peran `banned` ditegakkan lewat RLS, bukan guard route di `proxy.ts`; opt-in email tidak punya UI toggle (hanya opt-out via unsubscribe); skema §6 direkonstruksi dari tipe TS karena migration dasar tidak tersimpan di repo.

> *Dokumen ini dihasilkan dari analisis langsung atas kode sumber dan tipe data. Jika ada perubahan skema di kemudian hari, perbarui §6–§7 & §11 agar tetap akurat.*
