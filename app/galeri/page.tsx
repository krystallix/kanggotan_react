import type { Metadata } from "next"
import Layout from "@/components/layout/home-layout"
import Link from "next/link"
import { ArrowRight, CalendarDays, Images } from "lucide-react"
import { FadeIn, StaggerChildren, StaggerItem } from "@/components/motion"
import { getGaleriPublished } from "@/lib/supabase/queries-server"
import { SITE_URL } from "@/lib/site"

export const revalidate = 120

export const metadata: Metadata = {
  title: "Galeri Dokumentasi",
  description: "Dokumentasi foto kegiatan RISMA Kanggotan Lor Masjid At-Ta'awun.",
  alternates: { canonical: `${SITE_URL}/galeri` },
}

export default async function GaleriPage() {
  const galeriList = await getGaleriPublished()

  return (
    <Layout>
      <div className="py-12 sm:py-16">
        <FadeIn className="mb-10 border-b border-border pb-6">
          <h1 className="text-4xl font-extrabold tracking-[-0.025em] text-foreground sm:text-5xl">
            Galeri dokumentasi
          </h1>
          <p className="mt-3 max-w-[54ch] text-base text-muted-foreground">
            Arsip foto kegiatan keagamaan, sosial, dan kepemudaan RISMA Kanggotan Lor.
          </p>
        </FadeIn>

        {galeriList.length === 0 ? (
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
        ) : (
          <StaggerChildren stagger={0.05} className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {galeriList.map((item) => (
              <StaggerItem key={item.id}>
                <figure className="group overflow-hidden rounded-xl border border-border bg-card">
                  <div className="aspect-[4/3] w-full overflow-hidden bg-secondary">
                    <img
                      src={item.image_url}
                      alt={item.judul}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  </div>
                  <figcaption className="p-4">
                    <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                      {item.kategori && (
                        <span className="rounded bg-secondary px-2 py-0.5 font-medium text-primary">
                          {item.kategori}
                        </span>
                      )}
                      {item.tanggal && (
                        <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                          <CalendarDays className="size-3" />
                          {new Date(item.tanggal + "T00:00:00").toLocaleDateString("id-ID", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          })}
                        </span>
                      )}
                    </div>
                    <h2 className="text-sm font-bold text-foreground">{item.judul}</h2>
                    {item.deskripsi && (
                      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                        {item.deskripsi}
                      </p>
                    )}
                  </figcaption>
                </figure>
              </StaggerItem>
            ))}
          </StaggerChildren>
        )}
      </div>
    </Layout>
  )
}
