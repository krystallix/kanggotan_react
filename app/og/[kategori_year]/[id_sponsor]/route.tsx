import { ImageResponse } from "next/og"
import { getKategoriAll, getSponsorById } from "@/lib/supabase/queries-server"
import { slugify } from "@/lib/slug"
import { SITE_NAME } from "@/lib/site"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const EMERALD = "#156f53"
const EMERALD_DARK = "#0a2e23"
const TEXT = "#ffffff"
const MUTED = "rgba(255,255,255,0.78)"

const ogOptions = {
  width: 1200,
  height: 630,
}

function FallbackOg() {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        alignItems: "center",
        background: `linear-gradient(135deg, ${EMERALD} 0%, ${EMERALD_DARK} 100%)`,
        padding: 72,
      }}
    >
      <div
        style={{
          width: 96,
          height: 96,
          borderRadius: 24,
          background: "#ffffff",
          color: EMERALD,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: 52,
          fontWeight: 900,
          marginBottom: 32,
        }}
      >
        K
      </div>
      <h1 style={{ fontSize: 64, fontWeight: 950, letterSpacing: -2, margin: 0, color: TEXT }}>
        {SITE_NAME}
      </h1>
      <p style={{ fontSize: 26, color: MUTED, margin: "20px 0 0", textAlign: "center", maxWidth: 760 }}>
        Sponsor Kegiatan Remaja Masjid At-Ta&apos;awun Kanggotan Lor
      </p>
    </div>
  )
}

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ kategori_year: string; id_sponsor: string }> }
) {
  const { kategori_year, id_sponsor } = await params
  const sponsorId = Number(id_sponsor)
  if (!Number.isFinite(sponsorId)) {
    return new ImageResponse(<FallbackOg />, ogOptions)
  }

  const [sponsor, kategoriList] = await Promise.all([
    getSponsorById(sponsorId),
    getKategoriAll(),
  ])

  if (!sponsor) {
    return new ImageResponse(<FallbackOg />, ogOptions)
  }

  const lastDash = kategori_year.lastIndexOf("-")
  const year = Number(kategori_year.slice(lastDash + 1))
  const slugPart = lastDash > 0 ? kategori_year.slice(0, lastDash) : ""
  const kategori = slugPart ? kategoriList.find((k) => slugify(k.name) === slugPart) : undefined

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        alignItems: "center",
        background: `linear-gradient(135deg, ${EMERALD} 0%, ${EMERALD_DARK} 100%)`,
        padding: 72,
      }}
    >
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 40 }}>
          <div
            style={{
              width: 48,
              height: 48,
              borderRadius: 14,
              background: "#ffffff",
              color: EMERALD,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 26,
              fontWeight: 900,
            }}
          >
            K
          </div>
          <span style={{ fontSize: 20, fontWeight: 800, letterSpacing: 3, textTransform: "uppercase", color: MUTED }}>
            {SITE_NAME}
          </span>
        </div>

        {sponsor.logo_url ? (
          <div
            style={{
              width: 132,
              height: 132,
              borderRadius: 28,
              background: "#ffffff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              overflow: "hidden",
              padding: 18,
              marginBottom: 28,
            }}
          >
            <img src={sponsor.logo_url} alt="" width={96} height={96} style={{ objectFit: "contain" }} />
          </div>
        ) : (
          <div
            style={{
              width: 132,
              height: 132,
              borderRadius: 28,
              background: "rgba(255,255,255,0.14)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 56,
              fontWeight: 900,
              color: TEXT,
              marginBottom: 28,
            }}
          >
            {sponsor.nama.charAt(0).toUpperCase()}
          </div>
        )}

        <h1
          style={{
            fontSize: 64,
            fontWeight: 950,
            letterSpacing: -2,
            lineHeight: 1,
            margin: 0,
            color: TEXT,
            textAlign: "center",
            maxWidth: 880,
          }}
        >
          {sponsor.nama}
        </h1>

        <p style={{ fontSize: 26, fontWeight: 800, color: "rgba(255,255,255,0.88)", margin: "20px 0 0" }}>
          {kategori?.name ?? "Sponsor"}{Number.isFinite(year) ? ` · ${year}` : ""}
        </p>

        {sponsor.deskripsi && (
          <p
            style={{
              fontSize: 24,
              color: MUTED,
              margin: "24px 0 0",
              textAlign: "center",
              maxWidth: 820,
              lineHeight: 1.4,
            }}
          >
            {sponsor.deskripsi.length > 180 ? `${sponsor.deskripsi.slice(0, 180)}…` : sponsor.deskripsi}
          </p>
        )}
      </div>
    </div>,
    ogOptions
  )
}
