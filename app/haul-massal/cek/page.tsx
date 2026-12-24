import type { Metadata } from "next"
import Layout from "@/components/layout/home-layout"
import CekPesananClient from "@/components/haul/cek-pesanan-client"
import { SITE_URL } from "@/lib/site"

export const metadata: Metadata = {
  title: "Lacak Pesanan Haul Massal",
  description:
    "Cek status pembayaran dan unduh e-kuitansi pendaftaran mandiri Haul Massal Masjid At-Ta'awun Kanggotan Lor.",
  alternates: { canonical: `${SITE_URL}/haul-massal/cek` },
}

export default function HaulMassalCekPage() {
  return (
    <Layout>
      <div className="py-10 sm:py-14">
        <CekPesananClient />
      </div>
    </Layout>
  )
}
