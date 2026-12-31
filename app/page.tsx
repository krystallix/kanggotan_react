import Image from "next/image"
import Link from "next/link"
import type { Metadata } from "next"
import Layout from "@/components/layout/home-layout"
import {
  Activity,
  ArrowRight,
  BookOpen,
  Building2,
  CalendarDays,
  Compass,
  HeartHandshake,
  Home,
  Instagram,
  Landmark,
  MapPin,
  Music,
  Phone,
  Sparkles,
  Star,
  Trophy,
  Users,
  Utensils,
  Zap,
  type LucideIcon,
} from "lucide-react"
import {
  getGaleriPublished,
  getKategoriAll,
  getKegiatanTerbaru,
  getOrganisasiProfil,
} from "@/lib/supabase/queries-server"
import {
  extractGoogleDriveFolderId,
  resolveGalleryImageUrl,
} from "@/lib/google-drive"
import { getGoogleDriveFolderImages } from "@/lib/google-drive-server"
import {
  GaleriMarqueeSection,
  type MarqueePhoto,
} from "@/components/galeri/galeri-marquee-section"
import { FadeIn, StaggerChildren, StaggerItem } from "@/components/motion"
import { SITE_NAME, SITE_DESCRIPTION, SITE_URL } from "@/lib/site"
import { sanitizeUrl } from "@/lib/utils"

export const revalidate = 300

const KATEGORI_ICONS: Record<string, LucideIcon> = {
  Activity,
  BookOpen,
  HeartHandshake,
  Home,
  Landmark,
  Music,
  Sparkles,
  Star,
  Trophy,
  Users,
  Utensils,
  Zap,
}

export const metadata: Metadata = {
  title: {
    absolute: `${SITE_NAME} | Remaja Masjid At-Ta'awun Kanggotan Lor`,
  },
  description: SITE_DESCRIPTION,
  alternates: { canonical: `${SITE_URL}/` },
  openGraph: {
    title: `${SITE_NAME} | Remaja Masjid At-Ta'awun Kanggotan Lor`,
    description: SITE_DESCRIPTION,
    url: `${SITE_URL}/`,
    siteName: SITE_NAME,
    locale: "id_ID",
    type: "website",
    images: [{ url: `${SITE_URL}/og`, width: 1200, height: 630 }],
  },
}

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items]
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}

function pickRandomBalanced<T>(groups: T[][], targetCount: number): T[] {
  const nonEmpty = shuffleArray(
    groups
      .filter((g) => g.length > 0)
      .map((g) => shuffleArray(g))
  )
  if (nonEmpty.length === 0) return []

  const limit = Math.max(targetCount, nonEmpty.length)
  const picked: T[] = []
  let round = 0

  while (picked.length < limit) {
    let addedInRound = false
    for (const group of nonEmpty) {
      if (round < group.length) {
        picked.push(group[round])
        addedInRound = true
        if (picked.length >= limit) break
      }
    }
    if (!addedInRound) break
    round += 1
  }

  return shuffleArray(picked)
}

