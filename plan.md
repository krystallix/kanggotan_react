# Master Plan: UI/UX Redesign, Smoothness, Performance, Security & Quality Audit

**Project:** `kgt-react` — RISMA Kanggotan Lor (Masjid At-Ta'awun)  
**Stack:** Next.js 16.1.1 (App Router) · React 19.2.3 · Tailwind CSS v4 · Framer Motion 12 · shadcn/ui · Supabase SSR  
**Scope:** Audit menyeluruh codebase saat ini + rencana eksekusi terstruktur untuk UI/UX Redesign, Smoothness/Motion, Performance, Security, SEO, Accessibility, dan Code Quality.

---

## Ringkasan Eksekutif

Berdasarkan audit langsung terhadap codebase, ditemukan **4 area prioritas utama**:

| Area | Temuan Kritis | Dampak |
|---|---|---|
| **Security** | Server Action `exportHaulData` tanpa autentikasi, Host Header Injection di `getSiteUrl()`, Stored XSS potensial di `sponsor.links`, upload file tanpa validasi MIME/size, nol HTTP security headers, RLS `kegiatan` expose draft, CVE pada `xlsx@0.18.5` | **Kritis** — kebocoran data warga (nama & alamat), XSS, abuse storage |
| **Performance** | `cookies()` di `RootLayout` & `headers()` di `getSiteUrl()` mematikan Full Route Cache/ISR di semua halaman publik; `updateSession()` hit Supabase Auth di setiap request anonim; `haul-massal` query ganda & pakai client SDK di Server Component; `sitemap.ts` N+1 query; `images.unoptimized: true`; `AuthProvider` bikin client baru tiap render | **Tinggi** — TTFB lambat, beban DB berlebih, LCP/CLS kurang optimal |
| **UI/UX & Smoothness** | Warna primary hardcoded `oklch(0.457 0.24 277.023)` & `#111`/`bg-white` di banyak file (merusak token/dark mode); `tentang-kami` tab default rusak (`cerita` tidak ada) + 2 tombol mati; `dashboard` link mati (`/dashboard/data`); `nav-menu` flash `bg-gray-800 Loading...` & tanpa active state; `Toaster` absen di halaman publik; animasi belum menghormati `prefers-reduced-motion` | **Tinggi** — UX terasa patah, tidak konsisten, kurang smooth |
| **Code Quality, SEO & a11y** | 58 masalah ESLint (34 error, 24 warning); `<html lang="en">` padahal konten Bahasa Indonesia; OG sponsor crash 500 saat data tidak ditemukan; tidak ada `error.tsx`/`global-error.tsx`; `reactStrictMode: false`; 2 lockfile (`package-lock.json` + `pnpm-lock.yaml`); dependency `react-d3-tree` tidak terpakai | **Menengah–Tinggi** — maintainability, SEO, stabilitas runtime |

---

## 1. Security Audit & Remediation

### 1.1 Kritis (P0 — Wajib Diperbaiki Pertama)

1. **Validasi Input pada Public Data Export (`lib/supabase/actions.ts`)**
   - **Catatan:** Data arwah/haul massal memang bersifat publik untuk masyarakat.
   - **Perbaikan:** Pertahankan akses publik pada `exportHaulData(year, search)`, namun tambahkan validasi batas input (`year` integer valid `2018..tahun+1`, `search` di-trim & dibatasi panjangnya ≤ 100 karakter) agar tidak bisa disalahgunakan dengan parameter invalid.

2. **Host Header Injection (`lib/site.ts`)**
   - **Temuan:** `getSiteUrl()` membaca `x-forwarded-host` / `host` mentah dari request header lalu menyuntikkannya ke `<link rel="canonical">`, `og:url`, dan JSON-LD. Penyerang dapat meracuni canonical/cache dengan host palsu.
   - **Perbaikan:** Gunakan `process.env.NEXT_PUBLIC_SITE_URL || SITE_URL_FALLBACK` sebagai sumber tunggal yang tepercaya (allowlist domain resmi), dan hapus ketergantungan pada `headers()`. Ini sekaligus memperbaiki caching Next.js.

3. **Potensi Stored XSS pada Link Sponsor (`app/sponsor/[kategori_year]/[id_sponsor]/page.tsx`)**
   - **Temuan:** `sponsor.links` dirender langsung ke `<a href={link.url}>` tanpa sanitasi protokol. Jika URL berisi `javascript:...` atau `data:...`, klik user akan mengeksekusi script.
   - **Perbaikan:** Buat helper `sanitizeUrl(url: string)` yang hanya mengizinkan protokol `https:`, `http:`, `mailto:`, dan `tel:` (tolak selain itu), lalu terapkan di form input (Zod validation) dan saat render.

4. **Upload File Tanpa Validasi (`lib/supabase/queries-client.ts` — `uploadSponsorFile`)**
   - **Temuan:** Tidak ada validasi MIME type, ekstensi, atau ukuran file sebelum upload ke bucket publik `sponsors`. File `.svg`/`.html` berbahaya atau file puluhan MB bisa di-upload. Nama file juga memakai `Math.random()`.
   - **Perbaikan:**
     - Whitelist MIME: `image/jpeg`, `image/png`, `image/webp`, `image/avif` (tolak `image/svg+xml` kecuali disanitasi).
     - Batasi ukuran maksimal (mis. `<= 2MB` untuk logo, `<= 5MB` untuk foto) + kompresi client-side ke WebP sebelum upload.
     - Ganti generator nama file ke `crypto.randomUUID()`.
     - Terapkan batasan ukuran & allowed MIME types juga di konfigurasi bucket Supabase Storage.

### 1.2 Tinggi (P1)

5. **HTTP Security Headers Absen (`next.config.ts`)**
   - **Temuan:** `headers()` hanya mengatur `Cache-Control` aset statis. Tidak ada proteksi clickjacking, MIME sniffing, atau CSP.
   - **Perbaikan:** Tambahkan header global untuk `/(.*)`:
     - `X-Content-Type-Options: nosniff`
     - `X-Frame-Options: DENY`
     - `Referrer-Policy: strict-origin-when-cross-origin`
     - `Permissions-Policy: camera=(), microphone=(), geolocation=()`
     - `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`
     - `Content-Security-Policy` (ketat untuk `script-src`, `img-src` mengizinkan Supabase Storage & domain lokal, `connect-src` ke Supabase URL).

6. **RLS Policies Terlalu Longgar (`sql-rls-policies.md`)**
   - **Temuan:**
     - Policy `public read kegiatan` memakai `USING (true)` sehingga kegiatan dengan `is_published = false` tetap bisa dibaca via anon key.
     - Semua policy write (`INSERT`/`UPDATE`/`DELETE`) hanya mengecek `TO authenticated WITH CHECK (true)` tanpa pengecekan role (`admin`). Jika registrasi publik aktif di Supabase, user biasa bisa memodifikasi/menghapus seluruh database.
   - **Perbaikan:**
     - Ubah `public read kegiatan` menjadi `USING (is_published = true OR auth.role() = 'authenticated')`.
     - Pastikan *Signups* dimatikan di Supabase Auth Dashboard **dan/atau** tambahkan pengecekan role/app_metadata (`(auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'`) pada semua policy write.
     - Audit juga RLS untuk tabel `senders`, `arwahs`, dan `sponsor` (pastikan tidak ada akses write anonim).

7. **Vulnerability pada Dependency `xlsx@0.18.5` (`package.json`)**
   - **Temuan:** `xlsx@0.18.5` memiliki CVE high-severity (Prototype Pollution & ReDoS) dan paket npm resminya sudah tidak di-maintain.
   - **Perbaikan:** Migrasi fitur ekspor Excel di `app/haul-massal/haul-filter.tsx` ke `exceljs` atau ekspor CSV/XLSX dari library yang aktif dipelihara (`write-excel-file` — ringan & aman untuk browser).

### 1.3 Menengah (P2)

8. **Validasi `redirectTo` & UX Login (`proxy.ts`, `components/login-form.tsx`)**
   - **Temuan:** `proxy.ts` mengirim `?redirectTo=...`, tetapi `LoginForm` mengabaikannya dan selalu `router.push('/dashboard')`. Selain itu, pesan error mentah dari Supabase langsung ditampilkan.
   - **Perbaikan:** Baca `redirectTo` dari search params dengan validasi anti-Open-Redirect (`/^\/(?!\/)/.test(redirectTo)`), tambahkan `router.refresh()` setelah login, dan petakan error auth ke pesan Bahasa Indonesia yang aman (tanpa membocorkan apakah email terdaftar atau tidak).

9. **Crash 500 pada OG Route Sponsor (`app/og/[kategori_year]/[id_sponsor]/route.tsx`)**
   - **Temuan:** Baris 19–22 merender `<OgShell />` saat `!sponsor` sebelum `const sp = sponsor` dideklarasikan → `ReferenceError` (TDZ) yang memicu HTTP 500.
   - **Perbaikan:** Return fallback OG image terpisah (atau redirect ke `/og`) dengan status 404/200 sebelum mengakses `sp`.

---

## 2. Performance Audit & Optimization

### 2.1 Rendering & Caching Architecture (Dampak Terbesar)

1. **Hilangkan Dynamic Rendering Paksa di `app/layout.tsx` & `lib/site.ts`**
   - **Temuan:** `RootLayout` memanggil `await cookies()` dan `supabase.auth.getUser()`, sementara hampir semua halaman publik memanggil `getSiteUrl()` yang memanggil `headers()`. Akibatnya **seluruh halaman publik gagal di-cache (SSR dinamis di setiap request)**.
   - **Perbaikan:**
     - Pindahkan pengecekan sesi user dari `RootLayout` ke client-side di `AuthProvider` (atau khusus di `app/dashboard/layout.tsx` secara server-side).
     - Hapus `headers()` dari `lib/site.ts` (gunakan `NEXT_PUBLIC_SITE_URL`).
     - Terapkan ISR (`export const revalidate = 300` atau `revalidateTag` on mutation) pada `/`, `/kegiatan`, `/kegiatan/lomba/[id]`, `/sponsors/[kategori_year]`, dan `/sponsor/[kategori_year]/[id_sponsor]`.

2. **Hindari Network Roundtrip Auth di Setiap Request Publik (`proxy.ts` & `lib/supabase/middleware.ts`)**
   - **Temuan:** `updateSession(request)` selalu mengeksekusi `await supabase.auth.getUser()` pada setiap request — termasuk pengunjung anonim yang membuka `/`, `/kegiatan`, `/sponsor/...` tanpa cookie auth sama sekali.
   - **Perbaikan:** Di `proxy.ts`, cek dulu apakah route termasuk `/dashboard`, `/login`, `/signup` **atau** apakah request memiliki cookie auth Supabase (`sb-*-auth-token`). Jika route publik dan tidak ada cookie auth, langsung `return NextResponse.next()` tanpa memanggil Supabase Auth!

3. **Perbaiki Query Ganda & Client SDK di Server Component (`app/haul-massal/page.tsx`)**
   - **Temuan:**
     - `getSendersWithArwahs()` dipanggil **2 kali** (sekali di `HaulMassalPage`, sekali lagi di `<HaulData>`), memblokir streaming `<Suspense>`.
     - Mengimpor `getSendersCount` dan `getArwahsCount` dari `queries-client.ts` (browser client!) di dalam Server Component.
     - 3 query dijalankan berurutan (`await` satu per satu), bukan paralel.
   - **Perbaikan:** Pindahkan `getSendersCount` & `getArwahsCount` ke `queries-server.ts`, jalankan paralel dengan `Promise.all`, dan hilangkan pemanggilan ganda `getSendersWithArwahs` (gunakan data yang sama atau streaming header counts terpisah).

4. **Eliminasi N+1 Query & Deduplikasi Query Server**
   - **`app/sitemap.ts`:** Looping `kategori × year` melakukan query `getSponsorsByYearKategori` satu per satu secara sekuensial. Ganti dengan **1 query tunggal** ke tabel `sponsor` (`select('id, year, kategori_id')`), tambahkan rute `/kegiatan/lomba/[id]`, dan ganti `force-dynamic` ke `revalidate = 3600`.
   - **`app/kegiatan/page.tsx`:** Jalankan `getKategoriAll()` dan `getKegiatanWithLombaByYear(YEAR)` secara paralel via `Promise.all`.
   - **`app/kegiatan/lomba/[id]/page.tsx` & `app/sponsor/[kategori_year]/[id_sponsor]/page.tsx`:** Bungkus query `getLombaById`, `getSponsorById`, dan `getKategoriAll` dengan `React.cache()` agar tidak di-query ulang antara `generateMetadata` dan komponen halaman.

### 2.2 Client Performance, Bundle & Assets

5. **Fix `AuthProvider` Re-instantiation (`context/AuthProvider.tsx`)**
   - **Temuan:** `createBrowserClient(...)` dipanggil langsung di body komponen tanpa `useMemo`/`useState`, sehingga setiap re-render membuat instance baru dan men-subscribe ulang `onAuthStateChange`.
   - **Perbaikan:** Gunakan `useMemo(() => createClient(), [])` (memakai helper `@/lib/supabase/client`).

6. **Aktifkan Next.js Image Optimization (`next.config.ts` & semua tag `<img>`)**
   - **Temuan:** `images: { unoptimized: true }` mematikan konversi WebP/AVIF & responsive sizing. Banyak halaman (`sponsor`, `sponsors`, `lomba` marquee, `photo-carousel`) memakai `<img>` mentah tanpa `width`/`height` (risiko CLS).
   - **Perbaikan:** Tambahkan hostname Supabase Storage ke `images.remotePatterns`, set `unoptimized: false`, gunakan `next/image` dengan `sizes` & `placeholder="blur"` (atau rasio aspek eksplisit), dan tambahkan `loading="lazy"` pada logo marquee/thumbnail.

7. **Lazy-Load `ShareButton` & Hilangkan Offscreen DOM Eager (`app/kegiatan/lomba/[id]/share-button.tsx`)**
   - **Temuan:** `html-to-image` di-import secara statis, dan dua template 1200×900 (`standingsPreview` & `schedulePreview`) selalu dirender di offscreen (`-left-[9999px]`) sejak initial load — memicu eager download semua logo sponsor.
   - **Perbaikan:** Render template capture **hanya saat dialog preview dibuka**, dan lakukan dynamic import `const { toJpeg } = await import("html-to-image")` hanya saat tombol Share diklik.

8. **Bersihkan Font & Dependency Tidak Terpakai (`app/layout.tsx`, `package.json`)**
   - **Temuan:** `Geist`, `Geist_Mono`, dan `Inter` ketiganya di-load dari Google Fonts padahal `Geist` tidak terhubung di `@theme inline` (`--font-sans: var(--font-sans)`). Selain itu `react-d3-tree` terpasang di `package.json` tapi tidak pernah di-import di mana pun.
   - **Perbaikan:** Hapus `react-d3-tree`, pilih maksimal 2 font keluarga yang benar-benar dipakai (mis. `Plus Jakarta Sans` atau `Outfit` untuk display/sans + `Geist Mono` untuk angka/tabular), dan perbaiki mapping `@theme inline` di `globals.css`.

---

## 3. UI/UX Redesign & Smoothness Plan

### 3.1 Arah Desain & Design System (`app/globals.css`)

**Masalah Saat Ini:**
- Warna ungu/indigo AI generik `oklch(0.457 0.24 277.023)` di-hardcode di 10+ file (`app/page.tsx`, `home-layout.tsx`, `footer.tsx`, `blog`, `galeri`, `not-found`, `dashboard`, `share-button`, `og`).
- Background pure white `#FFFFFF` dan gray netral datar tanpa kehangatan atau kedalaman.
- Banyak hardcoded `text-black`, `bg-white`, `bg-[#F5F5F5]` yang merusak konsistensi token & dark mode.

**Target Design System (Editorial Warm Minimalist — Identitas Remaja Masjid Modern):**
- **Palet Warna (Single Semantic Token System — zero hardcoded hex/oklch di komponen):**
  - `--background`: Warm off-white `oklch(0.988 0.004 90)` (tidak steril)
  - `--surface` / `--card`: `oklch(1 0 0)` dengan border warm halus `oklch(0.91 0.006 90)`
  - `--foreground`: Deep charcoal `oklch(0.14 0.008 90)` (bukan pure `#000`)
  - `--muted-foreground`: `oklch(0.48 0.01 90)` (kontras ≥ 4.5:1 WCAG AA)
  - `--primary`: Deep Emerald / Forest Mosque Green `oklch(0.44 0.13 158)` — berkarakter, kontekstual dengan Masjid At-Ta'awun, saturasi terkendali (< 80%)
  - `--accent`: Warm Sand / Gold halus `oklch(0.76 0.11 82)` untuk highlight subtle (medali, badge penting)
  - Shadow tinted ke hue background/primary (bukan `shadow-black/10` generik)
  - Subtle grain/noise overlay tipis (pointer-events-none) pada hero & CTA dark section
- **Tipografi:**
  - Display & UI: `Plus Jakarta Sans` atau `Outfit` (karakter lebih modern & ramah untuk Bahasa Indonesia daripada Inter default)
  - Angka/Skor/Klasemen/Stat: `Geist Mono` + `tabular-nums`
  - Skala tegas: Hero H1 `clamp(2.5rem, 5.5vw, 4.75rem)` dengan `tracking-tighter leading-[0.98]`, max-width lebar (`max-w-4xl`) agar maksimal 2–3 baris (hindari wrap sempit)
  - Body text dibatasi `max-w-[65ch]` dengan `leading-relaxed`
  - Hilangkan uppercase berlebihan pada setiap subheader; gunakan sentence case / tracking terkendali

### 3.2 Smoothness & Motion Architecture (`components/motion/`)

**Prinsip Smooth 60fps:**
- Bungkus root app dengan `<MotionConfig reducedMotion="user">` (Framer Motion) + tambahkan `@media (prefers-reduced-motion: reduce)` di `globals.css` untuk mematikan marquee/scroll smooth bagi user yang sensitif gerak.
- Semua animasi hanya menganimasikan properti GPU-composited (`transform`, `opacity`, `clip-path`). Hindari animasi `width`, `height`, `top`, `left`.
- **Standardisasi Physics & Easing:**
  - Reveal/Scroll: `cubic-bezier(0.22, 1, 0.36, 1)` durasi `0.45–0.65s`, `viewport={{ once: true, amount: 0.15 }}`
  - Interactive press/hover: `active:scale-[0.98]`, transisi `200ms ease-out`
  - Shared-element `layoutId` spring (`stiffness: 420, damping: 32`) untuk:
    - Indikator halaman aktif di Navbar
    - Filter pills (Tahun & Kategori di `/kegiatan`)
    - Tab switcher (`MatchTabs` di `/kegiatan/lomba/[id]`)
- **Smooth Page & Component Transitions:**
  - Ganti `<PhotoCarousel>` hard image swap menjadi crossfade + drag/swipe gesture (`AnimatePresence` + touch swipe di mobile!) agar terasa seperti native gallery.
  - Perbaiki kecepatan `.animate-marquee` di mobile (dari `9s` terlalu ngebut → `22s`, desktop `35s`) + edge fade mask (`mask-image: linear-gradient(to right, transparent, black 8%, black 92%, transparent)`).
  - Ganti `w-screen` di marquee (penyebab horizontal scrollbar) dengan `w-full overflow-hidden` atau container breakout yang aman (`overflow-x-clip` di `<main>`).

### 3.3 Audit & Redesign Per Halaman

1. **Global Navigation & Footer (`components/layout/home-layout.tsx`, `components/nav-menu.tsx`, `components/layout/footer.tsx`)**
   - **Perbaikan Bug:** Hapus fallback `bg-gray-800 text-white Loading...` di `Nav`; tampilkan nav langsung (karena menu publik tidak butuh auth) dan hanya render tombol Login/Dashboard secara halus setelah auth siap.
   - **Upgrade UX:**
     - Floating/sticky glass header dengan transisi padding & border halus saat scroll.
     - Active route indicator (`usePathname()`) dengan `layoutId` pill/dot di desktop & highlight di mobile sheet.
     - Tambahkan `<Toaster position="bottom-right" richColors />` di `RootLayout` (sekali saja untuk publik + dashboard) sehingga toast di `ShareButton` berfungsi!
     - Pindahkan `<NextTopLoader>` dan `<SpeedInsights />` ke `RootLayout` (tidak duplikat di `HomeLayout` & `DashLayout`).
     - Footer lebih bersih, kontras tinggi, pakai token semantic, tambah tautan cepat & info lokasi Masjid At-Ta'awun.

2. **Homepage (`app/page.tsx`)**
   - **Hero:** Hilangkan `inset-x-[-24px]` (overflow risk) & kotak ungu generik; ganti dengan editorial hero full-bleed bertema hangat + aksen emerald/ambient radial halus, headline lebar 2–3 baris, 2 CTA kontras jelas, dan ringkasan statistik dinamis (`CountUp` dari data real kegiatan/lomba/haul jika tersedia).
   - **Kegiatan Utama (Bento/Grid):** Ganti 3 kartu sama rata dengan dekorasi lingkaran ungu/hitam hardcoded menjadi surface-based cards dengan hover depth, ikon konsisten, dan jumlah kegiatan aktif.
   - **Agenda Terdekat (Real Data!):** Tambahkan section agenda kegiatan terbaru/terdekat menggunakan `getKegiatanTerbaru(3)` yang **sudah ada di `queries-server.ts` tapi belum dipakai!**
   - **Blog Section:** Hapus artikel dummy `picsum.photos` hardcoded (atau tampilkan hanya jika memang sudah ada data blog; jangan tampilkan konten palsu yang saat diklik menuju halaman "Coming soon").
   - **CTA Strip:** Gunakan semantic surface dark dengan kontras terjaga dan tombol WhatsApp yang jelas.

3. **Halaman Tentang Kami (`app/tentang-kami/page.tsx`)**
   - **Perbaikan Bug Kritis:**
     - Ubah dari `"use client"` menjadi Server Component + tambahkan `generateMetadata`.
     - Hapus nested `<main>` di dalam `<Layout>`.
     - Perbaiki `<Tabs defaultValue="cerita">` → `defaultValue="struktur"` (sebelumnya tab kosong saat pertama dibuka!).
     - Hubungkan 2 tombol mati: "Hubungi Kami" → link WhatsApp `https://wa.me/6281354007400`, "Lihat Agenda" → `<Link href="/kegiatan">`.
   - **Upgrade UX:** Redesign layout editorial konsisten dengan homepage (visi/misi, struktur pengurus dalam grid rapi, dan program kerja).

4. **Halaman Kegiatan (`app/kegiatan/page.tsx`)**
   - Sticky glass filter bar (Tahun & Kategori) dengan horizontal scroll rapi di mobile.
   - Validasi query param `year` & `kategori` (fallback aman bila `NaN`).
   - Layout editorial dengan tanggal prominent di sisi kiri, daftar lomba/turnamen terstruktur, dan empty state yang informatif (dengan tombol reset filter).

5. **Halaman Detail Lomba & Klasemen (`app/kegiatan/lomba/[id]/page.tsx`, `match-panel.tsx`, `share-button.tsx`)**
   - **Perbaikan Bug `match-panel.tsx`:**
     - Ubah label `"Upcoming"` / `"Recent"` → `"Akan Datang"` / `"Selesai"` (konsisten Bahasa Indonesia).
     - Perbaiki bug `activeFilter` yang hardcoded `"penyisihan"` → otomatis pilih filter pertama yang tersedia di `availableFilters[0]` agar pertandingan semifinal/final tetap tampil!
   - **Upgrade UX:**
     - Tambahkan breadcrumb kembali ke `/kegiatan`.
     - Perjelas hierarki klasemen (highlight Top 4 / medali 1-2-3, form guide W/L lebih terbaca di mobile, legend kolom M/W/L/TW/TL).
     - Animated tab indicator (`layoutId`) di `MatchTabs`.
     - `ShareButton`: sinkronkan warna primary dengan token baru, perbaiki preview scaling di mobile (ganti CSS non-standard `zoom` dengan `transform: scale()`).

6. **Halaman Haul Massal (`app/haul-massal/page.tsx`, `haul-filter.tsx`, `haul-table.tsx`)**
   - Tambahkan `generateMetadata`.
   - Redesign header halaman + KPI stat cards (Total Pengirim & Total Arwah dengan `tabular-nums`, bukan `<span>` polos).
   - Rapikan filter bar, search input dengan clear button + debounce indikator loading, dan empty state yang jelas.

7. **Halaman Sponsor & List Sponsor (`app/sponsors/[kategori_year]/page.tsx`, `app/sponsor/[kategori_year]/[id_sponsor]/page.tsx`, `photo-carousel.tsx`)**
   - Upgrade `PhotoCarousel`: tambah swipe gesture di mobile, transisi crossfade halus, keyboard navigation, fokus trap & aria-modal pada lightbox.
   - Upgrade list sponsor menjadi grid card responsif dengan hover lift & logo container konsisten.

8. **Blog, Galeri, Login & 404 (`app/blog`, `app/galeri`, `app/login`, `app/not-found.tsx`)**
   - Hilangkan hardcoded `oklch(0.457 0.24 277.023)` di semua halaman ini.
   - `LoginForm`: perbaiki label `"email"` → `"Email"`, hapus dead link `Lupa Password? href="#"` (ganti dengan catatan hubungi admin/takmir atau implementasi reset password), tambah toggle show/hide password.

9. **Dashboard Admin (`app/dashboard/*`, `components/layout/dash-layout.tsx`)**
   - **Perbaikan Bug:** Hapus atau perbaiki card mati `href: "/dashboard/data"` di `app/dashboard/page.tsx` (ganti ke `/dashboard/tools/qrcode` atau `/dashboard/kegiatan/kategori` yang benar-benar ada!).
   - Gunakan semantic tokens di `DashLayout` (`bg-background` bukan `bg-white`, `border-border` bukan `border-black/8`).
   - Pastikan seluruh form CRUD dashboard punya feedback loading, validasi Zod jelas, dan optimistic/refresh state yang mulus.

---

## 4. Audit Lain-Lain: SEO, Accessibility (a11y), Code Quality & Resilience

### 4.1 SEO & Metadata
- **Perbaikan `<html lang="en">` → `<html lang="id">`** di `app/layout.tsx`.
- Tambahkan `generateMetadata` di halaman yang belum punya: `/tentang-kami`, `/haul-massal`, `/blog`, `/galeri`.
- Tambahkan `robots: { index: false, follow: false }` pada `/login` dan `/dashboard/*`.
- Perbarui `app/robots.ts` untuk `disallow: ["/dashboard", "/login"]`.
- Perbarui `app/sitemap.ts`: hapus N+1 query, sertakan halaman `/kegiatan/lomba/[id]`, dan aktifkan revalidasi berkala.
- Perbarui warna & tipografi di `app/og/route.tsx` dan `app/og/[kategori_year]/[id_sponsor]/route.tsx` agar selaras dengan design system baru + perbaiki bug crash `!sponsor`.

### 4.2 Accessibility (a11y — WCAG 2.1 AA)
- Tambahkan **Skip to Content** link (`<a href="#main-content" className="sr-only focus:not-sr-only ...">Lewati ke konten utama</a>`) di `HomeLayout`.
- Pastikan semua tombol ikon (menu mobile, close lightbox, carousel arrows, share) memiliki `aria-label` dan `focus-visible:ring-2`.
- Pastikan kontras teks memenuhi rasio ≥ 4.5:1 (audit `text-white/40`, `text-black/40` yang saat ini gagal kontras!).
- Tambahkan `role="dialog" aria-modal="true"` pada lightbox `PhotoCarousel` (atau gunakan Radix Dialog agar focus trap & Escape otomatis aman).
- Hormati `prefers-reduced-motion` secara global.

### 4.3 Code Quality, Resilience & DX
- **Fix 58 ESLint Issues (34 errors, 24 warnings):**
  - 29 error `react-hooks/set-state-in-effect` / render rules (mis. `components/year-select.tsx`, `hooks/use-mobile.ts` — ganti ke `useSyncExternalStore` untuk `useIsMobile`!).
  - 3 error `@typescript-eslint/no-explicit-any`.
  - 2 error `prefer-const`.
  - Hapus file artefak `lint_report.txt` dan duplikat `return result;` di `lib/supabase/queries-client.ts:85`.
- **Error Boundaries & Resilience:**
  - Buat `app/error.tsx` dan `app/global-error.tsx` dengan UI branded & tombol "Coba lagi".
  - Buat `app/dashboard/error.tsx` agar error di admin panel tidak menjatuhkan seluruh app.
- **Konfigurasi & Repo Hygiene:**
  - Aktifkan `reactStrictMode: true` di `next.config.ts`.
  - Konsolidasi package manager: pilih **satu** lockfile (hapus `package-lock.json` atau `pnpm-lock.yaml`, jangan simpan keduanya).
  - Hapus `redesign-plan.md` lama setelah di-merge ke `plan.md` ini agar tidak ada dual-source-of-truth.

---

## 5. Roadmap Implementasi (Bertahap & Aman)

Setiap fase dapat dieksekusi dan diverifikasi secara independen tanpa memecah fitur yang sudah berjalan.

| Fase | Fokus | File Utama | Verifikasi |
|---|---|---|---|
| **Fase 0: Security Hotfixes** | Auth check di `exportHaulData`, `sanitizeUrl` untuk `sponsor.links`, validasi upload file (`MIME`/`size`/`UUID`), fix Host Header Injection di `lib/site.ts`, HTTP security headers di `next.config.ts`, fix OG sponsor 500 crash, update SQL RLS policies, ganti `xlsx@0.18.5` | `lib/supabase/actions.ts`, `lib/site.ts`, `lib/supabase/queries-client.ts`, `next.config.ts`, `app/og/[kategori_year]/[id_sponsor]/route.tsx`, `sql-rls-policies.md`, `app/haul-massal/haul-filter.tsx` | `tsc --noEmit`, uji security headers via `curl -I`, uji URL `javascript:` ditolak, uji upload non-image ditolak |
| **Fase 1: Performance & Architecture** | Pindahkan auth check dari `RootLayout` agar publik bisa ISR, skip `getUser()` di `proxy.ts` untuk anonim di rute publik, fix `AuthProvider` memo, fix query ganda & client SDK di `haul-massal`, paralelkan query `kegiatan`, fix N+1 `sitemap.ts`, `React.cache()`, aktifkan `next/image` optimization, lazy-load `ShareButton`, hapus `react-d3-tree` | `app/layout.tsx`, `proxy.ts`, `context/AuthProvider.tsx`, `app/haul-massal/page.tsx`, `app/kegiatan/page.tsx`, `app/sitemap.ts`, `lib/supabase/queries-server.ts`, `app/kegiatan/lomba/[id]/share-button.tsx`, `package.json` | `npm run build` (cek rute publik jadi static/ISR), cek Network/DB calls, Lighthouse Performance |
| **Fase 2: Design System & Smooth Motion** | Setup palet warm off-white + deep emerald + semantic tokens di `globals.css`, fix font mapping, tambah `<MotionConfig reducedMotion="user">` & `<Toaster>` di `RootLayout`, upgrade `components/motion/`, fix marquee speed + edge mask + `prefers-reduced-motion` | `app/globals.css`, `app/layout.tsx`, `components/motion/index.tsx` | Cek kontras warna, cek reduced-motion toggle di OS/DevTools, zero hardcoded `oklch(0.457 0.24 277.023)` |
| **Fase 3: UI/UX Redesign Semua Halaman** | Redesign `HomeLayout`, `Nav` (hapus dark flash, tambah active `layoutId`), `Footer`, `Homepage` (tambah agenda real, hapus blog dummy), fix & redesign `Tentang Kami`, `Kegiatan` (sticky filter), `Lomba Detail` & `MatchTabs` (fix bug filter babak + Bahasa Indonesia), `Haul Massal`, `Sponsor` & `PhotoCarousel` (swipe + smooth fade), `Login`, `Blog/Galeri/404`, `Dashboard` (fix link mati `/dashboard/data`) | `components/layout/*`, `components/nav-menu.tsx`, `app/page.tsx`, `app/tentang-kami/page.tsx`, `app/kegiatan/**`, `app/haul-massal/**`, `app/sponsor/**`, `app/sponsors/**`, `components/login-form.tsx`, `app/dashboard/**` | Uji manual desktop & mobile (375px, 768px, 1440px), zero dead links, zero horizontal overflow |
| **Fase 4: SEO, a11y, Lint & Final QA** | `<html lang="id">`, metadata lengkap semua halaman, `robots.ts` disallow admin/login, skip-to-content, audit `aria-label` & focus ring, tambah `error.tsx` & `global-error.tsx`, aktifkan `reactStrictMode: true`, selesaikan 58 ESLint issues hingga 0 error, bersihkan lockfile ganda | `app/layout.tsx`, `app/robots.ts`, `app/error.tsx`, `app/global-error.tsx`, `hooks/use-mobile.ts`, `components/year-select.tsx`, dll. | `npx tsc --noEmit`, `npm run lint` (0 errors), `npm run build`, Lighthouse Audit (Performance, Accessibility, Best Practices, SEO ≥ 90) |

---

## 6. Kriteria Selesai (Definition of Done)

- [ ] **Security:** 0 kerentanan kritis/tinggi (`npm audit`, server action terlindungi, security headers aktif, URL & upload tervalidasi, RLS diperketat).
- [ ] **Performance:** Halaman publik menggunakan ISR/caching tanpa roundtrip auth untuk pengunjung anonim; tidak ada query ganda/N+1; gambar teroptimasi (`next/image`); Lighthouse Performance ≥ 90.
- [ ] **UI/UX & Smoothness:** 100% menggunakan semantic design tokens, 0 dead links/broken tabs, animasi 60fps GPU-only dengan dukungan `prefers-reduced-motion`, responsif tanpa horizontal scroll.
- [ ] **Quality & SEO:** `npx tsc --noEmit`, `npm run lint` (0 errors), dan `npm run build` lulus bersih; `<html lang="id">`, metadata & sitemap lengkap, `error.tsx` tersedia.
