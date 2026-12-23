import Layout from "@/components/layout/home-layout"
import { getKategoriAll, getSponsorsByYearKategori } from "@/lib/supabase/queries-server"
import { slugify, kategoriYearSegment } from "@/lib/slug"
import { notFound } from "next/navigation"
import { ArrowRight } from "lucide-react"
import Link from "next/link"
import type { Metadata } from "next"
import { FadeIn, StaggerChildren, StaggerItem } from "@/components/motion"
import { SITE_URL } from "@/lib/site"

export const revalidate = 300

type PageProps = {
  params: Promise<{ kategori_year: string }>
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { kategori_year } = await params
  const lastDash = kategori_year.lastIndexOf("-")
  const year = Number(kategori_year.slice(lastDash + 1))
  const slugPart = lastDash > 0 ? kategori_year.slice(0, lastDash) : ""
  const kategoriList = await getKategoriAll()
  const kategori = slugPart ? kategoriList.find((k) => slugify(k.name) === slugPart) : undefined
  return {
    title: kategori ? `Sponsor ${kategori.name} ${year}` : "Sponsor Kegiatan",
    description: kategori
      ? `Daftar sponsor ${kategori.name} ${year} yang mendukung kegiatan RISMA Kanggotan Lor.`
      : "Sponsor yang mendukung kegiatan RISMA Kanggotan Lor.",
    alternates: { canonical: `${SITE_URL}/sponsors/${kategori_year}` },
    openGraph: {
      title: kategori
        ? `Sponsor ${kategori.name} ${year} — RISMA Kanggotan`
        : "Sponsor Kegiatan — RISMA Kanggotan",
      description: kategori
        ? `Daftar sponsor ${kategori.name} ${year} yang mendukung kegiatan RISMA Kanggotan Lor.`
        : "Sponsor yang mendukung kegiatan RISMA Kanggotan Lor.",
      url: `${SITE_URL}/sponsors/${kategori_year}`,
      type: "website",
      images: [{ url: `${SITE_URL}/og`, width: 1200, height: 630 }],
    },
  }
}

export default async function SponsorListPage({ params }: PageProps) {
  const { kategori_year } = await params

  const lastDash = kategori_year.lastIndexOf("-")
  if (lastDash <= 0) notFound()
  const year = Number(kategori_year.slice(lastDash + 1))
  const slugPart = kategori_year.slice(0, lastDash)
  if (!Number.isFinite(year)) notFound()

  const kategoriList = await getKategoriAll()
  const kategori = kategoriList.find((k) => slugify(k.name) === slugPart)
  if (!kategori) notFound()

  const sponsorList = await getSponsorsByYearKategori(year, kategori.id)
  const segment = kategoriYearSegment(kategori.name, year)

  return (
    <Layout>
      <div className="py-10 sm:py-14">
        <FadeIn className="mb-10">
          <p className="mb-2 text-sm font-semibold text-primary">
            Sponsor kegiatan
          </p>
          <h1 className="text-4xl font-extrabold tracking-[-0.025em] text-foreground sm:text-5xl">
            {kategori.name} {year}
          </h1>
          <p className="mt-3 max-w-[54ch] text-base text-muted-foreground">
            Terima kasih kepada seluruh sponsor yang turut mendukung kesuksesan kegiatan RISMA tahun {year}.
          </p>
        </FadeIn>

        {sponsorList.length === 0 ? (
          <FadeIn delay={0.08}>
            <div className="rounded-3xl border border-dashed border-border bg-card/50 py-16 text-center text-sm text-muted-foreground">
              Belum ada sponsor untuk kategori ini.
            </div>
          </FadeIn>
        ) : (
          <StaggerChildren stagger={0.05} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {sponsorList.map((sponsor) => (
              <StaggerItem key={sponsor.id}>
                <Link
                  href={`/sponsor/${segment}/${sponsor.id}`}
                  className="group flex h-full items-center gap-4 rounded-2xl border border-border bg-card p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/35 hover:shadow-lg hover:shadow-primary/[0.06] active:scale-[0.99]"
                >
                  {sponsor.logo_url ? (
                    <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-border/60 bg-secondary/50 p-2">
                      <img
                        src={sponsor.logo_url}
                        alt={sponsor.nama}
                        loading="lazy"
                        className="max-h-full max-w-full object-contain transition-transform duration-300 group-hover:scale-105"
                      />
                    </div>
                  ) : (
                    <div className="flex size-16 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-xl font-black text-primary">
                      {sponsor.nama.charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <h2 className="truncate text-sm font-bold text-foreground transition-colors group-hover:text-primary">
                      {sponsor.nama}
                    </h2>
                    {sponsor.deskripsi && (
                      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                        {sponsor.deskripsi}
                      </p>
                    )}
                  </div>
                  <ArrowRight className="size-4 shrink-0 text-muted-foreground transition-all duration-200 group-hover:translate-x-0.5 group-hover:text-primary" />
                </Link>
              </StaggerItem>
            ))}
          </StaggerChildren>
        )}
      </div>
    </Layout>
  )
}
