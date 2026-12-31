"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import useMeasure from "react-use-measure"
import Image from "next/image"
import Link from "next/link"
import { motion } from "framer-motion"
import DashLayout from "@/components/layout/dash-layout"
import HomeLayout from "@/components/layout/home-layout"
import { Button } from "@/components/ui/button"
import { DatePicker } from "@/components/ui/date-picker"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { useAuth } from "@/context/AuthProvider"
import {
  deleteDokumenRisma,
  getAllDataRismaClient,
  getDokumenRismaByJenisClient,
  getDokumenTtdListClient,
  insertDokumenRisma,
  updateDokumenRisma,
} from "@/lib/supabase/queries-client"
import {
  DATA_RISMA_ROLE_LABELS,
  type DataRisma,
  type DataRismaRole,
} from "@/types/data-risma"
import {
  DEFAULT_PAWARTOS_DUSUN,
  DEFAULT_TTD_FALLBACK,
  DOKUMEN_RISMA_META,
  extractNextSequence,
  formatSignedWIB,
  generateNomorSurat,
  generateVerifyToken,
  getDefaultPawartosPayload,
  getDefaultSuratIzinPayload,
  getDefaultUndanganPayload,
  toRomanMonth,
  type DokumenRisma,
  type DokumenRismaJenis,
  type DokumenTtd,
  type PawartosPayload,
  type SuratIzinPayload,
  type UndanganOrientasi,
  type UndanganPayload,
  type UndanganPerLembar,
} from "@/types/dokumen-risma"
import { toast } from "sonner"
import {
  AlertCircle,
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  FileImage,
  FileText,
  List,
  Loader2,
  MessageSquareText,
  Pencil,
  Plus,
  Printer,
  Save,
  Search,
  Share2,
  Trash2,
  Users,
  X,
} from "lucide-react"

interface DokumenRismaManagerProps {
  jenis: DokumenRismaJenis
  publicMode?: boolean
}

function todayISO(): string {
  const d = new Date()
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, "0")
  const day = String(d.getDate()).padStart(2, "0")
  return `${y}-${m}-${day}`
}

function formatTanggalID(iso: string): string {
  if (!iso) return "—"
  const d = new Date(`${iso}T00:00:00`)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  })
}

function formatHariID(iso: string): string {
  if (!iso) return "—"
  const d = new Date(`${iso}T00:00:00`)
  if (Number.isNaN(d.getTime())) return "—"
  return d.toLocaleDateString("id-ID", { weekday: "long" })
}

const PASARAN_JAWA = ["Legi", "Pahing", "Pon", "Wage", "Kliwon"] as const

function formatHariPasaranID(iso: string): string {
  if (!iso) return "—"
  const parts = iso.split("-").map(Number)
  if (parts.length !== 3 || parts.some(Number.isNaN)) return iso
  const [y, m, day] = parts
  const utcDays = Math.floor(Date.UTC(y, m - 1, day) / 86400000)
  // 1970-01-01 = Kamis Wage (index 3)
  const pasaranIdx = (((utcDays + 3) % 5) + 5) % 5
  const hari = formatHariID(iso)
  return `${hari} ${PASARAN_JAWA[pasaranIdx]}`
}

function formatKeluargaBerdukaLines(raw: string): string[] {
  const userLines = (raw || "")
    .split(/\r?\n/)
    .map((line) => line.trim().replace(/^\d+\.\s*/, "").trim())
    .filter(
      (line) =>
        Boolean(line) &&
        !/^lan\s+sed(aya|oyo)\s+keluarga$/i.test(line)
    )
  return [...userLines, "Lan sedaya keluarga"]
}

function getLinesMissingParens(raw: string): string[] {
  return (raw || "")
    .split(/\r?\n/)
    .map((line) => line.trim().replace(/^\d+\.\s*/, "").trim())
    .filter(
      (line) =>
        Boolean(line) &&
        !/^lan\s+sed(aya|oyo)\s+keluarga$/i.test(line) &&
        !/\([^)]+\)/.test(line)
    )
}

function formatShortRT(rt: string): string {
  const trimmed = (rt || "").trim()
  if (!trimmed) return ""
  const match = trimmed.match(/^(?:RT\s*)?0*(\d+)$/i)
  if (match) return `RT ${match[1]}`
  return trimmed
}

function printHtmlClean(html: string) {
  const existing = document.getElementById("risma-print-frame")
  if (existing) existing.remove()

  const iframe = document.createElement("iframe")
  iframe.id = "risma-print-frame"
  iframe.style.position = "fixed"
  iframe.style.right = "0"
  iframe.style.bottom = "0"
  iframe.style.width = "0"
  iframe.style.height = "0"
  iframe.style.border = "0"
  iframe.style.visibility = "hidden"
  document.body.appendChild(iframe)

  const doc = iframe.contentWindow?.document
  if (!doc || !iframe.contentWindow) {
    iframe.remove()
    return
  }

  doc.open()
  doc.write(html)
  doc.close()

  const runPrint = () => {
    const win = iframe.contentWindow
    if (!win) return
    win.focus()
    win.print()
    setTimeout(() => {
      iframe.remove()
    }, 1000)
  }

  const imgs = Array.from(doc.images)
  if (imgs.length === 0) {
    setTimeout(runPrint, 150)
  } else {
    let done = false
    const finish = () => {
      if (done) return
      done = true
      setTimeout(runPrint, 120)
    }
    Promise.all(
      imgs.map(
        (img) =>
          new Promise<void>((resolve) => {
            if (img.complete) {
              resolve()
              return
            }
            img.onload = () => resolve()
            img.onerror = () => resolve()
          })
      )
    ).then(finish)
    setTimeout(finish, 2500)
  }
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
}

function syncNomorSuratDate(currentNomor: string, nextTanggalISO: string): string {
  const d = new Date(`${nextTanggalISO}T00:00:00`)
  if (Number.isNaN(d.getTime())) return currentNomor
  const roman = toRomanMonth(d.getMonth() + 1)
  const year = d.getFullYear()
  return currentNomor.replace(
    /\/(I|II|III|IV|V|VI|VII|VIII|IX|X|XI|XII)\/\d{4}$/,
    `/${roman}/${year}`
  )
}

function getDefaultPayload(jenis: DokumenRismaJenis): Record<string, unknown> {
  if (jenis === "undangan") return { ...getDefaultUndanganPayload() }
  if (jenis === "surat_izin") return { ...getDefaultSuratIzinPayload() }
  return { ...getDefaultPawartosPayload() }
}

function mergePayload(
  jenis: DokumenRismaJenis,
  raw?: Record<string, unknown>
): Record<string, unknown> {
  const merged = { ...getDefaultPayload(jenis), ...(raw || {}) }
  if (jenis === "undangan") {
    const roles = Array.isArray(merged.penerima_roles)
      ? (merged.penerima_roles as DataRismaRole[])
      : (["risma"] as DataRismaRole[])
    merged.penerima_roles = roles.length > 0 ? roles : ["risma"]
  }
  return merged
}

function chunkRecipients<T>(list: T[], size: number): T[][] {
  if (list.length === 0) return [[]]
  const chunks: T[][] = []
  for (let i = 0; i < list.length; i += size) {
    chunks.push(list.slice(i, i + size))
  }
  return chunks
}

const PAWARTOS_CORNER_SVG = `<svg viewBox="0 0 64 64" width="44" height="44" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M4 60V12C4 7.58 7.58 4 12 4H60" stroke="#111" stroke-width="1.6"/>
  <path d="M9 56V16C9 12.13 12.13 9 16 9H56" stroke="#111" stroke-width="0.9"/>
  <path d="M12 12C17 12 22 15 24 20C19 22 15 19 12 12Z" fill="#111"/>
  <path d="M12 12C12 17 15 22 20 24C22 19 19 15 12 12Z" fill="#111"/>
  <path d="M24 12C28 9 34 9 38 12C34 15 28 15 24 12Z" stroke="#111" stroke-width="1.1" fill="#fff"/>
  <path d="M12 24C9 28 9 34 12 38C15 34 15 28 12 24Z" stroke="#111" stroke-width="1.1" fill="#fff"/>
  <circle cx="20" cy="20" r="2.2" fill="#111"/>
  <circle cx="31" cy="12" r="1.3" fill="#111"/>
  <circle cx="12" cy="31" r="1.3" fill="#111"/>
  <path d="M42 12C45 10 49 10 52 12C49 14 45 14 42 12Z" fill="#111"/>
  <path d="M12 42C10 45 10 49 12 52C14 49 14 45 12 42Z" fill="#111"/>
</svg>`

function PawartosCorner({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      className={className}
      fill="none"
      aria-hidden="true"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path d="M4 60V12C4 7.58 7.58 4 12 4H60" stroke="#111" strokeWidth="1.6" />
      <path d="M9 56V16C9 12.13 12.13 9 16 9H56" stroke="#111" strokeWidth="0.9" />
      <path d="M12 12C17 12 22 15 24 20C19 22 15 19 12 12Z" fill="#111" />
      <path d="M12 12C12 17 15 22 20 24C22 19 19 15 12 12Z" fill="#111" />
      <path d="M24 12C28 9 34 9 38 12C34 15 28 15 24 12Z" stroke="#111" strokeWidth="1.1" fill="#fff" />
      <path d="M12 24C9 28 9 34 12 38C15 34 15 28 12 24Z" stroke="#111" strokeWidth="1.1" fill="#fff" />
      <circle cx="20" cy="20" r="2.2" fill="#111" />
      <circle cx="31" cy="12" r="1.3" fill="#111" />
      <circle cx="12" cy="31" r="1.3" fill="#111" />
      <path d="M42 12C45 10 49 10 52 12C49 14 45 14 42 12Z" fill="#111" />
      <path d="M12 42C10 45 10 49 12 52C14 49 14 45 12 42Z" fill="#111" />
    </svg>
  )
}

function buildPawartosPageHtml(params: {
  judul: string
  payload: PawartosPayload
  wontenIng: string
  wafatDinten: string
  wafatTgl: string
  makamDinten: string
  makamTgl: string
}): string {
  const { judul, payload, wontenIng, wafatDinten, wafatTgl, makamDinten, makamTgl } = params
  const kagemHtml = payload.kagem_yth?.trim()
    ? `<u>${escapeHtml(payload.kagem_yth.trim())}</u>`
    : `<span class="paw-blank">&nbsp;</span>`
  const wontenHtml = wontenIng.trim()
    ? `<span class="paw-dusun">${escapeHtml(wontenIng.trim())}</span>`
    : `<span class="paw-blank">&nbsp;</span>`
  const usiaHtml = payload.usia?.trim()
    ? `<p class="paw-usia">Yuswa ${escapeHtml(payload.usia.trim())}</p>`
    : ""
  const alamatHtml = payload.alamat?.trim()
    ? `<p class="paw-alamat">( ${escapeHtml(payload.alamat.trim())} )</p>`
    : ""
  const allKeluarga = formatKeluargaBerdukaLines(payload.keluarga_berduka)
  const isTwoCol = allKeluarga.length > 5
  const isCompact = allKeluarga.length > 10
  let sungkowoHtml = ""
  if (isTwoCol) {
    const mid = Math.ceil(allKeluarga.length / 2)
    const leftItems = allKeluarga
      .slice(0, mid)
      .map(
        (line, idx) =>
          `<li><span style="width:20px;flex-shrink:0;">${idx + 1}.</span><span>${escapeHtml(line)}</span></li>`
      )
      .join("")
    const rightItems = allKeluarga
      .slice(mid)
      .map(
        (line, idx) =>
          `<li><span style="width:20px;flex-shrink:0;">${mid + idx + 1}.</span><span>${escapeHtml(line)}</span></li>`
      )
      .join("")
    sungkowoHtml = `
      <div class="paw-sungkowo-wide">
        <div class="paw-sungkowo-title">Ingkang nandang sungkowo :</div>
        <div class="paw-sungkowo-grid">
          <ol class="paw-sungkowo-col-left">${leftItems}</ol>
          <ol class="paw-sungkowo-col-right">${rightItems}</ol>
        </div>
      </div>
    `
  } else {
    const keluargaItems = allKeluarga
      .map(
        (line, idx) =>
          `<li><span style="width:20px;flex-shrink:0;">${idx + 1}.</span><span>${escapeHtml(line)}</span></li>`
      )
      .join("")
    sungkowoHtml = `
      <div class="paw-sungkowo">
        <div>Ingkang nandang sungkowo :</div>
        <ol>${keluargaItems}</ol>
      </div>
    `
  }

  return `
    <div class="portrait-page${isCompact ? " paw-compact" : ""}">
      <div class="paw-frame">
        <span class="paw-corner paw-tl">${PAWARTOS_CORNER_SVG}</span>
        <span class="paw-corner paw-tr">${PAWARTOS_CORNER_SVG}</span>
        <span class="paw-corner paw-bl">${PAWARTOS_CORNER_SVG}</span>
        <span class="paw-corner paw-br">${PAWARTOS_CORNER_SVG}</span>
        <h2 class="paw-title">PAWARTOS LELAYU</h2>
        <div class="paw-kagem">
          <div>Kagem Yth</div>
          <div>Bapak/Ibu/Sdr ${kagemHtml}</div>
          <div>Wonten ing ${wontenHtml}</div>
        </div>
        <div>
          <p style="font-weight:700;font-style:italic;">Assalamu&rsquo;alaikum Wr. Wb.</p>
          <p style="font-weight:700;">Inna lillahi wa inna ilahi roji&rsquo;un.</p>
          <p>Sampun kapundhut wangsul wonten ngarsanipun Gusti Allah SWT kanthi tenang, panjenenganipun :</p>
        </div>
        <div class="paw-name-block">
          <p class="paw-name">${escapeHtml(judul || "Bp. Fulan/Ibu Fulana")}</p>
          ${usiaHtml}
          ${alamatHtml}
        </div>
        <div>
          <p class="paw-sec-label">Ingkang Sedo rikolo :</p>
          <table class="paw-tbl">
            <tr><td style="width:92px;">Dinten</td><td style="width:12px;">:</td><td>${escapeHtml(wafatDinten)}</td></tr>
            <tr><td>Tanggal</td><td>:</td><td>${escapeHtml(wafatTgl)}</td></tr>
            <tr><td>Wanci</td><td>:</td><td>${escapeHtml(payload.wafat_pukul || "—")}</td></tr>
            <tr><td>Wonten ing</td><td>:</td><td>${escapeHtml(payload.wafat_tempat || "—")}</td></tr>
          </table>
        </div>
        <div>
          <p class="paw-sec-label">Wondene Jenazah badhe kasareaken :</p>
          <table class="paw-tbl">
            <tr><td style="width:92px;">Dinten</td><td style="width:12px;">:</td><td>${escapeHtml(makamDinten)}</td></tr>
            <tr><td>Tanggal</td><td>:</td><td>${escapeHtml(makamTgl)}</td></tr>
            <tr><td>Wanci</td><td>:</td><td>${escapeHtml(payload.pemakaman_pukul || "—")}</td></tr>
            <tr><td>Wonten ing</td><td>:</td><td>${escapeHtml(payload.pemakaman_lokasi || "—")}</td></tr>
          </table>
        </div>
        <div class="paw-closing">
          <p>Mekaten berita lelayu kaaturaken, mugi-mugi andadosno pamrikso.</p>
          <p style="font-style:italic;">Wassalamu&rsquo;alaikum Wr. Wb.</p>
        </div>
        ${sungkowoHtml}
      </div>
    </div>
  `
}

