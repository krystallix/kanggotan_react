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

const DashContent = memo(
  ({ children, fullWidth = false }: { children: ReactNode; fullWidth?: boolean }) => {
    return (
      <SidebarInset className="relative overflow-x-clip bg-background font-sans text-sm">
        <header className="sticky top-0 z-40 flex h-14 shrink-0 items-center gap-2 border-b border-border bg-background/90 backdrop-blur-xl">
          <div className="flex items-center gap-2.5 px-4 sm:px-6">
            <SidebarTrigger className="-ml-1 size-8" />
            <Separator
              orientation="vertical"
              className="data-[orientation=vertical]:h-4 data-[orientation=vertical]:self-center"
            />
            <DashBreadcrumb />
          </div>
        </header>
        <main className="relative z-10 px-4 py-5 sm:px-6 sm:py-6">
          <div
            className={`mx-auto w-full transition-[max-width] duration-300 ease-out ${
              fullWidth ? "max-w-[1920px]" : "max-w-6xl"
            }`}
          >
            {children}
          </div>
        </main>
      </SidebarInset>
    )
  }
)

DashContent.displayName = "DashContent"

export default function DashLayout({
  children,
  fullWidth = false,
}: {
  children: React.ReactNode
  fullWidth?: boolean
}) {
  return (
    <SidebarProvider>
      <AppSidebar />
      <DashContent fullWidth={fullWidth}>{children}</DashContent>
    </SidebarProvider>
  )
}
