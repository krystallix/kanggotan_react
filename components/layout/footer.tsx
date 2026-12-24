import Image from "next/image"
import Link from "next/link"
import { MapPin, Phone, Instagram } from "lucide-react"

export function Footer() {
  return (
    <footer className="border-t border-border bg-foreground text-background">
      <div className="container mx-auto max-w-6xl px-4 sm:px-6">
        <div className="grid gap-10 py-14 md:grid-cols-[2fr_1fr_1fr_1.3fr]">
          {/* Identitas Organisasi */}
          <div>
            <div className="mb-4 flex items-center gap-3">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-white p-1">
                <Image
                  src="/logo-risma.png"
                  alt="Logo RISMA Kanggotan Lor"
                  width={32}
                  height={32}
                  className="object-contain"
                />
              </div>
              <div className="leading-tight">
                <p className="text-base font-bold tracking-tight text-white">
                  RISMA Kanggotan
                </p>
                <p className="text-xs text-background/65">
                  Remaja Masjid At-Ta&apos;awun
                </p>
              </div>
            </div>
            <p className="max-w-[34ch] text-sm leading-relaxed text-background/75">
              Organisasi remaja masjid di bawah naungan Takmir Masjid At-Ta&apos;awun Kanggotan Lor yang bergerak dalam pembinaan keagamaan, sosial, dan pemberdayaan pemuda.
            </p>
          </div>

          {/* Organisasi */}
          <div>
            <h4 className="mb-4 text-sm font-semibold text-white">
              Organisasi
            </h4>
            <ul className="space-y-2.5 text-sm">
              {[
                { label: "Beranda", href: "/" },
                { label: "Profil & Visi Misi", href: "/tentang-kami" },
                { label: "Berita & Tulisan", href: "/blog" },
                { label: "Galeri Dokumentasi", href: "/galeri" },
              ].map(({ label, href }) => (
                <li key={href}>
                  <Link
                    href={href}
                    className="text-background/75 transition-colors duration-200 hover:text-white"
                  >
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Program & Akses */}
          <div>
            <h4 className="mb-4 text-sm font-semibold text-white">
              Program &amp; Akses
            </h4>
            <ul className="space-y-2.5 text-sm">
              {[
                { label: "Agenda & Kegiatan", href: "/kegiatan" },
                { label: "Haul Massal", href: "/haul-massal" },
                { label: "Lacak Pesanan Haul", href: "/haul-massal/cek" },
                { label: "Portal Pengurus", href: "/login" },
              ].map(({ label, href }) => (
                <li key={href}>
                  <Link
                    href={href}
                    className="text-background/75 transition-colors duration-200 hover:text-white"
                  >
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Sekretariat */}
          <div>
            <h4 className="mb-4 text-sm font-semibold text-white">
              Sekretariat
            </h4>
            <ul className="space-y-3 text-sm text-background/75">
              <li className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 size-4 shrink-0 text-gold" />
                <span>Masjid At-Ta&apos;awun, Kanggotan Lor, Pleret, Bantul, Yogyakarta</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Phone className="size-4 shrink-0 text-gold" />
                <a
                  href="https://wa.me/6281247759998"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="transition-colors duration-200 hover:text-white"
                >
                  0812-4775-9998 (WhatsApp)
                </a>
              </li>
              <li className="flex items-center gap-2.5">
                <Instagram className="size-4 shrink-0 text-gold" />
                <a
                  href="https://instagram.com/rismakanggotanlor"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="transition-colors duration-200 hover:text-white"
                >
                  @rismakanggotanlor
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="flex flex-col items-center justify-between gap-2 border-t border-white/10 py-5 text-xs text-background/60 sm:flex-row">
          <span>&copy; {new Date().getFullYear()} RISMA Kanggotan Lor. Seluruh hak cipta dilindungi.</span>
          <span>Di bawah naungan Takmir Masjid At-Ta&apos;awun</span>
        </div>
      </div>
    </footer>
  )
}
