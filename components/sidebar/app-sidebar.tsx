"use client"

import * as React from "react"
import {
  Activity,
  Building2,
  CalendarDays,
  Flag,
  Ghost,
  Grid2X2,
  History,
  Images,
  MoonStar,
  Newspaper,
  QrCode,
  Settings,
  ShieldCheck,
  Users,
} from "lucide-react"
import { NavMain, type NavMainItem } from "@/components/sidebar/nav-main"
import { NavUser } from "@/components/sidebar/nav-user"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"
import { useAuth } from "@/context/AuthProvider"
import Image from "next/image"
import Link from "next/link"

const overviewMenu: NavMainItem[] = [
  {
    title: "Ringkasan",
    url: "/dashboard",
    icon: Grid2X2,
  },
  {
    title: "Server",
    url: "/dashboard/health",
    icon: Activity,
  },
]

const dataMenu: NavMainItem[] = [
  {
    title: "Organisasi",
    url: "/dashboard/organisasi/profil",
    icon: Building2,
    items: [
      { title: "Profil & Visi Misi", url: "/dashboard/organisasi/profil" },
      { title: "Struktur Pengurus", url: "/dashboard/organisasi/pengurus" },
    ],
  },
  {
    title: "Data RISMA",
    url: "/dashboard/data-risma",
    icon: Users,
    items: [
      { title: "Anggota", url: "/dashboard/data-risma" },
      { title: "Buat Undangan", url: "/dashboard/data-risma/undangan" },
      { title: "Buat Surat Izin", url: "/dashboard/data-risma/surat-izin" },
      { title: "Buat Pawartos", url: "/dashboard/data-risma/pawartos" },
    ],
  },
]

const kegiatanMenu: NavMainItem[] = [
  {
    title: "Haul Massal",
    url: "/dashboard/haul/data",
    icon: Ghost,
    items: [
      { title: "Pesanan Mandiri", url: "/dashboard/haul/pesanan" },
      { title: "Input Arwah", url: "/dashboard/haul/input" },
      { title: "Arsip Data", url: "/dashboard/haul/data" },
    ],
  },
  {
    title: "Ramadhan",
    url: "/dashboard/ramadhan",
    icon: MoonStar,
  },
  {
    title: "Kemerdekaan",
    url: "/dashboard/kemerdekaan",
    icon: Flag,
    items: [
      { title: "PJ & Daftar Lomba", url: "/dashboard/kemerdekaan" },
      { title: "Pertandingan", url: "/dashboard/kegiatan/pertandingan" },
    ],
  },
  {
    title: "Kegiatan Umum",
    url: "/dashboard/kegiatan",
    icon: CalendarDays,
  },
]

const publikasiMenu: NavMainItem[] = [
  {
    title: "Berita & Artikel",
    url: "/dashboard/konten/artikel",
    icon: Newspaper,
  },
  {
    title: "Galeri Dokumentasi",
    url: "/dashboard/konten/galeri",
    icon: Images,
  },
]

const toolsMenu: NavMainItem[] = [
  {
    title: "QR Generator",
    url: "/dashboard/tools/qrcode",
    icon: QrCode,
  },
]

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const { user, isSuperAdmin, fullName } = useAuth()

  const manageMenu: NavMainItem[] = React.useMemo(() => {
    const items: NavMainItem[] = []
    if (isSuperAdmin) {
      items.push({
        title: "Users",
        url: "/dashboard/manage/users",
        icon: ShieldCheck,
      })
    }
    items.push({
      title: "Log Aktivitas",
      url: "/dashboard/manage/logs",
      icon: History,
    })
    items.push({
      title: "Settings",
      url: "/dashboard/manage/settings",
      icon: Settings,
    })
    return items
  }, [isSuperAdmin])

  const userProfile = {
    name: fullName || "Pengurus RISMA",
    email: user?.email || "Portal Pengurus",
    avatar: "",
  }

  return (
    <Sidebar variant="sidebar" className="border-r border-border bg-sidebar" {...props}>
      <SidebarHeader className="p-2.5">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              asChild
              className="h-12 rounded-lg border border-border bg-card px-2.5 shadow-none hover:bg-secondary/50"
            >
              <Link href="/">
                <div className="flex aspect-square size-8 items-center justify-center overflow-hidden rounded-md border border-border bg-card p-0.5">
                  <Image
                    src="/logo-risma.png"
                    alt="Logo RISMA Kanggotan Lor"
                    width={24}
                    height={24}
                    className="object-contain"
                  />
                </div>
                <div className="grid flex-1 text-left leading-tight">
                  <span className="truncate text-sm font-bold tracking-tight text-foreground">
                    RISMA Kanggotan
                  </span>
                  <span className="truncate text-xs text-muted-foreground">
                    Portal Pengurus
                  </span>
                </div>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent className="px-0">
        <NavMain label="Utama" items={overviewMenu} />
        <NavMain label="Data" items={dataMenu} />
        <NavMain label="Kegiatan" items={kegiatanMenu} />
        <NavMain label="Publikasi" items={publikasiMenu} />
        <NavMain label="Tools" items={toolsMenu} />
        <NavMain label="Manage" items={manageMenu} />
      </SidebarContent>
      <SidebarFooter className="p-2">
        <NavUser user={userProfile} />
      </SidebarFooter>
    </Sidebar>
  )
}
