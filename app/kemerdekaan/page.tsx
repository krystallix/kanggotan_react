import type { Metadata } from "next"
import Link from "next/link"
import Image from "next/image"
import Layout from "@/components/layout/home-layout"
import { FadeIn } from "@/components/motion"
import {
  getKemerdekaanByYear,
  getKemerdekaanEdisiPublished,
} from "@/lib/supabase/queries-server"
import { SITE_URL } from "@/lib/site"
import {
  ArrowRight,
  CalendarDays,
  Clock,
  MapPin,
  MessageCircle,
  Trophy,
  User,
  Users,
} from "lucide-react"

export const revalidate = 120

export const metadata: Metadata = {
  title: "Semarak Kemerdekaan",
  description:
    "Informasi struktur panitia PJ, daftar lomba, turnamen, dan sponsor Semarak Kemerdekaan HUT RI RISMA Kanggotan Lor.",
  alternates: { canonical: `${SITE_URL}/kemerdekaan` },
}

type PageProps = {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}

function formatDateId(dateStr: string | null): string {
  if (!dateStr) return ""
  const d = new Date(`${dateStr}T00:00:00`)
  if (Number.isNaN(d.getTime())) return ""
  return d.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  })
}

function formatWaLink(phone: string | null): string | null {
  if (!phone) return null
  const digits = phone.replace(/\D/g, "")
  if (!digits) return null
  const normalized = digits.startsWith("0")
    ? `62${digits.slice(1)}`
    : digits.startsWith("62")
      ? digits
      : `62${digits}`
  return `https://wa.me/${normalized}`
}

