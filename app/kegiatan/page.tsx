import Layout from "@/components/layout/home-layout"
import {
  getKegiatanByYear,
  getKegiatanPublishedIndex,
} from "@/lib/supabase/queries-server"
import {
  ArrowRight,
  BookHeart,
  CalendarDays,
  Flag,
  MoonStar,
  RotateCcw,
} from "lucide-react"
import Link from "next/link"
import type { Metadata } from "next"
import { FadeIn, StaggerChildren, StaggerItem } from "@/components/motion"
import { SITE_URL } from "@/lib/site"

export const revalidate = 120

export const metadata: Metadata = {
  title: "Kegiatan Umum",
  description:
    "Jadwal dan dokumentasi kegiatan umum RISMA Kanggotan Lor — pengajian, kegiatan sosial, dan agenda Masjid At-Ta'awun.",
  alternates: { canonical: `${SITE_URL}/kegiatan` },
}

type PageProps = {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}

const isDedicatedProgramKategori = (name: string) =>
  /kemerdekaan|agustus|hut\s*ri|ramadhan|ramadan/i.test(name)

export default async function KegiatanPage({ searchParams }: PageProps) {
  const params = await searchParams
  const publishedIndex = await getKegiatanPublishedIndex()

  // Pisahkan kategori program besar (Kemerdekaan & Ramadhan) yang kini punya halaman sendiri
  const umumIndex = publishedIndex.filter(
    (row) => !isDedicatedProgramKategori(row.kategori_name)
  )

  // Tahun filter dirender dinamis berdasarkan data kegiatan yang benar-benar ada
  const years = Array.from(new Set(umumIndex.map((row) => row.year))).sort(
    (a, b) => b - a
  )

  const parsedYear = Number(params.year)
  const YEAR =
    Number.isInteger(parsedYear) && years.includes(parsedYear)
      ? parsedYear
      : years[0]

  // Kategori filter dirender berdasarkan data kegiatan yang ada di tahun terpilih
  const kategoriMapForYear = new Map<
    number,
    { id: number; name: string; sort_order: number }
  >()
  for (const row of umumIndex) {
    if (row.year === YEAR && !kategoriMapForYear.has(row.kategori_id)) {
      kategoriMapForYear.set(row.kategori_id, {
        id: row.kategori_id,
        name: row.kategori_name,
        sort_order: row.kategori_sort_order,
      })
    }
  }
  const kategoriList = Array.from(kategoriMapForYear.values()).sort(
    (a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name, "id")
  )

  const parsedKategori = Number(params.kategori)
  const KATEGORI =
    Number.isInteger(parsedKategori) &&
    kategoriList.some((k) => k.id === parsedKategori)
      ? parsedKategori
      : undefined

  const allKegiatan = YEAR !== undefined ? await getKegiatanByYear(YEAR) : []
  const umumKegiatan = allKegiatan.filter(
    (k) => !isDedicatedProgramKategori(k.kategori_name)
  )

  const filtered = KATEGORI
    ? umumKegiatan.filter((k) => k.kategori_id === KATEGORI)
    : umumKegiatan

  const yearHasKategori = (y: number, katId: number) =>
    umumIndex.some((row) => row.year === y && row.kategori_id === katId)

  return (
    <Layout>
      <div className="py-12 sm:py-16">
        {/* Header */}
        <FadeIn className="mb-8">
          <h1 className="text-3xl font-extrabold tracking-[-0.025em] text-foreground sm:text-4xl">
            Kegiatan Umum
          </h1>
          <p className="mt-2 max-w-[54ch] text-sm text-muted-foreground">
            Agenda keagamaan, sosial, dan kegiatan rutin Remaja Masjid At-Ta&apos;awun Kanggotan Lor.
          </p>

          {/* Quick links ke Program Khusus */}
          <div className="mt-5 flex flex-wrap items-center gap-2">
            <Link
              href="/kemerdekaan"
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3.5 py-2 text-xs font-semibold text-foreground transition-colors hover:border-primary/40 hover:text-primary"
            >
              <Flag className="size-3.5 text-primary" />
              Semarak Kemerdekaan
              <ArrowRight className="size-3" />
            </Link>
            <Link
              href="/ramadhan"
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3.5 py-2 text-xs font-semibold text-foreground transition-colors hover:border-primary/40 hover:text-primary"
            >
              <MoonStar className="size-3.5 text-primary" />
              Ramadhan
              <ArrowRight className="size-3" />
            </Link>
            <Link
              href="/haul-massal"
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3.5 py-2 text-xs font-semibold text-foreground transition-colors hover:border-primary/40 hover:text-primary"
            >
              <BookHeart className="size-3.5 text-primary" />
              Haul Massal
              <ArrowRight className="size-3" />
            </Link>
          </div>
        </FadeIn>

        {/* Sticky Glass Filter Bar — dirender dinamis berdasarkan data */}
        {years.length > 0 && (
          <FadeIn
            delay={0.08}
            className="sticky top-[61px] z-30 -mx-4 mb-10 border-y border-border/80 bg-background/90 px-4 py-3.5 backdrop-blur-xl sm:top-[65px] sm:mx-0 sm:rounded-xl sm:border sm:px-5"
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              {/* Year filter */}
              <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto">
                {years.map((y) => (
                  <Link
                    key={y}
                    href={
                      KATEGORI && yearHasKategori(y, KATEGORI)
                        ? `?year=${y}&kategori=${KATEGORI}`
                        : `?year=${y}`
                    }
                    className={`shrink-0 rounded-xl px-3.5 py-1.5 font-mono text-xs font-bold tabular-nums transition-all duration-200 active:scale-95 ${
                      y === YEAR
                        ? "bg-foreground text-background shadow-sm"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground"
                    }`}
                  >
                    {y}
                  </Link>
                ))}
              </div>

              {kategoriList.length > 0 && (
                <>
                  <div className="hidden h-5 w-px bg-border sm:block" />

                  {/* Kategori filter */}
                  <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto">
                    <Link
                      href={`?year=${YEAR}`}
                      className={`shrink-0 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-all duration-200 active:scale-95 ${
                        !KATEGORI
                          ? "bg-primary text-primary-foreground shadow-sm shadow-primary/20"
                          : "text-muted-foreground hover:bg-muted hover:text-foreground"
                      }`}
                    >
                      Semua
                    </Link>
                    {kategoriList.map((k) => (
                      <Link
                        key={k.id}
                        href={`?year=${YEAR}&kategori=${k.id}`}
                        className={`shrink-0 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-all duration-200 active:scale-95 ${
                          KATEGORI === k.id
                            ? "bg-primary text-primary-foreground shadow-sm shadow-primary/20"
                            : "text-muted-foreground hover:bg-muted hover:text-foreground"
                        }`}
                      >
                        {k.name}
                      </Link>
                    ))}
                  </div>
                </>
              )}
            </div>
          </FadeIn>
        )}

        {/* Empty State */}
        {filtered.length === 0 ? (
          <FadeIn className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-border bg-card/50 px-6 py-20 text-center">
            <CalendarDays className="mb-3 size-10 text-muted-foreground/50" />
            <h2 className="text-lg font-bold text-foreground">
              Belum ada kegiatan umum tercatat
            </h2>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
              {YEAR !== undefined
                ? `Tidak ada agenda umum yang tercatat untuk tahun ${YEAR}${KATEGORI ? " pada kategori ini" : ""}. Untuk lomba HUT RI, silakan buka halaman Semarak Kemerdekaan.`
                : "Belum ada agenda umum yang dipublikasikan. Untuk lomba HUT RI, silakan buka halaman Semarak Kemerdekaan."}
            </p>
            {(KATEGORI || (YEAR !== undefined && YEAR !== years[0])) && (
              <Link
                href="/kegiatan"
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-xs font-semibold text-primary-foreground transition-all hover:bg-primary/90 active:scale-95"
              >
                <RotateCcw className="size-3.5" />
                Reset filter
              </Link>
            )}
          </FadeIn>
        ) : (
          <StaggerChildren stagger={0.06} className="flex flex-col divide-y divide-border">
            {filtered.map((kegiatan) => {
              const dateObj = new Date(kegiatan.date + "T00:00:00")
              const day = dateObj.toLocaleDateString("id-ID", { day: "2-digit" })
              const month = dateObj.toLocaleDateString("id-ID", { month: "short" })

              return (
                <StaggerItem key={kegiatan.id}>
                  <article className="py-8 first:pt-2">
                    <div className="grid gap-5 md:grid-cols-[104px_1fr]">
                      {/* Editorial Date Block */}
                      <div className="flex items-center gap-3 md:flex-col md:items-start md:gap-1">
                        <div className="flex items-baseline gap-1.5 md:flex-col md:gap-0">
                          <span className="font-mono text-3xl font-black leading-none tabular-nums text-primary md:text-4xl">
                            {day}
                          </span>
                          <span className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
                            {month} {kegiatan.year}
                          </span>
                        </div>
                      </div>

                      <div className="min-w-0">
                        <div className="mb-2 flex flex-wrap items-center gap-2">
                          <span className="rounded-md bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold text-primary">
                            {kegiatan.kategori_name}
                          </span>
                        </div>
                        <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
                          {kegiatan.title}
                        </h2>
                        {kegiatan.description && (
                          <p className="mt-2 max-w-[65ch] text-sm leading-relaxed text-muted-foreground">
                            {kegiatan.description}
                          </p>
                        )}
                      </div>
                    </div>
                  </article>
                </StaggerItem>
              )
            })}
          </StaggerChildren>
        )}
      </div>
    </Layout>
  )
}
