'use client'

import { AppSidebar } from "@/components/sidebar/app-sidebar"
import { Separator } from "@/components/ui/separator"
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar"
import DashBreadcrumb from "@/components/layout/dash-breadcrumb"
import { memo, ReactNode } from "react"

const DashContent = memo(({ children }: { children: ReactNode }) => {
  return (
    <SidebarInset className="relative overflow-x-clip bg-background">
      <header className="sticky top-0 z-40 flex h-12 shrink-0 items-center gap-2 border-b border-border bg-background/90 backdrop-blur-xl">
        <div className="flex items-center gap-2 px-3 sm:px-4">
          <SidebarTrigger className="-ml-1 size-7" />
          <Separator
            orientation="vertical"
            className="mr-1.5 data-[orientation=vertical]:h-4"
          />
          <DashBreadcrumb />
        </div>
      </header>
      <main className="relative z-10 px-3 py-4 sm:px-5 sm:py-5">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
    </SidebarInset>
  )
})

DashContent.displayName = "DashContent"

export default function DashLayout({ children }: { children: React.ReactNode }) {
  return (
    <SidebarProvider>
      <AppSidebar />
      <DashContent>{children}</DashContent>
    </SidebarProvider>
  )
}
