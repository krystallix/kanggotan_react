"use client"

import * as React from "react"
import Image from "next/image"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { motion } from "framer-motion"
import type { User } from "@supabase/supabase-js"
import {
  Activity,
  BookHeart,
  FileText,
  Flag,
  Home,
  Images,
  LayoutDashboard,
  LogIn,
  Menu,
  MoonStar,
  Newspaper,
  Users,
  Wrench,
} from "lucide-react"
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from "@/components/ui/navigation-menu"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import { Button } from "@/components/ui/button"
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
import { useAuth } from "@/context/AuthProvider"
import { cn } from "@/lib/utils"

const LIST_KEGIATAN = [
  {
    title: "Semarak Kemerdekaan",
    description: "Struktur PJ panitia, daftar lomba, klasemen turnamen, & sponsor HUT RI.",
    href: "/kemerdekaan",
    icon: Flag,
  },
  {
    title: "Ramadhan",
    description: "Jadwal piket Ramadhan & susunan panitia Ramadhan Masjid At-Ta'awun.",
    href: "/ramadhan",
    icon: MoonStar,
  },
  {
    title: "Haul Massal",
    description: "Daftar nama arwah, pendaftaran mandiri, & arsip Haul Sya'ban.",
    href: "/haul-massal",
    icon: BookHeart,
  },
  {
    title: "Kegiatan Umum",
    description: "Jadwal agenda keagamaan dan kegiatan sosial RISMA.",
    href: "/kegiatan",
    icon: Activity,
  },
  {
    title: "Galeri Dokumentasi",
    description: "Arsip foto kegiatan RISMA Kanggotan Lor.",
    href: "/galeri",
    icon: Images,
  },
]

const LIST_ALAT = [
  {
    title: "Buat Pawartos Lelayu",
    description: "Generator berita lelayu / kabar duka cita siap cetak & bagikan.",
    href: "/lelayu-generator",
    icon: FileText,
  },
]

export function Nav() {
  const { user, isLoading } = useAuth()
  const [isOpen, setIsOpen] = React.useState(false)
  const pathname = usePathname()

  return (
    <>
      <div className="block md:hidden">
        <MobileNav
          isOpen={isOpen}
          setIsOpen={setIsOpen}
          user={user}
          isLoading={isLoading}
          pathname={pathname}
        />
      </div>

      <div className="hidden md:block">
        <DesktopNav user={user} isLoading={isLoading} pathname={pathname} />
      </div>
    </>
  )
}

interface MobileNavProps {
  isOpen: boolean
  setIsOpen: (open: boolean) => void
  user: User | null
  isLoading: boolean
  pathname: string
}