export default async function Page() {
  const [kategoriList, agendaTerbaru, profil, galeriList] = await Promise.all([
    getKategoriAll(),
    getKegiatanTerbaru(4),
    getOrganisasiProfil(),
    getGaleriPublished(),
  ])

  const marqueePhotoGroups = await Promise.all(
    galeriList.map(async (item): Promise<MarqueePhoto[]> => {
      const folderId = extractGoogleDriveFolderId(item.image_url)
      if (folderId) {
        const { files } = await getGoogleDriveFolderImages(folderId)
        return files.map((f) => ({
          id: `drive-${item.id}-${f.id}`,
          title: item.judul,
          src: f.thumbUrl,
        }))
      }
      return [
        {
          id: `photo-${item.id}`,
          title: item.judul,
          src: resolveGalleryImageUrl(item.image_url, 800),
        },
      ]
    })
  )
  const marqueePhotos = pickRandomBalanced(marqueePhotoGroups, 16)

  const waHref = `https://wa.me/${profil.whatsapp_number.replace(/[^\d]/g, "")}`
  const igHref = sanitizeUrl(profil.instagram_url) ?? "https://instagram.com/rismakanggotanlor"

  const PILAR_AKSES = [
    {
      title: "Profil & kepengurusan",
      description: `Visi, misi, naungan ${profil.naungan}, dan susunan pengurus inti.`,
      href: "/tentang-kami",
      icon: Users,
      cta: "Kenali kami",
      external: false,
    },
    {
      title: "Agenda & turnamen",
      description: "Jadwal kegiatan keagamaan, turnamen warga, hasil pertandingan, dan klasemen.",
      href: "/kegiatan",
      icon: Trophy,
      cta: "Lihat agenda",
      external: false,
    },
    {
      title: "Kolaborasi & informasi",
      description: "Hubungi sekretariat untuk sinergi acara, dukungan kegiatan, atau informasi warga.",
      href: waHref,
      icon: HeartHandshake,
      cta: "Hubungi pengurus",
      external: true,
    },
  ]

  const orgJsonLd = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: profil.nama_organisasi,
    alternateName: profil.sub_nama,
    url: `${SITE_URL}/`,
    areaServed: profil.wilayah,
  }

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(orgJsonLd) }}
      />
      <Layout fullBleed>
        {/* 1. Hero */}
        <section className="relative border-b border-border bg-background">
          <div className="bg-grain pointer-events-none absolute inset-0 opacity-60" />
          <div className="container relative mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20 lg:py-24">
            <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-14">
              {/* Left */}
              <FadeIn className="lg:col-span-7">
                <h1 className="text-4xl font-extrabold leading-[1.08] tracking-[-0.03em] text-foreground sm:text-5xl lg:text-[3.5rem]">
                  {profil.hero_judul}
                </h1>

                <p className="mt-6 max-w-[56ch] text-base leading-relaxed text-muted-foreground sm:text-lg">
                  {profil.hero_deskripsi}
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-3.5">
                  <Link
                    href="/kegiatan"
                    className="inline-flex items-center gap-2 rounded-lg bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground shadow-sm shadow-primary/20 transition-all duration-200 hover:bg-primary/90 active:scale-[0.98]"
                  >
                    Agenda &amp; kegiatan
                    <ArrowRight className="size-4" />
                  </Link>
                  <Link
                    href="/tentang-kami"
                    className="inline-flex items-center gap-2 rounded-lg border border-border bg-card px-6 py-3 text-sm font-semibold text-foreground transition-colors duration-200 hover:border-primary/40 hover:text-primary active:scale-[0.98]"
                  >
                    Profil organisasi
                  </Link>
                </div>
              </FadeIn>

              {/* Right: Identity Card */}
              <FadeIn delay={0.1} className="lg:col-span-5">
                <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
                  <div className="flex items-center gap-4 border-b border-border bg-secondary/50 px-6 py-5">
                    <div className="flex size-14 shrink-0 items-center justify-center rounded-xl border border-border bg-card p-1.5 shadow-xs">
                      <Image
                        src="/logo-risma.png"
                        alt={`Lambang ${profil.nama_organisasi}`}
                        width={46}
                        height={46}
                        className="object-contain"
                        priority
                      />
                    </div>
                    <div>
                      <h2 className="text-lg font-bold tracking-tight text-foreground">
                        {profil.nama_organisasi}
                      </h2>
                      <p className="text-sm text-muted-foreground">
                        {profil.sub_nama}
                      </p>
                    </div>
                  </div>

                  <dl className="divide-y divide-border px-6">
                    <div className="flex items-start gap-3.5 py-4">
                      <Building2 className="mt-0.5 size-4 shrink-0 text-primary" />
                      <div>
                        <dt className="text-xs font-medium text-muted-foreground">
                          Naungan
                        </dt>
                        <dd className="mt-0.5 text-sm font-semibold text-foreground">
                          {profil.naungan}
                        </dd>
                      </div>
                    </div>

                    <div className="flex items-start gap-3.5 py-4">
                      <Compass className="mt-0.5 size-4 shrink-0 text-primary" />
                      <div>
                        <dt className="text-xs font-medium text-muted-foreground">
                          Fokus kegiatan
                        </dt>
                        <dd className="mt-0.5 text-sm font-semibold text-foreground">
                          {profil.fokus_kegiatan}
                        </dd>
                      </div>
                    </div>

                    <div className="flex items-start gap-3.5 py-4">
                      <MapPin className="mt-0.5 size-4 shrink-0 text-primary" />
                      <div>
                        <dt className="text-xs font-medium text-muted-foreground">
                          Wilayah
                        </dt>
                        <dd className="mt-0.5 text-sm font-semibold text-foreground">
                          {profil.wilayah}
                        </dd>
                      </div>
                    </div>
                  </dl>

                  <div className="flex items-center justify-between border-t border-border bg-secondary/35 px-6 py-3.5 text-xs">
                    <span className="font-medium text-muted-foreground">
                      {kategoriList.length} bidang program aktif
                    </span>
                    <Link
                      href="/tentang-kami"
                      className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
                    >
                      Struktur pengurus <ArrowRight className="size-3.5" />
                    </Link>
                  </div>
                </div>
              </FadeIn>
            </div>
          </div>
        </section>

        {/* 2. Akses Cepat */}
        <section className="border-b border-border bg-secondary/60">
          <div className="container mx-auto max-w-6xl px-4 sm:px-6">
            <StaggerChildren
              stagger={0.06}
              className="grid divide-y divide-border md:grid-cols-3 md:divide-x md:divide-y-0"
            >
              {PILAR_AKSES.map((item) => {
                const Icon = item.icon
                const content = (
                  <>
                    <div className="flex items-start gap-4">
                      <div className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-primary transition-colors duration-200 group-hover:border-primary group-hover:bg-primary group-hover:text-primary-foreground">
                        <Icon className="size-5" />
                      </div>
                      <div>
                        <h2 className="text-base font-bold tracking-tight text-foreground transition-colors group-hover:text-primary">
                          {item.title}
                        </h2>
                        <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                          {item.description}
                        </p>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1.5 pl-14 text-xs font-semibold text-primary">
                      {item.cta}
                      <ArrowRight className="size-3.5 transition-transform duration-200 group-hover:translate-x-1" />
                    </span>
                  </>
                )

                const className =
                  "group flex h-full flex-col justify-between gap-4 py-8 transition-colors md:py-10"

                return (
                  <StaggerItem
                    key={item.title}
                    className="md:px-10 md:first:pl-0 md:last:pr-0"
                  >
                    {item.external ? (
                      <a
                        href={item.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={className}
                      >
                        {content}
                      </a>
                    ) : (
                      <Link href={item.href} className={className}>
                        {content}
                      </Link>
                    )}
                  </StaggerItem>
                )
              })}
            </StaggerChildren>
          </div>
        </section>

        {/* 3. Bidang Kegiatan */}
        {kategoriList.length > 0 && (
          <section className="container mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20 lg:py-24">
            <FadeIn className="mb-10 flex flex-col justify-between gap-4 border-b border-border pb-6 md:flex-row md:items-end">
              <div>
                <h2 className="text-3xl font-extrabold tracking-[-0.025em] text-foreground sm:text-4xl">
                  Bidang kegiatan RISMA
                </h2>
                <p className="mt-2 text-sm text-muted-foreground sm:text-base">
                  Rangkaian program rutin dan tahunan yang dikelola bersama pemuda dan warga.
                </p>
              </div>
              <Link
                href="/kegiatan"
                className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
              >
                Lihat seluruh kegiatan <ArrowRight className="size-4" />
              </Link>
            </FadeIn>

            <StaggerChildren
              stagger={0.06}
              className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3"
            >
              {kategoriList.map((kat) => {
                const IconComponent = KATEGORI_ICONS[kat.icon] ?? CalendarDays
                return (
                  <StaggerItem key={kat.id}>
                    <Link
                      href={`/kegiatan?kategori=${kat.id}`}
                      className="group relative flex h-full flex-col justify-between gap-6 overflow-hidden rounded-xl border border-border bg-card p-6 transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md hover:shadow-primary/[0.05] sm:p-7"
                    >
                      <span className="absolute inset-x-0 top-0 h-0.5 origin-left scale-x-0 bg-primary transition-transform duration-300 group-hover:scale-x-100" />
                      <div>
                        <div className="mb-5 inline-flex size-11 items-center justify-center rounded-lg bg-secondary text-primary transition-colors duration-200 group-hover:bg-primary group-hover:text-primary-foreground">
                          <IconComponent className="size-5" />
                        </div>
                        <h3 className="text-lg font-bold tracking-tight text-foreground transition-colors group-hover:text-primary">
                          {kat.name}
                        </h3>
                        {kat.description && (
                          <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-muted-foreground">
                            {kat.description}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground/80 group-hover:text-primary">
                        <span>Lihat agenda bidang</span>
                        <ArrowRight className="size-3.5 transition-transform duration-200 group-hover:translate-x-1" />
                      </div>
                    </Link>
                  </StaggerItem>
                )
              })}
            </StaggerChildren>
          </section>
        )}

        {/* 4. Agenda Terbaru */}
        {agendaTerbaru.length > 0 && (
          <section className="border-t border-border bg-card">
            <div className="container mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20 lg:py-24">
              <FadeIn className="mb-8 flex flex-col justify-between gap-4 border-b border-border pb-6 md:flex-row md:items-end">
                <div>
                  <h2 className="text-3xl font-extrabold tracking-[-0.025em] text-foreground sm:text-4xl">
                    Agenda &amp; kegiatan terbaru
                  </h2>
                  <p className="mt-2 text-sm text-muted-foreground sm:text-base">
                    Jadwal dan dokumentasi kegiatan yang sedang atau baru berlangsung.
                  </p>
                </div>
                <Link
                  href="/kegiatan"
                  className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
                >
                  Arsip jadwal lengkap <ArrowRight className="size-4" />
                </Link>
              </FadeIn>

              <StaggerChildren stagger={0.05} className="divide-y divide-border">
                {agendaTerbaru.map((item) => {
                  const dateObj = new Date(item.date + "T00:00:00")
                  const day = dateObj.toLocaleDateString("id-ID", { day: "2-digit" })
                  const monthYear = dateObj.toLocaleDateString("id-ID", {
                    month: "short",
                    year: "numeric",
                  })

                  return (
                    <StaggerItem key={item.id}>
                      <Link
                        href={`/kegiatan?year=${item.year}&kategori=${item.kategori_id}`}
                        className="group grid items-center gap-4 py-6 transition-colors hover:bg-secondary/40 sm:-mx-4 sm:grid-cols-[104px_1fr_auto] sm:rounded-xl sm:px-4"
                      >
                        <div className="flex items-baseline gap-2 sm:flex-col sm:gap-1">
                          <span className="font-mono text-2xl font-bold leading-none tabular-nums text-primary">
                            {day}
                          </span>
                          <span className="text-xs font-medium text-muted-foreground">
                            {monthYear}
                          </span>
                        </div>

                        <div className="min-w-0">
                          <span className="inline-block rounded bg-secondary px-2 py-0.5 text-xs font-medium text-primary">
                            {item.kategori_name}
                          </span>
                          <h3 className="mt-2 text-lg font-bold tracking-tight text-foreground transition-colors group-hover:text-primary sm:text-xl">
                            {item.title}
                          </h3>
                          {item.description && (
                            <p className="mt-1.5 line-clamp-2 max-w-[65ch] text-sm leading-relaxed text-muted-foreground">
                              {item.description}
                            </p>
                          )}
                        </div>

                        <span className="hidden items-center gap-1.5 text-xs font-semibold text-muted-foreground transition-colors group-hover:text-primary sm:inline-flex">
                          Detail
                          <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-1" />
                        </span>
                      </Link>
                    </StaggerItem>
                  )
                })}
              </StaggerChildren>
            </div>
          </section>
        )}

        {/* 4.5. Dokumentasi Kegiatan (Infinite Slider Horizontal) */}
        <GaleriMarqueeSection photos={marqueePhotos} />

        {/* 5. Tentang Kami & Sekretariat */}
        <section className="border-t border-border bg-secondary/50">
          <div className="container mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20 lg:py-24">
            <div className="grid items-start gap-10 lg:grid-cols-12 lg:gap-14">
              <FadeIn className="lg:col-span-7">
                <h2 className="text-3xl font-extrabold leading-tight tracking-[-0.025em] text-foreground sm:text-4xl">
                  {profil.tentang_judul}
                </h2>
                <p className="mt-4 max-w-[58ch] leading-relaxed text-muted-foreground">
                  {profil.tentang_deskripsi}
                </p>

                <div className="mt-8 grid gap-5 sm:grid-cols-2">
                  <div className="rounded-xl border border-border bg-card p-6">
                    <h3 className="text-sm font-bold text-primary">Visi</h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                      {profil.visi}
                    </p>
                  </div>
                  <div className="rounded-xl border border-border bg-card p-6">
                    <h3 className="text-sm font-bold text-primary">Misi</h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                      {profil.misi.join(" ")}
                    </p>
                  </div>
                </div>

                <Link
                  href="/tentang-kami"
                  className="mt-7 inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline"
                >
                  Baca profil lengkap &amp; struktur pengurus
                  <ArrowRight className="size-4" />
                </Link>
              </FadeIn>

              {/* Contact Box */}
              <FadeIn delay={0.1} className="lg:col-span-5">
                <div className="rounded-2xl border border-border bg-card p-7 shadow-sm sm:p-8">
                  <h3 className="text-xl font-bold tracking-tight text-foreground">
                    Hubungi pengurus RISMA
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    Terbuka untuk informasi kegiatan, sponsorship acara, pendaftaran partisipasi, maupun kolaborasi warga.
                  </p>

                  <ul className="mt-6 space-y-4 border-y border-border py-5 text-sm text-foreground">
                    <li className="flex items-start gap-3">
                      <MapPin className="mt-0.5 size-4 shrink-0 text-primary" />
                      <span>{profil.alamat_lengkap}</span>
                    </li>
                    <li className="flex items-center gap-3">
                      <Phone className="size-4 shrink-0 text-primary" />
                      <span>{profil.whatsapp_display} (WhatsApp)</span>
                    </li>
                    <li className="flex items-center gap-3">
                      <Instagram className="size-4 shrink-0 text-primary" />
                      <span>{profil.instagram_handle}</span>
                    </li>
                  </ul>

                  <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                    <a
                      href={waHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 active:scale-[0.98]"
                    >
                      Hubungi WhatsApp
                      <ArrowRight className="size-4" />
                    </a>
                    <a
                      href={igHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-2 rounded-lg border border-border bg-secondary/60 px-4 py-3 text-sm font-semibold text-foreground transition-colors hover:border-primary/40 hover:text-primary active:scale-[0.98]"
                    >
                      <Instagram className="size-4" />
                      Instagram
                    </a>
                  </div>
                </div>
              </FadeIn>
            </div>
          </div>
        </section>
      </Layout>
    </>
  )
}
