'use client'

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import { usePathname } from "next/navigation"
import Link from "next/link"
import { Fragment, memo } from "react"

const LABEL_MAP: Record<string, string> = {
  dashboard: "Dashboard",
  health: "Server",
  organisasi: "Organisasi",
  profil: "Profil & Visi Misi",
  pengurus: "Struktur Pengurus",
  "data-risma": "Data RISMA",
  pra: "PRA",
  risma: "RISMA",
  undangan: "Buat Undangan",
  "surat-izin": "Buat Surat Izin",
  pawartos: "Buat Pawartos",
  konten: "Konten",
  artikel: "Berita & Artikel",
  galeri: "Galeri",
  kegiatan: "Kegiatan",
  kemerdekaan: "Semarak Kemerdekaan",
  ramadhan: "Ramadhan",
  kategori: "Kategori",
  lomba: "Lomba",
  pertandingan: "Pertandingan",
  haul: "Haul Massal",
  pesanan: "Pesanan Mandiri",
  data: "Arsip Data",
  input: "Input",
  tools: "Tools",
  qrcode: "QR Generator",
  manage: "Manage",
  users: "Users",
  logs: "Log Aktivitas",
  settings: "Settings",
}

const HREF_OVERRIDE: Record<string, string> = {
  "/dashboard/organisasi": "/dashboard/organisasi/profil",
  "/dashboard/konten": "/dashboard/konten/artikel",
  "/dashboard/haul": "/dashboard/haul/data",
  "/dashboard/tools": "/dashboard/tools/qrcode",
  "/dashboard/manage": "/dashboard/manage/settings",
}

const FULL_PATH_LABEL: Record<string, string> = {
  "/dashboard/data-risma/pengurus": "Pengurus",
}

function DashBreadcrumb() {
  const pathname = usePathname()
  const pathSegments = pathname.split("/").filter(Boolean)

  const formatLabel = (segment: string, rawHref: string) => {
    if (FULL_PATH_LABEL[rawHref]) return FULL_PATH_LABEL[rawHref]
    if (LABEL_MAP[segment]) return LABEL_MAP[segment]
    return segment
      .split("-")
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(" ")
  }

  return (
    <Breadcrumb>
      <BreadcrumbList className="text-sm">
        {pathSegments.map((segment, index) => {
          const rawHref = "/" + pathSegments.slice(0, index + 1).join("/")
          const href = HREF_OVERRIDE[rawHref] ?? rawHref
          const isLast = index === pathSegments.length - 1
          const isFirst = index === 0

          return (
            <Fragment key={rawHref}>
              {!isFirst && <BreadcrumbSeparator className="hidden md:block" />}
              <BreadcrumbItem className={isFirst ? "hidden md:block" : ""}>
                {isLast ? (
                  <BreadcrumbPage className="font-semibold text-foreground">
                    {formatLabel(segment, rawHref)}
                  </BreadcrumbPage>
                ) : (
                  <BreadcrumbLink asChild className="hidden md:block">
                    <Link href={href}>{formatLabel(segment, rawHref)}</Link>
                  </BreadcrumbLink>
                )}
              </BreadcrumbItem>
            </Fragment>
          )
        })}
      </BreadcrumbList>
    </Breadcrumb>
  )
}

export default memo(DashBreadcrumb)
