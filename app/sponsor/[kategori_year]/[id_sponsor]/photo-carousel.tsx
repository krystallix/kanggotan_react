"use client"

import { useEffect, useRef, useState } from "react"
import { AnimatePresence, motion } from "framer-motion"
import { ChevronLeft, ChevronRight, X } from "lucide-react"

export function PhotoCarousel({ photos, nama }: { photos: string[]; nama: string }) {
  const [index, setIndex] = useState(0)
  const [open, setOpen] = useState(false)
  const [paused, setPaused] = useState(false)
  const total = photos.length
  const cardThumbRefs = useRef<(HTMLButtonElement | null)[]>([])
  const overlayThumbRefs = useRef<(HTMLButtonElement | null)[]>([])
  const touchStartX = useRef<number | null>(null)

  useEffect(() => {
    if (paused || open || total <= 1) return
    const t = setInterval(() => setIndex((i) => (i + 1) % total), 4000)
    return () => clearInterval(t)
  }, [paused, open, total])

  useEffect(() => {
    cardThumbRefs.current[index]?.scrollIntoView({
      behavior: "smooth",
      inline: "center",
      block: "nearest",
    })
    overlayThumbRefs.current[index]?.scrollIntoView({
      behavior: "smooth",
      inline: "center",
      block: "nearest",
    })
  }, [index])

  useEffect(() => {
    if (!open) return
    const handler = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") setIndex((i) => (i - 1 + total) % total)
      if (e.key === "ArrowRight") setIndex((i) => (i + 1) % total)
      if (e.key === "Escape") setOpen(false)
    }
    window.addEventListener("keydown", handler)
    document.body.style.overflow = "hidden"
    return () => {
      window.removeEventListener("keydown", handler)
      document.body.style.overflow = ""
    }
  }, [open, total])

  const go = (next: number) => setIndex(((next % total) + total) % total)

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null
  }

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null || total <= 1) return
    const deltaX = (e.changedTouches[0]?.clientX ?? 0) - touchStartX.current
    if (Math.abs(deltaX) > 40) {
      go(deltaX > 0 ? index - 1 : index + 1)
    }
    touchStartX.current = null
  }

  return (
    <>
      <div
        className="relative aspect-[4/3] w-full overflow-hidden bg-foreground/95"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.img
            key={photos[index]}
            src={photos[index]}
            alt={`${nama} foto ${index + 1}`}
            initial={{ opacity: 0, scale: 1.02 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="h-full w-full cursor-zoom-in object-cover"
            onClick={() => setOpen(true)}
          />
        </AnimatePresence>

        {total > 1 && (
          <>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                go(index - 1)
              }}
              aria-label="Foto sebelumnya"
              className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-black/50 p-2 text-white backdrop-blur-sm transition-all hover:bg-black/75 active:scale-95"
            >
              <ChevronLeft className="size-5" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                go(index + 1)
              }}
              aria-label="Foto berikutnya"
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-black/50 p-2 text-white backdrop-blur-sm transition-all hover:bg-black/75 active:scale-95"
            >
              <ChevronRight className="size-5" />
            </button>
            <span className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-black/55 px-3 py-1 font-mono text-[11px] font-bold tabular-nums text-white backdrop-blur-sm">
              {index + 1} / {total}
            </span>
          </>
        )}
      </div>

      {total > 1 && (
        <div className="no-scrollbar flex gap-2 overflow-x-auto px-4 py-3">
          {photos.map((photo, i) => (
            <button
              key={i}
              type="button"
              aria-label={`Lihat foto ${i + 1}`}
              onClick={() => setIndex(i)}
              ref={(el) => {
                cardThumbRefs.current[i] = el
              }}
              className={`shrink-0 overflow-hidden rounded-xl border-2 transition-all duration-200 ${
                i === index
                  ? "border-primary opacity-100"
                  : "border-transparent opacity-55 hover:opacity-100"
              }`}
            >
              <img
                src={photo}
                alt={`${nama} thumbnail ${i + 1}`}
                loading="lazy"
                className="size-14 object-cover"
              />
            </button>
          ))}
        </div>
      )}

      <AnimatePresence>
        {open && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={`Galeri foto ${nama}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-[100] flex flex-col bg-black/90 backdrop-blur-md"
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
          >
            <div className="flex items-center justify-between p-4">
              <span className="text-xs font-bold uppercase tracking-widest text-white/75">
                {nama} · {index + 1}/{total}
              </span>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Tutup galeri"
                className="rounded-full bg-white/10 p-2.5 text-white transition-colors hover:bg-white/25 active:scale-95"
              >
                <X className="size-5" />
              </button>
            </div>

            <div className="relative flex flex-1 items-center justify-center px-4 pb-4">
              {total > 1 && (
                <button
                  type="button"
                  onClick={() => go(index - 1)}
                  aria-label="Foto sebelumnya"
                  className="absolute left-3 z-10 rounded-full bg-white/10 p-2.5 text-white transition-colors hover:bg-white/25 active:scale-95 sm:left-6"
                >
                  <ChevronLeft className="size-6" />
                </button>
              )}
              <AnimatePresence mode="wait" initial={false}>
                <motion.img
                  key={photos[index]}
                  src={photos[index]}
                  alt={`${nama} foto ${index + 1}`}
                  initial={{ opacity: 0, scale: 0.97 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.97 }}
                  transition={{ duration: 0.22 }}
                  className="max-h-[70vh] max-w-[88vw] rounded-2xl object-contain"
                />
              </AnimatePresence>
              {total > 1 && (
                <button
                  type="button"
                  onClick={() => go(index + 1)}
                  aria-label="Foto berikutnya"
                  className="absolute right-3 z-10 rounded-full bg-white/10 p-2.5 text-white transition-colors hover:bg-white/25 active:scale-95 sm:right-6"
                >
                  <ChevronRight className="size-6" />
                </button>
              )}
            </div>

            {total > 1 && (
              <div className="no-scrollbar flex justify-center gap-2 overflow-x-auto px-4 pb-6">
                {photos.map((photo, i) => (
                  <button
                    key={i}
                    type="button"
                    aria-label={`Lihat foto ${i + 1}`}
                    onClick={() => setIndex(i)}
                    ref={(el) => {
                      overlayThumbRefs.current[i] = el
                    }}
                    className={`shrink-0 overflow-hidden rounded-xl border-2 transition-all duration-200 ${
                      i === index
                        ? "border-white opacity-100"
                        : "border-transparent opacity-50 hover:opacity-100"
                    }`}
                  >
                    <img
                      src={photo}
                      alt={`${nama} thumbnail ${i + 1}`}
                      loading="lazy"
                      className="size-16 object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
