import type { Metadata } from "next"
import { notFound } from "next/navigation"
import Layout from "@/components/layout/home-layout"
import PesananDetailClient from "@/components/haul/pesanan-detail-client"
import {
  expireOrderIfOverdue,
  fetchOrderWithItemsByCode,
  getHaulSettingsForYear,
  toPublicOrderDetail,
} from "@/lib/haul/server"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Detail Pesanan Haul Massal",
  robots: { index: false, follow: false },
}

export default async function HaulPesananDetailPage({
  params,
}: {
  params: Promise<{ code: string }>
}) {
  const { code } = await params
  const order = await fetchOrderWithItemsByCode(code)

  if (!order) {
    notFound()
  }

  const normalized = await expireOrderIfOverdue(order)
  const { settings } = await getHaulSettingsForYear(
    normalized.hijri_year ?? normalized.year ?? undefined
  )
  const publicDetail = toPublicOrderDetail(normalized, settings)

  return (
    <Layout>
      <div className="py-10 sm:py-14">
        <PesananDetailClient initialOrder={publicDetail} />
      </div>
    </Layout>
  )
}
