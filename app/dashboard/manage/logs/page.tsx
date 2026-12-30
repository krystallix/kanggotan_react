import type { Metadata } from "next"
import DashLayout from "@/components/layout/dash-layout"
import ActivityLogsClient from "@/components/dashboard/activity-logs-client"

export const metadata: Metadata = {
  title: "Log Aktivitas — Dashboard Pengurus",
  robots: { index: false, follow: false },
}

export default function DashboardActivityLogsPage() {
  return (
    <DashLayout>
      <ActivityLogsClient />
    </DashLayout>
  )
}
