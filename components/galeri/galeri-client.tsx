"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import {
  ArrowRight,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FolderOpen,
  Images,
  Loader2,
  X,
} from "lucide-react"
import { FadeIn } from "@/components/motion"
import type { DriveImageFile } from "@/lib/google-drive"

export type ResolvedGaleriEntry = {
  id: number
  judul: string
  deskripsi: string | null
  kategori: string | null
  tanggal: string | null
  kind: "photo" | "drive-album"
  coverUrl: string | null
  fullUrl: string | null
  driveFolderUrl: string | null
  photos: DriveImageFile[]
}

type LightboxState = {
  title: string
  photos: Array<{
    id: string
    name: string
    thumbUrl?: string | null
    fullUrl: string
    viewUrl?: string | null
  }>
  index: number
}

function formatDateId(dateStr: string | null) {
  if (!dateStr) return ""
  const d = new Date(`${dateStr}T00:00:00`)
  if (Number.isNaN(d.getTime())) return ""
  return d.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  })
}

export function GaleriClient({ items }: { items: ResolvedGaleriEntry[] }) {
  const [selectedKategori, setSelectedKategori] = useState<string>("all")
  const [activeAlbum, setActiveAlbum] = useState<ResolvedGaleriEntry | null>(null)
  const [lightbox, setLightbox] = useState<LightboxState | null>(null)
  const [loadedUrls, setLoadedUrls] = useState<Record<string, boolean>>({})
  const [failedUrls, setFailedUrls] = useState<Record<string, boolean>>({})

  const kategoriList = useMemo(() => {
    const set = new Set<string>()
    for (const item of items) {
      if (item.kategori?.trim()) set.add(item.kategori.trim())
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, "id"))
  }, [items])

  const filtered = useMemo(() => {
    if (selectedKategori === "all") return items
    return items.filter((item) => item.kategori?.trim() === selectedKategori)
  }, [items, selectedKategori])

  useEffect(() => {
    if (!lightbox && !activeAlbum) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (lightbox) setLightbox(null)
        else if (activeAlbum) setActiveAlbum(null)
      } else if (lightbox && lightbox.photos.length > 1) {
        if (e.key === "ArrowRight") {
          setLightbox((prev) =>
            prev
              ? { ...prev, index: (prev.index + 1) % prev.photos.length }
              : null
          )
        } else if (e.key === "ArrowLeft") {
          setLightbox((prev) =>
            prev
              ? {
                  ...prev,
                  index:
                    (prev.index - 1 + prev.photos.length) % prev.photos.length,
                }
              : null
          )
        }
      }
    }
    window.addEventListener("keydown", handleKey)
    return () => window.removeEventListener("keydown", handleKey)
  }, [lightbox, activeAlbum])

  useEffect(() => {
    if (!lightbox || lightbox.photos.length <= 1) return
    const total = lightbox.photos.length
    const nextPhoto = lightbox.photos[(lightbox.index + 1) % total]
    const prevPhoto = lightbox.photos[(lightbox.index - 1 + total) % total]
    for (const candidate of [nextPhoto, prevPhoto]) {
      if (!candidate?.fullUrl || loadedUrls[candidate.fullUrl]) continue
      const img = new window.Image()
      img.referrerPolicy = "no-referrer"
      img.src = candidate.fullUrl
      img.onload = () => {
        setLoadedUrls((prev) =>
          prev[candidate.fullUrl] ? prev : { ...prev, [candidate.fullUrl]: true }
        )
      }
    }
  }, [lightbox, loadedUrls])

  if (items.length === 0) {
    return (
      <FadeIn>
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card/60 px-6 py-16 text-center">
          <Images className="mb-3 size-10 text-muted-foreground/45" />
          <h2 className="text-lg font-bold text-foreground">
            Belum ada dokumentasi foto
          </h2>
          <p className="mt-1.5 max-w-md text-sm text-muted-foreground">
            Foto kegiatan RISMA akan ditampilkan di sini setelah diunggah oleh pengurus melalui dashboard.
          </p>
          <Link
            href="/kegiatan"
            className="mt-6 inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Lihat agenda kegiatan <ArrowRight className="size-4" />
          </Link>
        </div>
      </FadeIn>
    )
  }

  const openSinglePhoto = (item: ResolvedGaleriEntry) => {
    if (!item.fullUrl) return
    setLightbox({
      title: item.judul,
      photos: [
        {
          id: String(item.id),
          name: item.judul,
          thumbUrl: item.coverUrl,
          fullUrl: item.fullUrl,
          viewUrl: null,
        },
      ],
      index: 0,
    })
  }

  const openAlbumPhoto = (album: ResolvedGaleriEntry, index: number) => {
    setLightbox({
      title: album.judul,
      photos: album.photos.map((p) => ({
        id: p.id,
        name: p.name,
        thumbUrl: p.thumbUrl,
        fullUrl: p.fullUrl,
        viewUrl: p.viewUrl,
      })),
      index,
    })
  }

  const currentLightboxPhoto = lightbox ? lightbox.photos[lightbox.index] : null
  const isCurrentLoaded = currentLightboxPhoto
    ? Boolean(loadedUrls[currentLightboxPhoto.fullUrl])
    : false
  const isCurrentFailed = currentLightboxPhoto
    ? Boolean(failedUrls[currentLightboxPhoto.fullUrl])
    : false

  return (
    <>
      {kategoriList.length > 1 && (
        <div className="no-scrollbar mb-8 flex items-center gap-1.5 overflow-x-auto">
          <button
            type="button"
            onClick={() => setSelectedKategori("all")}
            className={`shrink-0 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-all ${
              selectedKategori === "all"
                ? "bg-primary text-primary-foreground shadow-sm shadow-primary/20"
                : "text-muted-foreground hover:bg-muted hover:text-foreground"
            }`}
          >
            Semua
          </button>
          {kategoriList.map((kat) => (
            <button
              key={kat}
              type="button"
              onClick={() => setSelectedKategori(kat)}
              className={`shrink-0 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-all ${
                selectedKategori === kat
                  ? "bg-primary text-primary-foreground shadow-sm shadow-primary/20"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              {kat}
            </button>
          ))}
        </div>
      )}

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((item) => {
          const isAlbum = item.kind === "drive-album"
          return (
            <figure
              key={item.id}
              onClick={() => {
                if (isAlbum) {
                  if (item.photos.length > 0) setActiveAlbum(item)
                  else if (item.driveFolderUrl) {
                    window.open(item.driveFolderUrl, "_blank", "noopener,noreferrer")
                  }
                } else {
                  openSinglePhoto(item)
                }
              }}
              className="group cursor-pointer overflow-hidden rounded-xl border border-border bg-card transition-colors hover:border-primary/40"
            >
              <div className="relative aspect-[4/3] w-full overflow-hidden bg-secondary">
                {item.coverUrl ? (
                  <img
                    src={item.coverUrl}
                    alt={item.judul}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-muted-foreground/60">
                    <FolderOpen className="size-10" />
                    <span className="text-xs font-medium">
                      {isAlbum ? "Folder Google Drive" : "Foto"}
                    </span>
                  </div>
                )}

                {isAlbum && (
                  <div className="absolute right-2.5 bottom-2.5 inline-flex items-center gap-1.5 rounded-lg bg-background/90 px-2.5 py-1 text-[11px] font-semibold text-foreground shadow-sm backdrop-blur-md">
                    <Images className="size-3.5 text-primary" />
                    <span>
                      {item.photos.length > 0
                        ? `${item.photos.length} foto`
                        : "Album Drive"}
                    </span>
                  </div>
                )}
              </div>

              <figcaption className="p-4">
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                  {item.kategori ? (
                    <span className="rounded bg-secondary px-2 py-0.5 font-medium text-primary">
                      {item.kategori}
                    </span>
                  ) : (
                    <span />
                  )}
                  {item.tanggal && (
                    <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                      <CalendarDays className="size-3" />
                      {formatDateId(item.tanggal)}
                    </span>
                  )}
                </div>
                <h2 className="text-sm font-bold text-foreground transition-colors group-hover:text-primary">
                  {item.judul}
                </h2>
                {item.deskripsi && (
                  <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                    {item.deskripsi}
                  </p>
                )}
              </figcaption>
            </figure>
          )
        })}
      </div>

      {/* Album Modal (Google Drive Folder) */}
      {activeAlbum && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 backdrop-blur-sm sm:p-6"
          onClick={() => setActiveAlbum(null)}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-border bg-background shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-border px-5 py-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="truncate text-lg font-bold text-foreground">
                    {activeAlbum.judul}
                  </h3>
                  <span className="rounded-md bg-secondary px-2 py-0.5 font-mono text-xs font-semibold text-muted-foreground">
                    {activeAlbum.photos.length} foto
                  </span>
                </div>
                {activeAlbum.deskripsi && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    {activeAlbum.deskripsi}
                  </p>
                )}
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {activeAlbum.driveFolderUrl && (
                  <a
                    href={activeAlbum.driveFolderUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-semibold text-foreground transition-colors hover:border-primary/40 hover:text-primary"
                  >
                    <ExternalLink className="size-3.5" />
                    <span className="hidden sm:inline">Buka Drive</span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setActiveAlbum(null)}
                  aria-label="Tutup album"
                  className="inline-flex size-8 items-center justify-center rounded-lg border border-border text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <X className="size-4" />
                </button>
              </div>
            </div>

            <div className="overflow-y-auto p-4 sm:p-5">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                {activeAlbum.photos.map((photo, idx) => (
                  <button
                    key={photo.id}
                    type="button"
                    onClick={() => openAlbumPhoto(activeAlbum, idx)}
                    className="group relative aspect-square overflow-hidden rounded-lg border border-border bg-secondary text-left"
                  >
                    <img
                      src={photo.thumbUrl}
                      alt={photo.name}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Fullscreen Photo Lightbox */}
      {lightbox && currentLightboxPhoto && (
        <div
          className="fixed inset-0 z-[60] flex flex-col bg-black/92 p-4 backdrop-blur-sm"
          onClick={() => setLightbox(null)}
        >
          <div
            className="flex items-center justify-between gap-3 text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{lightbox.title}</p>
              {lightbox.photos.length > 1 && (
                <p className="font-mono text-xs text-white/65">
                  {lightbox.index + 1} / {lightbox.photos.length}
                </p>
              )}
            </div>
            <div className="flex items-center gap-2">
              {currentLightboxPhoto.viewUrl && (
                <a
                  href={currentLightboxPhoto.viewUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-white/20"
                >
                  <ExternalLink className="size-3.5" />
                  Buka asli
                </a>
              )}
              <button
                type="button"
                onClick={() => setLightbox(null)}
                aria-label="Tutup pratinjau"
                className="inline-flex size-9 items-center justify-center rounded-lg bg-white/10 text-white hover:bg-white/20"
              >
                <X className="size-5" />
              </button>
            </div>
          </div>

          <div
            className="relative flex min-h-0 flex-1 items-center justify-center py-4"
            onClick={(e) => e.stopPropagation()}
          >
            {lightbox.photos.length > 1 && (
              <button
                type="button"
                aria-label="Foto sebelumnya"
                onClick={() =>
                  setLightbox((prev) =>
                    prev
                      ? {
                          ...prev,
                          index:
                            (prev.index - 1 + prev.photos.length) %
                            prev.photos.length,
                        }
                      : null
                  )
                }
                className="absolute left-0 z-10 inline-flex size-10 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20 sm:left-2"
              >
                <ChevronLeft className="size-5" />
              </button>
            )}

            <div className="relative flex h-full w-full items-center justify-center px-12 sm:px-16">
              {/* Thumbnail blur placeholder + loading spinner saat foto resolusi tinggi sedang dimuat */}
              {!isCurrentLoaded && !isCurrentFailed && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  {currentLightboxPhoto.thumbUrl && (
                    <img
                      src={currentLightboxPhoto.thumbUrl}
                      alt=""
                      aria-hidden
                      referrerPolicy="no-referrer"
                      className="max-h-full max-w-full scale-[0.99] rounded-lg object-contain opacity-45 blur-sm"
                    />
                  )}
                  <div className="absolute inline-flex items-center gap-2 rounded-full bg-black/70 px-4 py-2 text-xs font-medium text-white shadow-lg ring-1 ring-white/15 backdrop-blur-md">
                    <Loader2 className="size-4 animate-spin text-white" />
                    <span>Memuat foto...</span>
                  </div>
                </div>
              )}

              {isCurrentFailed ? (
                <div className="flex flex-col items-center gap-2 rounded-xl bg-white/10 px-6 py-5 text-center text-white">
                  <Images className="size-7 text-white/60" />
                  <p className="text-sm font-medium">Gagal memuat foto</p>
                  {currentLightboxPhoto.viewUrl && (
                    <a
                      href={currentLightboxPhoto.viewUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-1 inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-3 py-1.5 text-xs font-semibold hover:bg-white/25"
                    >
                      <ExternalLink className="size-3.5" />
                      Buka di Google Drive
                    </a>
                  )}
                </div>
              ) : (
                <img
                  key={currentLightboxPhoto.fullUrl}
                  src={currentLightboxPhoto.fullUrl}
                  alt={currentLightboxPhoto.name}
                  referrerPolicy="no-referrer"
                  onLoad={() =>
                    setLoadedUrls((prev) =>
                      prev[currentLightboxPhoto.fullUrl]
                        ? prev
                        : { ...prev, [currentLightboxPhoto.fullUrl]: true }
                    )
                  }
                  onError={() =>
                    setFailedUrls((prev) =>
                      prev[currentLightboxPhoto.fullUrl]
                        ? prev
                        : { ...prev, [currentLightboxPhoto.fullUrl]: true }
                    )
                  }
                  className={`max-h-full max-w-full rounded-lg object-contain transition-opacity duration-200 ${
                    isCurrentLoaded ? "opacity-100" : "opacity-0"
                  }`}
                />
              )}
            </div>

            {lightbox.photos.length > 1 && (
              <button
                type="button"
                aria-label="Foto berikutnya"
                onClick={() =>
                  setLightbox((prev) =>
                    prev
                      ? {
                          ...prev,
                          index: (prev.index + 1) % prev.photos.length,
                        }
                      : null
                  )
                }
                className="absolute right-0 z-10 inline-flex size-10 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20 sm:right-2"
              >
                <ChevronRight className="size-5" />
              </button>
            )}
          </div>
        </div>
      )}
    </>
  )
}
