import Image from "next/image"
import Link from "next/link"
import type { Metadata } from "next"
import { createClient } from "@supabase/supabase-js"
import { CheckCircle2, ShieldAlert, ArrowLeft } from "lucide-react"
import {
  formatSignedWIB,
  type DokumenRisma,
  type SuratIzinPayload,
  type UndanganPayload,
} from "@/types/dokumen-risma"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Verifikasi Dokumen Elektronik — RISMA Kanggotan Lor",
  description:
    "Halaman resmi verifikasi keaslian dokumen elektronik RISMA Kanggotan Lor.",
  robots: { index: false, follow: false },
}

function formatTanggalID(iso?: string): string {
  if (!iso) return "—"
  const d = new Date(`${iso}T00:00:00`)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  })
}

function formatHariTanggalID(iso?: string): string {
  if (!iso) return "—"
  const d = new Date(`${iso}T00:00:00`)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  })
}

async function getDokumenByToken(token: string): Promise<DokumenRisma | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !serviceKey || !token || token.length > 64) return null

  const supabase = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })

  const { data, error } = await supabase
    .schema("db_kanggotan2")
    .from("dokumen_risma")
    .select(
      "id, jenis, nomor_surat, judul, tanggal_surat, payload, verify_token, signed_at, created_by, created_at"
    )
    .eq("verify_token", token)
    .maybeSingle()

  if (error || !data) return null
  return data as DokumenRisma
}

export default async function VerifikasiDokumenPage({
  params,
}: {
  params: Promise<{ token: string }>
}) {
  const { token } = await params
  const cleanToken = decodeURIComponent(token || "").trim()
  const doc = await getDokumenByToken(cleanToken)
  const isElectronicallySigned =
    doc &&
    (doc.payload as Record<string, unknown> | undefined)?.ttd_elektronik !== false &&
    Boolean((doc.payload as Record<string, unknown> | undefined)?.ttd_url)

  if (!doc || !isElectronicallySigned) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background px-4 py-12">
        <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 text-center shadow-xs">
          <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
            <ShieldAlert className="size-6" />
          </div>
          <h1 className="text-lg font-bold tracking-tight text-foreground">
            Dokumen Tidak Ditemukan
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Kode verifikasi{" "}
            <span className="font-semibold text-foreground">
              {cleanToken || "—"}
            </span>{" "}
            tidak terdaftar atau dokumen telah dihapus dari sistem resmi RISMA
            Kanggotan Lor.
          </p>
          <div className="mt-6">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-4 py-2 text-sm font-semibold text-foreground transition-colors hover:border-primary/40 hover:text-primary"
            >
              <ArrowLeft className="size-4" />
              Kembali ke Beranda
            </Link>
          </div>
        </div>
      </main>
    )
  }

  const signed = formatSignedWIB(doc.signed_at || doc.created_at)
  const payload = doc.payload || {}

  const jenisLabel =
    doc.jenis === "undangan"
      ? "Undangan"
      : doc.jenis === "surat_izin"
        ? "Surat Izin"
        : "Pawartos Lelayu"

  const undangan = doc.jenis === "undangan" ? (payload as UndanganPayload) : null
  const suratIzin =
    doc.jenis === "surat_izin" ? (payload as SuratIzinPayload) : null

  const pengesah =
    undangan?.sekretaris ||
    suratIzin?.sekretaris ||
    doc.created_by ||
    "Pengurus RISMA Kanggotan Lor"

  const halText =
    doc.jenis === "undangan"
      ? `Undangan — ${undangan?.acara || doc.judul}`
      : doc.jenis === "surat_izin"
        ? suratIzin?.hal || "Permohonan Surat Izin"
        : `Pawartos Lelayu — ${doc.judul}`

  return (
    <main className="min-h-screen bg-background px-4 py-10 sm:py-14">
      <div className="mx-auto max-w-xl space-y-5">
        {/* Header Organisasi */}
        <div className="flex items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-xl border border-border bg-card p-1 shadow-2xs">
              <Image
                src="/logo-risma.png"
                alt="Logo RISMA Kanggotan Lor"
                width={32}
                height={32}
                className="object-contain"
              />
            </div>
            <div className="leading-tight">
              <p className="text-sm font-bold tracking-tight text-foreground">
                RISMA Kanggotan Lor
              </p>
              <p className="text-xs text-muted-foreground">
                Verifikasi Dokumen Elektronik
              </p>
            </div>
          </Link>
        </div>

        {/* Status Terverifikasi */}
        <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs">
          <div className="flex items-start gap-3 border-b border-border bg-primary/5 px-5 py-4">
            <CheckCircle2 className="mt-0.5 size-6 shrink-0 text-primary" />
            <div>
              <h1 className="text-base font-bold tracking-tight text-foreground">
                Dokumen Asli &amp; Terverifikasi
              </h1>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Dokumen ini tercatat sah di sistem resmi Remaja Islam Masjid
                At-Ta&apos;awun (RISMA) Kanggotan Lor.
              </p>
            </div>
          </div>

          {/* Metadata Utama */}
          <dl className="divide-y divide-border px-5 text-sm">
            <div className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-3">
              <dt className="text-xs font-medium text-muted-foreground">
                Kode Verifikasi
              </dt>
              <dd className="font-semibold text-primary tabular-nums sm:col-span-2">
                {doc.verify_token}
              </dd>
            </div>

            <div className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-3">
              <dt className="text-xs font-medium text-muted-foreground">
                Jenis Dokumen
              </dt>
              <dd className="font-medium text-foreground sm:col-span-2">
                {jenisLabel}
              </dd>
            </div>

            {doc.nomor_surat && (
              <div className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-3">
                <dt className="text-xs font-medium text-muted-foreground">
                  Nomor Surat
                </dt>
                <dd className="font-semibold text-foreground tabular-nums sm:col-span-2">
                  {doc.nomor_surat}
                </dd>
              </div>
            )}

            <div className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-3">
              <dt className="text-xs font-medium text-muted-foreground">
                Hal / Perihal
              </dt>
              <dd className="font-semibold text-foreground sm:col-span-2">
                {halText}
              </dd>
            </div>

            <div className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-3">
              <dt className="text-xs font-medium text-muted-foreground">
                Tanggal Surat
              </dt>
              <dd className="text-foreground sm:col-span-2">
                {formatTanggalID(doc.tanggal_surat)}
              </dd>
            </div>

            {undangan?.tanggal_acara && (
              <div className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-3">
                <dt className="text-xs font-medium text-muted-foreground">
                  Tanggal Acara
                </dt>
                <dd className="text-foreground sm:col-span-2">
                  {formatHariTanggalID(undangan.tanggal_acara)}
                  {undangan.catatan_hari ? ` ${undangan.catatan_hari}` : ""}
                </dd>
              </div>
            )}

            <div className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-3">
              <dt className="text-xs font-medium text-muted-foreground">
                Pengesah / Sekretaris
              </dt>
              <dd className="font-semibold text-foreground sm:col-span-2">
                {pengesah}
              </dd>
            </div>

            <div className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-3">
              <dt className="text-xs font-medium text-muted-foreground">
                Waktu Pengesahan
              </dt>
              <dd className="text-foreground tabular-nums sm:col-span-2">
                {signed.dateStr} · {signed.timeStr}
              </dd>
            </div>
          </dl>
        </section>

        <p className="text-center text-xs text-muted-foreground">
          Layanan verifikasi dokumen elektronik resmi RISMA Kanggotan Lor.
        </p>
      </div>
    </main>
  )
}