function buildUndanganCardHtml(params: {
  nomorSurat: string
  tanggalSurat: string
  recipientLabel: string
  payload: UndanganPayload
  acara: string
  qrDataUrl: string
  signedAt: string
}): string {
  const {
    nomorSurat,
    tanggalSurat,
    recipientLabel,
    payload,
    acara,
    qrDataUrl,
    signedAt,
  } = params
  const hariBase = payload.tanggal_acara ? formatHariID(payload.tanggal_acara) : "—"
  const hariDisplay = payload.catatan_hari?.trim()
    ? `${hariBase} ${payload.catatan_hari.trim()}`
    : hariBase
  const tanggalDisplay = payload.tanggal_acara
    ? formatTanggalID(payload.tanggal_acara)
    : "—"
  const pembuka =
    payload.paragraf_pembuka?.trim() ||
    "Mengharap dengan sangat kehadiran Sdr/i Remaja Islam Masjid At-Ta'awun dalam pertemuan rutin yang insya Allah akan diselenggarakan besok pada:"
  const penutup =
    payload.paragraf_penutup?.trim() ||
    "Demikian undangan ini kami sampaikan, atas kehadirannya kami ucapkan terima kasih."

  const recipientHtml = recipientLabel
    ? `<u>${escapeHtml(recipientLabel)}</u>`
    : `<span class="und-blank-recipient">&nbsp;</span>`
  const nbHtml = payload.nb?.trim()
    ? `<div class="und-nb"><strong>NB :</strong> ${escapeHtml(payload.nb.trim())}</div>`
    : ""

  const signed = formatSignedWIB(signedAt)
  const isElectronic = Boolean(payload.ttd_elektronik !== false && payload.ttd_url)
  const qrImgHtml = qrDataUrl
    ? `<img src="${qrDataUrl}" alt="QR Verifikasi" class="esig-qr" />`
    : ""
  const wetSigHtml = payload.ttd_url
    ? `<img src="${escapeHtml(payload.ttd_url)}" alt="TTD" class="esig-wet" />`
    : `<div style="height:26px;"></div>`

  const ttdSectionHtml = isElectronic
    ? `
      <div class="und-ttd-esig">
        <div class="und-ttd-date">Kanggotan, ${escapeHtml(formatTanggalID(tanggalSurat))}</div>
        <div class="und-ttd-role">Sekretaris</div>
        <div class="esig-box">
          ${qrImgHtml}
          <div class="esig-right">
            ${wetSigHtml}
            <div class="esig-meta">
              <div>Ditandatangani elektronik:</div>
              <div class="esig-name">${escapeHtml(payload.sekretaris || "........................")}</div>
              <div>${escapeHtml(signed.dateStr)}</div>
              <div>${escapeHtml(signed.timeStr)}</div>
            </div>
          </div>
        </div>
      </div>`
    : `
      <div class="und-ttd-classic">
        <div class="und-ttd-date">Kanggotan, ${escapeHtml(formatTanggalID(tanggalSurat))}</div>
        <div class="und-ttd-role">Sekretaris</div>
        ${
          payload.ttd_url
            ? `<img src="${escapeHtml(payload.ttd_url)}" alt="TTD" class="und-ttd-classic-img" />`
            : `<div class="und-ttd-classic-space"></div>`
        }
        <div class="und-ttd-classic-name">${escapeHtml(payload.sekretaris || "........................")}</div>
      </div>`

  return `
    <div class="und-card">
      <div class="und-kop">
        <div class="und-kop-l1">REMAJA ISLAM MASJID AT-TA&rsquo;AWUN</div>
        <div class="und-kop-l2">&ldquo;RISMA&rdquo;</div>
        <div class="und-kop-l3">Kanggotan RW 05 Pleret Bantul Yogyakarta 55791</div>
      </div>
      <div class="und-rule"></div>

      <table class="und-meta">
        <tr><td class="lbl">No</td><td class="sep">:</td><td>${escapeHtml(nomorSurat || "—")}</td></tr>
        <tr><td class="lbl">Hal</td><td class="sep">:</td><td><u>UNDANGAN</u></td></tr>
      </table>

      <div class="und-kepada">
        <div>Kepada Yth.</div>
        <div>${recipientHtml}</div>
        <div>Di Kanggotan</div>
      </div>

      <p class="und-salam">Assalamu&rsquo;alaikum. Wr. Wb.</p>
      <p class="und-body">${escapeHtml(pembuka)}</p>

      <table class="und-detail">
        <tr><td class="dlbl">Hari</td><td class="dsep">:</td><td>${escapeHtml(hariDisplay)}</td></tr>
        <tr><td class="dlbl">Tanggal</td><td class="dsep">:</td><td>${escapeHtml(tanggalDisplay)}</td></tr>
        <tr><td class="dlbl">Waktu</td><td class="dsep">:</td><td>${escapeHtml(payload.waktu || "—")}</td></tr>
        <tr><td class="dlbl">Tempat</td><td class="dsep">:</td><td>${escapeHtml(payload.tempat || "—")}</td></tr>
        <tr><td class="dlbl">Acara</td><td class="dsep">:</td><td>${escapeHtml(acara || payload.acara || "—")}</td></tr>
      </table>

      <p class="und-body">${escapeHtml(penutup)}</p>
      <p class="und-salam">Wassalamu&rsquo;alaikum. Wr. Wb.</p>
      ${nbHtml}

      ${ttdSectionHtml}
    </div>
  `
}

function buildWhatsAppText(
  jenis: DokumenRismaJenis,
  nomorSurat: string,
  judul: string,
  tanggalSurat: string,
  payload: Record<string, unknown>
): string {
  if (jenis === "undangan") {
    const p = payload as UndanganPayload
    const hariBase = p.tanggal_acara ? formatHariID(p.tanggal_acara) : "-"
    const hariDisplay = p.catatan_hari?.trim()
      ? `${hariBase} ${p.catatan_hari.trim()}`
      : hariBase
    const tglDisplay = p.tanggal_acara ? formatTanggalID(p.tanggal_acara) : "-"
    const rolesLabel = (p.penerima_roles || ["risma"])
      .map((r) => DATA_RISMA_ROLE_LABELS[r] || r)
      .join(", ")
    return [
      `*UNDANGAN — REMAJA ISLAM MASJID AT-TA'AWUN "RISMA"*`,
      nomorSurat ? `No: ${nomorSurat}` : "",
      `Kepada Yth: *Seluruh ${rolesLabel}*`,
      "",
      `Assalamu'alaikum. Wr. Wb.`,
      p.paragraf_pembuka ||
        "Mengharap dengan sangat kehadiran Sdr/i Remaja Islam Masjid At-Ta'awun dalam pertemuan rutin yang insya Allah akan diselenggarakan besok pada:",
      "",
      `• Hari: ${hariDisplay}`,
      `• Tanggal: ${tglDisplay}`,
      `• Waktu: ${p.waktu || "-"}`,
      `• Tempat: ${p.tempat || "-"}`,
      `• Acara: ${judul || p.acara || "-"}`,
      "",
      p.paragraf_penutup ||
        "Demikian undangan ini kami sampaikan, atas kehadirannya kami ucapkan terima kasih.",
      `Wassalamu'alaikum. Wr. Wb.`,
      "",
      `Kanggotan, ${formatTanggalID(tanggalSurat)}`,
      `Sekretaris: *${p.sekretaris || "-"}*`,
      p.nb?.trim() ? `\nNB: ${p.nb.trim()}` : "",
    ]
      .filter((line, idx, arr) => !(line === "" && arr[idx - 1] === ""))
      .join("\n")
  }

  if (jenis === "surat_izin") {
    const p = payload as SuratIzinPayload
    return [
      `*${(p.hal || "PERMOHONAN SURAT IZIN").toUpperCase()} — RISMA KANGGOTAN LOR*`,
      nomorSurat ? `No: ${nomorSurat}` : "",
      `Kepada Yth. ${p.kepada || "Bpk/Ibu Guru"}`,
      "",
      p.salam_pembuka || "Assalamu'alaikum Wr.Wb.",
      p.paragraf_pembuka || "",
      "",
      `• Nama: *${p.nama_penerima_izin || judul || "-"}*`,
      p.nilai_identitas
        ? `• ${p.label_identitas || "Kelas"}: ${p.nilai_identitas}`
        : "",
      "",
      p.keterangan_izin || "",
      p.paragraf_penutup || "",
      "",
      `Kanggotan, ${formatTanggalID(tanggalSurat)}`,
      `Sekretaris: *${p.sekretaris || "-"}*`,
    ]
      .filter((line, idx, arr) => !(line === "" && arr[idx - 1] === ""))
      .join("\n")
  }

  const p = payload as PawartosPayload
  const keluargaLines = formatKeluargaBerdukaLines(p.keluarga_berduka)
    .map((line, i) => `${i + 1}. ${line}`)
    .join("\n")
  return [
    `*PAWARTOS LELAYU*`,
    "",
    `_Assalamu'alaikum Wr. Wb._`,
    `*Inna lillahi wa inna ilahi roji'un.*`,
    `Sampun kapundhut wangsul wonten ngarsanipun Gusti Allah SWT kanthi tenang, panjenenganipun :`,
    "",
    `*${judul || "Bp. Fulan/Ibu Fulana"}*`,
    p.usia ? `Yuswa ${p.usia}` : "",
    p.alamat ? `*( ${p.alamat} )*` : "",
    "",
    `Ingkang Sedo rikolo :`,
    `• Dinten : ${p.wafat_tanggal ? formatHariPasaranID(p.wafat_tanggal) : "-"}`,
    `• Tanggal : ${p.wafat_tanggal ? formatTanggalID(p.wafat_tanggal) : "-"}`,
    `• Wanci : ${p.wafat_pukul || "-"}`,
    `• Wonten ing : ${p.wafat_tempat || "-"}`,
    "",
    `Wondene Jenazah badhe kasareaken :`,
    `• Dinten : ${p.pemakaman_tanggal ? formatHariPasaranID(p.pemakaman_tanggal) : "-"}`,
    `• Tanggal : ${p.pemakaman_tanggal ? formatTanggalID(p.pemakaman_tanggal) : "-"}`,
    `• Wanci : ${p.pemakaman_pukul || "-"}`,
    `• Wonten ing : ${p.pemakaman_lokasi || "-"}`,
    "",
    `*Mekaten berita lelayu kaaturaken, mugi-mugi andadosno pamrikso.*`,
    `*_Wassalamu'alaikum Wr. Wb._*`,
    `\n*Ingkang nandang sungkowo :*\n${keluargaLines}`,
  ]
    .filter((line, idx, arr) => !(line === "" && arr[idx - 1] === ""))
    .join("\n")
}

