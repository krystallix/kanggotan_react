import type { Metadata } from "next"
import Layout from "@/components/layout/home-layout"
import Link from "next/link"
import { ArrowRight, CalendarDays, Newspaper, User } from "lucide-react"
import { FadeIn, StaggerChildren, StaggerItem } from "@/components/motion"
import { getArtikelPublished } from "@/lib/supabase/queries-server"
import { SITE_URL } from "@/lib/site"

export const revalidate = 120

export const metadata: Metadata = {
  title: "Berita & Tulisan",
  description: "Tulisan, kabar kegiatan, dan cerita warga RISMA Kanggotan Lor.",
  alternates: { canonical: `${SITE_URL}/blog` },
}

export default async function BlogPage() {
  const artikelList = await getArtikelPublished()

  return (
    <Layout>
      <div className="py-12 sm:py-16">
        <FadeIn className="mb-10 border-b border-border pb-6">
          <h1 className="text-4xl font-extrabold tracking-[-0.025em] text-foreground sm:text-5xl">
            Berita &amp; tulisan
          </h1>
          <p className="mt-3 max-w-[54ch] text-base text-muted-foreground">
            Kabar kegiatan, pengumuman, dan tulisan dari Remaja Masjid At-Ta&apos;awun Kanggotan Lor.
          </p>
        </FadeIn>

        {artikelList.length === 0 ? (
          <FadeIn>
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card/60 px-6 py-16 text-center">
              <Newspaper className="mb-3 size-10 text-muted-foreground/45" />
              <h2 className="text-lg font-bold text-foreground">
                Belum ada tulisan yang dipublikasikan
              </h2>
              <p className="mt-1.5 max-w-md text-sm text-muted-foreground">
                Berita dan catatan kegiatan RISMA akan tampil di sini setelah dipublikasikan oleh pengurus.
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
          <StaggerChildren stagger={0.06} className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {artikelList.map((artikel) => {
              const dateStr = artikel.published_at || artikel.created_at
              const formattedDate = dateStr
                ? new Date(dateStr).toLocaleDateString("id-ID", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })
                : null

              return (
                <StaggerItem key={artikel.id}>
                  <Link
                    href={`/blog/${artikel.slug}`}
                    className="group flex h-full flex-col overflow-hidden rounded-xl border border-border bg-card transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md hover:shadow-primary/[0.05]"
                  >
                    {artikel.cover_url && (
                      <div className="aspect-[16/10] w-full overflow-hidden bg-secondary">
                        <img
                          src={artikel.cover_url}
                          alt={artikel.judul}
                          loading="lazy"
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                      </div>
                    )}
                    <div className="flex flex-1 flex-col justify-between p-5">
                      <div>
                        <div className="mb-2.5 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                          {formattedDate && (
                            <span className="inline-flex items-center gap-1">
                              <CalendarDays className="size-3.5 text-primary/75" />
                              {formattedDate}
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1">
                            <User className="size-3.5 text-primary/75" />
                            {artikel.penulis}
                          </span>
                        </div>
                        <h2 className="text-lg font-bold leading-snug tracking-tight text-foreground transition-colors group-hover:text-primary">
                          {artikel.judul}
                        </h2>
                        {artikel.ringkasan && (
                          <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-muted-foreground">
                            {artikel.ringkasan}
                          </p>
                        )}
                      </div>
                      <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
                        Baca selengkapnya
                        <ArrowRight className="size-3.5 transition-transform duration-200 group-hover:translate-x-1" />
                      </span>
                    </div>
                  </Link>
                </StaggerItem>
              )
            })}
          </StaggerChildren>
        )}
      </div>
    </Layout>
  )
}
