# Arte Visual (Next.js) — Catatan Progress & Handoff

> Dokumen ini supaya model/sesi lain bisa melanjutkan dengan tepat. Update saat ada perubahan.
> Terakhir diperbarui: 2026-05-30.

## Konteks Singkat

Rebuild aplikasi **Arte Visual** (sistem jasa fotografi) dari **Expo** ke **Next.js**. Alur & fitur harus identik dengan versi Expo. **Database Supabase TIDAK berubah** (pakai project & schema yang sudah ada).

- Repo Expo (referensi) di-clone ke: `/tmp/arte-ref` (kalau hilang: `git clone --depth 1 https://github.com/AgungSukaAFK/arte-visual.git /tmp/arte-ref`)
- Proyek Next.js baru: `/Users/user/project/artevisual` (CWD utama)
- Planning detail lengkap: `/Users/user/.claude/projects/-Users-user-project-artevisual/PLANNING_NEXTJS_MIGRATION.md`
- Schema DB akurat: file memory `db_schema_accurate.md` (atau baca langsung `/tmp/arte-ref/supabase/migrations/`, `/supabase/snippets/`, `/supabase/seed.sql`)

## Keputusan yang Sudah Disepakati User

- UI: **shadcn/ui** (ditulis MANUAL, lihat catatan di bawah) + Tailwind **v4**
- Map: **Leaflet + Nominatim** (gratis), area fokus **Banten**; fitur: deteksi lokasi user, search ketik, klik/drag pin
- Deploy: **Vercel**
- Stack ter-install: **Next.js 16.2.6**, React 19.2, Tailwind v4, `@supabase/ssr`, next-themes, leaflet/react-leaflet, date-fns, lucide-react, sonner, radix primitives, cva/clsx/tailwind-merge, tw-animate-css.
- Midtrans: **pakai Edge Function Deno yang sudah ada** (tidak diubah). Client cukup panggil `invokeEdgeFunction('midtrans-token', { invoice_id })` → `{ token }`. Webhook (server) yang update status payment/invoice/booking.

## ⚠️ Catatan Lingkungan (PENTING)

1. **Shell zsh user agak korup**: output stdout kadang ber-echo/teracak, dan hasil tool kadang balik out-of-order atau telat 1 giliran. Mitigasi: **selalu redirect output ke file lalu baca dengan Read tool** (mis. `cmd > /tmp/x.log 2>&1; cat /tmp/x.log`). Untuk verifikasi keberadaan file, pakai `test -d ... && echo OK`. JANGAN andalkan stdout mentah.
2. **`head` ter-alias aneh** — hindari `head`/`cat`/`sed` untuk baca; pakai Read tool.
3. **`npx shadcn init` PERNAH meng-clobber file** (button.tsx jadi Base UI, globals.css ke-reset, next.config.ts ke-reset). JANGAN jalankan `shadcn init/add` lagi. Semua komponen UI ditulis MANUAL pakai `@radix-ui/*` + Tailwind v4. Kalau butuh komponen shadcn baru, tulis manual.
4. Verifikasi tiap fase dengan: `npx tsc --noEmit > /tmp/tsc.log 2>&1; echo EXIT=$? >> /tmp/tsc.log; cat /tmp/tsc.log`. Semua fase sejauh ini **tsc bersih (EXIT=0)**.

## Konvensi Kode

