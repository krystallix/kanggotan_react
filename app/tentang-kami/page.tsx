import type { Metadata } from "next"
import Image from "next/image"
import Link from "next/link"
import Layout from "@/components/layout/home-layout"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { FadeIn, StaggerChildren, StaggerItem } from "@/components/motion"
import { ArrowRight, CalendarDays, Phone, ShieldCheck, Users } from "lucide-react"
import { getOrganisasiProfil, getPengurusActive } from "@/lib/supabase/queries-server"
import { SITE_URL } from "@/lib/site"

export const revalidate = 300

export const metadata: Metadata = {
  title: "Profil Organisasi",
  description:
    "Profil, visi misi, dan struktur pengurus RISMA Kanggotan Lor di bawah naungan Takmir Masjid At-Ta'awun.",
  alternates: { canonical: `${SITE_URL}/tentang-kami` },
}

export default async function TentangKamiPage() {
  const [profil, pengurusList] = await Promise.all([
    getOrganisasiProfil(),
    getPengurusActive(),
  ])

  const waHref = `https://wa.me/${profil.whatsapp_number.replace(/[^\d]/g, "")}`
  const groupedPengurus = pengurusList.reduce<Record<string, typeof pengurusList>>(
    (acc, item) => {
      const key = item.divisi || "Pengurus Inti"
      if (!acc[key]) acc[key] = []
      acc[key].push(item)
      return acc
    },
    {}
  )
  const divisiEntries = Object.entries(groupedPengurus)

  return (
    <Layout fullBleed>
      {/* Page Header Band */}
      <section className="border-b border-border bg-secondary/50">
        <div className="container mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
          <FadeIn className="flex flex-col items-start gap-6 md:flex-row md:items-center md:justify-between">
            <div className="max-w-3xl">
              <p className="mb-2.5 text-sm font-semibold text-primary">
                Profil organisasi
              </p>
              <h1 className="text-4xl font-extrabold tracking-[-0.025em] text-foreground sm:text-5xl">
                {profil.nama_organisasi}
              </h1>
              <p className="mt-4 max-w-[60ch] text-base leading-relaxed text-muted-foreground">
                {profil.tentang_deskripsi}
              </p>
            </div>
            <div className="hidden shrink-0 items-center justify-center rounded-2xl border border-border bg-card p-4 shadow-xs md:flex">
              <Image
                src="/logo-risma.png"
                alt={`Lambang ${profil.nama_organisasi}`}
                width={84}
                height={84}
                className="object-contain"
              />
            </div>
          </FadeIn>
        </div>
      </section>

      <div className="container mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-18">
        {/* Visi, Misi, Naungan */}
        <StaggerChildren stagger={0.07} className="grid gap-6 md:grid-cols-3">
          <StaggerItem>
            <div className="h-full rounded-xl border border-border bg-card p-7">
              <h2 className="mb-2.5 text-sm font-bold text-primary">Visi</h2>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {profil.visi}
              </p>
            </div>
          </StaggerItem>

          <StaggerItem>
            <div className="h-full rounded-xl border border-border bg-card p-7">
              <h2 className="mb-2.5 text-sm font-bold text-primary">Misi</h2>
              <ul className="list-disc space-y-1.5 pl-4 text-sm leading-relaxed text-muted-foreground">
                {profil.misi.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>
          </StaggerItem>

          <StaggerItem>
            <div className="h-full rounded-xl border border-border bg-card p-7">
              <h2 className="mb-2.5 text-sm font-bold text-primary">Naungan</h2>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Berada dalam naungan {profil.naungan} sebagai wadah pembinaan, koordinasi, dan pelaksanaan kegiatan kemasjidan di {profil.wilayah}.
              </p>
            </div>
          </StaggerItem>
        </StaggerChildren>

        {/* Struktur & Peran */}
        <FadeIn delay={0.1} className="mt-14">
          <Tabs defaultValue="struktur" className="space-y-6">
            <TabsList className="grid w-full max-w-md grid-cols-2 rounded-xl bg-secondary p-1">
              <TabsTrigger
                value="struktur"
                className="rounded-lg text-sm font-semibold data-[state=active]:bg-card data-[state=active]:text-primary data-[state=active]:shadow-xs"
              >
                <Users className="mr-1.5 size-4" />
                Struktur pengurus
              </TabsTrigger>
              <TabsTrigger
                value="kegiatan"
                className="rounded-lg text-sm font-semibold data-[state=active]:bg-card data-[state=active]:text-primary data-[state=active]:shadow-xs"
              >
                <ShieldCheck className="mr-1.5 size-4" />
                Peran &amp; bidang
              </TabsTrigger>
            </TabsList>

            <TabsContent value="struktur" className="mt-0 space-y-6">
              {divisiEntries.map(([divisi, members]) => (
                <div
                  key={divisi}
                  className="rounded-xl border border-border bg-card p-6 sm:p-8"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
                      {divisi}
                    </h2>
                    {members[0]?.periode && (
                      <span className="font-mono text-xs font-medium text-muted-foreground">
                        Periode {members[0].periode}
                      </span>
                    )}
                  </div>
                  <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {members.map((item) => (
                      <div
                        key={item.id}
                        className="rounded-lg border border-border bg-secondary/40 p-4"
                      >
                        <p className="text-xs font-medium text-primary">
                          {item.jabatan}
                        </p>
                        <p className="mt-1 text-base font-bold tracking-tight text-foreground">
                          {item.nama}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </TabsContent>

            <TabsContent value="kegiatan" className="mt-0">
              <div className="grid gap-5 md:grid-cols-2">
                {profil.peran_bidang.map((bidang, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-border bg-card p-7"
                  >
                    <h3 className="text-lg font-bold tracking-tight text-foreground">
                      {bidang.judul}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                      {bidang.deskripsi}
                    </p>
                  </div>
                ))}
              </div>
            </TabsContent>
          </Tabs>
        </FadeIn>

        {/* CTA */}
        <FadeIn delay={0.14} className="mt-16">
          <div className="flex flex-col items-start justify-between gap-6 rounded-xl border border-border bg-secondary/60 p-7 sm:flex-row sm:items-center sm:p-9">
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-foreground">
                Ingin bergabung atau kolaborasi kegiatan?
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Hubungi pengurus {profil.nama_organisasi} atau lihat agenda yang sedang berjalan.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 active:scale-[0.98]"
              >
                <Phone className="size-4" />
                Hubungi pengurus
              </a>
              <Link
                href="/kegiatan"
                className="inline-flex items-center gap-2 rounded-lg border border-border bg-card px-5 py-3 text-sm font-semibold text-foreground transition-colors hover:border-primary/40 hover:text-primary active:scale-[0.98]"
              >
                <CalendarDays className="size-4" />
                Lihat agenda
                <ArrowRight className="size-4" />
              </Link>
            </div>
          </div>
        </FadeIn>
      </div>
    </Layout>
  )
}
