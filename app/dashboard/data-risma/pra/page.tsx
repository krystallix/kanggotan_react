import type { Metadata } from "next"
import DataRismaManager from "@/components/dashboard/data-risma-manager"

export const metadata: Metadata = {
  title: "Data PRA · Data RISMA",
  robots: { index: false, follow: false },
}

export default function DataRismaPraPage() {
  return <DataRismaManager kategori="pra" />
}