function MobileNav({ isOpen, setIsOpen, user, isLoading, pathname }: MobileNavProps) {
  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href)

  const linkClass = (href: string) =>
    cn(
      "flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-semibold transition-colors duration-200",
      isActive(href)
        ? "bg-primary/10 text-primary"
        : "text-foreground/80 hover:bg-secondary hover:text-foreground"
    )

  return (
    <Sheet open={isOpen} onOpenChange={setIsOpen}>
      <SheetTrigger asChild>
        <Button
          size="icon"
          variant="ghost"
          aria-label="Buka menu navigasi"
          className="rounded-lg active:scale-95"
        >
          <Menu className="size-5" />
        </Button>
      </SheetTrigger>
      <SheetContent side="right" className="w-72 border-l border-border bg-background p-0">
        <SheetHeader className="border-b border-border px-5 py-4 text-left">
          <SheetTitle className="flex items-center gap-2.5 text-base font-bold tracking-tight">
            <Image
              src="/logo-risma.png"
              alt="Logo RISMA"
              width={26}
              height={26}
              className="object-contain"
            />
            RISMA Kanggotan
          </SheetTitle>
        </SheetHeader>

        <nav aria-label="Navigasi mobile" className="flex flex-col gap-1 p-4">
          <Link href="/" onClick={() => setIsOpen(false)} className={linkClass("/")}>
            <Home className="size-4 shrink-0" />
            Beranda
          </Link>

          <Link
            href="/tentang-kami"
            onClick={() => setIsOpen(false)}
            className={linkClass("/tentang-kami")}
          >
            <Users className="size-4 shrink-0" />
            Profil Organisasi
          </Link>

          <Accordion type="single" collapsible defaultValue="kegiatan" className="w-full">
            <AccordionItem value="kegiatan" className="border-none">
              <AccordionTrigger className="rounded-lg px-3.5 py-2.5 text-sm font-semibold text-foreground/80 hover:bg-secondary hover:text-foreground hover:no-underline">
                <span className="flex items-center gap-3">
                  <Activity className="size-4 shrink-0" />
                  Kegiatan
                </span>
              </AccordionTrigger>
              <AccordionContent className="pb-1 pt-1">
                <div className="ml-4 flex flex-col gap-1 border-l border-border pl-3">
                  {LIST_KEGIATAN.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setIsOpen(false)}
                      className={cn(
                        "rounded-md px-3 py-2 text-sm font-medium transition-colors",
                        isActive(item.href)
                          ? "bg-primary/10 text-primary"
                          : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                      )}
                    >
                      {item.title}
                    </Link>
                  ))}
                </div>
              </AccordionContent>
            </AccordionItem>
          </Accordion>

          <Accordion type="single" collapsible className="w-full">
            <AccordionItem value="alat" className="border-none">
              <AccordionTrigger className="rounded-lg px-3.5 py-2.5 text-sm font-semibold text-foreground/80 hover:bg-secondary hover:text-foreground hover:no-underline">
                <span className="flex items-center gap-3">
                  <Wrench className="size-4 shrink-0" />
                  Alat
                </span>
              </AccordionTrigger>
              <AccordionContent className="pb-1 pt-1">
                <div className="ml-4 flex flex-col gap-1 border-l border-border pl-3">
                  {LIST_ALAT.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setIsOpen(false)}
                      className={cn(
                        "rounded-md px-3 py-2 text-sm font-medium transition-colors",
                        isActive(item.href)
                          ? "bg-primary/10 text-primary"
                          : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                      )}
                    >
                      {item.title}
                    </Link>
                  ))}
                </div>
              </AccordionContent>
            </AccordionItem>
          </Accordion>

          <Link href="/blog" onClick={() => setIsOpen(false)} className={linkClass("/blog")}>
            <Newspaper className="size-4 shrink-0" />
            Berita &amp; Tulisan
          </Link>

          <div className="my-3 border-t border-border" />

          {!isLoading &&
            (user ? (
              <Link
                href="/dashboard"
                onClick={() => setIsOpen(false)}
                className="flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition-all active:scale-[0.98]"
              >
                <LayoutDashboard className="size-4" />
                Portal Pengurus
              </Link>
            ) : (
              <Link
                href="/login"
                onClick={() => setIsOpen(false)}
                className="flex items-center justify-center gap-2 rounded-lg border border-border bg-card px-4 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-secondary active:scale-[0.98]"
              >
                <LogIn className="size-4" />
                Portal Pengurus
              </Link>
            ))}
        </nav>
      </SheetContent>
    </Sheet>
  )
}

