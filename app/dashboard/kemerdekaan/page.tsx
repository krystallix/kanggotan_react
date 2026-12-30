import type { Metadata } from "next"
import DashLayout from "@/components/layout/dash-layout"
import KemerdekaanManager from "@/components/dashboard/kemerdekaan-manager"

export const metadata: Metadata = {
  title: "Semarak Kemerdekaan — Dashboard Pengurus",
  robots: { index: false, follow: false },
}

export default function DashboardKemerdekaanPage() {
  return (
    <DashLayout>
      <KemerdekaanManager />
    </DashLayout>
  )
}
