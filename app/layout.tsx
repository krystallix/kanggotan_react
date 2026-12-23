import type { Metadata } from "next";
import { Geist_Mono, Plus_Jakarta_Sans } from "next/font/google";
import NextTopLoader from "nextjs-toploader";
import { SpeedInsights } from "@vercel/speed-insights/next";
import "./globals.css";
import { AuthProvider } from "@/context/AuthProvider";
import { MotionProvider } from "@/components/motion";
import { Toaster } from "@/components/ui/sonner";
import { SITE_NAME, SITE_DESCRIPTION, SITE_URL } from "@/lib/site";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${SITE_NAME} | Remaja Masjid At-Ta'awun Kanggotan Lor`,
    template: `%s | ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  keywords: [
    "RISMA Kanggotan",
    "Remaja Masjid At-Ta'awun",
    "Kanggotan",
    "Kanggotan Lor",
    "Masjid At-Ta'awun",
    "Yogyakarta",
    "kegiatan remaja masjid",
    "haul massal",
    "sponsor RISMA",
  ],
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    title: `${SITE_NAME} | Remaja Masjid At-Ta'awun Kanggotan Lor`,
    description: SITE_DESCRIPTION,
    url: SITE_URL,
    locale: "id_ID",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      className={`${plusJakartaSans.variable} ${geistMono.variable}`}
    >
      <body className="antialiased selection:bg-primary/15 selection:text-primary">
        <NextTopLoader color="oklch(0.39 0.11 160)" showSpinner={false} height={2.5} />
        <SpeedInsights />
        <MotionProvider>
          <AuthProvider>{children}</AuthProvider>
        </MotionProvider>
        <Toaster position="bottom-right" richColors />
      </body>
    </html>
  );
}