export default async function KemerdekaanPublicPage({
  searchParams,
}: PageProps) {
  const params = await searchParams
  const edisiList = await getKemerdekaanEdisiPublished()
  const currentYear = new Date().getFullYear()
  const availableYears =
    edisiList.length > 0 ? edisiList.map((e) => e.year) : [currentYear]

  const parsedYear = Number(params.year)
  const YEAR =
    Number.isInteger(parsedYear) && availableYears.includes(parsedYear)
      ? parsedYear
      : availableYears[0]

  const { edisi, pjList, lombaList, sponsors } = await getKemerdekaanByYear(YEAR)

  return (
    <Layout>
      <div className="py-12 sm:py-16">
        {/* Header */}
        <FadeIn className="mb-8 flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div>
            <h1 className="text-3xl font-extrabold tracking-[-0.025em] text-foreground sm:text-4xl">
              {edisi?.tema || `Semarak Kemerdekaan ${YEAR}`}
            </h1>
            {edisi?.deskripsi && (
              <p className="mt-2 max-w-[60ch] text-sm leading-relaxed text-muted-foreground">
                {edisi.deskripsi}
              </p>
            )}
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
              {(edisi?.tanggal_mulai || edisi?.tanggal_selesai) && (
                <span className="inline-flex items-center gap-1.5">
                  <CalendarDays className="size-3.5 text-primary" />
                  {formatDateId(edisi.tanggal_mulai)}
                  {edisi.tanggal_selesai &&
                    edisi.tanggal_selesai !== edisi.tanggal_mulai &&
                    ` – ${formatDateId(edisi.tanggal_selesai)}`}
                </span>
              )}
              {edisi?.lokasi && (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="size-3.5 text-primary" />
                  {edisi.lokasi}
                </span>
              )}
            </div>
          </div>

          {/* Year Filter */}
          {availableYears.length > 1 && (
            <div className="flex items-center gap-1.5 overflow-x-auto">
              {availableYears.map((y) => (
                <Link
                  key={y}
                  href={`/kemerdekaan?year=${y}`}
                  className={`shrink-0 rounded-xl px-3.5 py-1.5 font-mono text-xs font-bold tabular-nums transition-all ${
                    y === YEAR
                      ? "bg-foreground text-background shadow-sm"
                      : "border border-border bg-card text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {y}
                </Link>
              ))}
            </div>
          )}
        </FadeIn>

        {/* Section 1: Penanggung Jawab (PJ / Panitia) */}
        <section className="mb-12">
          <div className="mb-4 flex items-center justify-between border-b border-border pb-3">
            <div className="flex items-center gap-2">
              <Users className="size-4 text-primary" />
              <h2 className="text-lg font-bold tracking-tight text-foreground">
                Penanggung Jawab &amp; Panitia
              </h2>
            </div>
            <span className="font-mono text-xs text-muted-foreground">
              {pjList.length} orang
            </span>
          </div>

          {pjList.length === 0 ? (
            <p className="py-6 text-sm text-muted-foreground">
              Daftar penanggung jawab untuk edisi {YEAR} belum ditambahkan.
            </p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {pjList.map((pj) => {
                const waHref = formatWaLink(pj.kontak)
                return (
                  <div
                    key={pj.id}
                    className="flex items-start justify-between gap-3 rounded-xl border border-border bg-card p-4"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-primary">
                        {pj.jabatan}
                        {pj.seksi ? ` · ${pj.seksi}` : ""}
                      </p>
                      <p className="mt-0.5 text-sm font-bold text-foreground">
                        {pj.nama}
                      </p>
                      {pj.catatan && (
                        <p className="mt-1 text-xs text-muted-foreground">
                          {pj.catatan}
                        </p>
                      )}
                    </div>
                    {waHref && (
                      <a
                        href={waHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Hubungi ${pj.nama} via WhatsApp`}
                        className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-secondary/40 text-emerald-700 transition-colors hover:bg-emerald-50 dark:text-emerald-400"
                      >
                        <MessageCircle className="size-4" />
                      </a>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </section>

        {/* Section 2: Daftar Lomba & Turnamen */}
        <section className="mb-12">
          <div className="mb-4 flex items-center justify-between border-b border-border pb-3">
            <div className="flex items-center gap-2">
              <Trophy className="size-4 text-primary" />
              <h2 className="text-lg font-bold tracking-tight text-foreground">
                Daftar Lomba &amp; Turnamen
              </h2>
            </div>
            <span className="font-mono text-xs text-muted-foreground">
              {lombaList.length} lomba
            </span>
          </div>

          {lombaList.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-card/50 px-6 py-12 text-center">
              <Trophy className="mx-auto mb-2 size-8 text-muted-foreground/50" />
              <p className="text-sm font-semibold text-foreground">
                Belum ada lomba tercatat untuk tahun {YEAR}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Daftar lomba akan segera diperbarui oleh panitia.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-border rounded-2xl border border-border bg-card">
              {lombaList.map((lomba, idx) => {
                const picWa = formatWaLink(lomba.pic_kontak)
                return (
                  <div
                    key={lomba.id}
                    className="flex flex-col justify-between gap-4 p-4 sm:flex-row sm:items-center sm:p-5"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-muted-foreground">
                          {String(idx + 1).padStart(2, "0")}
                        </span>
                        <h3 className="text-base font-bold text-foreground">
                          {lomba.nama}
                        </h3>
                        {lomba.kategori_peserta && (
                          <span className="rounded-md bg-secondary px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                            {lomba.kategori_peserta}
                          </span>
                        )}
                      </div>

                      {lomba.deskripsi && (
                        <p className="text-xs leading-relaxed text-muted-foreground">
                          {lomba.deskripsi}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-xs text-muted-foreground">
                        {lomba.tanggal && (
                          <span className="inline-flex items-center gap-1">
                            <CalendarDays className="size-3.5 text-primary" />
                            {formatDateId(lomba.tanggal)}
                          </span>
                        )}
                        {lomba.jam && (
                          <span className="inline-flex items-center gap-1">
                            <Clock className="size-3.5 text-primary" />
                            {lomba.jam.slice(0, 5)} WIB
                          </span>
                        )}
                        {lomba.lokasi && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="size-3.5 text-primary" />
                            {lomba.lokasi}
                          </span>
                        )}
                        {lomba.pic_nama && (
                          <span className="inline-flex items-center gap-1">
                            <User className="size-3.5 text-primary" />
                            PJ: <strong className="text-foreground">{lomba.pic_nama}</strong>
                            {picWa && (
                              <a
                                href={picWa}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="ml-1 text-emerald-700 hover:underline dark:text-emerald-400"
                              >
                                (WA)
                              </a>
                            )}
                          </span>
                        )}
                      </div>
                    </div>

                    {lomba.has_pertandingan && (
                      <Link
                        href={`/kegiatan/lomba/${lomba.id}`}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90"
                      >
                        Klasemen &amp; Jadwal
                        <ArrowRight className="size-3.5" />
                      </Link>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </section>

        {/* Section 3: Sponsor (jika ada) */}
        {sponsors.length > 0 && (
          <section>
            <div className="mb-4 flex items-center justify-between border-b border-border pb-3">
              <h2 className="text-lg font-bold tracking-tight text-foreground">
                Didukung Oleh
              </h2>
              <span className="font-mono text-xs text-muted-foreground">
                {sponsors.length} sponsor
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {sponsors.map((sp) => (
                <div
                  key={sp.id}
                  className="flex flex-col items-center justify-center gap-2 rounded-xl border border-border bg-card p-4 text-center"
                >
                  {sp.logo_url && (
                    <div className="relative h-12 w-full">
                      <Image
                        src={sp.logo_url}
                        alt={sp.nama}
                        fill
                        className="object-contain"
                      />
                    </div>
                  )}
                  <p className="text-xs font-semibold text-foreground">
                    {sp.nama}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </Layout>
  )
}
