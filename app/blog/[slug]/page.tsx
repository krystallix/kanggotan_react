import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import Layout from "@/components/layout/home-layout"
import { FadeIn } from "@/components/motion"
import { getArtikelBySlug } from "@/lib/supabase/queries-server"
import { CalendarDays, ChevronLeft, User } from "lucide-react"
import { SITE_URL } from "@/lib/site"

export const revalidate = 120

type PageProps = {
  params: Promise<{ slug: string }>
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params
  const artikel = await getArtikelBySlug(slug)
  if (!artikel) return { title: "Artikel tidak ditemukan" }

  return {
    title: artikel.judul,
    description: artikel.ringkasan || artikel.konten.slice(0, 155),
    alternates: { canonical: `${SITE_URL}/blog/${artikel.slug}` },
  }
}

export default async function ArtikelDetailPage({ params }: PageProps) {
  const { slug } = await params
  const artikel = await getArtikelBySlug(slug)
  if (!artikel) notFound()

  const dateStr = artikel.published_at || artikel.created_at
  const formattedDate = dateStr
    ? new Date(dateStr).toLocaleDateString("id-ID", {
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : null

  const paragraphs = artikel.konten
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)

  return (
    <Layout>
      <article className="mx-auto max-w-3xl py-10 sm:py-14">
        <FadeIn className="mb-6">
          <Link
            href="/blog"
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3.5 py-1.5 text-xs font-semibold text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
          >
            <ChevronLeft className="size-3.5" />
            Kembali ke berita
          </Link>
        </FadeIn>

        <FadeIn>
          <h1 className="text-3xl font-extrabold leading-tight tracking-[-0.025em] text-foreground sm:text-4xl">
            {artikel.judul}
          </h1>

          <div className="mt-4 flex flex-wrap items-center gap-4 border-b border-border pb-6 text-sm text-muted-foreground">
            {formattedDate && (
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays className="size-4 text-primary" />
                {formattedDate}
              </span>
            )}
            <span className="inline-flex items-center gap-1.5">
              <User className="size-4 text-primary" />
              {artikel.penulis}
            </span>
          </div>

          {artikel.cover_url && (
            <div className="mt-6 overflow-hidden rounded-2xl border border-border bg-secondary">
              <img
                src={artikel.cover_url}
                alt={artikel.judul}
                className="max-h-[460px] w-full object-cover"
              />
            </div>
          )}

          <div className="mt-8 space-y-5 text-base leading-relaxed text-foreground/90">
            {paragraphs.map((paragraph, idx) => (
              <p key={idx} className="whitespace-pre-line">
                {paragraph}
              </p>
            ))}
          </div>
        </FadeIn>
      </article>
    </Layout>
  )
}
