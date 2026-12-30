import Layout from "@/components/layout/home-layout"
import {
  getKategoriAll,
  getLombaById,
  getPertandinganByLombaId,
  getSponsorsByProgramYear,
  getSponsorsByYearKategori,
} from "@/lib/supabase/queries-server"
import { kategoriYearSegment } from "@/lib/slug"
import { CalendarDays, ChevronLeft, Clock, Info, Users } from "lucide-react"
import { notFound } from "next/navigation"
import type { Metadata } from "next"
import { MatchTabs } from "./match-panel"
import { ShareButton } from "./share-button"
import { FadeIn, StaggerChildren, StaggerItem } from "@/components/motion"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import Link from "next/link"
import { SITE_URL } from "@/lib/site"

export const revalidate = 60

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>
}): Promise<Metadata> {
  const { id } = await params
  const lombaId = Number(id)
  if (!Number.isFinite(lombaId)) {
    return { title: "Kegiatan & Klasemen" }
  }
  const lomba = await getLombaById(lombaId)
  return {
    title: lomba?.nama
      ? `${lomba.nama} — ${lomba.kegiatan?.title ?? "Kegiatan RISMA"}`
      : "Kegiatan & Klasemen",
    description: lomba?.nama
      ? `Klasemen dan jadwal pertandingan ${lomba.nama} — RISMA Kanggotan Lor.`
      : "Klasemen dan jadwal pertandingan RISMA Kanggotan Lor.",
    alternates: { canonical: `${SITE_URL}/kegiatan/lomba/${id}` },
  }
}

const formatDate = (date: string | null) => {
  if (!date) return "TBA"
  return new Date(date + "T00:00:00").toLocaleDateString("id-ID", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  })
}

const formatTime = (time: string | null) => `${time?.slice(0, 5) || "TBA"} WIB`
const displayTeam = (team: string) =>
  ["TBD", "TBA"].includes(team.toUpperCase()) ? "Menunggu finalis" : team

type PageProps = {
  params: Promise<{ id: string }>
}

