"use client"

import { useEffect, useState } from "react"
import Image from "next/image"
import Link from "next/link"
import { MapPin, Phone, Instagram } from "lucide-react"
import { Nav } from "@/components/nav-menu"
import { Footer } from "@/components/layout/footer"

export default function Layout({
  children,
  fullBleed = false,
}: {
  children: React.ReactNode
  fullBleed?: boolean
}) {
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const handler = () => setScrolled(window.scrollY > 12)
    handler()
    window.addEventListener("scroll", handler, { passive: true })
    return () => window.removeEventListener("scroll", handler)
  }, [])

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-primary focus:px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-lg"
      >
        Lewati ke konten utama
      </a>

      {/* Institutional Top Utility Bar */}
      <div className="hidden border-b border-border/70 bg-primary text-primary-foreground md:block">
        <div className="container mx-auto flex max-w-6xl items-center justify-between px-6 py-2 text-[11px] font-medium tracking-wide">
          <div className="flex items-center gap-2 text-primary-foreground/90">
            <MapPin className="size-3.5 text-gold" />
            <span>Masjid At-Ta&apos;awun · Kanggotan Lor, Pleret, Bantul, Yogyakarta</span>
          </div>
          <div className="flex items-center gap-5 text-primary-foreground/85">
            <a
              href="https://wa.me/6281247759998"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 transition-colors hover:text-white"
            >
              <Phone className="size-3" />
              <span>0812-4775-9998</span>
            </a>
            <a
              href="https://instagram.com/rismakanggotanlor"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 transition-colors hover:text-white"
            >
              <Instagram className="size-3" />
              <span>@rismakanggotanlor</span>
            </a>
          </div>
        </div>
      </div>

      {/* Main Institutional Header */}
      <header
        className={`sticky top-0 z-50 border-b transition-all duration-300 ${
          scrolled
            ? "border-border bg-background/92 py-2.5 shadow-sm shadow-primary/[0.04] backdrop-blur-xl"
            : "border-border/60 bg-background py-3.5"
        }`}
      >
        <div className="container mx-auto flex max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link
            href="/"
            className="group flex items-center gap-3 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <div className="relative flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border/80 bg-card p-1 shadow-xs transition-transform duration-200 group-hover:scale-[1.03]">
              <Image
                src="/logo-risma.png"
                alt="Logo RISMA Kanggotan Lor"
                width={34}
                height={34}
                className="object-contain"
                priority
              />
            </div>
            <div className="flex flex-col leading-tight">
              <span className="text-[16px] font-bold tracking-tight text-foreground sm:text-[17px]">
                RISMA Kanggotan
              </span>
              <span className="text-[11px] font-medium text-muted-foreground">
                Remaja Masjid At-Ta&apos;awun
              </span>
            </div>
          </Link>
          <Nav />
        </div>
      </header>

      <main
        id="main-content"
        className={
          fullBleed
            ? "w-full flex-1 overflow-x-clip"
            : "container mx-auto w-full max-w-6xl flex-1 overflow-x-clip px-4 sm:px-6"
        }
      >
        {children}
      </main>

      <Footer />
    </div>
  )
}