- Supabase client di Client Component: `import { createClient } from "@/lib/supabase/client"` lalu panggil di dalam komponen.
- Supabase di Server Component/layout: `import { createClient } from "@/lib/supabase/server"` (async, `await createClient()`).
- Proteksi route: `middleware.ts` cek sesi; **role-guard** ada di `app/(client)/layout.tsx` & `app/(admin)/layout.tsx` (query `profiles.role`, redirect).
- Tipe domain: `@/types` (Profile, Package, Booking, Invoice, Payment, GalleryItem, enum status). Chat: `@/types/discussion`.
- Helper format & label status: `@/lib/format` (formatRupiah, formatTanggal, BOOKING_STATUS_LABEL/CLASS, INVOICE_TYPE/STATUS_LABEL/CLASS).
- Warna brand via CSS variables shadcn di `app/globals.css` (sudah di-set ke palet Arte Visual biru #2F6FED, dark mode siap). Pakai kelas `bg-primary`, `bg-card`, `text-muted-foreground`, dll.
- Query Supabase: pakai nama kolom AKURAT — `bookings.client_id` & `event_date`, `gallery.media_url/media_type/caption`, `payments.midtrans_order_id`, `invoices.invoice_type` (dp/pelunasan/lembur), `invoices.status` (unpaid/paid/cancelled).

## Nama Kolom Penting (dari schema asli)

- **bookings**: id, client_id, package_id, event_date, event_time, end_time, location, latitude, longitude, status('pending'|'confirmed'|'awaiting_payment'|'dp_paid'|'fully_paid'|'completed'|'cancelled'), notes, total_amount, phone_number, is_whatsapp, instagram_accounts(jsonb), closed_at
- **packages**: id, name, description, price, original_price, badge, image_url, features(jsonb array), is_active
- **invoices**: id, booking_id, payment_id(nullable), invoice_number, amount, is_sent, invoice_type('dp'|'pelunasan'|'lembur'), status('unpaid'|'paid'|'cancelled'), dp_percentage, overtime_hours, overtime_rate, notes
- **payments**: id, booking_id, invoice_id, amount, payment_type('dp'|'final'|'full'), midtrans_order_id(unik), snap_token, status
- **gallery**: id, media_url, media_type('image'|'video'), caption, category, is_active
- **conversations**: id, client_id(unik), last_message_at, created_at, updated_at
- **messages**: id, conversation_id, sender_id, content, booking_id, invoice_id, package_id, attachment_url, attachment_type('image'|'file'), attachment_name, is_read, created_at
- **meetings**, **booking_drives**: lihat db_schema_accurate.md (drive: drive_name, drive_url, photo_count, video_count)
- Storage buckets: `gallery_media`, `discussion-attachments` (keduanya public)
- Fungsi RLS admin: `public.is_admin()`. Trigger `handle_new_user()` bikin profiles saat signup (TANPA phone_number → di-update terpisah).

## Midtrans Edge Function (kontrak yang dipakai)

- `midtrans-token`: body `{ invoice_id }` → response `{ token }`. Fungsi sudah: ambil invoice+booking, reuse token pending, generate `midtrans_order_id` = `AV-{invId8}-{type}-{ts}`, insert ke payments. URL Snap = **sandbox** (hardcoded di edge function). Jadi `NEXT_PUBLIC_MIDTRANS_ENV=sandbox`.
- `midtrans-webhook`: dipanggil Midtrans (set URL-nya di dashboard Midtrans). Update payments.status, lalu kalau settlement/capture → booking jadi dp_paid/fully_paid & invoice jadi paid.
- Snap.js dimuat via `next/script` di `app/(client)/orders/payment/payment-content.tsx`.

## ENV yang DIBUTUHKAN (minta user isi `/Users/user/project/artevisual/.env.local`)

```
NEXT_PUBLIC_SUPABASE_URL=...          # dari Supabase project (Settings > API)
NEXT_PUBLIC_SUPABASE_ANON_KEY=...     # anon public key
NEXT_PUBLIC_MIDTRANS_CLIENT_KEY=...   # Midtrans (Settings > Access Keys) — Client Key
NEXT_PUBLIC_MIDTRANS_ENV=sandbox      # sandbox / production
```
Secret server-side (SUDAH ada di Supabase Edge Function, tidak perlu di Next.js): `MIDTRANS_SERVER_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_URL`.
> Untuk verifikasi `next build` lokal, `.env.local` saat ini berisi placeholder (build tetap jalan; runtime butuh nilai asli).

## STATUS PROGRESS

### ✅ SELESAI & tsc bersih
- **Foundation**: `lib/supabase/{client,server}.ts`, `middleware.ts`, `lib/edge-functions.ts`, `lib/utils.ts`, `lib/format.ts`, `lib/discussion.ts`, `types/index.ts`, `types/discussion.ts`, `constants/theme.ts`, `next.config.ts` (image domains supabase+unsplash), `app/globals.css` (brand Tailwind v4), `components.json`, `.env.local`/.env.example`.
- **Auth**: `context/AuthContext.tsx` (useAuth: session/user/role/profile/isLoading/onlineUsers/refreshProfile + presence realtime), `components/theme-provider.tsx`, `app/layout.tsx` (root: ThemeProvider+AuthProvider+Toaster, Geist font), `app/page.tsx` (splash→redirect by role), `app/(auth)/layout.tsx`, `app/(auth)/login/page.tsx`, `app/(auth)/register/page.tsx`.
- **Layout & Nav**: `components/layout/{nav-items.ts,sidebar.tsx,mobile-nav.tsx,theme-toggle.tsx}`, `app/(client)/layout.tsx` & `app/(admin)/layout.tsx` (role-guard + Sidebar + MobileNav + DiscussionFAB), `components/page-header.tsx`.
- **UI components (manual, Radix)**: button, input, label, textarea, card, badge, skeleton, sonner, select, checkbox, sheet, popover, dialog. (lib/utils cn).
- **Client pages (semua)**: home, packages, gallery, settings, booking (+ booking-form dengan map), orders (list), orders/[id], orders/payment (+payment-content Snap), invoices (list), invoices/[id], calendar.
- **Map**: `components/map/location-picker.tsx` (Leaflet, dynamic ssr:false, search/reverse via API, geolocation, fokus Banten), `app/api/geocode/route.ts` + `app/api/geocode/reverse/route.ts` (proxy Nominatim, viewbox Banten).
- **Discussion (Phase 6)**: `lib/discussion.ts`, `components/discussion/{message-bubble,tag-picker,chat-view,conversation-list,discussion-panel,discussion-fab}.tsx`, halaman `app/(client)/discussion/page.tsx` & `app/(admin)/admin/discussion/page.tsx`. Realtime via postgres_changes, attachment upload ke bucket discussion-attachments, tag booking/invoice/package, mark-as-read.

### ✅ SELESAI — Phase 7 (Admin)
- ✅ `app/(admin)/admin/page.tsx` — dashboard (stats: total booking, pending, klien, revenue bulan ini + 6 pesanan terbaru).
- ✅ `app/(admin)/admin/bookings/page.tsx` — daftar semua booking + filter status + search; row → `/admin/orders/[id]`.
- ✅ `app/(admin)/admin/orders/[id]/page.tsx` — **inti operasional**: detail booking + ubah status booking (tombol Konfirmasi/Tolak/Selesai) + **CRUD invoice** (buat invoice dp/pelunasan/lembur via Dialog, lihat daftar invoice, lihat payment). Field invoice: invoice_type, amount, dp_percentage (untuk dp), overtime_hours+overtime_rate+notes (untuk lembur, WAJIB karena ada DB constraint), invoice_number auto (mis. `INV-${Date.now()}`), status 'unpaid'. Bisa juga set meeting & drive.
- ✅ `app/(admin)/admin/packages/page.tsx` — CRUD paket (Dialog form: name, description, price, original_price, badge, image_url upload ke bucket `gallery_media`, features array, is_active). Hapus pakai konfirmasi.
- ✅ `app/(admin)/admin/gallery/page.tsx` — upload media (image/video) ke bucket `gallery_media`, insert ke tabel gallery (media_url, media_type, caption, category), hapus (storage + row).
- ✅ `app/(admin)/admin/users/page.tsx` — daftar profiles role='client' + jumlah booking masing-masing; klik → riwayat booking klien.
- ✅ `app/(admin)/admin/settings/page.tsx` — pengaturan profil admin + logout.

### ✅ SELESAI — Phase 9 — Verifikasi akhir
- ✅ Jalankan `npx next build` dan perbaiki error.
- ✅ Cek halaman dinamis pakai `useSearchParams` sudah dibungkus `<Suspense>` (booking & payment SUDAH).
- ✅ Pastikan semua import named export konsisten.

## 🎉 SELURUH PROSES SELESAI
Aplikasi **Arte Visual** telah berhasil direbuild secara penuh dari Expo ke Next.js 16.2.6 (Turbopack) dengan integrasi Supabase, Midtrans Edge Functions, Leaflet maps, Realtime Chat/Discussion, dan Admin Panel CRUD lengkap. Seluruh kode compile bersih tanpa error tipe (TypeScript).
