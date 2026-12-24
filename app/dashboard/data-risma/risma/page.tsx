import type { Metadata } from "next"
import DataRismaManager from "@/components/dashboard/data-risma-manager"

export const metadata: Metadata = {
  title: "Data RISMA · Data RISMA",
  robots: { index: false, follow: false },
}

export default function DataRismaAnggotaPage() {
  return <DataRismaManager kategori="risma" />
}
