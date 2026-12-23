export type PeranBidangItem = {
  judul: string
  deskripsi: string
}

export type OrganisasiProfil = {
  id: number
  nama_organisasi: string
  sub_nama: string
  naungan: string
  fokus_kegiatan: string
  wilayah: string
  alamat_lengkap: string
  hero_judul: string
  hero_deskripsi: string
  tentang_judul: string
  tentang_deskripsi: string
  visi: string
  misi: string[]
  peran_bidang: PeranBidangItem[]
  whatsapp_number: string
  whatsapp_display: string
  instagram_handle: string
  instagram_url: string
  updated_at?: string
}

export type OrganisasiProfilFormValues = Omit<OrganisasiProfil, "id" | "updated_at">

export type Pengurus = {
  id: number
  nama: string
  jabatan: string
  divisi: string
  periode: string | null
  kontak: string | null
  sort_order: number
  is_active: boolean
  created_at?: string
  updated_at?: string
}

export type PengurusFormValues = {
  nama: string
  jabatan: string
  divisi: string
  periode: string
  kontak: string
  sort_order: number
  is_active: boolean
}

export const DEFAULT_ORGANISASI_PROFIL: OrganisasiProfil = {
  id: 1,
  nama_organisasi: "RISMA Kanggotan Lor",
  sub_nama: "Remaja Masjid At-Ta'awun",
  naungan: "Takmir Masjid At-Ta'awun",
  fokus_kegiatan: "Pembinaan ibadah, sosial & kepemudaan",
  wilayah: "Kanggotan Lor, Pleret, Bantul, DIY",
  alamat_lengkap: "Masjid At-Ta'awun, Kanggotan Lor, Pleret, Bantul, Yogyakarta",
  hero_judul: "Membangun generasi muda yang berakhlak & bermanfaat",
  hero_deskripsi:
    "Website resmi RISMA Kanggotan Lor. Wadah pembinaan keagamaan, penggerak kegiatan kemasjidan, dan kolaborasi sosial kepemudaan bersama warga Kanggotan Lor, Yogyakarta.",
  tentang_judul: "Mengabdi untuk masjid & masyarakat Kanggotan Lor",
  tentang_deskripsi:
    "Didirikan untuk menopang seluruh kegiatan keagamaan di lingkungan Kanggotan Lor, RISMA bergerak di bawah bimbingan Takmir Masjid At-Ta'awun dalam pembinaan ibadah, literasi keagamaan, dan kolaborasi sosial bersama warga.",
  visi: "Mewujudkan generasi muda yang beriman, berilmu, dan berdaya guna bagi masjid dan masyarakat sekitar.",
  misi: [
    "Pembinaan ibadah dan akhlak remaja masjid.",
    "Penguatan literasi keagamaan dan keterampilan sosial.",
    "Kolaborasi kegiatan sosial dengan warga Kanggotan Lor.",
  ],
  peran_bidang: [
    {
      judul: "Pendukung kegiatan masjid",
      deskripsi:
        "Mendukung pelaksanaan kegiatan masjid seperti persiapan dan pelayanan pengajian, pengaturan perlengkapan, dan koordinasi teknis bersama Takmir.",
    },
    {
      judul: "Sosial masyarakat & kepemudaan",
      deskripsi:
        "Bakti lingkungan, sinoman, turnamen olahraga warga, serta kolaborasi kepemudaan untuk memperkuat solidaritas masyarakat Kanggotan Lor.",
    },
  ],
  whatsapp_number: "6281247759998",
  whatsapp_display: "0812-4775-9998",
  instagram_handle: "@rismakanggotanlor",
  instagram_url: "https://instagram.com/rismakanggotanlor",
}

export const DEFAULT_PENGURUS: Pengurus[] = [
  { id: 1, nama: "Takmir Masjid At-Ta'awun", jabatan: "Pelindung", divisi: "Pengurus Inti", periode: "2025–2027", kontak: null, sort_order: 1, is_active: true },
  { id: 2, nama: "Andi Dwi", jabatan: "Ketua", divisi: "Pengurus Inti", periode: "2025–2027", kontak: null, sort_order: 2, is_active: true },
  { id: 3, nama: "Hera Aulia", jabatan: "Wakil Ketua", divisi: "Pengurus Inti", periode: "2025–2027", kontak: null, sort_order: 3, is_active: true },
  { id: 4, nama: "Annisa Eka", jabatan: "Sekretaris", divisi: "Pengurus Inti", periode: "2025–2027", kontak: null, sort_order: 4, is_active: true },
  { id: 5, nama: "Sifa Della", jabatan: "Bendahara", divisi: "Pengurus Inti", periode: "2025–2027", kontak: null, sort_order: 5, is_active: true },
]


export type Artikel = {
  id: number
  slug: string
  judul: string
  ringkasan: string | null
  konten: string
  cover_url: string | null
  penulis: string
  is_published: boolean
  published_at: string | null
  created_at?: string
  updated_at?: string
}

export type ArtikelFormValues = {
  slug: string
  judul: string
  ringkasan: string
  konten: string
  cover_url: string
  penulis: string
  is_published: boolean
}

export type GaleriItem = {
  id: number
  judul: string
  deskripsi: string | null
  image_url: string
  kategori: string | null
  tanggal: string | null
  is_published: boolean
  created_at?: string
  updated_at?: string
}

export type GaleriFormValues = {
  judul: string
  deskripsi: string
  image_url: string
  kategori: string
  tanggal: string
  is_published: boolean
}
