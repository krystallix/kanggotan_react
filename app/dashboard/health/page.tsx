import type { Metadata } from "next"
import DashLayout from "@/components/layout/dash-layout"
import HealthMonitorClient from "@/components/dashboard/health-monitor-client"

export const metadata: Metadata = {
  title: "Server — Dashboard Pengurus",
  robots: { index: false, follow: false },
}

export default function DashboardHealthPage() {
  return (
    <DashLayout>
      <HealthMonitorClient />
    </DashLayout>
  )
}
