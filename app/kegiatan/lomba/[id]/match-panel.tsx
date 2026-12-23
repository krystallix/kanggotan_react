"use client"

import { useState } from "react"
import { motion } from "framer-motion"
import { Button } from "@/components/ui/button"
import { ArrowRight } from "lucide-react"

type Match = {
  id: number
  tanggal: string | null
  jam: string | null
  tim_a: string
  tim_b: string
  skor_a: number | null
  skor_b: number | null
  status: string
  babak: string | null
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

type Tab = "upcoming" | "recent"
type BabakFilter = "penyisihan" | "semifinal" | "final" | "juara 3"

const ALL_BABAK_FILTERS: readonly BabakFilter[] = [
  "penyisihan",
  "semifinal",
  "final",
  "juara 3",
]

function getFilteredByBabak(source: Match[], filter: BabakFilter) {
  return source.filter((m) => {
    const babak = (m.babak || "").toLowerCase()
    if (filter === "final") return babak === "final"
    if (filter === "semifinal") return babak === "semifinal"
    if (filter === "juara 3") return babak === "juara 3"
    return babak === "" || babak.includes("penyisihan")
  })
}

function MatchList({
  matches,
  allMatches,
  empty,
  actionLabel,
}: {
  matches: Match[]
  allMatches: Match[]
  empty: string
  actionLabel: string
}) {
  const [showAll, setShowAll] = useState(false)
  const [selectedFilter, setSelectedFilter] = useState<BabakFilter>("penyisihan")

  const base = showAll ? allMatches : matches
  const availableFilters = ALL_BABAK_FILTERS.filter(
    (f) => getFilteredByBabak(base, f).length > 0
  )

  // Jika filter yang dipilih tidak punya data (mis. turnamen sudah di babak semifinal/final), otomatis pakai filter pertama yang tersedia
  const effectiveFilter = availableFilters.includes(selectedFilter)
    ? selectedFilter
    : availableFilters[0] ?? "penyisihan"

  const filtered = availableFilters.length > 0
    ? getFilteredByBabak(base, effectiveFilter)
    : base

  return (
    <div>
      {availableFilters.length > 1 && (
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto px-4 pt-3 pb-1">
          {availableFilters.map((filter) => (
            <button
              key={filter}
              type="button"
              onClick={() => setSelectedFilter(filter)}
              className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-bold capitalize transition-all duration-200 active:scale-95 ${
                effectiveFilter === filter
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "bg-secondary text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              {filter}
            </button>
          ))}
        </div>
      )}

      <div className="divide-y divide-border">
        {filtered.length > 0 ? (
          filtered.map((match) => {
            const isLive = match.status === "berlangsung"
            return (
              <article
                key={match.id}
                className="p-4 transition-colors duration-150 hover:bg-secondary/40"
              >
                <div className="mb-3 flex items-center justify-between gap-3 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1.5">
                    {formatDate(match.tanggal)}
                    {isLive && (
                      <span className="inline-flex items-center gap-1 rounded bg-red-500/10 px-1.5 py-0.5 text-[10px] font-black text-red-600 animate-pulse">
                        <span className="size-1.5 rounded-full bg-red-600" />
                        LIVE
                      </span>
                    )}
                  </span>
                  <span className="font-mono tabular-nums">{formatTime(match.jam)}</span>
                </div>
                <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 text-center">
                  <p className="min-w-0 truncate text-left text-sm font-semibold text-foreground">
                    {displayTeam(match.tim_a)}
                  </p>
                  {match.status === "selesai" ||
                  (match.skor_a !== null && match.skor_b !== null) ? (
                    <div className="rounded-lg bg-secondary px-2.5 py-1 font-mono text-base font-black tabular-nums text-foreground">
                      {match.skor_a} - {match.skor_b}
                    </div>
                  ) : (
                    <div className="min-w-10 rounded-lg border border-border bg-secondary px-2 py-0.5 text-center font-mono text-[10px] font-bold tabular-nums text-muted-foreground">
                      VS
                    </div>
                  )}
                  <p className="min-w-0 truncate text-right text-sm font-semibold text-foreground">
                    {displayTeam(match.tim_b)}
                  </p>
                </div>
                {match.babak &&
                  ["final", "semifinal", "juara 3"].includes(match.babak.toLowerCase()) && (
                    <div className="mt-2">
                      <span className="rounded bg-primary/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-primary">
                        {match.babak}
                      </span>
                    </div>
                  )}
              </article>
            )
          })
        ) : (
          <p className="px-4 py-10 text-center text-sm text-muted-foreground">{empty}</p>
        )}
      </div>

      {allMatches.length > matches.length && (
        <div className="border-t border-border px-4 py-2.5">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setShowAll(!showAll)}
            className="flex h-8 items-center gap-1.5 px-2.5 text-xs font-semibold hover:bg-secondary hover:text-primary"
          >
            {showAll ? "Tampilkan lebih sedikit" : actionLabel}
            <ArrowRight
              className={`size-3.5 transition-transform duration-200 ${
                showAll ? "rotate-90" : ""
              }`}
            />
          </Button>
        </div>
      )}
    </div>
  )
}

export function MatchTabs({
  recentMatches,
  allRecentMatches,
  upcomingMatches,
  allUpcomingMatches,
}: {
  recentMatches: Match[]
  allRecentMatches: Match[]
  upcomingMatches: Match[]
  allUpcomingMatches: Match[]
}) {
  const [activeTab, setActiveTab] = useState<Tab>(
    upcomingMatches.length > 0 ? "upcoming" : "recent"
  )

  const tabs: { key: Tab; label: string; count: number }[] = [
    { key: "upcoming", label: "Akan Datang", count: allUpcomingMatches.length },
    { key: "recent", label: "Selesai", count: allRecentMatches.length },
  ]

  return (
    <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm shadow-primary/[0.03]">
      <div className="flex border-b border-border" role="tablist" aria-label="Jadwal pertandingan">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.key
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.key)}
              className={`relative flex flex-1 items-center justify-center gap-2 px-4 py-3.5 text-sm font-semibold transition-colors duration-200 ${
                isActive ? "text-foreground" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <span>{tab.label}</span>
              {tab.count > 0 && (
                <span
                  className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
                    isActive
                      ? "bg-primary/10 text-primary"
                      : "bg-secondary text-muted-foreground"
                  }`}
                >
                  {tab.count}
                </span>
              )}
              {isActive && (
                <motion.span
                  layoutId="match-tab-indicator"
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  className="absolute right-0 bottom-0 left-0 h-0.5 bg-primary"
                />
              )}
            </button>
          )
        })}
      </div>

      {activeTab === "upcoming" ? (
        <MatchList
          matches={upcomingMatches}
          allMatches={allUpcomingMatches}
          empty="Belum ada pertandingan mendatang."
          actionLabel="Lihat semua jadwal"
        />
      ) : (
        <MatchList
          matches={recentMatches}
          allMatches={allRecentMatches}
          empty="Belum ada hasil pertandingan."
          actionLabel="Lihat semua hasil"
        />
      )}
    </section>
  )
}
