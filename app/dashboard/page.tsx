import type { Metadata } from "next"
import DashLayout from "@/components/layout/dash-layout"
import Link from "next/link"
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  Building2,
  Ghost,
  Images,
  MoonStar,
  Newspaper,
  QrCode,
  Trophy,
  Users,
} from "lucide-react"

export const metadata: Metadata = {
  title: "Dashboard Pengurus",
  robots: { index: false, follow: false },
}

const modules = [
  {
    title: "Profil organisasi",
    description: "Identitas, visi misi, peran bidang, alamat, WhatsApp, dan Instagram.",
    href: "/dashboard/organisasi/profil",
    icon: Building2,
  },
  {
    title: "Struktur pengurus",
    description: "Nama, jabatan, divisi, periode, dan urutan pengurus aktif.",
    href: "/dashboard/organisasi/pengurus",
    icon: Users,
  },
  {
    title: "Data RISMA",
    description: "Data anggota RISMA, Pengurus, dan PRA beserta RT, Roles, dan Jabatan.",
    href: "/dashboard/data-risma",
    icon: Users,
  },
  {
    title: "Berita & artikel",
    description: "Tulis dan terbitkan kabar kegiatan untuk halaman Blog.",
    href: "/dashboard/konten/artikel",
    icon: Newspaper,
  },
  {
    title: "Galeri dokumentasi",
    description: "Unggah dan kelola foto kegiatan untuk halaman Galeri.",
    href: "/dashboard/konten/galeri",
    icon: Images,
  },
  {
    title: "Kegiatan & agenda",
    description: "Agenda umum RISMA seperti pengajian, kerja bakti, maulid, dan kegiatan sosial.",
    href: "/dashboard/kegiatan",
    icon: Activity,
  },
  {
    title: "Semarak Kemerdekaan",
    description: "Kelola struktur PJ panitia, daftar lomba, turnamen, dan klasemen HUT RI.",
    href: "/dashboard/kemerdekaan",
    icon: Trophy,
  },
  {
    title: "Ramadhan",
    description: "Kelola jadwal piket Ramadhan dan susunan panitia Ramadhan per tahun Hijriah.",
    href: "/dashboard/ramadhan",
    icon: MoonStar,
  },
  {
    title: "Arsip Haul Massal",
    description: "Input dan kelola data pengirim serta nama arwah.",
    href: "/dashboard/haul/data",
    icon: Ghost,
  },
  {
    title: "QR Code Generator",
    description: "Buat QR Code tautan kegiatan, klasemen, atau sponsor.",
    href: "/dashboard/tools/qrcode",
    icon: QrCode,
  },
]

export default function DashboardPage() {
  return (
    <DashLayout>
      <div className="space-y-5">
        <section className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              Ringkasan dashboard
            </h1>
            <p className="mt-0.5 text-sm text-muted-foreground">
              Kelola data organisasi, konten, kegiatan, turnamen, dan arsip dalam satu tempat.
            </p>
          </div>
          <Link
            href="/"
            target="_blank"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-border bg-card px-3.5 py-2 text-sm font-medium text-foreground transition-colors hover:border-primary/40 hover:text-primary"
          >
            Situs publik
            <ArrowUpRight className="size-4" />
          </Link>
        </section>

        <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {modules.map(({ title, description, href, icon: Icon }) => (
            <Link
              key={title}
              href={href}
              className="group flex flex-col justify-between gap-4 rounded-xl border border-border bg-card p-4 transition-all duration-150 hover:border-primary/40 hover:shadow-sm"
            >
              <div>
                <div className="mb-3 flex size-8 items-center justify-center rounded-lg bg-secondary text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                  <Icon className="size-4" />
                </div>
                <h2 className="text-base font-semibold tracking-tight text-foreground group-hover:text-primary">
                  {title}
                </h2>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                  {description}
                </p>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-primary">
                Buka
                <ArrowRight className="size-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
              </span>
            </Link>
          ))}
        </section>
      </div>
    </DashLayout>
  )
}