export default function DokumenRismaManager({
  jenis,
  publicMode = false,
}: DokumenRismaManagerProps) {
  const meta = DOKUMEN_RISMA_META[jenis]
  const { user, fullName } = useAuth()
  const canSaveToDb = !publicMode || Boolean(user)

  const [items, setItems] = useState<DokumenRisma[]>([])
  const [loading, setLoading] = useState(!publicMode)
  const [dbError, setDbError] = useState(false)
  const [search, setSearch] = useState("")

  // Data anggota untuk penerima undangan & daftar TTD global
  const [allMembers, setAllMembers] = useState<DataRisma[]>([])
  const [loadingMembers, setLoadingMembers] = useState(
    !publicMode && jenis === "undangan"
  )
  const [ttdOptions, setTtdOptions] = useState<DokumenTtd[]>([
    DEFAULT_TTD_FALLBACK,
  ])
  const [pasaranMap, setPasaranMap] = useState<Record<string, string>>({})
  const [previewSheet, setPreviewSheet] = useState(0)
  const [pawartosPreviewPage, setPawartosPreviewPage] = useState(0)
  const [pawartosPrintDialogOpen, setPawartosPrintDialogOpen] = useState(false)
  const [pawartosPrintCountInput, setPawartosPrintCountInput] = useState("25")

  // Editor state
  const [mode, setMode] = useState<"list" | "editor">(
    publicMode ? "editor" : "list"
  )
  const [mobileListOpen, setMobileListOpen] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [verifyToken, setVerifyToken] = useState<string>("")
  const [signedAt, setSignedAt] = useState<string>("")
  const [qrDataUrl, setQrDataUrl] = useState<string>("")
  const [nomorSurat, setNomorSurat] = useState("")
  const [judul, setJudul] = useState("")
  const [tanggalSurat, setTanggalSurat] = useState(todayISO)
  const [payload, setPayload] = useState<Record<string, unknown>>(() =>
    getDefaultPayload(jenis)
  )
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)

  // Delete state
  const [deleteTarget, setDeleteTarget] = useState<DokumenRisma | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [sharingFile, setSharingFile] = useState(false)

  const previewRef = useRef<HTMLDivElement | null>(null)
  const undanganCardRef = useRef<HTMLDivElement | null>(null)

  const refresh = useCallback(async () => {
    if (publicMode && !user) return
    try {
      const data = await getDokumenRismaByJenisClient(jenis)
      setItems(data)
      setDbError(false)
    } catch {
      setDbError(true)
    }
  }, [jenis, publicMode, user])

  useEffect(() => {
    if (publicMode) return
    let active = true
    getDokumenRismaByJenisClient(jenis)
      .then((data) => {
        if (!active) return
        setItems(data)
        setDbError(false)
      })
      .catch(() => {
        if (active) setDbError(true)
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    if (jenis === "undangan") {
      getAllDataRismaClient()
        .then((members) => {
          if (active) setAllMembers(members)
        })
        .catch(() => {
          // silently ignore if data_risma table is not ready yet
        })
        .finally(() => {
          if (active) setLoadingMembers(false)
        })
    }

    if (jenis === "undangan" || jenis === "surat_izin") {
      getDokumenTtdListClient()
        .then((list) => {
          if (!active || list.length === 0) return
          setTtdOptions(list)
          const regDefault = list.find((t) => t.is_default) || list[0]
          setPayload((prev) => {
            const curUrl = typeof prev.ttd_url === "string" ? prev.ttd_url : ""
            if (!curUrl || curUrl === "/ttd-annisa-eka.png") {
              return {
                ...prev,
                sekretaris: regDefault.nama,
                ttd_url: regDefault.image_url,
              }
            }
            return prev
          })
        })
        .catch(() => {
          // keep DEFAULT_TTD_FALLBACK if dokumen_ttd table is not ready yet
        })
    }

    return () => {
      active = false
    }
  }, [jenis, publicMode])

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return items
    return items.filter(
      (item) =>
        item.judul.toLowerCase().includes(q) ||
        item.nomor_surat.toLowerCase().includes(q) ||
        item.tanggal_surat.includes(q)
    )
  }, [items, search])

  // Undangan: hitung daftar penerima terdeduplikasi & urut RT → Nama
  const undanganPayload = payload as UndanganPayload
  const selectedRoles = useMemo<DataRismaRole[]>(() => {
    if (jenis !== "undangan") return []
    const r = undanganPayload.penerima_roles
    return Array.isArray(r) && r.length > 0 ? r : ["risma"]
  }, [jenis, undanganPayload.penerima_roles])

  const roleCounts = useMemo(
    () => ({
      pra: allMembers.filter((m) => m.roles?.includes("pra")).length,
      risma: allMembers.filter((m) => m.roles?.includes("risma")).length,
      pengurus: allMembers.filter((m) => m.roles?.includes("pengurus")).length,
    }),
    [allMembers]
  )

  const selectedRecipients = useMemo(() => {
    if (jenis !== "undangan") return []
    const seen = new Set<number>()
    const matched = allMembers.filter((m) => {
      if (seen.has(m.id)) return false
      const ok = selectedRoles.some((role) => m.roles?.includes(role))
      if (ok) seen.add(m.id)
      return ok
    })
    return matched.sort((a, b) => {
      const rtCmp = (a.rt || "").localeCompare(b.rt || "", "id", {
        numeric: true,
        sensitivity: "base",
      })
      if (rtCmp !== 0) return rtCmp
      return a.nama.localeCompare(b.nama, "id", { sensitivity: "base" })
    })
  }, [jenis, allMembers, selectedRoles])

  const undanganOrientasi: UndanganOrientasi =
    undanganPayload.orientasi === "portrait" ? "portrait" : "landscape"
  const undanganPerLembar: UndanganPerLembar =
    undanganPayload.per_lembar === 1 || undanganPayload.per_lembar === 2
      ? undanganPayload.per_lembar
      : 3

  const recipientSheets = useMemo(() => {
    if (selectedRecipients.length === 0) {
      return [[{ id: 0, nama: "Nama Penerima", rt: "RT 1" }]]
    }
    return chunkRecipients(selectedRecipients, undanganPerLembar)
  }, [selectedRecipients, undanganPerLembar])

  const safeSheetIndex = Math.min(previewSheet, recipientSheets.length - 1)

  const pawartosPayload = payload as PawartosPayload
  const pawartosUseDusun =
    jenis === "pawartos"
      ? pawartosPayload.gunakan_daftar_dusun !== false
      : false
  const pawartosDusunList = useMemo<string[]>(() => {
    if (jenis !== "pawartos") return []
    return Array.isArray(pawartosPayload.daftar_dusun)
      ? pawartosPayload.daftar_dusun
      : [...DEFAULT_PAWARTOS_DUSUN]
  }, [jenis, pawartosPayload.daftar_dusun])
  const pawartosJumlahCetak =
    jenis === "pawartos" &&
    typeof pawartosPayload.jumlah_cetak === "number" &&
    pawartosPayload.jumlah_cetak >= 1
      ? pawartosPayload.jumlah_cetak
      : 25
  const safePawartosPage = Math.min(
    pawartosPreviewPage,
    Math.max(0, pawartosJumlahCetak - 1)
  )
  const pawartosPreviewWontenIng = pawartosUseDusun
    ? pawartosDusunList[safePawartosPage] || ""
    : pawartosPayload.wonten_ing_tujuan || ""

  const wafatTanggal =
    jenis === "pawartos" ? pawartosPayload.wafat_tanggal || "" : ""
  const pemakamanTanggal =
    jenis === "pawartos" ? pawartosPayload.pemakaman_tanggal || "" : ""

  useEffect(() => {
    const dates = Array.from(
      new Set([wafatTanggal, pemakamanTanggal].filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)))
    )
    if (dates.length === 0) return

    let active = true
    Promise.all(
      dates.map(async (iso) => {
        try {
          const res = await fetch(`/api/pasaran?date=${encodeURIComponent(iso)}`)
          if (!res.ok) return null
          const json = (await res.json()) as { label?: string }
          return json.label ? ([iso, json.label] as const) : null
        } catch {
          return null
        }
      })
    ).then((results) => {
      if (!active) return
      const entries = results.filter(
        (r): r is readonly [string, string] => r !== null
      )
      if (entries.length === 0) return
      setPasaranMap((prev) => {
        let changed = false
        const next = { ...prev }
        for (const [iso, label] of entries) {
          if (next[iso] !== label) {
            next[iso] = label
            changed = true
          }
        }
        return changed ? next : prev
      })
    })

    return () => {
      active = false
    }
  }, [wafatTanggal, pemakamanTanggal])

  const setField = (key: string, value: unknown) => {
    setPayload((prev) => ({ ...prev, [key]: value }))
  }

  const handleToggleRecipientRole = (role: DataRismaRole) => {
    const exists = selectedRoles.includes(role)
    const next = exists
      ? selectedRoles.filter((r) => r !== role)
      : [...selectedRoles, role]
    if (next.length === 0) {
      toast.info("Minimal pilih 1 kelompok penerima")
      return
    }
    setField("penerima_roles", next)
    setPreviewSheet(0)
  }

  const clearFieldError = (key: string) => {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev
      const next = { ...prev }
      delete next[key]
      return next
    })
  }

  const handleTanggalSuratChange = (nextDate: string) => {
    setTanggalSurat(nextDate)
    clearFieldError("tanggal_surat")
    if (meta.showNomorSurat && nomorSurat) {
      setNomorSurat((prev) => syncNomorSuratDate(prev, nextDate))
    }
    if (nextDate && nextDate < todayISO()) {
      toast.warning(
        `Tanggal dokumen (${formatTanggalID(nextDate)}) lebih awal dari hari ini — tetap bisa disimpan.`
      )
    }
  }

  const handleTanggalAcaraChange = (nextDate: string) => {
    setField("tanggal_acara", nextDate)
    clearFieldError("tanggal_acara")
    if (nextDate && nextDate < todayISO()) {
      toast.warning(
        `Tanggal acara (${formatTanggalID(nextDate)}) sudah lewat dari hari ini — tetap bisa disimpan.`
      )
    }
  }

  const defaultTtd = useMemo(
    () => ttdOptions.find((t) => t.is_default) || ttdOptions[0] || DEFAULT_TTD_FALLBACK,
    [ttdOptions]
  )

  // Generate QR Code PNG data URL (level M + logo RISMA kecil) agar tetap simpel & mudah dipindai
  useEffect(() => {
    if (
      mode !== "editor" ||
      (jenis !== "undangan" && jenis !== "surat_izin") ||
      !verifyToken
    ) {
      return
    }
    let active = true
    const baseUrl =
      typeof window !== "undefined"
        ? window.location.origin
        : process.env.NEXT_PUBLIC_APP_URL || "https://arkane.my.id"
    const targetUrl = `${baseUrl}/verifikasi/${verifyToken}`

    import("qr-code-styling")
      .then(({ default: QRCodeStyling }) => {
        const qr = new QRCodeStyling({
          width: 240,
          height: 240,
          type: "canvas",
          data: targetUrl,
          image: "/logo-risma.png",
          margin: 2,
          qrOptions: {
            errorCorrectionLevel: "M",
          },
          dotsOptions: {
            color: "#000000",
            type: "square",
          },
          cornersSquareOptions: {
            color: "#000000",
            type: "square",
          },
          cornersDotOptions: {
            color: "#000000",
            type: "square",
          },
          backgroundOptions: {
            color: "#ffffff",
          },
          imageOptions: {
            crossOrigin: "anonymous",
            margin: 2,
            imageSize: 0.22,
          },
        })
        return qr.getRawData("png")
      })
      .then((raw) => {
        if (!active || !raw) return
        const blob =
          raw instanceof Blob
            ? raw
            : new Blob([new Uint8Array(raw)], { type: "image/png" })
        const reader = new FileReader()
        reader.onloadend = () => {
          if (active && typeof reader.result === "string") {
            setQrDataUrl(reader.result)
          }
        }
        reader.readAsDataURL(blob)
      })
      .catch(() => {
        // ignore QR generation failure
      })

    return () => {
      active = false
    }
  }, [mode, jenis, verifyToken])

  const openNew = () => {
    const today = todayISO()
    const nextSeq = extractNextSequence(items)
    setEditingId(null)
    setVerifyToken(generateVerifyToken())
    setSignedAt(new Date().toISOString())
    setTanggalSurat(today)
    setNomorSurat(
      meta.showNomorSurat ? generateNomorSurat(nextSeq, today) : ""
    )
    setJudul("")
    const basePayload = getDefaultPayload(jenis)
    if (jenis === "undangan" || jenis === "surat_izin") {
      basePayload.sekretaris = defaultTtd.nama
      basePayload.ttd_url = defaultTtd.image_url
    }
    setPayload(basePayload)
    setFieldErrors({})
    setPreviewSheet(0)
    setMobileListOpen(false)
    setMode("editor")
  }

  const openEdit = (doc: DokumenRisma) => {
    setEditingId(doc.id)
    setVerifyToken(doc.verify_token || generateVerifyToken())
    setSignedAt(doc.signed_at || doc.created_at || new Date().toISOString())
    setNomorSurat(doc.nomor_surat || "")
    setJudul(doc.judul || "")
    setTanggalSurat(doc.tanggal_surat || todayISO())
    const merged = mergePayload(jenis, doc.payload)
    if (jenis === "undangan" && !merged.acara && doc.judul) {
      merged.acara = doc.judul
    }
    if (jenis === "surat_izin" && !merged.nama_penerima_izin && doc.judul) {
      merged.nama_penerima_izin = doc.judul
    }
    if (jenis === "undangan" || jenis === "surat_izin") {
      const savedUrl =
        typeof doc.payload?.ttd_url === "string" ? doc.payload.ttd_url : undefined
      const savedSek =
        typeof doc.payload?.sekretaris === "string" ? doc.payload.sekretaris : ""
      if (savedUrl === undefined || savedUrl === "/ttd-annisa-eka.png") {
        const matched =
          ttdOptions.find(
            (t) => t.nama.toLowerCase() === savedSek.trim().toLowerCase()
          ) || defaultTtd
        merged.sekretaris = matched.nama
        merged.ttd_url = matched.image_url
      }
    }
    setPayload(merged)
    setFieldErrors({})
    setPreviewSheet(0)
    setMobileListOpen(false)
    setMode("editor")
  }

  const openDuplicate = (doc: DokumenRisma) => {
    const today = todayISO()
    const nextSeq = extractNextSequence(items)
    setEditingId(null)
    setVerifyToken(generateVerifyToken())
    setSignedAt(new Date().toISOString())
    setTanggalSurat(today)
    setNomorSurat(
      meta.showNomorSurat ? generateNomorSurat(nextSeq, today) : ""
    )
    setJudul(doc.judul)
    const merged = mergePayload(jenis, doc.payload)
    if (jenis === "undangan" && !merged.acara && doc.judul) {
      merged.acara = doc.judul
    }
    if (jenis === "surat_izin" && !merged.nama_penerima_izin && doc.judul) {
      merged.nama_penerima_izin = doc.judul
    }
    setPayload(merged)
    setFieldErrors({})
    setPreviewSheet(0)
    setMobileListOpen(false)
    setMode("editor")
    toast.info("Data disalin ke draft baru dengan nomor surat berikutnya.")
  }

  const handleSave = async () => {
    if (!canSaveToDb) return
    if (jenis === "undangan") {
      const errs: Record<string, string> = {}
      const acaraVal = (undanganPayload.acara || judul).trim()
      if (!nomorSurat.trim()) errs.nomor_surat = "Nomor surat wajib diisi"
      if (!tanggalSurat.trim()) errs.tanggal_surat = "Tanggal dokumen wajib diisi"
      if (!selectedRoles.length) errs.penerima_roles = "Pilih minimal 1 penerima"
      if (!undanganPayload.tanggal_acara?.trim())
        errs.tanggal_acara = "Hari / tanggal acara wajib diisi"
      if (!undanganPayload.waktu?.trim()) errs.waktu = "Pukul acara wajib diisi"
      if (!undanganPayload.tempat?.trim())
        errs.tempat = "Tempat acara wajib diisi"
      if (!acaraVal) errs.acara = "Acara wajib diisi"
      if (!undanganPayload.sekretaris?.trim())
        errs.sekretaris = "Nama sekretaris wajib diisi"

      if (Object.keys(errs).length > 0) {
        setFieldErrors(errs)
        toast.error(
          `Lengkapi ${Object.keys(errs).length} kolom wajib yang ditandai merah terlebih dahulu.`
        )
        return
      }
      setFieldErrors({})
    }

    const effectiveJudul =
      jenis === "undangan"
        ? (undanganPayload.acara || judul).trim()
        : jenis === "surat_izin"
          ? ((payload as SuratIzinPayload).nama_penerima_izin || judul).trim()
          : judul.trim()
    if (!effectiveJudul) {
      toast.error(`${meta.judulLabel} wajib diisi`)
      return
    }
    setSaving(true)
    try {
      const payloadToSave =
        jenis === "undangan"
          ? { ...payload, acara: effectiveJudul }
          : jenis === "surat_izin"
            ? { ...payload, nama_penerima_izin: effectiveJudul }
            : payload
      const tokenToSave = verifyToken || generateVerifyToken()
      const signedAtToSave = signedAt || new Date().toISOString()
      const formValues = {
        jenis,
        nomor_surat: meta.showNomorSurat ? nomorSurat : "",
        judul: effectiveJudul,
        tanggal_surat: tanggalSurat || todayISO(),
        payload: payloadToSave,
        verify_token: tokenToSave,
        signed_at: signedAtToSave,
        created_by: fullName || user?.email || "",
      }
      if (editingId) {
        const updated = await updateDokumenRisma(editingId, formValues)
        setEditingId(updated.id)
        if (updated.verify_token) setVerifyToken(updated.verify_token)
        if (updated.signed_at) setSignedAt(updated.signed_at)
        setJudul(updated.judul)
        toast.success(`${meta.label} berhasil diperbarui`)
      } else {
        const inserted = await insertDokumenRisma(formValues)
        setEditingId(inserted.id)
        if (inserted.verify_token) setVerifyToken(inserted.verify_token)
        if (inserted.signed_at) setSignedAt(inserted.signed_at)
        setJudul(inserted.judul)
        toast.success(`${meta.label} berhasil disimpan`)
      }
      await refresh()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan dokumen")
    } finally {
      setSaving(false)
    }
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await deleteDokumenRisma(deleteTarget.id)
      toast.success(`${meta.label} "${deleteTarget.judul}" dihapus`)
      if (editingId === deleteTarget.id) {
        setMode("list")
        setEditingId(null)
      }
      setDeleteTarget(null)
      await refresh()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menghapus dokumen")
    } finally {
      setDeleting(false)
    }
  }

  const handleShareText = async () => {
    const effectiveJudul =
      jenis === "undangan" ? undanganPayload.acara || judul : judul
    const text = buildWhatsAppText(
      jenis,
      nomorSurat,
      effectiveJudul,
      tanggalSurat,
      payload
    )

    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: `${meta.label} — ${effectiveJudul || "RISMA Kanggotan Lor"}`,
          text,
        })
        return
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") {
          return
        }
      }
    }

    try {
      await navigator.clipboard.writeText(text)
      toast.success("Teks berhasil disalin ke clipboard")
    } catch {
      toast.error("Gagal membagikan teks")
    }
  }

  const handleShareFile = async () => {
    const targetEl =
      jenis === "undangan" ? undanganCardRef.current : previewRef.current
    if (!targetEl) {
      toast.error("Pratinjau dokumen belum siap")
      return
    }
    setSharingFile(true)
    try {
      const { toBlob } = await import("html-to-image")
      const blob = await toBlob(targetEl, {
        backgroundColor: "#ffffff",
        pixelRatio: 2.5,
        cacheBust: true,
      })
      if (!blob) throw new Error("Gagal membuat gambar dokumen")

      const effectiveJudul =
        jenis === "undangan" ? undanganPayload.acara || judul : judul
      const safeName = (effectiveJudul || meta.label)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 48)
      const fileName = `${meta.label.toLowerCase().replace(/\s+/g, "-")}-${safeName || "risma"}.png`
      const file = new File([blob], fileName, { type: "image/png" })

      if (
        typeof navigator !== "undefined" &&
        typeof navigator.share === "function" &&
        typeof navigator.canShare === "function" &&
        navigator.canShare({ files: [file] })
      ) {
        try {
          await navigator.share({
            title: `${meta.label} — ${effectiveJudul || "RISMA Kanggotan Lor"}`,
            files: [file],
          })
          return
        } catch (err) {
          if (err instanceof Error && err.name === "AbortError") {
            return
          }
        }
      }

      // Fallback: download PNG file directly
      const objectUrl = URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = objectUrl
      a.download = fileName
      a.click()
      setTimeout(() => URL.revokeObjectURL(objectUrl), 1000)
      toast.success(`File ${fileName} berhasil diunduh`)
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal menyiapkan file dokumen"
      )
    } finally {
      setSharingFile(false)
    }
  }

  const handlePrintUndangan = () => {
    const perSheet = undanganPerLembar
    const orientasi = undanganOrientasi
    const sheets =
      selectedRecipients.length > 0
        ? chunkRecipients(selectedRecipients, perSheet)
        : [[{ id: 0, nama: "Nama Penerima", rt: "RT 1" }]]

    const effectiveAcara = undanganPayload.acara || judul
    const colIndices = Array.from({ length: perSheet }, (_, i) => i)
    const sheetsHtml = sheets
      .map((sheet, sheetIdx) => {
        const cards = colIndices
          .map((colIdx) => {
            const member = sheet[colIdx]
            const sepClass = colIdx < perSheet - 1 ? " und-col-sep" : ""
            const rtText = member ? formatShortRT(member.rt) : ""
            const label = member
              ? rtText
                ? `${member.nama} ${rtText}`
                : member.nama
              : ""
            return `<div class="und-col${sepClass}">${buildUndanganCardHtml({
              nomorSurat,
              tanggalSurat,
              recipientLabel: label,
              payload: undanganPayload,
              acara: effectiveAcara,
              qrDataUrl,
              signedAt,
            })}</div>`
          })
          .join("")

        const pageBreak = sheetIdx < sheets.length - 1 ? " page-break" : ""
        return `<section class="und-sheet${pageBreak}">${cards}</section>`
      })
      .join("")

    const baseFontPt = perSheet === 1 ? "11.5pt" : perSheet === 2 ? "10.5pt" : "9.5pt"
    const sheetHeightMm = orientasi === "landscape" ? "210mm" : "297mm"
    const colPadding = perSheet === 1 ? "6mm 12mm" : perSheet === 2 ? "4mm 7mm" : "3mm 5mm"

    printHtmlClean(`<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title></title>
  <style>
    @page { size: A4 ${orientasi}; margin: 0; }
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      font-family: "Times New Roman", Times, serif;
      color: #000;
      background: #fff;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .und-sheet {
      display: grid;
      grid-template-columns: repeat(${perSheet}, 1fr);
      width: 100%;
      height: ${sheetHeightMm};
      padding: 8mm 8mm;
      overflow: hidden;
    }
    .page-break {
      break-after: page;
      page-break-after: always;
    }
    .und-col {
      padding: ${colPadding};
    }
    .und-col-sep {
      border-right: 0.75pt dashed #b8bec7;
    }
    .und-card {
      font-size: ${baseFontPt};
      line-height: 1.4;
    }
    .und-kop {
      text-align: center;
      margin-bottom: 4px;
    }
    .und-kop-l1 {
      font-size: 9.5pt;
      font-weight: 700;
      letter-spacing: 0.2px;
    }
    .und-kop-l2 {
      font-size: 13pt;
      font-weight: 700;
      margin: 1px 0;
    }
    .und-kop-l3 {
      font-size: 8.5pt;
      font-weight: 700;
    }
    .und-rule {
      border-bottom: 2px solid #000;
      margin: 5px 0 10px;
    }
    .und-meta {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 8px;
    }
    .und-meta td {
      padding: 1px 2px;
      vertical-align: top;
      font-size: 9.5pt;
    }
    .und-meta .lbl { width: 34px; }
    .und-meta .sep { width: 10px; }
    .und-kepada {
      margin: 8px 0 12px 64%;
      font-size: 9.5pt;
      line-height: 1.4;
    }
    .und-salam {
      margin: 8px 0;
      text-indent: 14px;
    }
    .und-body {
      margin: 6px 0;
      text-align: justify;
      text-indent: 14px;
    }
    .und-detail {
      width: 100%;
      border-collapse: collapse;
      margin: 8px 0 10px 10px;
    }
    .und-detail td {
      padding: 1.5px 3px;
      vertical-align: top;
      font-size: 9.5pt;
    }
    .und-detail .dlbl { width: 52px; }
    .und-detail .dsep { width: 10px; }
    .und-ttd-esig {
      margin-top: 12px;
      margin-left: auto;
      width: fit-content;
      max-width: 100%;
      font-size: 9pt;
      line-height: 1.3;
    }
    .und-ttd-classic {
      margin-top: 12px;
      margin-left: 50%;
      font-size: 9pt;
      line-height: 1.35;
    }
    .und-ttd-classic-img {
      display: block;
      height: 54px;
      width: auto;
      max-width: 140px;
      object-fit: contain;
      mix-blend-mode: multiply;
      margin: 2px 0 -10px -4px;
    }
    .und-ttd-classic-space {
      height: 46px;
    }
    .und-ttd-classic-name {
      position: relative;
      z-index: 1;
    }
    .und-ttd-date {
      white-space: nowrap;
    }
    .und-ttd-role {
      margin-bottom: 4px;
    }
    .esig-box {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      margin-top: 2px;
    }
    .esig-qr {
      width: 72px;
      height: 72px;
      object-fit: contain;
      flex-shrink: 0;
    }
    .esig-right {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
    }
    .esig-wet {
      height: 46px;
      max-width: 130px;
      object-fit: contain;
      mix-blend-mode: multiply;
      margin-bottom: -2px;
    }
    .esig-meta {
      font-family: Arial, Helvetica, sans-serif;
      font-size: 7.5pt;
      line-height: 1.28;
      color: #111827;
    }
    .esig-name {
      font-weight: 700;
    }
    .und-blank-recipient {
      display: inline-block;
      min-width: 96px;
      border-bottom: 1px solid #000;
    }
    .und-nb {
      margin: 10px 0 4px;
      text-align: left;
      font-size: 9pt;
      line-height: 1.35;
    }
  </style>
</head>
<body>${sheetsHtml}</body>
</html>`)
  }

  const handlePrintPortrait = () => {
    const el = previewRef.current
    if (!el) return
    printHtmlClean(`<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title></title>
  <style>
    @page { size: A4 portrait; margin: 0; }
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      font-family: "Times New Roman", Times, serif;
      color: #000;
      font-size: 12pt;
      line-height: 1.55;
      background: #fff;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .portrait-page {
      width: 210mm;
      min-height: 297mm;
      padding: 18mm 20mm;
    }
    .kop {
      display: flex;
      align-items: center;
      gap: 16px;
      border-bottom: 2px solid #000;
      padding-bottom: 10px;
      margin-bottom: 14px;
    }
    .kop img { width: 92px; height: 92px; object-fit: contain; flex-shrink: 0; }
    .kop-text { flex: 1; text-align: center; }
    .kop-org { font-size: 13pt; font-weight: 400; letter-spacing: 0.3px; margin: 0; }
    .kop-brand { font-size: 18pt; font-weight: 700; margin: 1px 0 3px; line-height: 1.15; }
    .kop-addr { font-size: 9pt; color: #111827; margin: 0; }
    .kop-contact { font-size: 9pt; color: #111827; margin: 2px 0 0; }
    .izin-kepada { margin: 12px 0 24px 68%; line-height: 1.45; }
    .izin-indent { text-indent: 32px; }
    .izin-ttd { margin-top: 30px; margin-left: auto; width: fit-content; max-width: 100%; line-height: 1.4; }
    .izin-ttd-classic { margin-top: 30px; margin-left: 62%; line-height: 1.45; }
    .izin-ttd-classic-img { display: block; height: 74px; width: auto; max-width: 175px; object-fit: contain; mix-blend-mode: multiply; margin: 2px 0 -14px -4px; }
    .izin-ttd-classic-space { height: 64px; }
    .izin-ttd-classic-name { position: relative; z-index: 1; }
    .izin-ttd-date { white-space: nowrap; }
    .esig-box-izin {
      display: inline-flex;
      align-items: center;
      gap: 14px;
      margin-top: 8px;
    }
    .esig-qr-izin { width: 96px; height: 96px; object-fit: contain; flex-shrink: 0; }
    .esig-wet-izin { height: 64px; max-width: 175px; object-fit: contain; mix-blend-mode: multiply; margin-bottom: -3px; }
    .esig-meta-izin { font-family: Arial, Helvetica, sans-serif; font-size: 9pt; line-height: 1.32; color: #111827; }
    table.meta-tbl { width: 100%; border-collapse: collapse; margin-bottom: 10px; }
    table.meta-tbl td { padding: 1.5px 4px; vertical-align: top; }
    table.detail-tbl { width: 100%; border-collapse: collapse; margin: 8px 0 10px 32px; }
    table.detail-tbl td { padding: 2px 6px; vertical-align: top; }
    .paw-title { font-size: 20pt; font-weight: 700; text-align: center; letter-spacing: 0.8px; margin: 0 0 14px; }
    .paw-kagem { margin: 0 0 18px 62%; line-height: 1.55; font-size: 11.5pt; }
    .paw-blank { display: inline-block; min-width: 96px; border-bottom: 1px solid #000; }
    .paw-dusun { font-size: 13.5pt; font-weight: 700; text-decoration: underline; }
    .paw-name-block { text-align: center; margin: 16px 0 18px; }
    .paw-name { font-size: 20pt; font-weight: 700; text-decoration: underline; margin: 0 0 6px; text-align: center; }
    .paw-usia { font-size: 13pt; margin: 0 0 4px; text-align: center; }
    .paw-alamat { font-size: 13pt; font-weight: 700; margin: 0; text-align: center; }
    .paw-sec-label { margin: 12px 0 4px; }
    table.paw-tbl { width: 100%; border-collapse: collapse; margin: 0 0 8px 8px; }
    table.paw-tbl td { padding: 2px 4px; vertical-align: top; font-size: 11.5pt; }
    .paw-closing { margin-top: 14px; font-weight: 700; line-height: 1.6; }
    .paw-sungkowo { margin-top: 24px; margin-left: auto; width: fit-content; min-width: 46%; max-width: 100%; font-weight: 700; line-height: 1.6; }
    .paw-sungkowo ol { list-style: none; padding-left: 12px; margin: 6px 0 0; }
    .paw-sungkowo li { display: flex; gap: 8px; margin-bottom: 3px; }
    .paw-sungkowo-wide { margin-top: 20px; font-weight: 700; font-size: 11pt; line-height: 1.5; }
    .paw-sungkowo-title { margin-bottom: 6px; }
    .paw-sungkowo-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 0; }
    .paw-sungkowo-col-left { list-style: none; margin: 0; padding: 0 14px 0 6px; border-right: 1px solid #9ca3af; }
    .paw-sungkowo-col-right { list-style: none; margin: 0; padding: 0 0 0 14px; }
    .paw-sungkowo-wide li { display: flex; gap: 6px; margin-bottom: 2.5px; }
    .paw-compact { padding: 13mm 18mm !important; font-size: 11pt; line-height: 1.4; }
    .paw-compact .paw-title { margin-bottom: 10px; font-size: 18pt; }
    .paw-compact .paw-kagem { margin-bottom: 12px; }
    .paw-compact .paw-name-block { margin: 10px 0 12px; }
    .paw-compact .paw-name { font-size: 18pt; }
    .paw-compact .paw-sungkowo-wide { margin-top: 12px; font-size: 10pt; line-height: 1.38; }
    p { margin: 5px 0; text-align: left; }
    .whitespace-pre-line { white-space: pre-line; }
  </style>
</head>
<body><div class="portrait-page">${el.innerHTML}</div></body>
</html>`)
  }

  const handlePrintPawartos = (totalCopies: number) => {
    const count = Math.max(1, Math.min(200, Math.floor(totalCopies) || 25))
    setField("jumlah_cetak", count)
    const wafatDinten = pawartosPayload.wafat_tanggal
      ? pasaranMap[pawartosPayload.wafat_tanggal] ||
        formatHariPasaranID(pawartosPayload.wafat_tanggal)
      : "—"
    const wafatTgl = pawartosPayload.wafat_tanggal
      ? formatTanggalID(pawartosPayload.wafat_tanggal)
      : "—"
    const makamDinten = pawartosPayload.pemakaman_tanggal
      ? pasaranMap[pawartosPayload.pemakaman_tanggal] ||
        formatHariPasaranID(pawartosPayload.pemakaman_tanggal)
      : "—"
    const makamTgl = pawartosPayload.pemakaman_tanggal
      ? formatTanggalID(pawartosPayload.pemakaman_tanggal)
      : "—"

    const pagesHtml = Array.from({ length: count }, (_, idx) => {
      const wontenIng = pawartosUseDusun
        ? pawartosDusunList[idx] || ""
        : pawartosPayload.wonten_ing_tujuan || ""
      const breakClass = idx < count - 1 ? " page-break" : ""
      return `<section class="${breakClass}">${buildPawartosPageHtml({
        judul,
        payload: pawartosPayload,
        wontenIng,
        wafatDinten,
        wafatTgl,
        makamDinten,
        makamTgl,
      })}</section>`
    }).join("")

    printHtmlClean(`<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title></title>
  <style>
    @page { size: A4 portrait; margin: 0; }
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      font-family: "Times New Roman", Times, serif;
      color: #000;
      font-size: 12pt;
      line-height: 1.55;
      background: #fff;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .page-break {
      break-after: page;
      page-break-after: always;
    }
    .portrait-page {
      width: 210mm;
      height: 297mm;
      padding: 10mm 11mm;
      overflow: hidden;
    }
    .paw-frame {
      position: relative;
      width: 100%;
      height: 100%;
      border: 1.5px solid #111;
      padding: 15mm 16mm;
    }
    .paw-corner {
      position: absolute;
      width: 40px;
      height: 40px;
      pointer-events: none;
    }
    .paw-tl { top: 4px; left: 4px; }
    .paw-tr { top: 4px; right: 4px; transform: scaleX(-1); }
    .paw-bl { bottom: 4px; left: 4px; transform: scaleY(-1); }
    .paw-br { bottom: 4px; right: 4px; transform: scale(-1); }
    .paw-title { font-size: 20pt; font-weight: 700; text-align: center; letter-spacing: 0.8px; margin: 0 0 14px; }
    .paw-kagem { margin: 0 0 18px 62%; line-height: 1.55; font-size: 11.5pt; }
    .paw-blank { display: inline-block; min-width: 96px; border-bottom: 1px solid #000; }
    .paw-dusun { font-size: 13.5pt; font-weight: 700; text-decoration: underline; }
    .paw-name-block { text-align: center; margin: 16px 0 18px; }
    .paw-name { font-size: 20pt; font-weight: 700; text-decoration: underline; margin: 0 0 6px; text-align: center; }
    .paw-usia { font-size: 13pt; margin: 0 0 4px; text-align: center; }
    .paw-alamat { font-size: 13pt; font-weight: 700; margin: 0; text-align: center; }
    .paw-sec-label { margin: 12px 0 4px; }
    table.paw-tbl { width: 100%; border-collapse: collapse; margin: 0 0 8px 8px; }
    table.paw-tbl td { padding: 2px 4px; vertical-align: top; font-size: 11.5pt; }
    .paw-closing { margin-top: 14px; font-weight: 700; line-height: 1.6; }
    .paw-sungkowo { margin-top: 24px; margin-left: auto; width: fit-content; min-width: 46%; max-width: 100%; font-weight: 700; line-height: 1.6; }
    .paw-sungkowo ol { list-style: none; padding-left: 12px; margin: 6px 0 0; }
    .paw-sungkowo li { display: flex; gap: 8px; margin-bottom: 3px; }
    .paw-sungkowo-wide { margin-top: 20px; font-weight: 700; font-size: 11pt; line-height: 1.5; }
    .paw-sungkowo-title { margin-bottom: 6px; }
    .paw-sungkowo-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 0; }
    .paw-sungkowo-col-left { list-style: none; margin: 0; padding: 0 14px 0 6px; border-right: 1px solid #9ca3af; }
    .paw-sungkowo-col-right { list-style: none; margin: 0; padding: 0 0 0 14px; }
    .paw-sungkowo-wide li { display: flex; gap: 6px; margin-bottom: 2.5px; }
    .paw-compact { padding: 13mm 18mm !important; font-size: 11pt; line-height: 1.4; }
    .paw-compact .paw-title { margin-bottom: 10px; font-size: 18pt; }
    .paw-compact .paw-kagem { margin-bottom: 12px; }
    .paw-compact .paw-name-block { margin: 10px 0 12px; }
    .paw-compact .paw-name { font-size: 18pt; }
    .paw-compact .paw-sungkowo-wide { margin-top: 12px; font-size: 10pt; line-height: 1.38; }
    p { margin: 5px 0; text-align: left; }
  </style>
</head>
<body>${pagesHtml}</body>
</html>`)
  }

  const handlePrint = () => {
    if (jenis === "undangan") {
      handlePrintUndangan()
    } else if (jenis === "pawartos") {
      setPawartosPrintCountInput(String(pawartosJumlahCetak))
      setPawartosPrintDialogOpen(true)
    } else {
      handlePrintPortrait()
    }
  }

  const content = (
    <div className={publicMode ? "space-y-4 py-8 sm:py-12" : "space-y-4"}>
      {mode === "list" && !publicMode ? (
          <motion.div
            key="doc-list-view"
            layout
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="space-y-4"
          >
            {/* List Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-foreground">
                  {meta.title}
                </h1>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  {meta.description}
                </p>
              </div>
              <Button size="sm" onClick={openNew} className="shrink-0">
                <Plus className="mr-1.5 size-3.5" />
                Buat {meta.label} Baru
              </Button>
            </div>

            {dbError && !loading && (
              <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-sm text-amber-900">
                <AlertCircle className="mt-0.5 size-4 shrink-0 text-amber-700" />
                <div>
                  <p className="font-semibold">
                    Tabel dokumen_risma belum ditemukan
                  </p>
                  <p className="mt-0.5 text-xs text-amber-800">
                    Jalankan skrip SQL di{" "}
                    <code className="font-mono">sql-dokumen-risma.sql</code>{" "}
                    melalui Supabase SQL Editor terlebih dahulu.
                  </p>
                </div>
              </div>
            )}

            {/* Search */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={`Cari ${meta.label.toLowerCase()}...`}
                  className="h-9 bg-card pr-8 pl-8 text-sm"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    aria-label="Hapus pencarian"
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    <X className="size-3.5" />
                  </button>
                )}
              </div>
              <span className="text-sm text-muted-foreground tabular-nums">
                <span className="sm:hidden">Total : {filteredItems.length}</span>
                <span className="hidden sm:inline">
                  {filteredItems.length} dokumen tersimpan
                </span>
              </span>
            </div>

            {/* Mobile Card List (clean on narrow screens) */}
            <div className="space-y-2.5 sm:hidden">
              {loading ? (
                <div className="rounded-xl border border-border bg-card py-10 text-center text-sm text-muted-foreground">
                  Memuat arsip {meta.label.toLowerCase()}...
                </div>
              ) : filteredItems.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-xl border border-border bg-card px-4 py-12 text-center">
                  <FileText className="mb-3 size-9 text-muted-foreground/40" />
                  <p className="text-base font-semibold text-foreground">
                    {items.length === 0
                      ? meta.emptyText
                      : "Dokumen tidak ditemukan"}
                  </p>
                  <p className="mt-1 mb-4 text-sm text-muted-foreground">
                    {items.length === 0
                      ? meta.description
                      : "Coba ubah kata kunci pencarian."}
                  </p>
                  {items.length === 0 && (
                    <Button variant="outline" size="sm" onClick={openNew}>
                      <Plus className="mr-1.5 size-4" />
                      Buat {meta.label} Pertama
                    </Button>
                  )}
                </div>
              ) : (
                filteredItems.map((doc) => (
                  <div
                    key={doc.id}
                    onClick={() => openEdit(doc)}
                    className="cursor-pointer rounded-xl border border-border bg-card p-3.5 transition-colors hover:border-primary/40 hover:bg-secondary/30"
                  >
                    <div>
                      <p className="text-sm font-semibold text-foreground">
                        {doc.judul}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
                        {meta.showNomorSurat && doc.nomor_surat && (
                          <span className="tabular-nums">{doc.nomor_surat}</span>
                        )}
                        {meta.showNomorSurat && doc.nomor_surat && (
                          <span>·</span>
                        )}
                        <span>{formatTanggalID(doc.tanggal_surat)}</span>
                      </div>
                    </div>
                    <div
                      className="mt-2.5 flex items-center justify-end gap-1 border-t border-border pt-2"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => openEdit(doc)}
                        className="h-7 px-2 text-xs"
                      >
                        <Pencil className="mr-1 size-3" />
                        Buka
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => openDuplicate(doc)}
                        className="h-7 px-2 text-xs"
                      >
                        <Copy className="mr-1 size-3" />
                        Duplikat
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setDeleteTarget(doc)}
                        aria-label={`Hapus ${doc.judul}`}
                        className="size-7 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Desktop Full-Width Table */}
            <div className="hidden overflow-hidden rounded-lg border border-border bg-card sm:block">
              <Table>
                <TableHeader>
                  <TableRow className="bg-secondary/50 hover:bg-secondary/50">
                    <TableHead className="h-9 w-12 text-xs font-semibold text-foreground">
                      No
                    </TableHead>
                    {meta.showNomorSurat && (
                      <TableHead className="h-9 w-52 text-xs font-semibold text-foreground">
                        Nomor Surat
                      </TableHead>
                    )}
                    <TableHead className="h-9 text-xs font-semibold text-foreground">
                      {meta.judulLabel}
                    </TableHead>
                    <TableHead className="h-9 w-44 text-xs font-semibold text-foreground">
                      Tanggal
                    </TableHead>
                    <TableHead className="h-9 w-32 text-right text-xs font-semibold text-foreground">
                      Aksi
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading ? (
                    <TableRow>
                      <TableCell
                        colSpan={meta.showNomorSurat ? 5 : 4}
                        className="py-12 text-center text-sm text-muted-foreground"
                      >
                        Memuat arsip {meta.label.toLowerCase()}...
                      </TableCell>
                    </TableRow>
                  ) : filteredItems.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={meta.showNomorSurat ? 5 : 4}>
                        <div className="flex flex-col items-center justify-center py-16 text-center">
                          <FileText className="mb-3 size-10 text-muted-foreground/40" />
                          <p className="text-base font-semibold text-foreground">
                            {items.length === 0
                              ? meta.emptyText
                              : "Dokumen tidak ditemukan"}
                          </p>
                          <p className="mt-1 mb-4 text-sm text-muted-foreground">
                            {items.length === 0
                              ? meta.description
                              : "Coba ubah kata kunci pencarian."}
                          </p>
                          {items.length === 0 && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={openNew}
                            >
                              <Plus className="mr-1.5 size-4" />
                              Buat {meta.label} Pertama
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredItems.map((doc, idx) => (
                      <TableRow
                        key={doc.id}
                        onClick={() => openEdit(doc)}
                        className="group cursor-pointer"
                      >
                        <TableCell className="text-sm text-muted-foreground tabular-nums">
                          {idx + 1}
                        </TableCell>
                        {meta.showNomorSurat && (
                          <TableCell className="text-sm text-muted-foreground tabular-nums">
                            {doc.nomor_surat || "—"}
                          </TableCell>
                        )}
                        <TableCell className="text-sm font-semibold text-foreground group-hover:text-primary">
                          {doc.judul}
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {formatTanggalID(doc.tanggal_surat)}
                        </TableCell>
                        <TableCell
                          className="text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => openEdit(doc)}
                              aria-label={`Buka & Edit ${doc.judul}`}
                              title="Buka & Edit"
                              className="size-8 hover:bg-secondary"
                            >
                              <Pencil className="size-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => openDuplicate(doc)}
                              aria-label={`Duplikat ${doc.judul}`}
                              title="Duplikat ke draft baru"
                              className="size-8 hover:bg-secondary"
                            >
                              <Copy className="size-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => setDeleteTarget(doc)}
                              aria-label={`Hapus ${doc.judul}`}
                              title="Hapus"
                              className="size-8 hover:bg-destructive/10 hover:text-destructive"
                            >
                              <Trash2 className="size-3.5" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="doc-editor-view"
            layout
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="flex flex-col gap-4 xl:flex-row xl:items-start"
          >
            {/* Desktop Left Sidebar List of Saved Documents */}
            {!publicMode && (
              <motion.aside
                layout
                initial={{ opacity: 0, x: -16 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                className="hidden w-80 shrink-0 flex-col rounded-xl border border-border bg-card xl:sticky xl:top-16 xl:flex xl:h-[calc(100vh-5.5rem)]"
              >
              <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-2.5">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-semibold text-foreground">
                    Daftar {meta.label}
                  </span>
                  <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[11px] font-semibold text-primary-foreground tabular-nums">
                    {items.length}
                  </span>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={openNew}
                  className="h-7 px-2 text-xs"
                >
                  <Plus className="mr-1 size-3" />
                  Baru
                </Button>
              </div>
              <div className="border-b border-border p-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Cari..."
                    className="h-8 bg-background pr-7 pl-8 text-xs"
                  />
                  {search && (
                    <button
                      type="button"
                      onClick={() => setSearch("")}
                      aria-label="Hapus pencarian"
                      className="absolute top-1/2 right-2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    >
                      <X className="size-3" />
                    </button>
                  )}
                </div>
              </div>
              <div className="flex-1 space-y-1 overflow-y-auto p-2">
                {filteredItems.length === 0 ? (
                  <p className="py-6 text-center text-xs text-muted-foreground">
                    Belum ada {meta.label.toLowerCase()}
                  </p>
                ) : (
                  filteredItems.map((doc) => {
                    const isActive = editingId === doc.id
                    return (
                      <div
                        key={doc.id}
                        className={`group flex items-start justify-between gap-1 rounded-lg border px-2.5 py-2 transition-colors ${
                          isActive
                            ? "border-primary/40 bg-primary/10"
                            : "border-transparent hover:bg-secondary/70"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => openEdit(doc)}
                          className="min-w-0 flex-1 text-left"
                        >
                          <p
                            className={`truncate text-xs font-semibold ${
                              isActive ? "text-primary" : "text-foreground"
                            }`}
                          >
                            {doc.judul}
                          </p>
                          <p className="mt-0.5 truncate text-[11px] text-muted-foreground tabular-nums">
                            {meta.showNomorSurat && doc.nomor_surat
                              ? doc.nomor_surat
                              : formatTanggalID(doc.tanggal_surat)}
                          </p>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(doc)}
                          aria-label={`Hapus ${doc.judul}`}
                          className="mt-0.5 shrink-0 rounded p-1 text-muted-foreground opacity-0 transition-opacity hover:bg-destructive/10 hover:text-destructive group-hover:opacity-100"
                        >
                          <Trash2 className="size-3" />
                        </button>
                      </div>
                    )
                  })
                )}
              </div>
              </motion.aside>
            )}

            {/* Main Editor + Preview Column */}
            <motion.div
              layout
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="min-w-0 flex-1 space-y-4"
            >
              {/* Editor Top Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
                <div className="flex min-w-0 items-center gap-2.5">
                  {!publicMode && (
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => setMode("list")}
                      aria-label="Kembali ke daftar"
                      title="Kembali ke daftar"
                      className="size-8 shrink-0"
                    >
                      <ChevronLeft className="size-4" />
                    </Button>
                  )}
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h1 className="truncate text-lg font-bold tracking-tight text-foreground sm:text-xl">
                        {publicMode
                          ? `Buat ${meta.label}`
                          : editingId
                            ? `Edit ${meta.label}`
                            : `Buat ${meta.label} Baru`}
                      </h1>
                      {(!publicMode || editingId) && (
                        <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-semibold text-muted-foreground">
                          {editingId ? `Tersimpan #${editingId}` : "Draft Baru"}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 hidden text-xs text-muted-foreground sm:block">
                      {meta.description}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {!publicMode && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setMobileListOpen((v) => !v)}
                      aria-label={`Daftar ${meta.label}`}
                      title={`Daftar ${meta.label}`}
                      className="gap-1.5 px-2.5 sm:px-3 xl:hidden"
                    >
                      <List className="size-4 sm:size-3.5" />
                      <span className="hidden sm:inline">Daftar</span>
                      <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[11px] font-semibold text-primary-foreground tabular-nums">
                        {items.length}
                      </span>
                    </Button>
                  )}
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={sharingFile}
                        aria-label="Bagikan"
                        title="Bagikan"
                        className="gap-1.5 px-2.5 sm:px-3"
                      >
                        {sharingFile ? (
                          <Loader2 className="size-4 animate-spin sm:size-3.5" />
                        ) : (
                          <Share2 className="size-4 sm:size-3.5" />
                        )}
                        <span className="hidden sm:inline">Bagikan</span>
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-52">
                      <DropdownMenuItem onClick={handleShareText}>
                        <MessageSquareText className="mr-2 size-4 text-primary" />
                        <span>Bagikan sebagai teks</span>
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={handleShareFile}
                        disabled={sharingFile}
                      >
                        <FileImage className="mr-2 size-4 text-primary" />
                        <span>Bagikan sebagai file</span>
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handlePrint}
                    aria-label="Cetak"
                    title="Cetak / Simpan PDF"
                    className="gap-1.5 px-2.5 sm:px-3"
                  >
                    <Printer className="size-4 sm:size-3.5" />
                    <span className="hidden sm:inline">Cetak</span>
                    {(jenis === "undangan" || jenis === "pawartos") && (
                      <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[11px] font-semibold text-primary-foreground tabular-nums">
                        {jenis === "undangan"
                          ? recipientSheets.length
                          : pawartosJumlahCetak}
                      </span>
                    )}
                  </Button>
                  {canSaveToDb && (
                    <Button
                      size="sm"
                      onClick={handleSave}
                      disabled={saving}
                      aria-label="Simpan"
                      title="Simpan ke arsip dashboard"
                      className="gap-1.5 px-2.5 sm:px-3.5"
                    >
                      {saving ? (
                        <Loader2 className="size-4 animate-spin sm:size-3.5" />
                      ) : (
                        <Save className="size-4 sm:size-3.5" />
                      )}
                      <span className="hidden sm:inline">Simpan</span>
                    </Button>
                  )}
                </div>
              </div>

              {/* Mobile / Tablet Collapsible Document List */}
              {!publicMode && mobileListOpen && (
                <div className="rounded-xl border border-border bg-card p-3 xl:hidden">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-foreground">
                      Pilih {meta.label}
                    </span>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={openNew}
                      className="h-7 px-2 text-xs"
                    >
                      <Plus className="mr-1 size-3" />
                      Buat Baru
                    </Button>
                  </div>
                  <div className="max-h-52 space-y-1 overflow-y-auto">
                    {items.length === 0 ? (
                      <p className="py-4 text-center text-xs text-muted-foreground">
                        Belum ada {meta.label.toLowerCase()} tersimpan.
                      </p>
                    ) : (
                      items.map((doc) => {
                        const isActive = editingId === doc.id
                        return (
                          <button
                            key={doc.id}
                            type="button"
                            onClick={() => openEdit(doc)}
                            className={`flex w-full items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-xs ${
                              isActive
                                ? "border-primary/40 bg-primary/10 font-semibold text-primary"
                                : "border-transparent hover:bg-secondary/70"
                            }`}
                          >
                            <span className="truncate">{doc.judul}</span>
                            <span className="shrink-0 text-[11px] text-muted-foreground tabular-nums">
                              {formatTanggalID(doc.tanggal_surat)}
                            </span>
                          </button>
                        )
                      })
                    )}
                  </div>
                </div>
              )}

            {jenis === "undangan" ? (
              /* UNDANGAN: Compact Form on Top + Full-Width A4 Landscape 3-Grid Preview Below */
              <div className="space-y-5">
                <div className="rounded-xl border border-border bg-card p-5">
                  <FieldGroup className="gap-4">
                    {/* Row 1: Nomor Surat + Tanggal Dokumen + Penerima */}
                    <div className="grid gap-4 md:grid-cols-12">
                      <Field className="md:col-span-4">
                        <FieldLabel>
                          Nomor Surat <span className="text-destructive">*</span>
                        </FieldLabel>
                        <Input
                          value={nomorSurat}
                          onChange={(e) => {
                            setNomorSurat(e.target.value)
                            clearFieldError("nomor_surat")
                          }}
                          placeholder={meta.nomorPlaceholder}
                          className={`h-9 text-sm ${fieldErrors.nomor_surat ? "border-destructive focus-visible:ring-destructive/30" : ""}`}
                        />
                        {fieldErrors.nomor_surat && (
                          <p className="mt-1 text-xs text-destructive">
                            {fieldErrors.nomor_surat}
                          </p>
                        )}
                      </Field>
                      <Field className="md:col-span-3">
                        <FieldLabel>
                          Tanggal Dokumen{" "}
                          <span className="text-destructive">*</span>
                        </FieldLabel>
                        <DatePicker
                          value={tanggalSurat}
                          onChange={handleTanggalSuratChange}
                          placeholder="Pilih tanggal dokumen"
                          className={
                            fieldErrors.tanggal_surat
                              ? "border-destructive focus-visible:ring-destructive/30"
                              : ""
                          }
                        />
                        {fieldErrors.tanggal_surat && (
                          <p className="mt-1 text-xs text-destructive">
                            {fieldErrors.tanggal_surat}
                          </p>
                        )}
                      </Field>
                      <Field className="md:col-span-5">
                        <FieldLabel>
                          Penerima <span className="text-destructive">*</span>
                        </FieldLabel>
                        <div className="flex flex-wrap items-center gap-2 pt-0.5">
                          {(["pra", "risma", "pengurus"] as DataRismaRole[]).map(
                            (role) => {
                              const active = selectedRoles.includes(role)
                              return (
                                <button
                                  key={role}
                                  type="button"
                                  onClick={() => {
                                    handleToggleRecipientRole(role)
                                    clearFieldError("penerima_roles")
                                  }}
                                  aria-pressed={active}
                                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                                    active
                                      ? "border-primary bg-primary/10 text-primary"
                                      : "border-border bg-card text-muted-foreground hover:bg-secondary hover:text-foreground"
                                  }`}
                                >
                                  <span
                                    className={`flex size-3.5 items-center justify-center rounded-sm border ${
                                      active
                                        ? "border-primary bg-primary text-primary-foreground"
                                        : "border-muted-foreground/40"
                                    }`}
                                  >
                                    {active && <Check className="size-2.5" />}
                                  </span>
                                  <span>{DATA_RISMA_ROLE_LABELS[role]}</span>
                                  <span className="rounded-full bg-background/80 px-1.5 text-[11px] tabular-nums">
                                    {roleCounts[role]}
                                  </span>
                                </button>
                              )
                            }
                          )}
                        </div>
                        {fieldErrors.penerima_roles && (
                          <p className="mt-1 text-xs text-destructive">
                            {fieldErrors.penerima_roles}
                          </p>
                        )}
                      </Field>
                    </div>

                    {/* Row 2: Hari/Tanggal Acara + Catatan Hari + Pukul + Tempat */}
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-12">
                      <Field className="lg:col-span-3">
                        <FieldLabel>
                          Hari / Tanggal Acara{" "}
                          <span className="text-destructive">*</span>
                        </FieldLabel>
                        <DatePicker
                          value={undanganPayload.tanggal_acara}
                          onChange={handleTanggalAcaraChange}
                          placeholder="Pilih tanggal acara"
                          className={
                            fieldErrors.tanggal_acara
                              ? "border-destructive focus-visible:ring-destructive/30"
                              : ""
                          }
                        />
                        {fieldErrors.tanggal_acara && (
                          <p className="mt-1 text-xs text-destructive">
                            {fieldErrors.tanggal_acara}
                          </p>
                        )}
                      </Field>
                      <Field className="lg:col-span-3">
                        <FieldLabel>
                          Keterangan Hari{" "}
                          <span className="font-normal text-muted-foreground">
                            (opsional)
                          </span>
                        </FieldLabel>
                        <Input
                          value={undanganPayload.catatan_hari}
                          onChange={(e) =>
                            setField("catatan_hari", e.target.value)
                          }
                          placeholder="mis. ( Malam Minggu )"
                          className="h-9 text-sm"
                        />
                      </Field>
                      <Field className="lg:col-span-3">
                        <FieldLabel>
                          Pukul <span className="text-destructive">*</span>
                        </FieldLabel>
                        <Input
                          value={undanganPayload.waktu}
                          onChange={(e) => {
                            setField("waktu", e.target.value)
                            clearFieldError("waktu")
                          }}
                          placeholder="19.30 WIB ( Habis Isya )"
                          className={`h-9 text-sm ${fieldErrors.waktu ? "border-destructive focus-visible:ring-destructive/30" : ""}`}
                        />
                        {fieldErrors.waktu && (
                          <p className="mt-1 text-xs text-destructive">
                            {fieldErrors.waktu}
                          </p>
                        )}
                      </Field>
                      <Field className="lg:col-span-3">
                        <FieldLabel>
                          Tempat <span className="text-destructive">*</span>
                        </FieldLabel>
                        <Input
                          value={undanganPayload.tempat}
                          onChange={(e) => {
                            setField("tempat", e.target.value)
                            clearFieldError("tempat")
                          }}
                          placeholder="Gedung Sekretariat RISMA"
                          className={`h-9 text-sm ${fieldErrors.tempat ? "border-destructive focus-visible:ring-destructive/30" : ""}`}
                        />
                        {fieldErrors.tempat && (
                          <p className="mt-1 text-xs text-destructive">
                            {fieldErrors.tempat}
                          </p>
                        )}
                      </Field>
                    </div>

                    {/* Interactive Non-Blocking Date Warning Alert */}
                    {((undanganPayload.tanggal_acara &&
                      undanganPayload.tanggal_acara < todayISO()) ||
                      (tanggalSurat && tanggalSurat < todayISO()) ||
                      (undanganPayload.tanggal_acara &&
                        tanggalSurat &&
                        undanganPayload.tanggal_acara < tanggalSurat)) && (
                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50/80 px-3.5 py-2.5 text-xs text-amber-900">
                        <div className="flex items-start gap-2">
                          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" />
                          <div className="space-y-0.5">
                            <p className="font-semibold">
                              Perhatian tanggal undangan
                            </p>
                            <p className="text-amber-800">
                              {undanganPayload.tanggal_acara &&
                              undanganPayload.tanggal_acara < todayISO()
                                ? `Tanggal acara (${formatTanggalID(undanganPayload.tanggal_acara)}) sudah berlalu dari hari ini.`
                                : tanggalSurat && tanggalSurat < todayISO()
                                  ? `Tanggal dokumen (${formatTanggalID(tanggalSurat)}) lebih awal dari hari ini.`
                                  : `Tanggal acara (${formatTanggalID(undanganPayload.tanggal_acara)}) lebih awal dari tanggal dokumen.`}{" "}
                              Dokumen tetap bisa disimpan jika memang diperlukan.
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {undanganPayload.tanggal_acara &&
                            undanganPayload.tanggal_acara < todayISO() && (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() =>
                                  handleTanggalAcaraChange(todayISO())
                                }
                                className="h-7 border-amber-300 bg-white px-2.5 text-xs text-amber-900 hover:bg-amber-100"
                              >
                                Ubah Tgl Acara ke Hari Ini
                              </Button>
                            )}
                          {tanggalSurat && tanggalSurat < todayISO() && (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                handleTanggalSuratChange(todayISO())
                              }
                              className="h-7 border-amber-300 bg-white px-2.5 text-xs text-amber-900 hover:bg-amber-100"
                            >
                              Ubah Tgl Dokumen ke Hari Ini
                            </Button>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Row 3: Acara + Sekretaris */}
                    <div className="grid gap-4 md:grid-cols-12">
                      <Field className="md:col-span-8">
                        <FieldLabel>
                          Acara <span className="text-destructive">*</span>
                        </FieldLabel>
                        <Input
                          value={undanganPayload.acara || judul}
                          onChange={(e) => {
                            setField("acara", e.target.value)
                            setJudul(e.target.value)
                            clearFieldError("acara")
                          }}
                          placeholder={meta.judulPlaceholder}
                          className={`h-9 text-sm ${fieldErrors.acara ? "border-destructive focus-visible:ring-destructive/30" : ""}`}
                        />
                        {fieldErrors.acara && (
                          <p className="mt-1 text-xs text-destructive">
                            {fieldErrors.acara}
                          </p>
                        )}
                      </Field>
                      <Field className="md:col-span-4">
                        <div className="flex items-center justify-between gap-2">
                          <FieldLabel>
                            Sekretaris (Tanda Tangan){" "}
                            <span className="text-destructive">*</span>
                          </FieldLabel>
                          <Link
                            href="/dashboard/manage/settings"
                            className="text-[11px] font-medium text-primary hover:underline"
                          >
                            Kelola TTD
                          </Link>
                        </div>
                        <TtdSelectorField
                          ttdOptions={ttdOptions}
                          sekretaris={undanganPayload.sekretaris}
                          ttdUrl={undanganPayload.ttd_url}
                          ttdElektronik={undanganPayload.ttd_elektronik !== false}
                          onChange={(nama, url) => {
                            setPayload((prev) => ({
                              ...prev,
                              sekretaris: nama,
                              ttd_url: url,
                            }))
                            clearFieldError("sekretaris")
                          }}
                          onToggleElektronik={(checked) => {
                            setField("ttd_elektronik", checked)
                          }}
                        />
                        {fieldErrors.sekretaris && (
                          <p className="mt-1 text-xs text-destructive">
                            {fieldErrors.sekretaris}
                          </p>
                        )}
                      </Field>
                    </div>

                    {/* Row 4: NB + Config Cetak (Orientasi & Jumlah/Lembar) */}
                    <div className="grid gap-4 md:grid-cols-12">
                      <Field className="md:col-span-6">
                        <FieldLabel>
                          NB{" "}
                          <span className="font-normal text-muted-foreground">
                            (kosongkan jika tidak perlu)
                          </span>
                        </FieldLabel>
                        <Input
                          value={undanganPayload.nb ?? ""}
                          onChange={(e) => setField("nb", e.target.value)}
                          placeholder="Harap membawa uang iuran Rp10.000"
                          className="h-9 text-sm"
                        />
                      </Field>

                      <Field className="md:col-span-3">
                        <FieldLabel>Orientasi</FieldLabel>
                        <div className="grid h-9 grid-cols-2 gap-1 rounded-lg border border-border bg-secondary/50 p-1">
                          {(
                            [
                              { value: "landscape", label: "Landscape" },
                              { value: "portrait", label: "Portrait" },
                            ] as const
                          ).map((opt) => (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() => setField("orientasi", opt.value)}
                              className={`rounded-md text-xs font-semibold transition-colors ${
                                undanganOrientasi === opt.value
                                  ? "bg-card text-foreground shadow-xs"
                                  : "text-muted-foreground hover:text-foreground"
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </Field>

                      <Field className="md:col-span-3">
                        <FieldLabel>Undangan / Lembar</FieldLabel>
                        <div className="grid h-9 grid-cols-3 gap-1 rounded-lg border border-border bg-secondary/50 p-1">
                          {([1, 2, 3] as UndanganPerLembar[]).map((n) => (
                            <button
                              key={n}
                              type="button"
                              onClick={() => {
                                setField("per_lembar", n)
                                setPreviewSheet(0)
                              }}
                              className={`rounded-md text-xs font-semibold tabular-nums transition-colors ${
                                undanganPerLembar === n
                                  ? "bg-card text-foreground shadow-xs"
                                  : "text-muted-foreground hover:text-foreground"
                              }`}
                            >
                              {n}
                            </button>
                          ))}
                        </div>
                      </Field>
                    </div>
                  </FieldGroup>
                </div>

                {/* Full-Width 3-Grid A4 Landscape Preview */}
                <div className="rounded-xl border border-border bg-secondary/40 p-4">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-foreground">
                        Pratinjau Undangan
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full border border-primary/20 bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary tabular-nums">
                        <Users className="size-3" />
                        {loadingMembers
                          ? "Memuat penerima..."
                          : `${selectedRecipients.length} penerima · ${recipientSheets.length} lembar`}
                      </span>
                    </div>

                    {recipientSheets.length > 1 && (
                      <div className="flex items-center gap-1.5">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            setPreviewSheet((p) => Math.max(0, p - 1))
                          }
                          disabled={safeSheetIndex === 0}
                          className="h-8 px-2.5"
                        >
                          <ChevronLeft className="size-4" />
                        </Button>
                        <span className="min-w-[96px] text-center text-xs font-medium text-foreground tabular-nums">
                          Lembar {safeSheetIndex + 1} / {recipientSheets.length}
                        </span>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            setPreviewSheet((p) =>
                              Math.min(recipientSheets.length - 1, p + 1)
                            )
                          }
                          disabled={safeSheetIndex >= recipientSheets.length - 1}
                          className="h-8 px-2.5"
                        >
                          <ChevronRight className="size-4" />
                        </Button>
                      </div>
                    )}
                  </div>

                  <div className="overflow-x-auto py-1">
                    <div
                      className={`mx-auto rounded-lg border border-border bg-white shadow-sm transition-all duration-300 ease-out ${
                        undanganOrientasi === "landscape"
                          ? "aspect-[297/210] w-full min-w-[820px] max-w-[1040px]"
                          : "aspect-[210/297] w-full min-w-[540px] max-w-[680px]"
                      }`}
                    >
                      <div
                        className={`grid h-full text-neutral-900 ${
                          undanganPerLembar === 3
                            ? "grid-cols-3 divide-x divide-dashed divide-neutral-300"
                            : undanganPerLembar === 2
                              ? "grid-cols-2 divide-x divide-dashed divide-neutral-300"
                              : "grid-cols-1"
                        }`}
                      >
                        {Array.from(
                          { length: undanganPerLembar },
                          (_, colIdx) => {
                            const member =
                              recipientSheets[safeSheetIndex]?.[colIdx]
                            const rtText = member
                              ? formatShortRT(member.rt)
                              : ""
                            const recipientLabel = member
                              ? rtText
                                ? `${member.nama} ${rtText}`
                                : member.nama
                              : ""
                            return (
                              <div
                                key={colIdx}
                                ref={colIdx === 0 ? undanganCardRef : undefined}
                                className={`bg-white ${
                                  undanganPerLembar === 1
                                    ? "p-10"
                                    : undanganPerLembar === 2
                                      ? "p-6"
                                      : "p-4"
                                }`}
                              >
                                <UndanganCardPreview
                                  nomorSurat={nomorSurat}
                                  tanggalSurat={tanggalSurat}
                                  recipientLabel={recipientLabel}
                                  payload={undanganPayload}
                                  acara={undanganPayload.acara || judul}
                                  perLembar={undanganPerLembar}
                                  qrDataUrl={qrDataUrl}
                                  signedAt={signedAt}
                                />
                              </div>
                            )
                          }
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              /* SURAT IZIN & PAWARTOS: 2-Column Split (Form + Portrait A4 Preview) */
              <div className="grid gap-5 lg:grid-cols-12">
                <div className="rounded-xl border border-border bg-card p-4 lg:col-span-6">
                  <FieldGroup className="gap-3.5">
                    <div className="grid gap-3 sm:grid-cols-2">
                      {meta.showNomorSurat && (
                        <Field>
                          <FieldLabel>Nomor Surat</FieldLabel>
                          <Input
                            value={nomorSurat}
                            onChange={(e) => setNomorSurat(e.target.value)}
                            placeholder={meta.nomorPlaceholder}
                            className="h-9 text-sm"
                          />
                        </Field>
                      )}
                      <Field
                        className={meta.showNomorSurat ? "" : "sm:col-span-2"}
                      >
                        <FieldLabel>Tanggal Dokumen</FieldLabel>
                        <DatePicker
                          value={tanggalSurat}
                          onChange={handleTanggalSuratChange}
                          placeholder="Pilih tanggal dokumen"
                        />
                      </Field>
                    </div>

                    <Field>
                      <FieldLabel>{meta.judulLabel}</FieldLabel>
                      <Input
                        value={
                          jenis === "surat_izin"
                            ? (payload as SuratIzinPayload).nama_penerima_izin ||
                              judul
                            : judul
                        }
                        onChange={(e) => {
                          setJudul(e.target.value)
                          if (jenis === "surat_izin") {
                            setField("nama_penerima_izin", e.target.value)
                          }
                        }}
                        placeholder={meta.judulPlaceholder}
                        className="h-9 text-sm"
                      />
                    </Field>

                    {jenis === "surat_izin" && (
                      <SuratIzinFormFields
                        payload={payload as SuratIzinPayload}
                        setField={setField}
                        ttdOptions={ttdOptions}
                        onChangeTtd={(nama, url) => {
                          setPayload((prev) => ({
                            ...prev,
                            sekretaris: nama,
                            ttd_url: url,
                          }))
                        }}
                        onToggleElektronik={(checked) => {
                          setField("ttd_elektronik", checked)
                        }}
                      />
                    )}
                    {jenis === "pawartos" && (
                      <PawartosFormFields
                        payload={payload as PawartosPayload}
                        setField={setField}
                        pasaranMap={pasaranMap}
                      />
                    )}
                  </FieldGroup>
                </div>

                <div className="lg:col-span-6">
                  <div className="sticky top-4 rounded-xl border border-border bg-secondary/40 p-4">
                    <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-foreground">
                        Pratinjau Dokumen
                      </span>
                      {jenis === "pawartos" && pawartosUseDusun ? (
                        <div className="flex items-center gap-1.5">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              setPawartosPreviewPage((p) => Math.max(0, p - 1))
                            }
                            disabled={safePawartosPage === 0}
                            className="h-7 px-2"
                          >
                            <ChevronLeft className="size-3.5" />
                          </Button>
                          <span className="min-w-[92px] text-center text-xs font-medium text-foreground tabular-nums">
                            Lembar {safePawartosPage + 1} / {pawartosJumlahCetak}
                          </span>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              setPawartosPreviewPage((p) =>
                                Math.min(pawartosJumlahCetak - 1, p + 1)
                              )
                            }
                            disabled={safePawartosPage >= pawartosJumlahCetak - 1}
                            className="h-7 px-2"
                          >
                            <ChevronRight className="size-3.5" />
                          </Button>
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">
                          Siap cetak / PDF
                        </span>
                      )}
                    </div>
                    <div className="overflow-x-auto py-1">
                      {jenis === "pawartos" ? (
                        <PawartosScaledPreview
                          previewRef={previewRef}
                          judul={judul}
                          payload={payload as PawartosPayload}
                          pasaranMap={pasaranMap}
                          wontenIngOverride={pawartosPreviewWontenIng}
                        />
                      ) : (
                        <div className="mx-auto aspect-[210/297] w-full max-w-[560px] rounded-lg border border-border bg-white px-9 py-8 text-black shadow-sm">
                          <div ref={previewRef} className="h-full">
                            {jenis === "surat_izin" && (
                              <SuratIzinPreview
                                nomorSurat={nomorSurat}
                                judul={judul}
                                tanggalSurat={tanggalSurat}
                                payload={payload as SuratIzinPayload}
                                qrDataUrl={qrDataUrl}
                                signedAt={signedAt}
                              />
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}
            </motion.div>
          </motion.div>
        )}

        {/* Dialog Cetak Pawartos (Jumlah Lembar) */}
        <Dialog
          open={pawartosPrintDialogOpen}
          onOpenChange={setPawartosPrintDialogOpen}
        >
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Cetak Pawartos Lelayu</DialogTitle>
              <DialogDescription>
                Tentukan jumlah lembar yang akan dicetak atau disimpan ke PDF.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-3 py-2">
              <Field>
                <FieldLabel>Jumlah Lembar</FieldLabel>
                <Input
                  type="number"
                  min={1}
                  max={200}
                  value={pawartosPrintCountInput}
                  onChange={(e) => setPawartosPrintCountInput(e.target.value)}
                  className="h-9 text-sm tabular-nums"
                />
              </Field>
              {(() => {
                const n = Math.max(
                  1,
                  Math.min(200, Number.parseInt(pawartosPrintCountInput, 10) || 25)
                )
                const filled = pawartosUseDusun
                  ? Math.min(n, pawartosDusunList.length)
                  : 0
                const emptyCount = pawartosUseDusun ? Math.max(0, n - filled) : 0
                return (
                  <div className="rounded-lg border border-border bg-secondary/40 px-3.5 py-2.5 text-xs text-muted-foreground">
                    {pawartosUseDusun ? (
                      <p>
                        <strong className="text-foreground">
                          {filled} lembar awal
                        </strong>{" "}
                        otomatis terisi dusun pada bagian{" "}
                        <span className="italic">Wonten ing</span>
                        {emptyCount > 0 ? (
                          <>
                            , dan{" "}
                            <strong className="text-foreground">
                              {emptyCount} lembar sisanya
                            </strong>{" "}
                            dibiarkan kosong siap tulis tangan.
                          </>
                        ) : (
                          "."
                        )}
                      </p>
                    ) : (
                      <p>
                        Semua{" "}
                        <strong className="text-foreground">{n} lembar</strong>{" "}
                        akan dicetak dengan tujuan yang sama.
                      </p>
                    )}
                  </div>
                )
              })()}
            </div>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setPawartosPrintDialogOpen(false)}
              >
                Batal
              </Button>
              <Button
                onClick={() => {
                  const n = Math.max(
                    1,
                    Math.min(
                      200,
                      Number.parseInt(pawartosPrintCountInput, 10) || 25
                    )
                  )
                  setPawartosPrintDialogOpen(false)
                  handlePrintPawartos(n)
                }}
              >
                <Printer className="mr-1.5 size-4" />
                Cetak{" "}
                {Math.max(
                  1,
                  Math.min(
                    200,
                    Number.parseInt(pawartosPrintCountInput, 10) || 25
                  )
                )}{" "}
                Lembar
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Delete Confirmation Dialog */}
        <Dialog
          open={Boolean(deleteTarget)}
          onOpenChange={(isOpen) => {
            if (!isOpen && !deleting) setDeleteTarget(null)
          }}
        >
          <DialogContent className="sm:max-w-sm">
            <DialogHeader>
              <DialogTitle>Hapus {meta.label.toLowerCase()}?</DialogTitle>
              <DialogDescription>
                Arsip{" "}
                <span className="font-semibold text-foreground">
                  {deleteTarget?.judul}
                </span>{" "}
                akan dihapus permanen dari database.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
              >
                Batal
              </Button>
              <Button
                variant="destructive"
                onClick={handleConfirmDelete}
                disabled={deleting}
              >
                {deleting && <Loader2 className="mr-2 size-4 animate-spin" />}
                Hapus
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
  )

  if (publicMode) {
    return <HomeLayout>{content}</HomeLayout>
  }

  return <DashLayout fullWidth={mode === "editor"}>{content}</DashLayout>
}

/* ── UNDANGAN CARD PREVIEW (1 dari 3 kolom A4 Landscape) ── */

function UndanganCardPreview({
  nomorSurat,
  tanggalSurat,
  recipientLabel,
  payload,
  acara,
  perLembar = 3,
  qrDataUrl,
  signedAt,
}: {
  nomorSurat: string
  tanggalSurat: string
  recipientLabel: string
  payload: UndanganPayload
  acara: string
  perLembar?: UndanganPerLembar
  qrDataUrl: string
  signedAt: string
}) {
  const hariBase = payload.tanggal_acara
    ? formatHariID(payload.tanggal_acara)
    : "—"
  const hariDisplay = payload.catatan_hari?.trim()
    ? `${hariBase} ${payload.catatan_hari.trim()}`
    : hariBase
  const tanggalDisplay = payload.tanggal_acara
    ? formatTanggalID(payload.tanggal_acara)
    : "—"
  const pembuka =
    payload.paragraf_pembuka?.trim() ||
    "Mengharap dengan sangat kehadiran Sdr/i Remaja Islam Masjid At-Ta'awun dalam pertemuan rutin yang insya Allah akan diselenggarakan besok pada:"
  const penutup =
    payload.paragraf_penutup?.trim() ||
    "Demikian undangan ini kami sampaikan, atas kehadirannya kami ucapkan terima kasih."

  const textScale =
    perLembar === 1
      ? "text-[14px] leading-[1.55]"
      : perLembar === 2
        ? "text-[12.5px] leading-[1.5]"
        : "text-[11px] leading-[1.45]"

  return (
    <div
      style={{ fontFamily: '"Times New Roman", Times, serif' }}
      className={`${textScale} text-black`}
    >
      {/* Kop */}
      <div className="text-center">
        <p className="font-bold tracking-tight">
          REMAJA ISLAM MASJID AT-TA&apos;AWUN
        </p>
        <p
          className={`font-bold leading-tight ${
            perLembar === 1
              ? "text-[20px]"
              : perLembar === 2
                ? "text-[17px]"
                : "text-[15px]"
          }`}
        >
          &ldquo;RISMA&rdquo;
        </p>
        <p className="text-[0.9em] font-bold">
          Kanggotan RW 05 Pleret Bantul Yogyakarta 55791
        </p>
      </div>
      <div className="my-2 border-b-2 border-black" />

      {/* No & Hal */}
      <table className="mb-2 w-full border-collapse">
        <tbody>
          <tr>
            <td className="w-8 align-top">No</td>
            <td className="w-2.5 align-top">:</td>
            <td>{nomorSurat || "—"}</td>
          </tr>
          <tr>
            <td className="align-top">Hal</td>
            <td className="align-top">:</td>
            <td className="underline">UNDANGAN</td>
          </tr>
        </tbody>
      </table>

      {/* Kepada Yth (indented right) */}
      <div className="my-2.5 ml-[64%]">
        <p>Kepada Yth.</p>
        {recipientLabel ? (
          <p className="underline">{recipientLabel}</p>
        ) : (
          <p className="mt-3 mb-0.5 w-24 border-b border-black" />
        )}
        <p>Di Kanggotan</p>
      </div>

      {/* Body */}
      <p className="my-2 indent-3">Assalamu&apos;alaikum. Wr. Wb.</p>
      <p className="my-1.5 text-justify indent-3">{pembuka}</p>

      <table className="my-2 ml-2 w-full border-collapse">
        <tbody>
          <tr>
            <td className="w-14 align-top">Hari</td>
            <td className="w-2.5 align-top">:</td>
            <td>{hariDisplay}</td>
          </tr>
          <tr>
            <td className="align-top">Tanggal</td>
            <td className="align-top">:</td>
            <td>{tanggalDisplay}</td>
          </tr>
          <tr>
            <td className="align-top">Waktu</td>
            <td className="align-top">:</td>
            <td>{payload.waktu || "—"}</td>
          </tr>
          <tr>
            <td className="align-top">Tempat</td>
            <td className="align-top">:</td>
            <td>{payload.tempat || "—"}</td>
          </tr>
          <tr>
            <td className="align-top">Acara</td>
            <td className="align-top">:</td>
            <td>{acara || payload.acara || "—"}</td>
          </tr>
        </tbody>
      </table>

      <p className="my-1.5 text-justify indent-3">{penutup}</p>
      <p className="my-2 indent-3">Wassalamu&apos;alaikum. Wr. Wb.</p>

      {payload.nb?.trim() && (
        <p className="mt-2.5 mb-1 text-left text-[0.95em]">
          <span className="font-bold">NB :</span> {payload.nb.trim()}
        </p>
      )}

      {/* Tanda tangan (elektronik + QR atau biasa/manual) */}
      {payload.ttd_elektronik !== false && payload.ttd_url ? (
        <div className="mt-3 ml-auto w-fit max-w-full">
          <p className="whitespace-nowrap">
            Kanggotan, {formatTanggalID(tanggalSurat)}
          </p>
          <p className="mb-1">Sekretaris</p>
          <ESigBlock
            qrDataUrl={qrDataUrl}
            ttdUrl={payload.ttd_url}
            sekretaris={payload.sekretaris}
            signedAt={signedAt}
            compact={perLembar >= 2}
          />
        </div>
      ) : (
        <div className="mt-3 ml-[50%]">
          <p className="whitespace-nowrap">
            Kanggotan, {formatTanggalID(tanggalSurat)}
          </p>
          <p>Sekretaris</p>
          {payload.ttd_url ? (
            <Image
              src={payload.ttd_url}
              alt={`TTD ${payload.sekretaris}`}
              width={136}
              height={54}
              unoptimized
              className="-mb-2.5 -ml-1 h-14 w-auto max-w-[136px] object-contain mix-blend-multiply"
            />
          ) : (
            <div className="h-11" />
          )}
          <p className="relative z-10">
            {payload.sekretaris || "........................"}
          </p>
        </div>
      )}
    </div>
  )
}

function ESigBlock({
  qrDataUrl,
  ttdUrl,
  sekretaris,
  signedAt,
  compact = false,
}: {
  qrDataUrl: string
  ttdUrl?: string
  sekretaris: string
  signedAt: string
  compact?: boolean
}) {
  const signed = formatSignedWIB(signedAt)
  return (
    <div
      className={
        compact
          ? "esig-box mt-0.5 inline-flex items-center gap-2"
          : "esig-box-izin mt-1.5 inline-flex items-center gap-3.5"
      }
    >
      {qrDataUrl ? (
        <Image
          src={qrDataUrl}
          alt="QR Verifikasi"
          width={compact ? 68 : 96}
          height={compact ? 68 : 96}
          unoptimized
          className={
            compact
              ? "esig-qr size-[68px] shrink-0 object-contain"
              : "esig-qr-izin size-[96px] shrink-0 object-contain"
          }
        />
      ) : (
        <div
          className={
            compact
              ? "size-[68px] shrink-0 rounded border border-dashed border-neutral-300"
              : "size-[96px] shrink-0 rounded border border-dashed border-neutral-300"
          }
        />
      )}
      <div className="flex flex-col items-start">
        {ttdUrl ? (
          <Image
            src={ttdUrl}
            alt={`TTD ${sekretaris}`}
            width={compact ? 128 : 170}
            height={compact ? 48 : 64}
            unoptimized
            className={
              compact
                ? "esig-wet -mb-1 h-12 w-auto max-w-[128px] object-contain mix-blend-multiply"
                : "esig-wet-izin -mb-1 h-16 w-auto max-w-[170px] object-contain mix-blend-multiply"
            }
          />
        ) : (
          <div className={compact ? "h-10" : "h-14"} />
        )}
        <div
          style={{ fontFamily: "Arial, Helvetica, sans-serif" }}
          className={
            compact
              ? "esig-meta text-[8.5px] leading-[1.28] text-neutral-900"
              : "esig-meta-izin text-[11px] leading-[1.32] text-neutral-900"
          }
        >
          <p className="whitespace-nowrap">Ditandatangani elektronik:</p>
          <p className="font-bold whitespace-nowrap">
            {sekretaris || "........................"}
          </p>
          <p className="whitespace-nowrap">{signed.dateStr}</p>
          <p className="whitespace-nowrap">{signed.timeStr}</p>
        </div>
      </div>
    </div>
  )
}

/* ── SUB-FORMS (SURAT IZIN & PAWARTOS) ── */

function TtdSelectorField({
  ttdOptions,
  sekretaris,
  ttdUrl,
  ttdElektronik,
  onChange,
  onToggleElektronik,
}: {
  ttdOptions: DokumenTtd[]
  sekretaris: string
  ttdUrl?: string
  ttdElektronik: boolean
  onChange: (nama: string, url: string) => void
  onToggleElektronik: (checked: boolean) => void
}) {
  const matched =
    ttdOptions.find((t) => Boolean(ttdUrl) && t.image_url === ttdUrl) ||
    (ttdUrl === "/ttd-annisa-eka.png"
      ? ttdOptions.find(
          (t) => t.nama.toLowerCase() === (sekretaris || "").trim().toLowerCase()
        )
      : undefined)
  const selectValue = matched ? String(matched.id) : "manual"
  const isManual = selectValue === "manual"

  return (
    <div className="space-y-1.5">
      <Select
        value={selectValue}
        onValueChange={(val) => {
          if (val === "manual") {
            onChange(sekretaris, "")
            onToggleElektronik(false)
            return
          }
          const picked = ttdOptions.find((t) => String(t.id) === val)
          if (picked) {
            onChange(picked.nama, picked.image_url)
            if (isManual) {
              onToggleElektronik(true)
            }
          }
        }}
      >
        <SelectTrigger className="h-9 w-full text-sm">
          <SelectValue placeholder="Pilih tanda tangan" />
        </SelectTrigger>
        <SelectContent>
          {ttdOptions.map((item) => (
            <SelectItem key={item.id} value={String(item.id)}>
              {item.nama} ({item.jabatan})
            </SelectItem>
          ))}
          <SelectItem value="manual">Tulis manual (tanpa gambar TTD)</SelectItem>
        </SelectContent>
      </Select>
      {isManual && (
        <Input
          value={sekretaris}
          onChange={(e) => onChange(e.target.value, "")}
          placeholder="Nama Sekretaris"
          className="h-9 text-sm"
        />
      )}
      <label
        className={`flex items-center gap-2 pt-0.5 text-xs select-none ${
          isManual
            ? "cursor-not-allowed text-muted-foreground/70"
            : "cursor-pointer text-foreground"
        }`}
      >
        <input
          type="checkbox"
          checked={!isManual && ttdElektronik}
          disabled={isManual}
          onChange={(e) => onToggleElektronik(e.target.checked)}
          className="size-3.5 rounded accent-primary"
        />
        <span>
          Tanda tangani elektronik
          {isManual && (
            <span className="ml-1 text-[11px] text-muted-foreground">
              (nonaktif untuk tulis manual)
            </span>
          )}
        </span>
      </label>
    </div>
  )
}

function SuratIzinFormFields({
  payload,
  setField,
  ttdOptions,
  onChangeTtd,
  onToggleElektronik,
}: {
  payload: SuratIzinPayload
  setField: (k: string, v: string) => void
  ttdOptions: DokumenTtd[]
  onChangeTtd: (nama: string, url: string) => void
  onToggleElektronik: (checked: boolean) => void
}) {
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field>
          <FieldLabel>Label Identitas</FieldLabel>
          <Input
            value={payload.label_identitas}
            onChange={(e) => setField("label_identitas", e.target.value)}
            placeholder="Kelas"
            className="h-9 text-sm"
          />
        </Field>
        <Field className="sm:col-span-2">
          <FieldLabel>{payload.label_identitas || "Kelas"}</FieldLabel>
          <Input
            value={payload.nilai_identitas}
            onChange={(e) => setField("nilai_identitas", e.target.value)}
            placeholder="mis. X Fase e 3"
            className="h-9 text-sm"
          />
        </Field>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Field>
          <FieldLabel>Hal</FieldLabel>
          <Input
            value={payload.hal}
            onChange={(e) => setField("hal", e.target.value)}
            placeholder="Permohonan Surat Izin"
            className="h-9 text-sm"
          />
        </Field>
        <Field>
          <FieldLabel>Kepada Yth.</FieldLabel>
          <Input
            value={payload.kepada}
            onChange={(e) => setField("kepada", e.target.value)}
            placeholder="Bpk/Ibu Guru"
            className="h-9 text-sm"
          />
        </Field>
        <Field>
          <FieldLabel>Di</FieldLabel>
          <Input
            value={payload.di_tempat}
            onChange={(e) => setField("di_tempat", e.target.value)}
            placeholder="Tempat"
            className="h-9 text-sm"
          />
        </Field>
      </div>

      <Field>
        <FieldLabel>Paragraf Pembuka</FieldLabel>
        <Textarea
          rows={3}
          value={payload.paragraf_pembuka}
          onChange={(e) => setField("paragraf_pembuka", e.target.value)}
          className="text-sm"
        />
      </Field>

      <Field>
        <FieldLabel>Keterangan Izin (di bawah Nama &amp; {payload.label_identitas || "Kelas"})</FieldLabel>
        <Textarea
          rows={2}
          value={payload.keterangan_izin}
          onChange={(e) => setField("keterangan_izin", e.target.value)}
          placeholder="Untuk tidak dapat berangkat sekolah karena..."
          className="text-sm"
        />
      </Field>

      <Field>
        <FieldLabel>Paragraf Penutup</FieldLabel>
        <Textarea
          rows={2}
          value={payload.paragraf_penutup}
          onChange={(e) => setField("paragraf_penutup", e.target.value)}
          className="text-sm"
        />
      </Field>

      <Field>
        <div className="flex items-center justify-between gap-2">
          <FieldLabel>Sekretaris (Tanda Tangan)</FieldLabel>
          <Link
            href="/dashboard/manage/settings"
            className="text-[11px] font-medium text-primary hover:underline"
          >
            Kelola TTD
          </Link>
        </div>
        <TtdSelectorField
          ttdOptions={ttdOptions}
          sekretaris={payload.sekretaris}
          ttdUrl={payload.ttd_url}
          ttdElektronik={payload.ttd_elektronik !== false}
          onChange={onChangeTtd}
          onToggleElektronik={onToggleElektronik}
        />
      </Field>
    </>
  )
}

function PawartosFormFields({
  payload,
  setField,
  pasaranMap,
}: {
  payload: PawartosPayload
  setField: (k: string, v: unknown) => void
  pasaranMap: Record<string, string>
}) {
  const [keluargaTouched, setKeluargaTouched] = useState(false)
  const [dusunOpen, setDusunOpen] = useState(false)
  const [customDusun, setCustomDusun] = useState("")
  const missingParenLines = useMemo(
    () => getLinesMissingParens(payload.keluarga_berduka),
    [payload.keluarga_berduka]
  )

  const useDusun = payload.gunakan_daftar_dusun !== false
  const selectedDusuns = useMemo(
    () =>
      Array.isArray(payload.daftar_dusun)
        ? payload.daftar_dusun
        : [...DEFAULT_PAWARTOS_DUSUN],
    [payload.daftar_dusun]
  )
  const allDusunOptions = useMemo(() => {
    const merged = new Set<string>([
      ...DEFAULT_PAWARTOS_DUSUN,
      ...selectedDusuns,
    ])
    return Array.from(merged)
  }, [selectedDusuns])

  const toggleDusun = (dusun: string) => {
    const exists = selectedDusuns.includes(dusun)
    const next = exists
      ? selectedDusuns.filter((d) => d !== dusun)
      : [...selectedDusuns, dusun]
    setField("daftar_dusun", next)
  }

  const handleAddCustomDusun = () => {
    const trimmed = customDusun.trim()
    if (!trimmed) return
    if (!selectedDusuns.includes(trimmed)) {
      setField("daftar_dusun", [...selectedDusuns, trimmed])
    }
    setCustomDusun("")
  }

  const handleKeluargaBlur = () => {
    setKeluargaTouched(true)
    const missing = getLinesMissingParens(payload.keluarga_berduka)
    if (missing.length > 0) {
      toast.warning(
        `${missing.length} baris belum memiliki keterangan dalam tanda kurung (mis. Bapak/Ibu/Kakak/Adik).`
      )
    }
  }

  return (
    <>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field>
          <FieldLabel>Usia</FieldLabel>
          <Input
            value={payload.usia}
            onChange={(e) => setField("usia", e.target.value)}
            placeholder="mis. 66 Tahun"
            className="h-9 text-sm"
          />
        </Field>
        <Field className="sm:col-span-2">
          <FieldLabel>Alamat</FieldLabel>
          <Input
            value={payload.alamat}
            onChange={(e) => setField("alamat", e.target.value)}
            placeholder="Kanggotan Lor RT 01, Pleret, Pleret, Bantul"
            className="h-9 text-sm"
          />
        </Field>
      </div>

      {/* Informasi Wafat */}
      <div className="space-y-2.5 rounded-lg border border-border bg-secondary/30 p-3">
        <p className="text-xs font-semibold text-foreground">
          Informasi Wafat
        </p>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field>
            <FieldLabel>Tanggal Wafat</FieldLabel>
            <DatePicker
              value={payload.wafat_tanggal}
              onChange={(iso) => {
                setField("wafat_tanggal", iso)
                if (!payload.pemakaman_tanggal) {
                  setField("pemakaman_tanggal", iso)
                }
              }}
              placeholder="Pilih tanggal"
            />
            {payload.wafat_tanggal && (
              <p className="mt-1 text-[11px] font-medium text-primary">
                Hari:{" "}
                {pasaranMap[payload.wafat_tanggal] ||
                  formatHariPasaranID(payload.wafat_tanggal)}
              </p>
            )}
          </Field>
          <Field>
            <FieldLabel>Jam Wafat</FieldLabel>
            <Input
              value={payload.wafat_pukul}
              onChange={(e) => setField("wafat_pukul", e.target.value)}
              placeholder="13.00 WIB"
              className="h-9 bg-card text-sm"
            />
          </Field>
          <Field>
            <FieldLabel>Tempat Wafat</FieldLabel>
            <Input
              value={payload.wafat_tempat}
              onChange={(e) => setField("wafat_tempat", e.target.value)}
              placeholder="Dusun Kanggotan Lor"
              className="h-9 bg-card text-sm"
            />
          </Field>
        </div>
      </div>

      {/* Informasi Pemakaman */}
      <div className="space-y-2.5 rounded-lg border border-border bg-secondary/30 p-3">
        <p className="text-xs font-semibold text-foreground">
          Informasi Pemakaman
        </p>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field>
            <FieldLabel>Tanggal Pemakaman</FieldLabel>
            <DatePicker
              value={payload.pemakaman_tanggal}
              onChange={(iso) => setField("pemakaman_tanggal", iso)}
              placeholder="Pilih tanggal"
            />
            {payload.pemakaman_tanggal && (
              <p className="mt-1 text-[11px] font-medium text-primary">
                Hari:{" "}
                {pasaranMap[payload.pemakaman_tanggal] ||
                  formatHariPasaranID(payload.pemakaman_tanggal)}
              </p>
            )}
          </Field>
          <Field>
            <FieldLabel>Jam Pemakaman</FieldLabel>
            <Input
              value={payload.pemakaman_pukul}
              onChange={(e) => setField("pemakaman_pukul", e.target.value)}
              placeholder="17.00 WIB"
              className="h-9 bg-card text-sm"
            />
          </Field>
          <Field>
            <FieldLabel>Lokasi Pemakaman</FieldLabel>
            <Input
              value={payload.pemakaman_lokasi}
              onChange={(e) => setField("pemakaman_lokasi", e.target.value)}
              placeholder="Makam Kanggotan Lor"
              className="h-9 bg-card text-sm"
            />
          </Field>
        </div>
      </div>

      <Field>
        <FieldLabel>
          Keluarga yang Berduka{" "}
          <span className="font-normal text-muted-foreground">
            (1 baris = 1 nama)
          </span>
        </FieldLabel>
        <Textarea
          rows={4}
          value={payload.keluarga_berduka}
          onChange={(e) => setField("keluarga_berduka", e.target.value)}
          onBlur={handleKeluargaBlur}
          placeholder={"Ibu Fulana (Istri)\nFulan (Anak)\nFulana (Adik)"}
          className="text-sm"
        />
        {keluargaTouched && missingParenLines.length > 0 && (
          <div className="mt-2 flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50/80 px-3 py-2 text-xs text-amber-900">
            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" />
            <div className="space-y-0.5">
              <p className="font-semibold">
                Keterangan dalam tanda kurung{" "}
                <code className="font-mono">( )</code> belum dilengkapi
              </p>
              <p className="text-amber-800">
                Baris berikut belum ada keterangan hubungan (mis.{" "}
                <span className="font-medium">(Bapak)</span>,{" "}
                <span className="font-medium">(Ibu)</span>,{" "}
                <span className="font-medium">(Kakak)</span>,{" "}
                <span className="font-medium">(Adik)</span>):{" "}
                <span className="font-semibold">
                  {missingParenLines.join(", ")}
                </span>
                . Tetap bisa disimpan jika memang tidak perlu.
              </p>
            </div>
          </div>
        )}
      </Field>

      {/* Pengaturan Wonten ing (Otomatis per Dusun, Collapsible) */}
      <div className="rounded-lg border border-border bg-secondary/30">
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5">
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-foreground">
            <input
              type="checkbox"
              checked={useDusun}
              onChange={(e) =>
                setField("gunakan_daftar_dusun", e.target.checked)
              }
              className="size-3.5 rounded border-border accent-primary"
            />
            <span>Isi otomatis &ldquo;Wonten ing&rdquo; per dusun</span>
            {useDusun && (
              <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary tabular-nums">
                {selectedDusuns.length} dusun
              </span>
            )}
          </label>

          {useDusun && (
            <button
              type="button"
              onClick={() => setDusunOpen((v) => !v)}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            >
              <span>Atur dusun</span>
              <ChevronDown
                className={`size-3.5 transition-transform ${
                  dusunOpen ? "rotate-180" : ""
                }`}
              />
            </button>
          )}
        </div>

        {useDusun && dusunOpen && (
          <div className="space-y-3 border-t border-border bg-card/60 px-3 py-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-muted-foreground">
                Lembar awal otomatis terisi dusun terpilih; sisanya kosong.
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setField("daftar_dusun", [...allDusunOptions])
                  }
                  className="font-medium text-primary hover:underline"
                >
                  Pilih semua
                </button>
                <span className="text-muted-foreground">·</span>
                <button
                  type="button"
                  onClick={() => setField("daftar_dusun", [])}
                  className="font-medium text-muted-foreground hover:text-foreground hover:underline"
                >
                  Kosongkan
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
              {allDusunOptions.map((dusun) => {
                const checked = selectedDusuns.includes(dusun)
                return (
                  <label
                    key={dusun}
                    className={`flex cursor-pointer items-center gap-2 rounded-md border px-2.5 py-1.5 text-xs transition-colors ${
                      checked
                        ? "border-primary/35 bg-primary/5 font-medium text-foreground"
                        : "border-border bg-card text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleDusun(dusun)}
                      className="size-3.5 shrink-0 rounded border-border accent-primary"
                    />
                    <span className="truncate">{dusun}</span>
                  </label>
                )
              })}
            </div>

            <div className="flex gap-2">
              <Input
                value={customDusun}
                onChange={(e) => setCustomDusun(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault()
                    handleAddCustomDusun()
                  }
                }}
                placeholder="Tambah dusun lain..."
                className="h-8 bg-card text-xs"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleAddCustomDusun}
                className="h-8 shrink-0 px-2.5 text-xs"
              >
                <Plus className="mr-1 size-3" />
                Tambah
              </Button>
            </div>
          </div>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Field className={useDusun ? "sm:col-span-2" : ""}>
          <FieldLabel>
            Tujuan Penerima{" "}
            <span className="font-normal text-muted-foreground">(opsional)</span>
          </FieldLabel>
          <Input
            value={payload.kagem_yth}
            onChange={(e) => setField("kagem_yth", e.target.value)}
            placeholder="Kosongkan untuk garis tulis tangan"
            className="h-9 text-sm"
          />
        </Field>
        {!useDusun && (
          <Field>
            <FieldLabel>
              Alamat Tujuan{" "}
              <span className="font-normal text-muted-foreground">
                (opsional)
              </span>
            </FieldLabel>
            <Input
              value={payload.wonten_ing_tujuan}
              onChange={(e) => setField("wonten_ing_tujuan", e.target.value)}
              placeholder="Kosongkan untuk garis tulis tangan"
              className="h-9 text-sm"
            />
          </Field>
        )}
      </div>
    </>
  )
}

/* ── PORTRAIT PREVIEWS (SURAT IZIN & PAWARTOS) ── */

function KopSurat() {
  return (
    <div className="kop mb-3 flex items-center gap-4 border-b-2 border-black pb-2.5">
      <Image
        src="/logo-risma.png"
        alt="Logo RISMA Kanggotan Lor"
        width={88}
        height={88}
        unoptimized
        className="size-20 shrink-0 self-center object-contain"
      />
      <div className="kop-text flex-1 text-center">
        <p className="kop-org text-xs tracking-wide text-black">
          REMAJA ISLAM MASJID AT-TA&apos;AWUN
        </p>
        <p className="kop-brand text-lg font-bold leading-tight text-black">
          &ldquo;RISMA&rdquo; Kanggotan Lor
        </p>
        <p className="kop-addr text-[10px] text-black">
          Gedung Sekretariat RISMA, Kanggotan Lor 004/005, Pleret, Pleret, Bantul, D.I Yogyakarta
        </p>
        <p className="kop-contact text-[10px] text-black">
          Telp : 081247759998 &nbsp; Website : Kanggotan.id
        </p>
      </div>
    </div>
  )
}

function SuratIzinPreview({
  nomorSurat,
  judul,
  tanggalSurat,
  payload,
  qrDataUrl,
  signedAt,
}: {
  nomorSurat: string
  judul: string
  tanggalSurat: string
  payload: SuratIzinPayload
  qrDataUrl: string
  signedAt: string
}) {
  const namaIzin = payload.nama_penerima_izin || judul || "—"
  return (
    <div
      style={{ fontFamily: '"Times New Roman", Times, serif' }}
      className="space-y-3 text-xs leading-relaxed text-black"
    >
      <KopSurat />

      <table className="meta-tbl w-full text-xs">
        <tbody>
          <tr>
            <td className="w-12">No</td>
            <td className="w-3">:</td>
            <td>{nomorSurat || "—"}</td>
          </tr>
          <tr>
            <td>Hal</td>
            <td>:</td>
            <td className="underline">
              {payload.hal || "Permohonan Surat Izin"}
            </td>
          </tr>
        </tbody>
      </table>

      <div className="izin-kepada ml-[68%] py-2 text-xs">
        <p>Kepada Yth.</p>
        <p>{payload.kepada || "Bpk/Ibu Guru"}</p>
        <p>Di {payload.di_tempat || "Tempat"}</p>
      </div>

      <p className="pt-2 text-xs">{payload.salam_pembuka || "Assalamu'alaikum Wr.Wb."}</p>

      <p className="izin-indent text-justify indent-8 text-xs">
        {payload.paragraf_pembuka}
      </p>

      <table className="detail-tbl ml-8 w-full text-xs">
        <tbody>
          <tr>
            <td className="w-16">Nama</td>
            <td className="w-3">:</td>
            <td>{namaIzin}</td>
          </tr>
          <tr>
            <td>{payload.label_identitas || "Kelas"}</td>
            <td>:</td>
            <td>{payload.nilai_identitas || "—"}</td>
          </tr>
        </tbody>
      </table>

      {payload.keterangan_izin && (
        <p className="text-justify text-xs">{payload.keterangan_izin}</p>
      )}

      <p className="izin-indent text-justify indent-8 text-xs">
        {payload.paragraf_penutup}
      </p>

      {payload.ttd_elektronik !== false && payload.ttd_url ? (
        <div className="izin-ttd mt-8 ml-auto w-fit max-w-full text-xs">
          <p className="izin-ttd-date whitespace-nowrap">
            Kanggotan, {formatTanggalID(tanggalSurat)}
          </p>
          <p className="mb-1">Sekretaris</p>
          <ESigBlock
            qrDataUrl={qrDataUrl}
            ttdUrl={payload.ttd_url}
            sekretaris={payload.sekretaris}
            signedAt={signedAt}
            compact={false}
          />
        </div>
      ) : (
        <div className="izin-ttd-classic mt-8 ml-[62%] text-xs">
          <p className="izin-ttd-date whitespace-nowrap">
            Kanggotan, {formatTanggalID(tanggalSurat)}
          </p>
          <p>Sekretaris</p>
          {payload.ttd_url ? (
            <Image
              src={payload.ttd_url}
              alt={`TTD ${payload.sekretaris}`}
              width={168}
              height={72}
              unoptimized
              className="izin-ttd-classic-img -mb-3 -ml-1 h-[72px] w-auto max-w-[168px] object-contain mix-blend-multiply"
            />
          ) : (
            <div className="izin-ttd-classic-space h-14" />
          )}
          <p className="izin-ttd-classic-name relative z-10">
            {payload.sekretaris || "........................"}
          </p>
        </div>
      )}
    </div>
  )
}

const A4_PREVIEW_WIDTH = 794
const A4_PREVIEW_HEIGHT = 1123

function PawartosScaledPreview({
  previewRef,
  judul,
  payload,
  pasaranMap,
  wontenIngOverride,
}: {
  previewRef: React.RefObject<HTMLDivElement | null>
  judul: string
  payload: PawartosPayload
  pasaranMap: Record<string, string>
  wontenIngOverride?: string
}) {
  const [measureRef, bounds] = useMeasure()
  const scale = bounds.width > 0 ? bounds.width / A4_PREVIEW_WIDTH : 0.65

  return (
    <div
      ref={measureRef}
      style={{ height: `${Math.round(A4_PREVIEW_HEIGHT * scale)}px` }}
      className="mx-auto w-full max-w-[560px] overflow-hidden rounded-lg border border-border bg-white shadow-sm"
    >
      <div
        style={{
          width: `${A4_PREVIEW_WIDTH}px`,
          height: `${A4_PREVIEW_HEIGHT}px`,
          transform: `scale(${scale})`,
          transformOrigin: "top left",
        }}
      >
        <div
          ref={previewRef}
          style={{
            width: `${A4_PREVIEW_WIDTH}px`,
            height: `${A4_PREVIEW_HEIGHT}px`,
          }}
          className="bg-white text-black"
        >
          <PawartosPreview
            judul={judul}
            payload={payload}
            pasaranMap={pasaranMap}
            wontenIngOverride={wontenIngOverride}
          />
        </div>
      </div>
    </div>
  )
}

function PawartosPreview({
  judul,
  payload,
  pasaranMap,
  wontenIngOverride,
}: {
  judul: string
  payload: PawartosPayload
  pasaranMap: Record<string, string>
  wontenIngOverride?: string
}) {
  const displayWontenIng =
    wontenIngOverride !== undefined
      ? wontenIngOverride
      : payload.wonten_ing_tujuan || ""
  const wafatDinten = payload.wafat_tanggal
    ? pasaranMap[payload.wafat_tanggal] ||
      formatHariPasaranID(payload.wafat_tanggal)
    : "—"
  const wafatTgl = payload.wafat_tanggal
    ? formatTanggalID(payload.wafat_tanggal)
    : "—"
  const makamDinten = payload.pemakaman_tanggal
    ? pasaranMap[payload.pemakaman_tanggal] ||
      formatHariPasaranID(payload.pemakaman_tanggal)
    : "—"
  const makamTgl = payload.pemakaman_tanggal
    ? formatTanggalID(payload.pemakaman_tanggal)
    : "—"

  const allKeluarga = formatKeluargaBerdukaLines(payload.keluarga_berduka)
  const isTwoCol = allKeluarga.length > 5
  const isCompact = allKeluarga.length > 10
  const mid = Math.ceil(allKeluarga.length / 2)

  return (
    <div
      style={{
        fontFamily: '"Times New Roman", Times, serif',
        padding: "38px 42px",
        fontSize: isCompact ? "14.67px" : "16px",
        lineHeight: isCompact ? 1.4 : 1.55,
      }}
      className="h-full w-full overflow-hidden bg-white text-black"
    >
      <div
        style={{
          padding: isCompact ? "49px 68px" : "57px 60px",
        }}
        className="relative h-full w-full border-[1.5px] border-neutral-900"
      >
        <PawartosCorner className="pointer-events-none absolute top-1 left-1 size-10" />
        <PawartosCorner className="pointer-events-none absolute top-1 right-1 size-10 -scale-x-100" />
        <PawartosCorner className="pointer-events-none absolute bottom-1 left-1 size-10 -scale-y-100" />
        <PawartosCorner className="pointer-events-none absolute right-1 bottom-1 size-10 -scale-x-100 -scale-y-100" />

        {/* Judul */}
        <h2
          style={{
            fontSize: isCompact ? "24px" : "26.67px",
            marginBottom: isCompact ? "10px" : "14px",
          }}
          className="text-center font-bold tracking-[0.8px]"
        >
          PAWARTOS LELAYU
        </h2>

        {/* Kagem Yth (Kanan Atas) */}
        <div
          style={{
            marginLeft: "62%",
            marginBottom: isCompact ? "12px" : "18px",
            fontSize: "15.33px",
            lineHeight: 1.55,
          }}
        >
          <div>Kagem Yth</div>
          <div>
            Bapak/Ibu/Sdr{" "}
            {payload.kagem_yth?.trim() ? (
              <span className="underline">{payload.kagem_yth.trim()}</span>
            ) : (
              <span className="inline-block min-w-[96px] border-b border-black align-baseline">
                &nbsp;
              </span>
            )}
          </div>
          <div>
            Wonten ing{" "}
            {displayWontenIng.trim() ? (
              <span
                style={{ fontSize: "18px" }}
                className="font-bold underline"
              >
                {displayWontenIng.trim()}
              </span>
            ) : (
              <span className="inline-block min-w-[96px] border-b border-black align-baseline">
                &nbsp;
              </span>
            )}
          </div>
        </div>

        {/* Salam & Pembuka */}
        <div className="space-y-[5px]">
          <p className="font-bold italic">Assalamu&apos;alaikum Wr. Wb.</p>
          <p className="font-bold">Inna lillahi wa inna ilahi roji&apos;un.</p>
          <p>
            Sampun kapundhut wangsul wonten ngarsanipun Gusti Allah SWT kanthi
            tenang, panjenenganipun :
          </p>
        </div>

        {/* Nama, Yuswa, Alamat (Center & Larger) */}
        <div
          style={{
            margin: isCompact ? "10px 0 12px" : "16px 0 18px",
          }}
          className="text-center"
        >
          <p
            style={{
              fontSize: isCompact ? "24px" : "26.67px",
              marginBottom: "6px",
            }}
            className="text-center font-bold underline"
          >
            {judul || "Bp. Fulan/Ibu Fulana"}
          </p>
          {payload.usia && (
            <p
              style={{ fontSize: "17.33px", marginBottom: "4px" }}
              className="text-center"
            >
              Yuswa {payload.usia}
            </p>
          )}
          {payload.alamat && (
            <p
              style={{ fontSize: "17.33px" }}
              className="text-center font-bold"
            >
              ( {payload.alamat} )
            </p>
          )}
        </div>

        {/* Ingkang Sedo Rikolo */}
        <div>
          <p style={{ margin: "12px 0 4px" }}>Ingkang Sedo rikolo :</p>
          <table
            style={{ margin: "0 0 8px 8px", fontSize: "15.33px" }}
            className="w-full border-collapse"
          >
            <tbody>
              <tr>
                <td style={{ width: "92px", padding: "2px 4px" }} className="align-top">
                  Dinten
                </td>
                <td style={{ width: "12px", padding: "2px 4px" }} className="align-top">
                  :
                </td>
                <td style={{ padding: "2px 4px" }} className="align-top">
                  {wafatDinten}
                </td>
              </tr>
              <tr>
                <td style={{ padding: "2px 4px" }} className="align-top">Tanggal</td>
                <td style={{ padding: "2px 4px" }} className="align-top">:</td>
                <td style={{ padding: "2px 4px" }} className="align-top">{wafatTgl}</td>
              </tr>
              <tr>
                <td style={{ padding: "2px 4px" }} className="align-top">Wanci</td>
                <td style={{ padding: "2px 4px" }} className="align-top">:</td>
                <td style={{ padding: "2px 4px" }} className="align-top">
                  {payload.wafat_pukul || "—"}
                </td>
              </tr>
              <tr>
                <td style={{ padding: "2px 4px" }} className="align-top">Wonten ing</td>
                <td style={{ padding: "2px 4px" }} className="align-top">:</td>
                <td style={{ padding: "2px 4px" }} className="align-top">
                  {payload.wafat_tempat || "—"}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Wondene Jenazah Badhe Kasareaken */}
        <div>
          <p style={{ margin: "12px 0 4px" }}>
            Wondene Jenazah badhe kasareaken :
          </p>
          <table
            style={{ margin: "0 0 8px 8px", fontSize: "15.33px" }}
            className="w-full border-collapse"
          >
            <tbody>
              <tr>
                <td style={{ width: "92px", padding: "2px 4px" }} className="align-top">
                  Dinten
                </td>
                <td style={{ width: "12px", padding: "2px 4px" }} className="align-top">
                  :
                </td>
                <td style={{ padding: "2px 4px" }} className="align-top">
                  {makamDinten}
                </td>
              </tr>
              <tr>
                <td style={{ padding: "2px 4px" }} className="align-top">Tanggal</td>
                <td style={{ padding: "2px 4px" }} className="align-top">:</td>
                <td style={{ padding: "2px 4px" }} className="align-top">{makamTgl}</td>
              </tr>
              <tr>
                <td style={{ padding: "2px 4px" }} className="align-top">Wanci</td>
                <td style={{ padding: "2px 4px" }} className="align-top">:</td>
                <td style={{ padding: "2px 4px" }} className="align-top">
                  {payload.pemakaman_pukul || "—"}
                </td>
              </tr>
              <tr>
                <td style={{ padding: "2px 4px" }} className="align-top">Wonten ing</td>
                <td style={{ padding: "2px 4px" }} className="align-top">:</td>
                <td style={{ padding: "2px 4px" }} className="align-top">
                  {payload.pemakaman_lokasi || "—"}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Penutup */}
        <div
          style={{ marginTop: "14px", lineHeight: 1.6 }}
          className="space-y-[5px] font-bold"
        >
          <p>Mekaten berita lelayu kaaturaken, mugi-mugi andadosno pamrikso.</p>
          <p className="italic">Wassalamu&apos;alaikum Wr. Wb.</p>
        </div>

        {/* Ingkang Nandang Sungkowo (Otomatis 2 kolom + separator tengah jika > 5 baris) */}
        {isTwoCol ? (
          <div
            style={{
              marginTop: isCompact ? "12px" : "20px",
              fontSize: isCompact ? "13.33px" : "14.67px",
              lineHeight: isCompact ? 1.38 : 1.5,
            }}
            className="font-bold"
          >
            <div style={{ marginBottom: "6px" }}>Ingkang nandang sungkowo :</div>
            <div className="grid grid-cols-2">
              <ol
                style={{ padding: "0 14px 0 6px" }}
                className="m-0 list-none border-r border-neutral-400"
              >
                {allKeluarga.slice(0, mid).map((line, idx) => (
                  <li
                    key={`${idx}-${line}`}
                    style={{ gap: "6px", marginBottom: "2.5px" }}
                    className="flex"
                  >
                    <span style={{ width: "20px" }} className="shrink-0">
                      {idx + 1}.
                    </span>
                    <span>{line}</span>
                  </li>
                ))}
              </ol>
              <ol style={{ padding: "0 0 0 14px" }} className="m-0 list-none">
                {allKeluarga.slice(mid).map((line, idx) => (
                  <li
                    key={`${mid + idx}-${line}`}
                    style={{ gap: "6px", marginBottom: "2.5px" }}
                    className="flex"
                  >
                    <span style={{ width: "20px" }} className="shrink-0">
                      {mid + idx + 1}.
                    </span>
                    <span>{line}</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        ) : (
          <div
            style={{ marginTop: "24px", lineHeight: 1.6 }}
            className="ml-auto w-fit min-w-[46%] max-w-full font-bold"
          >
            <div>Ingkang nandang sungkowo :</div>
            <ol style={{ paddingLeft: "12px", marginTop: "6px" }} className="list-none">
              {allKeluarga.map((line, idx) => (
                <li
                  key={`${idx}-${line}`}
                  style={{ gap: "8px", marginBottom: "3px" }}
                  className="flex"
                >
                  <span style={{ width: "20px" }} className="shrink-0">
                    {idx + 1}.
                  </span>
                  <span>{line}</span>
                </li>
              ))}
            </ol>
          </div>
        )}
      </div>
    </div>
  )
}
