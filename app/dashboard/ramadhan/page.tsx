import type { Metadata } from "next"
import DashLayout from "@/components/layout/dash-layout"
import RamadhanManager from "@/components/dashboard/ramadhan-manager"

export const metadata: Metadata = {
  title: "Ramadhan — Dashboard Pengurus",
  robots: { index: false, follow: false },
}

export default function DashboardRamadhanPage() {
  return (
    <DashLayout>
      <RamadhanManager />
    </DashLayout>
  )
}
