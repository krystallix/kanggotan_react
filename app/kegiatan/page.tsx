import Layout from "@/components/layout/home-layout"
import { getKategoriAll, getKegiatanWithLombaByYear } from "@/lib/supabase/queries-server"
import { CalendarDays, Clock, User, ArrowRight, RotateCcw } from "lucide-react"
import Link from "next/link"
import type { Metadata } from "next"
import { FadeIn, StaggerChildren, StaggerItem } from "@/components/motion"
import { SITE_URL } from "@/lib/site"

export const revalidate = 120

export const metadata: Metadata = {
  title: "Kegiatan & Agenda",
  description:
    "Jadwal dan dokumentasi kegiatan RISMA Kanggotan Lor — lomba, turnamen, dan agenda remaja masjid At-Ta'awun.",
  alternates: { canonical: `${SITE_URL}/kegiatan` },
}

type PageProps = {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}

export default async function KegiatanPage({ searchParams }: PageProps) {
  const params = await searchParams
  const currentYear = new Date().getFullYear()
  const parsedYear = Number(params.year)
  const YEAR =
    Number.isInteger(parsedYear) && parsedYear >= 2018 && parsedYear <= currentYear + 2
      ? parsedYear
      : currentYear

  const parsedKategori = Number(params.kategori)
  const KATEGORI =
    Number.isInteger(parsedKategori) && parsedKategori > 0 ? parsedKategori : undefined

  const [kategoriList, kegiatanList] = await Promise.all([
    getKategoriAll(),
    getKegiatanWithLombaByYear(YEAR),
  ])

  const filtered = KATEGORI
    ? kegiatanList.filter((k) => k.kategori_id === KATEGORI)
    : kegiatanList

  const years = Array.from({ length: 5 }, (_, i) => currentYear - i)

  return (
    <Layout>
      <div className="py-12 sm:py-16">
        {/* Header */}
        <FadeIn className="mb-10">
          <h1 className="text-4xl font-extrabold tracking-[-0.025em] text-foreground sm:text-5xl">
            Kegiatan RISMA
          </h1>
          <p className="mt-3 max-w-[54ch] text-base text-muted-foreground">
            Rangkaian agenda keagamaan, turnamen, dan kegiatan sosial Remaja Masjid At-Ta&apos;awun Kanggotan Lor.
          </p>
        </FadeIn>

        {/* Sticky Glass Filter Bar */}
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
                  href={KATEGORI ? `?year=${y}&kategori=${KATEGORI}` : `?year=${y}`}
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
          </div>
        </FadeIn>

        {/* Empty State */}
        {filtered.length === 0 ? (
          <FadeIn className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-border bg-card/50 px-6 py-20 text-center">
            <CalendarDays className="mb-3 size-10 text-muted-foreground/50" />
            <h2 className="text-lg font-bold text-foreground">
              Belum ada kegiatan ditemukan
            </h2>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
              Tidak ada jadwal kegiatan yang tercatat untuk filter tahun {YEAR}
              {KATEGORI ? " pada kategori ini" : ""}.
            </p>
            {(KATEGORI || YEAR !== currentYear) && (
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
                  <article className="py-10 first:pt-2">
                    <div className="grid gap-6 md:grid-cols-[104px_1fr]">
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

                        {/* Lomba Grid */}
                        {kegiatan.lomba && kegiatan.lomba.length > 0 && (
                          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                            {kegiatan.lomba.map((lomba) => {
                              const nextMatch = lomba.pertandingan?.find(
                                (p) => p.status !== "selesai"
                              ) ?? lomba.pertandingan?.[0]
                              return (
                                <Link
                                  key={lomba.id}
                                  href={`/kegiatan/lomba/${lomba.id}`}
                                  className="group flex flex-col justify-between rounded-2xl border border-border bg-card p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/35 hover:shadow-lg hover:shadow-primary/[0.06] active:scale-[0.99]"
                                >
                                  <div>
                                    <div className="mb-3 flex items-start justify-between gap-2">
                                      <div className="min-w-0 flex-1">
                                        <div className="flex flex-wrap items-center gap-1.5">
                                          <h3 className="text-sm font-bold text-foreground transition-colors group-hover:text-primary">
                                            {lomba.nama}
                                          </h3>
                                          {lomba.has_pertandingan && (
                                            <span className="shrink-0 rounded-md bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary">
                                              Turnamen
                                            </span>
                                          )}
                                        </div>
                                        {lomba.deskripsi && (
                                          <p className="mt-1 line-clamp-1 text-xs text-muted-foreground">
                                            {lomba.deskripsi}
                                          </p>
                                        )}
                                      </div>
                                      <ArrowRight className="mt-0.5 size-4 shrink-0 text-muted-foreground transition-all duration-200 group-hover:translate-x-0.5 group-hover:text-primary" />
                                    </div>

                                    <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                                      {lomba.tanggal && (
                                        <span className="inline-flex items-center gap-1">
                                          <CalendarDays className="size-3 text-primary/70" />
                                          {new Date(lomba.tanggal + "T00:00:00").toLocaleDateString(
                                            "id-ID",
                                            { day: "numeric", month: "short" }
                                          )}
                                        </span>
                                      )}
                                      {lomba.jam && (
                                        <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                                          <Clock className="size-3 text-primary/70" />
                                          {lomba.jam.slice(0, 5)}
                                        </span>
                                      )}
                                      {lomba.pic_nama && (
                                        <span className="inline-flex items-center gap-1">
                                          <User className="size-3 text-primary/70" />
                                          {lomba.pic_nama}
                                        </span>
                                      )}
                                    </div>
                                  </div>

                                  {nextMatch && (
                                    <div className="mt-3.5 rounded-xl border border-dashed border-border bg-secondary/50 p-3">
                                      <p className="mb-2 text-[10px] font-semibold text-muted-foreground">
                                        Jadwal terdekat
                                      </p>
                                      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-center">
                                        <span className="truncate text-right text-xs font-bold text-foreground">
                                          {nextMatch.tim_a}
                                        </span>
                                        <div>
                                          <span className="block rounded-md bg-primary px-2 py-0.5 text-[9px] font-bold text-primary-foreground">
                                            {nextMatch.babak}
                                          </span>
                                          <span className="mt-0.5 block font-mono text-[10px] tabular-nums text-muted-foreground">
                                            {nextMatch.jam?.slice(0, 5) || "TBA"}
                                          </span>
                                        </div>
                                        <span className="truncate text-left text-xs font-bold text-foreground">
                                          {nextMatch.tim_b}
                                        </span>
                                      </div>
                                    </div>
                                  )}
                                </Link>
                              )
                            })}
                          </div>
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