function DesktopNav({
  user,
  isLoading,
  pathname,
}: {
  user: User | null
  isLoading: boolean
  pathname: string
}) {
  const isKegiatanActive =
    pathname.startsWith("/kegiatan") ||
    pathname.startsWith("/kemerdekaan") ||
    pathname.startsWith("/ramadhan") ||
    pathname.startsWith("/haul-massal") ||
    pathname.startsWith("/galeri")

  const isAlatActive = pathname.startsWith("/lelayu-generator")

  const navItemClass = (active: boolean) =>
    cn(
      "relative inline-flex h-10 items-center px-3 text-sm font-semibold transition-colors duration-200",
      active ? "text-primary" : "text-foreground/75 hover:text-primary"
    )

  return (
    <div className="flex items-center gap-2">
      <NavigationMenu viewport={false}>
        <NavigationMenuList className="gap-0.5">
          <NavigationMenuItem>
            <NavigationMenuLink asChild>
              <Link href="/" className={navItemClass(pathname === "/")}>
                Beranda
                {pathname === "/" && (
                  <motion.span
                    layoutId="org-nav-underline"
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                    className="absolute right-3 bottom-0 left-3 h-0.5 rounded-full bg-primary"
                  />
                )}
              </Link>
            </NavigationMenuLink>
          </NavigationMenuItem>

          <NavigationMenuItem>
            <NavigationMenuLink asChild>
              <Link
                href="/tentang-kami"
                className={navItemClass(pathname.startsWith("/tentang-kami"))}
              >
                Profil
                {pathname.startsWith("/tentang-kami") && (
                  <motion.span
                    layoutId="org-nav-underline"
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                    className="absolute right-3 bottom-0 left-3 h-0.5 rounded-full bg-primary"
                  />
                )}
              </Link>
            </NavigationMenuLink>
          </NavigationMenuItem>

          <NavigationMenuItem>
            <NavigationMenuTrigger
              className={cn(
                "relative h-10 rounded-lg bg-transparent px-3 text-sm font-semibold hover:bg-secondary/70 focus:bg-secondary/70 data-[state=open]:bg-secondary/70",
                isKegiatanActive ? "text-primary" : "text-foreground/75 hover:text-primary"
              )}
            >
              Kegiatan
              {isKegiatanActive && (
                <motion.span
                  layoutId="org-nav-underline"
                  transition={{ type: "spring", stiffness: 420, damping: 34 }}
                  className="absolute right-3 bottom-0 left-3 h-0.5 rounded-full bg-primary"
                />
              )}
            </NavigationMenuTrigger>
            <NavigationMenuContent className="left-0 top-full mt-2 rounded-xl border border-border bg-card p-2 shadow-xl shadow-primary/[0.06]">
              <ul className="grid w-72 gap-1">
                {LIST_KEGIATAN.map((item) => {
                  const Icon = item.icon
                  const active = pathname.startsWith(item.href)
                  return (
                    <li key={item.href}>
                      <NavigationMenuLink asChild>
                        <Link
                          href={item.href}
                          className={cn(
                            "flex items-start gap-3 rounded-lg p-3 transition-colors duration-150",
                            active ? "bg-primary/10 text-primary" : "hover:bg-secondary/70"
                          )}
                        >
                          <span
                            className={cn(
                              "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg",
                              active
                                ? "bg-primary text-primary-foreground"
                                : "bg-secondary text-primary"
                            )}
                          >
                            <Icon className="size-4" />
                          </span>
                          <div className="flex flex-col gap-0.5">
                            <span className="text-sm font-semibold leading-none text-foreground">
                              {item.title}
                            </span>
                            <p className="line-clamp-2 text-xs leading-snug text-muted-foreground">
                              {item.description}
                            </p>
                          </div>
                        </Link>
                      </NavigationMenuLink>
                    </li>
                  )
                })}
              </ul>
            </NavigationMenuContent>
          </NavigationMenuItem>

          <NavigationMenuItem>
            <NavigationMenuTrigger
              className={cn(
                "relative h-10 rounded-lg bg-transparent px-3 text-sm font-semibold hover:bg-secondary/70 focus:bg-secondary/70 data-[state=open]:bg-secondary/70",
                isAlatActive ? "text-primary" : "text-foreground/75 hover:text-primary"
              )}
            >
              Alat
              {isAlatActive && (
                <motion.span
                  layoutId="org-nav-underline"
                  transition={{ type: "spring", stiffness: 420, damping: 34 }}
                  className="absolute right-3 bottom-0 left-3 h-0.5 rounded-full bg-primary"
                />
              )}
            </NavigationMenuTrigger>
            <NavigationMenuContent className="left-0 top-full mt-2 rounded-xl border border-border bg-card p-2 shadow-xl shadow-primary/[0.06]">
              <ul className="grid w-72 gap-1">
                {LIST_ALAT.map((item) => {
                  const Icon = item.icon
                  const active = pathname.startsWith(item.href)
                  return (
                    <li key={item.href}>
                      <NavigationMenuLink asChild>
                        <Link
                          href={item.href}
                          className={cn(
                            "flex items-start gap-3 rounded-lg p-3 transition-colors duration-150",
                            active ? "bg-primary/10 text-primary" : "hover:bg-secondary/70"
                          )}
                        >
                          <span
                            className={cn(
                              "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg",
                              active
                                ? "bg-primary text-primary-foreground"
                                : "bg-secondary text-primary"
                            )}
                          >
                            <Icon className="size-4" />
                          </span>
                          <div className="flex flex-col gap-0.5">
                            <span className="text-sm font-semibold leading-none text-foreground">
                              {item.title}
                            </span>
                            <p className="line-clamp-2 text-xs leading-snug text-muted-foreground">
                              {item.description}
                            </p>
                          </div>
                        </Link>
                      </NavigationMenuLink>
                    </li>
                  )
                })}
              </ul>
            </NavigationMenuContent>
          </NavigationMenuItem>

          <NavigationMenuItem>
            <NavigationMenuLink asChild>
              <Link href="/blog" className={navItemClass(pathname.startsWith("/blog"))}>
                Berita
                {pathname.startsWith("/blog") && (
                  <motion.span
                    layoutId="org-nav-underline"
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                    className="absolute right-3 bottom-0 left-3 h-0.5 rounded-full bg-primary"
                  />
                )}
              </Link>
            </NavigationMenuLink>
          </NavigationMenuItem>
        </NavigationMenuList>
      </NavigationMenu>

      <div className="ml-2 border-l border-border pl-3">
        {isLoading ? (
          <div className="h-9 w-28 rounded-lg bg-secondary animate-pulse" aria-hidden />
        ) : user ? (
          <Link
            href="/dashboard"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3.5 text-xs font-semibold text-primary-foreground transition-all duration-200 hover:bg-primary/90 active:scale-[0.98]"
          >
            <LayoutDashboard className="size-3.5" />
            Dashboard
          </Link>
        ) : (
          <Link
            href="/login"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3.5 text-xs font-semibold text-foreground transition-colors duration-200 hover:border-primary/40 hover:text-primary active:scale-[0.98]"
          >
            Portal Pengurus
          </Link>
        )}
      </div>
    </div>
  )
}
