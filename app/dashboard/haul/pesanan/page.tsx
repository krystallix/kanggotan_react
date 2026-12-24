import type { Metadata } from "next"
import HaulPesananClient from "@/components/dashboard/haul-pesanan-client"

export const metadata: Metadata = {
  title: "Pesanan Mandiri · Haul Massal",
  robots: { index: false, follow: false },
}

export default function HaulPesananDashboardPage() {
  return <HaulPesananClient />
}
