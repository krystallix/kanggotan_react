import type { Metadata } from "next"
import Link from "next/link"
import Layout from "@/components/layout/home-layout"
import {
  getArwahsCountServer,
  getSendersCountServer,
  getSendersWithArwahs,
} from "@/lib/supabase/queries-server"
import {
  getActiveHaulHijriYear,
  getAvailableHaulHijriYears,
  getHaulSettingsForYear,
} from "@/lib/haul/server"
import {
  formatHijriYear,
  formatRupiah,
  isRegistrationOpen,
  normalizeToHijriYear,
} from "@/types/haul-order"
import HaulFilters from "@/app/haul-massal/haul-filter"
import HaulTable from "./haul-table"
import { HaulPagination } from "./haul-pagination"
import { CloseableAlert } from "@/components/alert"
import { FadeIn } from "@/components/motion"
import { Users, BookHeart, ArrowRight, Search, Sparkles } from "lucide-react"
import { SITE_URL } from "@/lib/site"

export const metadata: Metadata = {
  title: "Haul Massal",
  description:
    "Arsip dan daftar nama arwah Haul Massal bulan Sya'ban Masjid At-Ta'awun Kanggotan Lor.",
  alternates: { canonical: `${SITE_URL}/haul-massal` },
}

type PageProps = {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}

export default async function HaulMassalPage({ searchParams }: PageProps) {
  const params = await searchParams
  const [activeHijriYear, years] = await Promise.all([
    getActiveHaulHijriYear(),
    getAvailableHaulHijriYears(),
  ])

  const rawYearParam =
    typeof params.hijri === "string"
      ? params.hijri
      : typeof params.year === "string"
        ? params.year
        : undefined
  const HIJRI_YEAR = rawYearParam
    ? normalizeToHijriYear(rawYearParam, activeHijriYear)
    : activeHijriYear

  const parsedPage = Number(params.page)
  const PAGE = Number.isInteger(parsedPage) && parsedPage >= 1 ? parsedPage : 1

  const parsedPageSize = Number(params.page_size)
  const PAGESIZE =
    Number.isInteger(parsedPageSize) && parsedPageSize >= 10 && parsedPageSize <= 100
      ? parsedPageSize
      : 50

  const SEARCH = typeof params.search === "string" ? params.search.trim().slice(0, 100) : ""

  const [response, sendersCount, arwahsCount, settingsRes] = await Promise.all([
    getSendersWithArwahs(HIJRI_YEAR, PAGE, PAGESIZE, SEARCH),
    getSendersCountServer(HIJRI_YEAR),
    getArwahsCountServer(HIJRI_YEAR),
    getHaulSettingsForYear(activeHijriYear),
  ])
  const haulSettings = settingsRes.settings
  const isLatestYear = HIJRI_YEAR === activeHijriYear
  const registrationOpen = isLatestYear && isRegistrationOpen(haulSettings)

  const OFFSET = (PAGE - 1) * PAGESIZE
  const data =
    response?.data?.flatMap(
      (item, senderIdx) =>
        item.arwahs?.map((arwah, idx) => ({
          no: OFFSET + senderIdx + 1,
          id: item.id,
          name: idx === 0 ? item.sender : "",
          address: idx === 0 ? item.address : "",
          index: idx + 1,
          isMainRow: idx === 0,
          arwahId: arwah.id,
          arwahName: arwah.name,
          arwahAddress: arwah.address,
          groupColor: senderIdx % 2 === 0 ? "bg-secondary/40" : "",
        })) || []
    ) || []

  const total = response?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / (response?.page_size || PAGESIZE)))

  return (
    <Layout>
      <div className="py-12 sm:py-16">
        <FadeIn className="mb-8 flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div>
            <h1 className="text-3xl font-extrabold tracking-[-0.025em] text-foreground sm:text-4xl">
              Haul Massal {formatHijriYear(HIJRI_YEAR)}
            </h1>
            <p className="mt-2 max-w-[54ch] text-sm text-muted-foreground">
              Daftar pengirim dan nama arwah yang didoakan pada kegiatan Haul Massal Masjid At-Ta&apos;awun Kanggotan Lor.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:w-auto">
            <div className="rounded-2xl border border-border bg-card px-4 py-3">
              <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <Users className="size-3.5 text-primary" />
                <span>Pengirim</span>
              </div>
              <p className="mt-1 font-mono text-2xl font-black tabular-nums text-foreground">
                {sendersCount.toLocaleString("id-ID")}
              </p>
            </div>
            <div className="rounded-2xl border border-border bg-card px-4 py-3">
              <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <BookHeart className="size-3.5 text-primary" />
                <span>Total Arwah</span>
              </div>
              <p className="mt-1 font-mono text-2xl font-black tabular-nums text-foreground">
                {arwahsCount.toLocaleString("id-ID")}
              </p>
            </div>
          </div>
        </FadeIn>

        {/* Banner Pendaftaran Mandiri & Lacak Pesanan (hanya untuk tahun aktif/terbaru) */}
        {isLatestYear && (
          <div className="mb-6 flex flex-col justify-between gap-4 rounded-2xl border border-primary/25 bg-primary/[0.04] p-4 sm:flex-row sm:items-center sm:p-5">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
                <Sparkles className="size-3.5" />
                <span>
                  {registrationOpen
                    ? `Pendaftaran Mandiri Haul ${formatHijriYear(activeHijriYear)} Dibuka`
                    : `Layanan Pesanan Mandiri Haul ${formatHijriYear(activeHijriYear)}`}
                </span>
              </div>
              <p className="text-sm font-bold text-foreground">
                {registrationOpen
                  ? `Kirim nama arwah langsung dari HP — ${formatRupiah(haulSettings.price_per_arwah)} / arwah`
                  : "Sudah pernah mendaftar mandiri? Cek status & unduh e-kuitansi Anda."}
              </p>
              <p className="text-xs text-muted-foreground">
                {registrationOpen
                  ? "Tanpa login, bisa salin data tahun lalu, bayar via QRIS otomatis atau tunai di panitia."
                  : "Lacak pesanan menggunakan Kode Pesanan atau Nomor WhatsApp."}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Link
                href="/haul-massal/cek"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3.5 text-xs font-semibold text-foreground transition-colors hover:border-primary/40 hover:text-primary"
              >
                <Search className="size-3.5" />
                Lacak Pesanan
              </Link>
              {registrationOpen && (
                <Link
                  href="/haul-massal/daftar"
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90"
                >
                  Daftar Sekarang
                  <ArrowRight className="size-3.5" />
                </Link>
              )}
            </div>
          </div>
        )}

        <div className="mx-auto mb-4 max-w-xl">
          <CloseableAlert />
        </div>

        <HaulFilters
          years={years}
          selectedYear={HIJRI_YEAR}
          totalResults={total}
          search={SEARCH}
        />

        <div className="mt-4">
          <HaulTable data={data} />
          <div className="my-5 flex justify-end">
            <HaulPagination currentPage={PAGE} totalPages={totalPages} />
          </div>
        </div>
      </div>
    </Layout>
  )
}
