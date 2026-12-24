import { Suspense } from "react"
import type { Metadata } from "next"
import DataRismaManager from "@/components/dashboard/data-risma-manager"

export const metadata: Metadata = {
  title: "Data RISMA",
  robots: { index: false, follow: false },
}

export default function DataRismaPage() {
  return (
    <Suspense fallback={null}>
      <DataRismaManager />
    </Suspense>
  )
}
