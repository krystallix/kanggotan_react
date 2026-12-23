import type { Metadata } from "next"
import Layout from "@/components/layout/home-layout"
import {
  getArwahsCountServer,
  getSendersCountServer,
  getSendersWithArwahs,
} from "@/lib/supabase/queries-server"
import HaulFilters from "@/app/haul-massal/haul-filter"
import HaulTable from "./haul-table"
import { HaulPagination } from "./haul-pagination"
import { CloseableAlert } from "@/components/alert"
import { FadeIn } from "@/components/motion"
import { Users, BookHeart } from "lucide-react"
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
  const currentYear = new Date().getFullYear()
  const startYear = 2018

  const parsedYear = Number(params.year)
  const YEAR =
    Number.isInteger(parsedYear) && parsedYear >= startYear && parsedYear <= currentYear + 1
      ? parsedYear
      : currentYear

  const parsedPage = Number(params.page)
  const PAGE = Number.isInteger(parsedPage) && parsedPage >= 1 ? parsedPage : 1

  const parsedPageSize = Number(params.page_size)
  const PAGESIZE =
    Number.isInteger(parsedPageSize) && parsedPageSize >= 10 && parsedPageSize <= 100
      ? parsedPageSize
      : 50

  const SEARCH = typeof params.search === "string" ? params.search.trim().slice(0, 100) : ""

  const years = Array.from(
    { length: currentYear - startYear + 1 },
    (_, i) => currentYear - i
  )

  const [response, sendersCount, arwahsCount] = await Promise.all([
    getSendersWithArwahs(YEAR, PAGE, PAGESIZE, SEARCH),
    getSendersCountServer(YEAR),
    getArwahsCountServer(YEAR),
  ])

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
            <p className="mb-1.5 text-sm font-medium text-primary">
              Bulan Sya&apos;ban · Kanggotan Lor
            </p>
            <h1 className="text-3xl font-extrabold tracking-[-0.025em] text-foreground sm:text-4xl">
              Haul Massal {YEAR}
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

        <div className="mb-4 max-w-xl">
          <CloseableAlert />
        </div>

        <HaulFilters
          years={years}
          selectedYear={YEAR}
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
