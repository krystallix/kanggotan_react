"use client"

import { useEffect, useState } from "react"
import DashLayout from "@/components/layout/dash-layout"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import {
  getOrganisasiProfilClient,
  upsertOrganisasiProfil,
} from "@/lib/supabase/queries-client"
import {
  DEFAULT_ORGANISASI_PROFIL,
  type OrganisasiProfilFormValues,
} from "@/types/organisasi"
import { toast } from "sonner"
import { AlertCircle, Loader2, Plus, Save, Trash2 } from "lucide-react"

export default function OrganisasiProfilDashboardPage() {
  const [form, setForm] = useState<OrganisasiProfilFormValues>(() => {
    const { id: _id, updated_at: _u, ...rest } = DEFAULT_ORGANISASI_PROFIL
    void _id
    void _u
    return rest
  })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [isFallback, setIsFallback] = useState(false)

  useEffect(() => {
    let active = true
    getOrganisasiProfilClient()
      .then(({ data, isFallback: fallback }) => {
        if (!active) return
        const { id: _id, updated_at: _u, ...rest } = data
        void _id
        void _u
        setForm(rest)
        setIsFallback(fallback)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const updateField = <K extends keyof OrganisasiProfilFormValues>(
    key: K,
    value: OrganisasiProfilFormValues[K]
  ) => {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  const updateMisi = (index: number, value: string) => {
    setForm((prev) => ({
      ...prev,
      misi: prev.misi.map((item, i) => (i === index ? value : item)),
    }))
  }

  const addMisi = () => {
    setForm((prev) => ({ ...prev, misi: [...prev.misi, ""] }))
  }

  const removeMisi = (index: number) => {
    setForm((prev) => ({
      ...prev,
      misi: prev.misi.filter((_, i) => i !== index),
    }))
  }

  const updateBidang = (index: number, field: "judul" | "deskripsi", value: string) => {
    setForm((prev) => ({
      ...prev,
      peran_bidang: prev.peran_bidang.map((item, i) =>
        i === index ? { ...item, [field]: value } : item
      ),
    }))
  }

  const addBidang = () => {
    setForm((prev) => ({
      ...prev,
      peran_bidang: [...prev.peran_bidang, { judul: "", deskripsi: "" }],
    }))
  }

  const removeBidang = (index: number) => {
    setForm((prev) => ({
      ...prev,
      peran_bidang: prev.peran_bidang.filter((_, i) => i !== index),
    }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      const cleaned: OrganisasiProfilFormValues = {
        ...form,
        misi: form.misi.map((m) => m.trim()).filter(Boolean),
        peran_bidang: form.peran_bidang
          .map((b) => ({ judul: b.judul.trim(), deskripsi: b.deskripsi.trim() }))
          .filter((b) => b.judul),
      }
      await upsertOrganisasiProfil(cleaned)
      setIsFallback(false)
      toast.success("Profil organisasi berhasil disimpan")
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Gagal menyimpan. Pastikan tabel sql-organisasi.md sudah dijalankan di Supabase."
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <DashLayout>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              Profil organisasi
            </h1>
            <p className="mt-0.5 text-sm text-muted-foreground">
              Atur identitas, visi misi, peran bidang, dan kontak resmi situs.
            </p>
          </div>
          <Button
            type="submit"
            size="sm"
            form="profil-organisasi-form"
            disabled={saving || loading}
            className="shrink-0"
          >
            {saving ? (
              <Loader2 className="mr-1.5 size-3.5 animate-spin" />
            ) : (
              <Save className="mr-1.5 size-3.5" />
            )}
            {saving ? "Menyimpan..." : "Simpan"}
          </Button>
        </div>

        {isFallback && !loading && (
          <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-sm text-amber-900">
            <AlertCircle className="mt-0.5 size-4 shrink-0 text-amber-700" />
            <div>
              <p className="font-semibold">Data belum tersimpan di database</p>
              <p className="mt-0.5 text-xs text-amber-800">
                Pastikan skrip SQL di <code className="font-mono">sql-organisasi.md</code> sudah dijalankan di Supabase SQL Editor agar perubahan dapat disimpan.
              </p>
            </div>
          </div>
        )}

        {loading ? (
          <div className="grid gap-6">
            <div className="h-56 rounded-xl border border-border bg-card animate-pulse" />
            <div className="h-56 rounded-xl border border-border bg-card animate-pulse" />
          </div>
        ) : (
          <form
            id="profil-organisasi-form"
            onSubmit={handleSubmit}
            className="space-y-4"
          >
            {/* Identitas Umum */}
            <section className="rounded-lg border border-border bg-card p-4 sm:p-5">
              <h2 className="text-sm font-bold tracking-tight text-foreground">
                Identitas &amp; wilayah
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Ditampilkan pada kartu profil di beranda dan halaman tentang kami.
              </p>
              <FieldGroup className="mt-4 grid gap-3 sm:grid-cols-2">
                <Field>
                  <FieldLabel>Nama organisasi</FieldLabel>
                  <Input
                    value={form.nama_organisasi}
                    onChange={(e) => updateField("nama_organisasi", e.target.value)}
                    required
                  />
                </Field>
                <Field>
                  <FieldLabel>Sub nama / nama masjid</FieldLabel>
                  <Input
                    value={form.sub_nama}
                    onChange={(e) => updateField("sub_nama", e.target.value)}
                    required
                  />
                </Field>
                <Field>
                  <FieldLabel>Naungan</FieldLabel>
                  <Input
                    value={form.naungan}
                    onChange={(e) => updateField("naungan", e.target.value)}
                  />
                </Field>
                <Field>
                  <FieldLabel>Fokus kegiatan</FieldLabel>
                  <Input
                    value={form.fokus_kegiatan}
                    onChange={(e) => updateField("fokus_kegiatan", e.target.value)}
                  />
                </Field>
                <Field>
                  <FieldLabel>Wilayah singkat</FieldLabel>
                  <Input
                    value={form.wilayah}
                    onChange={(e) => updateField("wilayah", e.target.value)}
                  />
                </Field>
                <Field>
                  <FieldLabel>Alamat lengkap sekretariat</FieldLabel>
                  <Input
                    value={form.alamat_lengkap}
                    onChange={(e) => updateField("alamat_lengkap", e.target.value)}
                  />
                </Field>
              </FieldGroup>
            </section>

            {/* Teks Beranda & Tentang */}
            <section className="rounded-lg border border-border bg-card p-4 sm:p-5">
              <h2 className="text-sm font-bold tracking-tight text-foreground">
                Narasi beranda &amp; profil
              </h2>
              <FieldGroup className="mt-4 grid gap-3">
                <Field>
                  <FieldLabel>Judul hero beranda</FieldLabel>
                  <Input
                    value={form.hero_judul}
                    onChange={(e) => updateField("hero_judul", e.target.value)}
                  />
                </Field>
                <Field>
                  <FieldLabel>Deskripsi hero beranda</FieldLabel>
                  <Textarea
                    rows={3}
                    value={form.hero_deskripsi}
                    onChange={(e) => updateField("hero_deskripsi", e.target.value)}
                  />
                </Field>
                <Field>
                  <FieldLabel>Judul bagian tentang kami</FieldLabel>
                  <Input
                    value={form.tentang_judul}
                    onChange={(e) => updateField("tentang_judul", e.target.value)}
                  />
                </Field>
                <Field>
                  <FieldLabel>Deskripsi tentang kami</FieldLabel>
                  <Textarea
                    rows={3}
                    value={form.tentang_deskripsi}
                    onChange={(e) => updateField("tentang_deskripsi", e.target.value)}
                  />
                </Field>
              </FieldGroup>
            </section>

            {/* Visi & Misi */}
            <section className="rounded-lg border border-border bg-card p-4 sm:p-5">
              <h2 className="text-sm font-bold tracking-tight text-foreground">
                Visi &amp; misi
              </h2>
              <FieldGroup className="mt-4 space-y-4">
                <Field>
                  <FieldLabel>Visi</FieldLabel>
                  <Textarea
                    rows={2}
                    value={form.visi}
                    onChange={(e) => updateField("visi", e.target.value)}
                  />
                </Field>

                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <FieldLabel>Daftar misi</FieldLabel>
                    <Button type="button" variant="outline" size="sm" onClick={addMisi}>
                      <Plus className="mr-1.5 size-3.5" />
                      Tambah poin
                    </Button>
                  </div>
                  {form.misi.map((item, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <Input
                        value={item}
                        onChange={(e) => updateMisi(idx, e.target.value)}
                        placeholder={`Poin misi ${idx + 1}`}
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => removeMisi(idx)}
                        aria-label="Hapus misi"
                        className="shrink-0 text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              </FieldGroup>
            </section>

            {/* Peran & Bidang */}
            <section className="rounded-lg border border-border bg-card p-4 sm:p-5">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h2 className="text-sm font-bold tracking-tight text-foreground">
                    Peran &amp; bidang gerak
                  </h2>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Tampil pada tab Peran &amp; bidang di halaman Profil.
                  </p>
                </div>
                <Button type="button" variant="outline" size="sm" onClick={addBidang}>
                  <Plus className="mr-1.5 size-3.5" />
                  Tambah bidang
                </Button>
              </div>
              <div className="mt-5 space-y-4">
                {form.peran_bidang.map((bidang, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg border border-border bg-secondary/35 p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Input
                        value={bidang.judul}
                        onChange={(e) => updateBidang(idx, "judul", e.target.value)}
                        placeholder="Nama bidang / peran"
                        className="bg-card font-semibold"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => removeBidang(idx)}
                        aria-label="Hapus bidang"
                        className="shrink-0 text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                    <Textarea
                      rows={2}
                      value={bidang.deskripsi}
                      onChange={(e) => updateBidang(idx, "deskripsi", e.target.value)}
                      placeholder="Deskripsi singkat peran bidang"
                      className="bg-card"
                    />
                  </div>
                ))}
              </div>
            </section>

            {/* Kontak Resmi */}
            <section className="rounded-lg border border-border bg-card p-4 sm:p-5">
              <h2 className="text-sm font-bold tracking-tight text-foreground">
                Kontak &amp; media sosial
              </h2>
              <FieldGroup className="mt-4 grid gap-3 sm:grid-cols-2">
                <Field>
                  <FieldLabel>Nomor WhatsApp (format 62...)</FieldLabel>
                  <Input
                    value={form.whatsapp_number}
                    onChange={(e) => updateField("whatsapp_number", e.target.value)}
                    placeholder="6281247759998"
                  />
                </Field>
                <Field>
                  <FieldLabel>Tampilan nomor WhatsApp</FieldLabel>
                  <Input
                    value={form.whatsapp_display}
                    onChange={(e) => updateField("whatsapp_display", e.target.value)}
                    placeholder="0812-4775-9998"
                  />
                </Field>
                <Field>
                  <FieldLabel>Handle Instagram</FieldLabel>
                  <Input
                    value={form.instagram_handle}
                    onChange={(e) => updateField("instagram_handle", e.target.value)}
                    placeholder="@rismakanggotanlor"
                  />
                </Field>
                <Field>
                  <FieldLabel>URL Instagram</FieldLabel>
                  <Input
                    type="url"
                    value={form.instagram_url}
                    onChange={(e) => updateField("instagram_url", e.target.value)}
                    placeholder="https://instagram.com/rismakanggotanlor"
                  />
                </Field>
              </FieldGroup>
            </section>
          </form>
        )}
      </div>
    </DashLayout>
  )
}
