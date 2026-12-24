import Layout from "@/components/layout/home-layout"
import { getKategoriAll, getSponsorById } from "@/lib/supabase/queries-server"
import { slugify, kategoriYearSegment } from "@/lib/slug"
import { notFound } from "next/navigation"
import { ArrowUpRight, ChevronLeft, Phone } from "lucide-react"
import Link from "next/link"
import type { Metadata } from "next"
import { FadeIn } from "@/components/motion"
import { PhotoCarousel } from "./photo-carousel"
import { sponsorLinkIcon } from "@/lib/sponsor-link-icon"
import { SITE_URL } from "@/lib/site"
import { sanitizeUrl } from "@/lib/utils"

export const revalidate = 300

type PageProps = {
  params: Promise<{ kategori_year: string; id_sponsor: string }>
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { kategori_year, id_sponsor } = await params
  const sponsorId = Number(id_sponsor)
  if (!Number.isFinite(sponsorId)) return { title: "Sponsor", robots: { index: false } }

  const [sponsor, kategoriList] = await Promise.all([
    getSponsorById(sponsorId),
    getKategoriAll(),
  ])
  if (!sponsor) return { title: "Sponsor", robots: { index: false } }

  const lastDash = kategori_year.lastIndexOf("-")
  const year = Number(kategori_year.slice(lastDash + 1))
  const slugPart = lastDash > 0 ? kategori_year.slice(0, lastDash) : ""
  const kategori = slugPart ? kategoriList.find((k) => slugify(k.name) === slugPart) : undefined

  return {
    title: sponsor.nama,
    description: sponsor.deskripsi
      ? `${sponsor.nama} — sponsor kegiatan ${kategori?.name ?? ""} ${year}. ${sponsor.deskripsi}`
      : `Sponsor ${kategori?.name ?? ""} ${year} yang mendukung kegiatan RISMA Kanggotan Lor — ${sponsor.nama}.`,
    alternates: { canonical: `${SITE_URL}/sponsor/${kategori_year}/${id_sponsor}` },
    openGraph: {
      title: `${sponsor.nama} — Sponsor RISMA Kanggotan`,
      description:
        sponsor.deskripsi ??
        `Sponsor kegiatan ${kategori?.name ?? ""} ${year} RISMA Kanggotan Lor.`,
      url: `${SITE_URL}/sponsor/${kategori_year}/${id_sponsor}`,
      type: "website",
      images: [
        {
          url: `${SITE_URL}/og/${kategori_year}/${id_sponsor}`,
          width: 1200,
          height: 630,
          alt: sponsor.nama,
        },
      ],
    },
  }
}

export default async function SponsorDetailPage({ params }: PageProps) {
  const { kategori_year, id_sponsor } = await params
  const sponsorId = Number(id_sponsor)
  if (!Number.isFinite(sponsorId)) notFound()

  const lastDash = kategori_year.lastIndexOf("-")
  if (lastDash <= 0) notFound()
  const year = Number(kategori_year.slice(lastDash + 1))
  const slugPart = kategori_year.slice(0, lastDash)
  if (!Number.isFinite(year)) notFound()

  const [kategoriList, sponsor] = await Promise.all([
    getKategoriAll(),
    getSponsorById(sponsorId),
  ])

  if (!sponsor) notFound()
  const kategori = kategoriList.find((k) => slugify(k.name) === slugPart)
  if (!kategori) notFound()

  if (sponsor.year !== year || sponsor.kategori_id !== kategori.id) notFound()

  const safeLinks = sponsor.links
    .map((link) => {
      const safeHref = sanitizeUrl(link.url)
      return safeHref ? { ...link, url: safeHref } : null
    })
    .filter((item): item is { title: string; url: string } => item !== null)

  return (
    <Layout>
      <div className="py-6 sm:py-10">
        <FadeIn className="mb-5 flex flex-wrap items-center gap-2">
          <Link
            href={`/sponsors/${kategoriYearSegment(kategori.name, year)}`}
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-4 py-2 text-xs font-semibold text-foreground shadow-sm transition-all duration-200 hover:border-primary/40 hover:text-primary active:scale-95"
          >
            <ChevronLeft className="size-4" />
            Semua Sponsor
          </Link>
        </FadeIn>

        <FadeIn delay={0.05} className="mx-auto max-w-md">
          <div className="overflow-hidden rounded-3xl border border-border bg-card shadow-lg shadow-primary/[0.04]">
            {sponsor.photos.length > 0 && (
              <PhotoCarousel photos={sponsor.photos} nama={sponsor.nama} />
            )}

            <div className="flex flex-col items-center px-5 py-5 text-center sm:px-6">
              {sponsor.logo_url ? (
                <div className="flex size-20 items-center justify-center overflow-hidden rounded-2xl border border-border/60 bg-secondary/50 p-2">
                  <img
                    src={sponsor.logo_url}
                    alt={sponsor.nama}
                    className="max-h-full max-w-full object-contain"
                  />
                </div>
              ) : (
                <div className="flex size-20 items-center justify-center rounded-2xl bg-primary/10 text-3xl font-black text-primary">
                  {sponsor.nama.charAt(0).toUpperCase()}
                </div>
              )}

              <h1 className="mt-3.5 text-2xl font-extrabold tracking-tight text-foreground">
                {sponsor.nama}
              </h1>

              <p className="mt-1 text-xs font-semibold text-primary">
                Sponsor {kategori.name} {year}
              </p>

              {sponsor.deskripsi && (
                <p className="mt-3 max-w-sm text-sm leading-relaxed text-muted-foreground">
                  {sponsor.deskripsi}
                </p>
              )}
            </div>

            <div className="space-y-3 px-5 pb-6 sm:px-6">
              {sponsor.phone && (
                <a
                  href={`tel:${sponsor.phone.replace(/[^\d+]/g, "")}`}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-primary px-5 py-3.5 text-sm font-bold text-primary-foreground shadow-md shadow-primary/20 transition-all duration-200 hover:-translate-y-0.5 hover:bg-primary/90 active:scale-[0.98]"
                >
                  <Phone className="size-4" />
                  {sponsor.phone}
                </a>
              )}

              {safeLinks.length > 0 && (
                <div className="space-y-2.5">
                  {safeLinks.map((link, index) => (
                    <a
                      key={`${link.url}-${index}`}
                      href={link.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group flex w-full items-center justify-between gap-3 rounded-2xl border border-border bg-secondary/40 px-5 py-3.5 text-sm font-semibold text-foreground transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:bg-secondary active:scale-[0.98]"
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        {sponsorLinkIcon(
                          link.title,
                          link.url,
                          "size-4 shrink-0 text-primary"
                        )}
                        <span className="truncate">{link.title}</span>
                      </span>
                      <ArrowUpRight className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-primary" />
                    </a>
                  ))}
                </div>
              )}
            </div>
          </div>

          <p className="mt-6 text-center text-xs font-semibold tracking-wider text-muted-foreground">
            Terima kasih telah mendukung kegiatan RISMA Kanggotan Lor.
          </p>
        </FadeIn>
      </div>
    </Layout>
  )
}
