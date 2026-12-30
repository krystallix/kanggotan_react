"use client"

import Link from "next/link"
import { ArrowRight } from "lucide-react"
import { InfiniteSlider } from "@/components/ui/infinite-slider-horizontal"
import { FadeIn } from "@/components/motion"

export type MarqueePhoto = {
  id: string
  title: string
  src: string
}

function ensureMinItems(items: MarqueePhoto[], minCount: number): MarqueePhoto[] {
  if (items.length === 0) return []
  const out: MarqueePhoto[] = []
  let round = 0
  while (out.length < minCount) {
    for (const item of items) {
      out.push({
        ...item,
        id: round === 0 ? item.id : `${item.id}-r${round}`,
      })
      if (out.length >= minCount && round > 0) break
    }
    round += 1
    if (round > 12) break
  }
  return out
}

export function GaleriMarqueeSection({ photos }: { photos: MarqueePhoto[] }) {
  if (photos.length === 0) return null

  // Bagi ke 2 baris agar baris atas & bawah menampilkan variasi berbeda jika foto cukup
  const half = Math.ceil(photos.length / 2)
  const firstHalf = photos.length >= 6 ? photos.slice(0, half) : photos
  const secondHalf =
    photos.length >= 6 ? photos.slice(half) : [...photos].reverse()

  const row1 = ensureMinItems(firstHalf, 8)
  const row2 = ensureMinItems(secondHalf, 8)

  return (
    <section className="overflow-hidden border-t border-border bg-background py-16 sm:py-20 lg:py-24">
      <div className="container mx-auto max-w-6xl px-4 sm:px-6">
        <FadeIn className="mb-10 flex flex-col justify-between gap-4 border-b border-border pb-6 md:flex-row md:items-end">
          <div>
            <h2 className="text-3xl font-extrabold tracking-[-0.025em] text-foreground sm:text-4xl">
              Dokumentasi kegiatan
            </h2>
            <p className="mt-2 text-sm text-muted-foreground sm:text-base">
              Potret kebersamaan pemuda dan warga dalam kegiatan Masjid At-Ta&apos;awun.
            </p>
          </div>
          <Link
            href="/galeri"
            className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
          >
            Buka galeri lengkap <ArrowRight className="size-4" />
          </Link>
        </FadeIn>
      </div>

      {/* Edge-to-edge dual-row infinite slider with soft side fade */}
      <div className="relative">
        <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-12 bg-gradient-to-r from-background to-transparent sm:w-24" />
        <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-12 bg-gradient-to-l from-background to-transparent sm:w-24" />

        <div className="flex flex-col gap-4">
          <InfiniteSlider direction="horizontal" gap={16} duration={36} durationOnHover={70}>
            {row1.map((photo) => (
              <Link
                key={photo.id}
                href="/galeri"
                className="group relative aspect-[4/3] w-[200px] shrink-0 overflow-hidden rounded-xl border border-border bg-secondary sm:w-[240px]"
              >
                <img
                  src={photo.src}
                  alt={photo.title}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
              </Link>
            ))}
          </InfiniteSlider>

          <InfiniteSlider
            direction="horizontal"
            gap={16}
            duration={40}
            durationOnHover={75}
            reverse
          >
            {row2.map((photo) => (
              <Link
                key={photo.id}
                href="/galeri"
                className="group relative aspect-[4/3] w-[200px] shrink-0 overflow-hidden rounded-xl border border-border bg-secondary sm:w-[240px]"
              >
                <img
                  src={photo.src}
                  alt={photo.title}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
              </Link>
            ))}
          </InfiniteSlider>
        </div>
      </div>
    </section>
  )
}
