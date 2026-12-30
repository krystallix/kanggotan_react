import type { Metadata } from "next"
import Link from "next/link"
import Layout from "@/components/layout/home-layout"
import { FadeIn } from "@/components/motion"
import {
  getRamadhanByHijriYear,
  getRamadhanEdisiPublished,
} from "@/lib/supabase/queries-server"
import {
  formatHijriYear,
  getCurrentHijriYear,
  normalizeToHijriYear,
} from "@/types/haul-order"
import {
  getPiketBgClass,
  parsePiketCellStyle,
  type PiketCellStyle,
} from "@/types/ramadhan"
import { cn } from "@/lib/utils"
import { SITE_URL } from "@/lib/site"
import {
  CalendarDays,
  ClipboardList,
  MapPin,
  MessageCircle,
  Users,
} from "lucide-react"

const RAMADHAN_DAYS = [
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
  "Minggu",
] as const

export const revalidate = 120

export const metadata: Metadata = {
  title: "Ramadhan",
  description:
    "Jadwal piket Ramadhan dan struktur panitia Ramadhan Masjid At-Ta'awun RISMA Kanggotan Lor.",
  alternates: { canonical: `${SITE_URL}/ramadhan` },
}

type PageProps = {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}

function formatDateId(dateStr: string | null): string {
  if (!dateStr) return ""
  const d = new Date(`${dateStr}T00:00:00`)
  if (Number.isNaN(d.getTime())) return ""
  return d.toLocaleDateString("id-ID", {
    weekday: "short",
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

export default async function RamadhanPublicPage({ searchParams }: PageProps) {
  const params = await searchParams
  const edisiList = await getRamadhanEdisiPublished()
  const currentHijri = getCurrentHijriYear()
  const visibleEdisi = edisiList.filter((e) => e.hijri_year <= currentHijri)
  const availableYears =
    visibleEdisi.length > 0
      ? visibleEdisi.map((e) => e.hijri_year)
      : [currentHijri]

  const rawYear =
    typeof params.hijri === "string"
      ? params.hijri
      : typeof params.year === "string"
        ? params.year
        : undefined
  const parsedHijri = rawYear ? normalizeToHijriYear(rawYear, availableYears[0]) : availableYears[0]
  const HIJRI_YEAR = availableYears.includes(parsedHijri)
    ? parsedHijri
    : availableYears[0]

  const { edisi, panitiaList, piketList } = await getRamadhanByHijriYear(HIJRI_YEAR)

  return (
    <Layout>
      <div className="py-12 sm:py-16">
        {/* Header */}
        <FadeIn className="mb-8 flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div>
            <h1 className="text-3xl font-extrabold tracking-[-0.025em] text-foreground sm:text-4xl">
              {edisi?.tema || `Ramadhan ${formatHijriYear(HIJRI_YEAR)}`}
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

          {/* Hijri Year Filter */}
          {availableYears.length > 1 && (
            <div className="flex items-center gap-1.5 overflow-x-auto">
              {availableYears.map((y) => (
                <Link
                  key={y}
                  href={`/ramadhan?year=${y}`}
                  className={`shrink-0 rounded-xl px-3.5 py-1.5 font-mono text-xs font-bold tabular-nums transition-all ${
                    y === HIJRI_YEAR
                      ? "bg-foreground text-background shadow-sm"
                      : "border border-border bg-card text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {formatHijriYear(y)}
                </Link>
              ))}
            </div>
          )}
        </FadeIn>

        {/* Section 1: Jadwal Piket Ramadhan (Tabel per Hari) */}
        <section className="mb-12">
          <div className="mb-4 flex items-center justify-between border-b border-border pb-3">
            <div className="flex items-center gap-2">
              <ClipboardList className="size-4 text-primary" />
              <h2 className="text-lg font-bold tracking-tight text-foreground">
                Jadwal Piket Ramadhan
              </h2>
            </div>
            <span className="font-mono text-xs text-muted-foreground">
              {piketList.length} petugas
            </span>
          </div>

          {(() => {
            const cellMap = new Map<string, { text: string; style: PiketCellStyle }>()
            let maxRow = 0
            for (const item of piketList) {
              const dayMatch = RAMADHAN_DAYS.find(
                (d) => d.toLowerCase() === item.jenis_piket.trim().toLowerCase()
              )
              if (dayMatch && item.sort_order >= 1) {
                cellMap.set(`${dayMatch}::${item.sort_order}`, {
                  text: item.petugas,
                  style: parsePiketCellStyle(item.catatan),
                })
                if (item.sort_order > maxRow) maxRow = item.sort_order
              }
            }

            if (maxRow === 0) {
              return (
                <div className="rounded-2xl border border-dashed border-border bg-card/50 px-6 py-12 text-center">
                  <ClipboardList className="mx-auto mb-2 size-8 text-muted-foreground/50" />
                  <p className="text-sm font-semibold text-foreground">
                    Belum ada jadwal piket untuk Ramadhan {formatHijriYear(HIJRI_YEAR)}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Jadwal piket Ramadhan akan segera diperbarui oleh panitia.
                  </p>
                </div>
              )
            }

            return (
              <div className="overflow-x-auto rounded-2xl border border-border bg-card">
                <table className="w-full min-w-[780px] border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-border bg-secondary/40 text-left">
                      <th className="w-11 border-r border-border px-2.5 py-2.5 text-center font-mono text-[11px] font-semibold text-muted-foreground">
                        No
                      </th>
                      {RAMADHAN_DAYS.map((day) => (
                        <th
                          key={day}
                          className="border-r border-border px-3 py-2.5 font-semibold text-foreground last:border-r-0"
                        >
                          {day}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {Array.from({ length: maxRow }, (_, i) => {
                      const rowIndex = i + 1
                      return (
                        <tr key={rowIndex}>
                          <td className="border-r border-border bg-secondary/20 px-2 py-2 text-center font-mono text-[11px] text-muted-foreground tabular-nums">
                            {rowIndex}
                          </td>
                          {RAMADHAN_DAYS.map((day) => {
                            const cell = cellMap.get(`${day}::${rowIndex}`)
                            const st = cell?.style
                            return (
                              <td
                                key={`${day}::${rowIndex}`}
                                className={cn(
                                  "border-r border-border px-3 py-2 text-foreground last:border-r-0",
                                  getPiketBgClass(st?.bg),
                                  st?.bold ? "font-bold" : "font-medium",
                                  st?.italic && "italic",
                                  st?.underline && "underline"
                                )}
                              >
                                {cell?.text || ""}
                              </td>
                            )
                          })}
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )
          })()}
        </section>

        {/* Section 2: Panitia Ramadhan */}
        <section>
          <div className="mb-4 flex items-center justify-between border-b border-border pb-3">
            <div className="flex items-center gap-2">
              <Users className="size-4 text-primary" />
              <h2 className="text-lg font-bold tracking-tight text-foreground">
                Panitia Ramadhan
              </h2>
            </div>
            <span className="font-mono text-xs text-muted-foreground">
              {panitiaList.length} orang
            </span>
          </div>

          {panitiaList.length === 0 ? (
            <p className="py-6 text-sm text-muted-foreground">
              Susunan panitia Ramadhan {formatHijriYear(HIJRI_YEAR)} belum ditambahkan.
            </p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {panitiaList.map((p) => {
                const waHref = formatWaLink(p.kontak)
                return (
                  <div
                    key={p.id}
                    className="flex items-start justify-between gap-3 rounded-xl border border-border bg-card p-4"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-primary">
                        {p.jabatan}
                        {p.seksi ? ` · ${p.seksi}` : ""}
                      </p>
                      <p className="mt-0.5 text-sm font-bold text-foreground">
                        {p.nama}
                      </p>
                      {p.catatan && (
                        <p className="mt-1 text-xs text-muted-foreground">
                          {p.catatan}
                        </p>
                      )}
                    </div>
                    {waHref && (
                      <a
                        href={waHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Hubungi ${p.nama} via WhatsApp`}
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
      </div>
    </Layout>
  )
}