export default async function LombaDetailPage({ params }: PageProps) {
  const { id } = await params
  const lombaId = Number(id)

  if (!Number.isFinite(lombaId)) notFound()

  const lomba = await getLombaById(lombaId)
  if (!lomba) notFound()

  const lombaYear = lomba.year ?? lomba.kegiatan?.year ?? new Date().getFullYear()
  const [pertandingan, sponsors, kategoriList] = await Promise.all([
    lomba.has_pertandingan ? getPertandinganByLombaId(lombaId) : Promise.resolve([]),
    lomba.kegiatan?.kategori_id
      ? getSponsorsByYearKategori(lombaYear, lomba.kegiatan.kategori_id)
      : getSponsorsByProgramYear("kemerdekaan", lombaYear),
    getKategoriAll(),
  ])
  const sponsorKategori = lomba.kegiatan?.kategori_id
    ? kategoriList.find((k) => k.id === lomba.kegiatan?.kategori_id)
    : undefined
  const sponsorSegment = sponsorKategori
    ? kategoriYearSegment(sponsorKategori.name, lombaYear)
    : null

  const getMatchTime = (p: (typeof pertandingan)[number]) =>
    p.tanggal ? new Date(p.tanggal + "T" + (p.jam || "00:00:00")).getTime() : 0

  const sortedUpcoming = [...pertandingan]
    .filter((p) => p.status !== "selesai")
    .sort((a, b) => getMatchTime(a) - getMatchTime(b))

  const sortedRecent = [...pertandingan]
    .filter((p) => p.status === "selesai")
    .sort((a, b) => getMatchTime(b) - getMatchTime(a))

  const upcomingMatches = sortedUpcoming.slice(0, 4)
  const recentMatches = sortedRecent.slice(0, 4)
  const teams = Array.from(new Set(pertandingan.flatMap((p) => [p.tim_a, p.tim_b]))).filter(
    (team) => team && !["TBD", "TBA"].includes(team.toUpperCase())
  )

  const standings = teams.map((team) => {
    const matches = pertandingan.filter(
      (p) => displayTeam(p.tim_a) === team || displayTeam(p.tim_b) === team
    )

    const history: Array<"W" | "L"> = []
    const sortedTeamMatches = [...matches]
      .filter((m) => m.status === "selesai" && m.skor_a !== null && m.skor_b !== null)
      .sort((a, b) => {
        const dateA = a.tanggal ? new Date(a.tanggal + "T" + (a.jam || "00:00:00")) : new Date(0)
        const dateB = b.tanggal ? new Date(b.tanggal + "T" + (b.jam || "00:00:00")) : new Date(0)
        return dateA.getTime() - dateB.getTime()
      })

    sortedTeamMatches.forEach((m) => {
      const isA = displayTeam(m.tim_a) === team
      const skorOwn = isA ? m.skor_a! : m.skor_b!
      const skorOpp = isA ? m.skor_b! : m.skor_a!
      history.push(skorOwn > skorOpp ? "W" : "L")
    })

    const { menang, kalah, main, poin, seri, tw, tl } = matches.reduce(
      (acc, match) => {
        const isA = displayTeam(match.tim_a) === team
        const skorA = isA ? match.skor_a : match.skor_b
        const skorB = isA ? match.skor_b : match.skor_a

        if (skorA !== null && skorB !== null) {
          acc.main += 1
          acc.tw += skorA
          acc.tl += skorB
          if (skorA === 3 && skorB < 2) {
            acc.menang += 1
            acc.poin += 3
          } else if (skorA === 3 && skorB === 2) {
            acc.menang += 1
            acc.poin += 2
          } else if (skorA === 2 && skorB === 3) {
            acc.kalah += 1
            acc.poin += 1
          } else if (skorA < 2) {
            acc.kalah += 1
          }
        }
        return acc
      },
      { menang: 0, kalah: 0, main: 0, poin: 0, seri: 0, tw: 0, tl: 0 }
    )

    return {
      team,
      main,
      menang,
      kalah,
      poin,
      seri,
      tw,
      tl,
      history: history.slice(-5),
    }
  })

  standings.sort((a, b) => {
    if (b.poin !== a.poin) return b.poin - a.poin
    if (b.menang !== a.menang) return b.menang - a.menang

    const h2h = headToHead(a.team, b.team, pertandingan)
    if (h2h !== 0) return h2h

    const setDiffA = a.tw - a.tl
    const setDiffB = b.tw - b.tl
    if (setDiffB !== setDiffA) return setDiffB - setDiffA
    if (b.tw !== a.tw) return b.tw - a.tw
    if (a.tl !== b.tl) return a.tl - b.tl

    return a.team.localeCompare(b.team, "id-ID", { numeric: true })
  })

  function headToHead(teamA: string, teamB: string, matches: Match[]): number {
    const relevantMatches = matches.filter(
      (m) =>
        m.status === "selesai" &&
        m.skor_a !== null &&
        m.skor_b !== null &&
        ((displayTeam(m.tim_a) === teamA && displayTeam(m.tim_b) === teamB) ||
          (displayTeam(m.tim_a) === teamB && displayTeam(m.tim_b) === teamA))
    )

    if (relevantMatches.length === 0) return 0

    const result = relevantMatches.reduce(
      (acc, match) => {
        const isATeamA = displayTeam(match.tim_a) === teamA
        const skorA = isATeamA ? match.skor_a! : match.skor_b!
        const skorB = isATeamA ? match.skor_b! : match.skor_a!

        if (skorA > skorB) acc.match += 1
        else acc.match -= 1

        acc.setDiff += skorA - skorB
        return acc
      },
      { match: 0, setDiff: 0 }
    )

    if (result.match !== 0) return result.match > 0 ? -1 : 1
    if (result.setDiff !== 0) return result.setDiff > 0 ? -1 : 1
    return 0
  }

  return (
    <Layout>
      <div id="lomba-content" className="py-10 sm:py-14">
        {/* Back Breadcrumb */}
        <FadeIn className="mb-6">
          <Link
            href={`/kemerdekaan?year=${lombaYear}`}
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3.5 py-1.5 text-xs font-semibold text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
          >
            <ChevronLeft className="size-3.5" />
            Kembali ke Semarak Kemerdekaan {lombaYear}
          </Link>
        </FadeIn>

        {/* Header */}
        <FadeIn className="mb-8 rounded-3xl border border-border bg-card p-6 shadow-sm shadow-primary/[0.03] sm:p-8">
          <div className="flex flex-wrap items-end justify-between gap-5">
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-primary">
                {lomba.kegiatan?.title ?? `Semarak Kemerdekaan ${lombaYear}`}
              </p>
              <h1 className="text-3xl font-extrabold tracking-tight text-foreground md:text-4xl">
                {lomba.nama}
              </h1>
              <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted-foreground">
                {lomba.tanggal && (
                  <span className="inline-flex items-center gap-1.5">
                    <CalendarDays className="size-4 text-primary" />
                    {formatDate(lomba.tanggal)}
                  </span>
                )}
                {lomba.jam && (
                  <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                    <Clock className="size-4 text-primary" />
                    {formatTime(lomba.jam)}
                  </span>
                )}
                {lomba.pic_nama && (
                  <span className="inline-flex items-center gap-1.5">
                    <Users className="size-4 text-primary" />
                    {lomba.pic_nama}
                  </span>
                )}
              </div>
            </div>
            {lomba.has_pertandingan && (
              <div className="no-share-capture">
                <ShareButton
                  title={lomba.nama}
                  standings={standings}
                  matches={pertandingan}
                  sponsors={sponsors}
                />
              </div>
            )}
          </div>
        </FadeIn>

        {lomba.has_pertandingan && (
          <section className="grid gap-6 lg:grid-cols-[3fr_2fr] lg:gap-8">
            <FadeIn delay={0.08}>
              <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm shadow-primary/[0.03]">
                <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
                  <h2 className="text-base font-bold text-foreground">Klasemen</h2>
                  <Popover>
                    <PopoverTrigger asChild>
                      <button
                        type="button"
                        className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1.5 text-xs font-semibold text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary"
                      >
                        <Info className="size-3.5" />
                        Tie breaker
                      </button>
                    </PopoverTrigger>
                    <PopoverContent className="w-80 rounded-2xl p-4" align="end" sideOffset={10}>
                      <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                        Syarat tie breaker
                      </p>
                      <div className="mt-3 divide-y divide-border text-sm leading-relaxed text-foreground">
                        {[
                          "Poin tertinggi.",
                          "Jumlah menang terbanyak.",
                          "Head-to-head: hasil pertemuan langsung antar tim yang poin dan menangnya sama.",
                          "Jika head-to-head imbang karena 2 kali bertemu dan saling mengalahkan, pakai selisih set pada pertemuan langsung.",
                          "Jika masih sama atau belum saling bertemu, pakai selisih set total: TW dikurangi TL.",
                          "Jika masih sama, pakai total set menang terbanyak.",
                          "Jika masih sama, pakai total set kalah paling sedikit.",
                        ].map((item, index) => (
                          <div key={item} className="flex gap-3 py-2 first:pt-0 last:pb-0">
                            <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 font-mono text-xs font-black text-primary">
                              {index + 1}
                            </span>
                            <p>{item}</p>
                          </div>
                        ))}
                      </div>
                    </PopoverContent>
                  </Popover>
                </div>

                {/* Mobile table */}
                <div className="sm:hidden">
                  <table className="w-full table-fixed text-xs">
                    <thead className="bg-secondary/60 text-[10px] uppercase tracking-wider text-muted-foreground">
                      <tr>
                        <th className="w-7 px-2 py-2.5 text-left">#</th>
                        <th className="px-2 py-2.5 text-left">Tim</th>
                        <th className="w-7 px-1 py-2.5 text-center">M</th>
                        <th className="w-7 px-1 py-2.5 text-center">W</th>
                        <th className="w-7 px-1 py-2.5 text-center">L</th>
                        <th className="w-11 px-1 py-2.5 text-center">Set</th>
                        <th className="w-10 px-1.5 py-2.5 text-center">Pts</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {standings.length > 0 ? (
                        standings.map((row, index) => (
                          <tr key={row.team} className={index < 4 ? "bg-primary/[0.02]" : ""}>
                            <td className="px-2 py-2.5 font-mono font-black text-primary">
                              {index + 1}
                            </td>
                            <td className="min-w-0 px-2 py-2.5">
                              <span className="block truncate font-semibold text-foreground">
                                {row.team}
                              </span>
                            </td>
                            <td className="px-1 py-2.5 text-center font-mono tabular-nums text-muted-foreground">
                              {row.main}
                            </td>
                            <td className="px-1 py-2.5 text-center font-mono tabular-nums text-emerald-600">
                              {row.menang}
                            </td>
                            <td className="px-1 py-2.5 text-center font-mono tabular-nums text-red-500">
                              {row.kalah}
                            </td>
                            <td className="px-1 py-2.5 text-center font-mono tabular-nums font-medium">
                              {row.tw}/{row.tl}
                            </td>
                            <td className="px-1.5 py-2.5 text-center font-mono font-black tabular-nums text-foreground">
                              {row.poin}
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={7} className="px-4 py-12 text-center text-sm text-muted-foreground">
                            Belum ada tim untuk klasemen.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Desktop table */}
                <div className="hidden overflow-x-auto sm:block">
                  <table className="w-full text-sm">
                    <thead className="bg-secondary/60 text-[10px] uppercase tracking-widest text-muted-foreground">
                      <tr>
                        <th className="w-12 px-4 py-3 text-left">#</th>
                        <th className="min-w-44 px-4 py-3 text-left">Tim</th>
                        <th className="px-3 py-3 text-center">M</th>
                        <th className="px-3 py-3 text-center">W</th>
                        <th className="px-3 py-3 text-center">L</th>
                        <th className="px-3 py-3 text-center">TW/TL</th>
                        <th className="px-3 py-3 text-center">Form</th>
                        <th className="px-4 py-3 text-center">Poin</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {standings.length > 0 ? (
                        standings.map((row, index) => {
                          const isTop4 = index < 4
                          const rankStyle =
                            index === 0
                              ? "bg-amber-500/15 text-amber-600"
                              : index === 1
                                ? "bg-zinc-400/20 text-zinc-600"
                                : index === 2
                                  ? "bg-orange-700/15 text-orange-700"
                                  : isTop4
                                    ? "bg-primary/10 text-primary"
                                    : "bg-muted text-muted-foreground"
                          return (
                            <tr
                              key={row.team}
                              className={`transition-colors duration-150 hover:bg-secondary/50 ${
                                isTop4 ? "bg-primary/[0.02]" : ""
                              }`}
                            >
                              <td className="px-4 py-3.5">
                                <span
                                  className={`flex size-6 items-center justify-center rounded-lg font-mono text-[11px] font-black ${rankStyle}`}
                                >
                                  {index + 1}
                                </span>
                              </td>
                              <td className="px-4 py-3.5">
                                <span className="font-semibold text-foreground">{row.team}</span>
                              </td>
                              <td className="px-3 py-3.5 text-center font-mono tabular-nums font-medium text-muted-foreground">
                                {row.main}
                              </td>
                              <td className="px-3 py-3.5 text-center font-mono tabular-nums text-emerald-600">
                                {row.menang}
                              </td>
                              <td className="px-3 py-3.5 text-center font-mono tabular-nums text-red-500">
                                {row.kalah}
                              </td>
                              <td className="px-3 py-3.5 text-center font-mono tabular-nums font-medium">
                                <span className="text-emerald-600">{row.tw}</span>
                                <span className="mx-0.5 text-muted-foreground">/</span>
                                <span className="text-red-500">{row.tl}</span>
                              </td>
                              <td className="px-3 py-3.5">
                                <div className="flex items-center justify-center gap-1">
                                  {row.history.length > 0 ? (
                                    row.history.map((h, i) => (
                                      <span
                                        key={i}
                                        className={`flex size-5 items-center justify-center rounded-full text-[10px] font-black ${
                                          h === "W"
                                            ? "bg-emerald-500/15 text-emerald-700"
                                            : "bg-red-500/15 text-red-600"
                                        }`}
                                        title={h === "W" ? "Menang" : "Kalah"}
                                      >
                                        {h}
                                      </span>
                                    ))
                                  ) : (
                                    <span className="text-xs italic text-muted-foreground/50">—</span>
                                  )}
                                </div>
                              </td>
                              <td className="px-4 py-3.5 text-center font-mono text-base font-black tabular-nums text-foreground">
                                {row.poin}
                              </td>
                            </tr>
                          )
                        })
                      ) : (
                        <tr>
                          <td colSpan={8} className="px-4 py-12 text-center text-sm text-muted-foreground">
                            Belum ada tim untuk klasemen.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </FadeIn>

            <StaggerChildren stagger={0.08} delay={0.12} className="grid gap-6 self-start">
              <StaggerItem>
                <MatchTabs
                  recentMatches={recentMatches}
                  allRecentMatches={sortedRecent}
                  upcomingMatches={upcomingMatches}
                  allUpcomingMatches={sortedUpcoming}
                />
              </StaggerItem>
            </StaggerChildren>
          </section>
        )}

        {/* Sponsor Marquee (overflow-safe) */}
        {sponsors.length > 0 && (
          <FadeIn delay={0.16}>
            <section className="mt-16 border-t border-border pt-12">
              <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold tracking-tight text-foreground">
                    Sponsor kegiatan
                  </h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Terima kasih kepada para sponsor yang mendukung kesuksesan kegiatan ini.
                  </p>
                </div>
                {sponsorSegment && (
                  <Link
                    href={`/sponsors/${sponsorSegment}`}
                    className="text-xs font-semibold text-primary hover:underline"
                  >
                    Lihat semua sponsor
                  </Link>
                )}
              </div>

              {(() => {
                const split = sponsors.length > 5
                const rows = split
                  ? [
                      { items: sponsors.slice(0, Math.ceil(sponsors.length / 2)), reverse: false },
                      { items: sponsors.slice(Math.ceil(sponsors.length / 2)), reverse: true },
                    ]
                  : [{ items: sponsors, reverse: false }]

                return (
                  <div className="marquee-mask overflow-hidden rounded-2xl border border-border/70 bg-card/60">
                    {rows.map(({ items, reverse }, rowIndex) => (
                      <div
                        key={rowIndex}
                        className={`flex select-none overflow-hidden py-6 ${
                          rowIndex !== 0 ? "border-t border-border/60" : ""
                        }`}
                      >
                        <div
                          className={`${
                            reverse ? "animate-marquee-reverse" : "animate-marquee"
                          } items-center`}
                        >
                          {[...items, ...items].map((sponsor, idx) => {
                            const content = sponsor.logo_url ? (
                              <img
                                src={sponsor.logo_url}
                                alt={sponsor.nama}
                                loading="lazy"
                                className="h-10 w-auto object-contain opacity-70 transition-opacity duration-300 hover:opacity-100 lg:h-12"
                              />
                            ) : (
                              <span className="text-sm font-bold tracking-tight text-foreground/70 transition-colors duration-300 hover:text-primary">
                                {sponsor.nama}
                              </span>
                            )

                            return sponsorSegment ? (
                              <Link
                                key={`${sponsor.id}-${rowIndex}-${idx}`}
                                href={`/sponsor/${sponsorSegment}/${sponsor.id}`}
                                className="flex shrink-0 items-center justify-center px-8 lg:px-12"
                              >
                                {content}
                              </Link>
                            ) : (
                              <div
                                key={`${sponsor.id}-${rowIndex}-${idx}`}
                                className="flex shrink-0 items-center justify-center px-8 lg:px-12"
                              >
                                {content}
                              </div>
                            )
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )
              })()}
            </section>
          </FadeIn>
        )}
      </div>
    </Layout>
  )
}

type Match = Awaited<ReturnType<typeof getPertandinganByLombaId>>[number]
