import type { Metadata } from "next"
import Image from "next/image"
import Link from "next/link"
import { Suspense } from "react"
import { LoginForm } from "@/components/login-form"

export const metadata: Metadata = {
  title: "Login Pengurus",
  description: "Masuk ke dashboard admin RISMA Kanggotan Lor.",
  robots: { index: false, follow: false },
}

export default function LoginPage() {
  return (
    <div className="grid min-h-dvh bg-background lg:grid-cols-2">
      <div className="flex flex-col gap-4 p-6 md:p-10">
        <div className="flex justify-center md:justify-start">
          <Link href="/" className="group flex items-center gap-2.5 font-bold">
            <span className="flex size-9 items-center justify-center rounded-lg border border-border bg-card p-1 shadow-xs transition-transform group-hover:scale-105">
              <Image src="/logo-risma.png" alt="Logo RISMA" width={28} height={28} className="object-contain" />
            </span>
            <span className="font-bold tracking-tight text-foreground">RISMA Kanggotan</span>
          </Link>
        </div>

        <div className="flex flex-1 items-center justify-center">
          <div className="w-full max-w-sm">
            <Suspense fallback={<div className="h-72 rounded-2xl bg-muted/50 animate-pulse" />}>
              <LoginForm />
            </Suspense>
          </div>
        </div>

        <p className="text-center text-xs text-muted-foreground md:text-left">
          &copy; {new Date().getFullYear()} RISMA Kanggotan Lor · Masjid At-Ta&apos;awun
        </p>
      </div>

      <div className="relative hidden overflow-hidden bg-primary p-12 text-primary-foreground lg:flex lg:flex-col lg:justify-between">
        <div className="bg-grain pointer-events-none absolute inset-0 opacity-70" />
        <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-white/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 left-10 h-80 w-80 rounded-full bg-gold/25 blur-3xl" />

        <div className="relative z-10">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-white/90">
            Panel Admin Pengurus
          </span>
        </div>

        <div className="relative z-10 max-w-md">
          <h2 className="text-3xl font-extrabold leading-tight tracking-tight text-white">
            Kelola kegiatan, klasemen turnamen, dan arsip Haul Massal dalam satu ruang.
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-primary-foreground/80">
            Akses khusus pengurus RISMA Kanggotan Lor untuk memperbarui jadwal, skor pertandingan, data sponsor, dan arsip kegiatan masjid.
          </p>
        </div>
      </div>
    </div>
  )
}
