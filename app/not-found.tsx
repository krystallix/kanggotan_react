import Layout from "@/components/layout/home-layout"
import Link from "next/link"
import { ArrowRight, SearchX } from "lucide-react"

export default function NotFound() {
  return (
    <Layout>
      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-2xl rounded-2xl border border-border bg-card p-8 text-center shadow-xs sm:p-12">
          <div className="mx-auto mb-5 flex size-12 items-center justify-center rounded-xl bg-secondary text-primary">
            <SearchX className="size-6" />
          </div>
          <p className="font-mono text-xs font-semibold text-primary">
            404
          </p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-[-0.025em] text-foreground sm:text-4xl">
            Halaman tidak ditemukan
          </h1>
          <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-muted-foreground sm:text-base">
            Alamat yang Anda buka tidak ditemukan atau sudah dipindahkan.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 active:scale-[0.98]"
            >
              Kembali ke Beranda <ArrowRight className="size-4" />
            </Link>
            <Link
              href="/kegiatan"
              className="inline-flex items-center gap-2 rounded-lg border border-border bg-secondary/50 px-5 py-2.5 text-sm font-semibold text-foreground transition-colors hover:border-primary/40 hover:text-primary"
            >
              Lihat Kegiatan
            </Link>
          </div>
        </div>
      </section>
    </Layout>
  )
}
