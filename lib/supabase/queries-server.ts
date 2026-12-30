import { cache } from 'react'
import { createClient, createPublicClient } from '@/lib/supabase/server'
import type { Kegiatan, KegiatanKategori, KegiatanWithKategori, Lomba, Pertandingan, Sponsor } from '@/types/kegiatan'
import type { KemerdekaanEdisi, KemerdekaanLomba, KemerdekaanPj } from '@/types/kemerdekaan'
import type { RamadhanEdisi, RamadhanPanitia, RamadhanPiket } from '@/types/ramadhan'
import {
  DEFAULT_ORGANISASI_PROFIL,
  DEFAULT_PENGURUS,
  type Artikel,
  type GaleriItem,
  type OrganisasiProfil,
  type Pengurus,
} from '@/types/organisasi'

export type SenderWithArwahs = {
  id: number
  sender: string
  address: string
  arwahs: Array<{
    id: number
    name: string
    address: string
  }>
}

export type PaginatedResponse = {
  data: SenderWithArwahs[]
  total: number
  page_size: number
  current_offset: number
}

// ── HAUL MASSAL PUBLIC QUERIES ──

export async function getSendersWithArwahs(
  YEAR: number,
  PAGE: number = 1,
  PAGESIZE: number = 10,
  SEARCH: string = ""
): Promise<PaginatedResponse> {
  const supabase = createPublicClient()
  const OFFSET = (PAGE - 1) * PAGESIZE

  const { data, error } = await supabase
    .rpc('get_senders_with_arwahs', {
      target_year: YEAR,
      page_limit: PAGESIZE,
      page_offset: OFFSET,
      search_term: SEARCH,
    })

  if (error) {
    console.error('Error fetching paginated senders:', error)
    return {
      data: [],
      total: 0,
      page_size: PAGESIZE,
      current_offset: OFFSET,
    }
  }

  return data
}

export const getHaulCountsServer = cache(
  async (hijriYear: number): Promise<{ sendersCount: number; arwahsCount: number }> => {
    const supabase = createPublicClient()
    const { data, error } = await supabase.rpc('get_haul_counts_by_hijri_year', {
      p_hijri_year: hijriYear,
    })

    if (error || !data) {
      console.error('Error counting haul data by hijri year:', error)
      return { sendersCount: 0, arwahsCount: 0 }
    }

    const parsed = data as { senders_count?: number; arwahs_count?: number }
    return {
      sendersCount: Number(parsed.senders_count ?? 0),
      arwahsCount: Number(parsed.arwahs_count ?? 0),
    }
  }
)

export const getSendersCountServer = cache(async (hijriYear: number): Promise<number> => {
  const { sendersCount } = await getHaulCountsServer(hijriYear)
  return sendersCount
})

export const getArwahsCountServer = cache(async (hijriYear: number): Promise<number> => {
  const { arwahsCount } = await getHaulCountsServer(hijriYear)
  return arwahsCount
})

// ── KEGIATAN PUBLIC QUERIES (CACHED PER REQUEST) ──

export const getKategoriAll = cache(async (): Promise<KegiatanKategori[]> => {
  const supabase = createPublicClient()

  const { data, error } = await supabase
    .schema('db_kanggotan2').from('kegiatan_kategori')
    .select('*')
    .eq('is_active', true)
    .order('sort_order', { ascending: true })

  if (error) {
    console.error('Error fetching kategori:', error)
    return []
  }

  return data || []
})

export type KegiatanPublishedIndexRow = {
  year: number
  kategori_id: number
  kategori_name: string
  kategori_sort_order: number
}

export const getKegiatanPublishedIndex = cache(
  async (): Promise<KegiatanPublishedIndexRow[]> => {
    const supabase = createPublicClient()

    const { data, error } = await supabase
      .schema('db_kanggotan2')
      .from('kegiatan')
      .select('year, kategori_id, kegiatan_kategori!inner(name, sort_order)')
      .eq('is_published', true)
      .order('year', { ascending: false })

    if (error) {
      console.error('Error fetching kegiatan published index:', error)
      return []
    }

    return (data || []).map((row) => {
      const r = row as unknown as {
        year: number
        kategori_id: number
        kegiatan_kategori: { name: string; sort_order: number }
      }
      return {
        year: r.year,
        kategori_id: r.kategori_id,
        kategori_name: r.kegiatan_kategori.name,
        kategori_sort_order: r.kegiatan_kategori.sort_order ?? 0,
      }
    })
  }
)

export async function getKegiatanByYear(
  year: number,
  kategoriId?: number
): Promise<KegiatanWithKategori[]> {
  const supabase = createPublicClient()

  let query = supabase
    .schema('db_kanggotan2').from('kegiatan')
    .select(`
      *,
      kegiatan_kategori!inner(name, icon)
    `)
    .eq('year', year)
    .eq('is_published', true)
    .order('date', { ascending: true })

  if (kategoriId) {
    query = query.eq('kategori_id', kategoriId)
  }

  const { data, error } = await query

  if (error) {
    console.error('Error fetching kegiatan:', error)
    return []
  }

  return (data || []).map((item) => ({
    ...item,
    kategori_name: (item as unknown as { kegiatan_kategori: { name: string; icon: string } }).kegiatan_kategori.name,
    kategori_icon: (item as unknown as { kegiatan_kategori: { name: string; icon: string } }).kegiatan_kategori.icon,
  }))
}

export const getKegiatanTerbaru = cache(async (limit: number = 3): Promise<KegiatanWithKategori[]> => {
  const supabase = createPublicClient()

  const { data, error } = await supabase
    .schema('db_kanggotan2').from('kegiatan')
    .select(`
      *,
      kegiatan_kategori!inner(name, icon)
    `)
    .eq('is_published', true)
    .order('date', { ascending: false })
    .limit(limit)

  if (error) {
    console.error('Error fetching kegiatan terbaru:', error)
    return []
  }

  return (data || []).map((item) => ({
    ...item,
    kategori_name: (item as unknown as { kegiatan_kategori: { name: string; icon: string } }).kegiatan_kategori.name,
    kategori_icon: (item as unknown as { kegiatan_kategori: { name: string; icon: string } }).kegiatan_kategori.icon,
  }))
})

export async function getLombaByKegiatanId(kegiatanId: number): Promise<Lomba[]> {
  const supabase = createPublicClient()

  const { data, error } = await supabase
    .schema('db_kanggotan2').from('lomba')
    .select('*')
    .eq('kegiatan_id', kegiatanId)
    .order('sort_order', { ascending: true })

  if (error) {
    console.error('Error fetching lomba:', error)
    return []
  }

  return data || []
}

export const getLombaById = cache(async (lombaId: number) => {
  const supabase = createPublicClient()

  const { data, error } = await supabase
    .schema('db_kanggotan2')
    .from('lomba')
    .select('*, kegiatan(title, year, kategori_id)')
    .eq('id', lombaId)
    .maybeSingle()

  if (error) {
    console.error('Error fetching lomba by id:', error)
    return null
  }

  return data as (Lomba & {
    kegiatan: { title: string; year: number; kategori_id: number } | null
  }) | null
})

export const getPertandinganByLombaId = cache(async (lombaId: number): Promise<Pertandingan[]> => {
  const supabase = createPublicClient()

  const { data, error } = await supabase
    .schema('db_kanggotan2').from('pertandingan')
    .select('*')
    .eq('lomba_id', lombaId)
    .order('sort_order', { ascending: true })

  if (error) {
    console.error('Error fetching pertandingan:', error)
    return []
  }

  return data || []
})

export const getKegiatanWithLombaByYear = cache(async (year: number) => {
  const supabase = createPublicClient()
  const { data, error } = await supabase
    .schema('db_kanggotan2')
    .from('kegiatan')
    .select(`
      *,
      kegiatan_kategori!inner(name, icon),
      lomba(*, pertandingan(*))
    `)
    .eq('year', year)
    .eq('is_published', true)
    .order('date', { ascending: true })
    .order('sort_order', { ascending: true, referencedTable: 'lomba' })

  if (error) {
    console.error('Error fetching kegiatan with lomba:', error)
    return []
  }

  return (data || []).map((raw) => {
    const item = raw as unknown as Kegiatan & {
      kegiatan_kategori: { name: string; icon: string }
      lomba: Array<Lomba & { pertandingan: Pertandingan[] | null }>
    }
    const { kegiatan_kategori, lomba, ...kegiatan } = item
    return {
      ...kegiatan,
      kategori_name: kegiatan_kategori.name,
      kategori_icon: kegiatan_kategori.icon,
      lomba: lomba.map((l) => ({
        ...l,
        pertandingan: (l.has_pertandingan ? (l.pertandingan || []) : [])
          .sort((a, b) => a.sort_order - b.sort_order),
      })),
    }
  })
})

// ── SPONSOR PUBLIC QUERIES ──

export const getSponsorsByYearKategori = cache(async (year: number, kategoriId: number): Promise<Sponsor[]> => {
  const supabase = createPublicClient()
  const { data, error } = await supabase
    .schema('db_kanggotan2')
    .from('sponsor')
    .select('*')
    .eq('year', year)
    .eq('kategori_id', kategoriId)
    .order('id', { ascending: true })

  if (error) {
    console.error('Error fetching sponsors:', error)
    return []
  }
  return data || []
})

export const getSponsorById = cache(async (id: number): Promise<Sponsor | null> => {
  const supabase = createPublicClient()
  const { data, error } = await supabase
    .schema('db_kanggotan2')
    .from('sponsor')
    .select('*')
    .eq('id', id)
    .maybeSingle()

  if (error) {
    console.error('Error fetching sponsor by id:', error)
    return null
  }
  return data
})

// ── SITEMAP HELPERS (NO N+1) ──

export async function getAllSponsorsForSitemap(): Promise<Array<{ id: number; year: number; kategori_id: number }>> {
  const supabase = createPublicClient()
  const { data, error } = await supabase
    .schema('db_kanggotan2')
    .from('sponsor')
    .select('id, year, kategori_id')
    .order('id', { ascending: true })

  if (error) {
    console.error('Error fetching sponsors for sitemap:', error)
    return []
  }
  return (data || []) as Array<{ id: number; year: number; kategori_id: number }>
}

export async function getAllLombaIdsForSitemap(): Promise<number[]> {
  const supabase = createPublicClient()
  const { data, error } = await supabase
    .schema('db_kanggotan2')
    .from('lomba')
    .select('id, kegiatan!inner(is_published)')
    .eq('kegiatan.is_published', true)

  if (error) {
    console.error('Error fetching lomba ids for sitemap:', error)
    return []
  }
  return (data || []).map((row) => Number((row as { id: number }).id)).filter(Number.isFinite)
}

// ── DASHBOARD AUTHENTICATED QUERIES ──

export async function getAllKegiatanPaginated(
  page: number = 1,
  pageSize: number = 20,
  year?: number,
  kategoriId?: number
) {
  const supabase = await createClient()
  const offset = (page - 1) * pageSize

  let query = supabase
    .schema('db_kanggotan2').from('kegiatan')
    .select(`
      *,
      kegiatan_kategori(name, icon)
    `, { count: 'exact' })
    .order('date', { ascending: false })

  if (year) query = query.eq('year', year)
  if (kategoriId) query = query.eq('kategori_id', kategoriId)

  const { data, error, count } = await query.range(offset, offset + pageSize - 1)

  if (error) {
    console.error('Error fetching all kegiatan:', error)
    return { data: [], total: 0 }
  }

  return {
    data: (data || []).map((item) => ({
      ...item,
      kategori_name: (item as unknown as { kegiatan_kategori: { name: string } }).kegiatan_kategori.name,
    })),
    total: count || 0,
  }
}

export async function getAllLombaPaginated(
  page: number = 1,
  pageSize: number = 20,
  kegiatanId?: number
) {
  const supabase = await createClient()
  const offset = (page - 1) * pageSize

  let query = supabase
    .schema('db_kanggotan2').from('lomba')
    .select('*, kegiatan(title)', { count: 'exact' })
    .order('sort_order', { ascending: true })

  if (kegiatanId) query = query.eq('kegiatan_id', kegiatanId)

  const { data, error, count } = await query.range(offset, offset + pageSize - 1)

  if (error) {
    console.error('Error fetching all lomba:', error)
    return { data: [], total: 0 }
  }

  return { data: data || [], total: count || 0 }
}

export async function getAllPertandinganPaginated(
  page: number = 1,
  pageSize: number = 20,
  lombaId?: number
) {
  const supabase = await createClient()
  const offset = (page - 1) * pageSize

  let query = supabase
    .schema('db_kanggotan2').from('pertandingan')
    .select('*, lomba(nama)', { count: 'exact' })
    .order('sort_order', { ascending: true })

  if (lombaId) query = query.eq('lomba_id', lombaId)

  const { data, error, count } = await query.range(offset, offset + pageSize - 1)

  if (error) {
    console.error('Error fetching all pertandingan:', error)
    return { data: [], total: 0 }
  }

  return { data: data || [], total: count || 0 }
}

// ── ORGANISASI & PENGURUS PUBLIC QUERIES (GRACEFUL FALLBACK) ──

export const getOrganisasiProfil = cache(async (): Promise<OrganisasiProfil> => {
  const supabase = createPublicClient()
  const { data, error } = await supabase
    .schema('db_kanggotan2')
    .from('organisasi_profil')
    .select('*')
    .eq('id', 1)
    .maybeSingle()

  if (error || !data) {
    return DEFAULT_ORGANISASI_PROFIL
  }

  return {
    ...DEFAULT_ORGANISASI_PROFIL,
    ...data,
    misi: Array.isArray(data.misi) && data.misi.length > 0 ? data.misi : DEFAULT_ORGANISASI_PROFIL.misi,
    peran_bidang:
      Array.isArray(data.peran_bidang) && data.peran_bidang.length > 0
        ? data.peran_bidang
        : DEFAULT_ORGANISASI_PROFIL.peran_bidang,
  }
})

export const getPengurusActive = cache(async (): Promise<Pengurus[]> => {
  const supabase = createPublicClient()
  const { data, error } = await supabase
    .schema('db_kanggotan2')
    .from('pengurus')
    .select('*')
    .eq('is_active', true)
    .order('sort_order', { ascending: true })
    .order('id', { ascending: true })

  if (error || !data || data.length === 0) {
    return DEFAULT_PENGURUS
  }

  return data as Pengurus[]
})

// ── ARTIKEL & GALERI PUBLIC QUERIES (NO DUMMY DATA) ──

export const getArtikelPublished = cache(async (): Promise<Artikel[]> => {
  const supabase = createPublicClient()
  const { data, error } = await supabase
    .schema('db_kanggotan2')
    .from('artikel')
    .select('*')
    .eq('is_published', true)
    .order('published_at', { ascending: false, nullsFirst: false })
    .order('created_at', { ascending: false })

  if (error || !data) return []
  return data as Artikel[]
})

export const getArtikelBySlug = cache(async (slug: string): Promise<Artikel | null> => {
  const supabase = createPublicClient()
  const { data, error } = await supabase
    .schema('db_kanggotan2')
    .from('artikel')
    .select('*')
    .eq('slug', slug)
    .eq('is_published', true)
    .maybeSingle()

  if (error || !data) return null
  return data as Artikel
})

export const getGaleriPublished = cache(async (): Promise<GaleriItem[]> => {
  const supabase = createPublicClient()
  const { data, error } = await supabase
    .schema('db_kanggotan2')
    .from('galeri')
    .select('*')
    .eq('is_published', true)
    .order('tanggal', { ascending: false, nullsFirst: false })
    .order('id', { ascending: false })

  if (error || !data) return []
  return data as GaleriItem[]
})

// ── SEMARAK KEMERDEKAAN PUBLIC QUERIES ──

export const getKemerdekaanEdisiPublished = cache(async (): Promise<KemerdekaanEdisi[]> => {
  const supabase = createPublicClient()
  const { data, error } = await supabase
    .schema('db_kanggotan2')
    .from('kemerdekaan_edisi')
    .select('*')
    .eq('is_published', true)
    .order('year', { ascending: false })

  if (error || !data) return []
  return data as KemerdekaanEdisi[]
})

export const getKemerdekaanByYear = cache(async (year: number): Promise<{
  edisi: KemerdekaanEdisi | null
  pjList: KemerdekaanPj[]
  lombaList: KemerdekaanLomba[]
  sponsors: Sponsor[]
}> => {
  const supabase = createPublicClient()

  const [edisiRes, pjRes, lombaRes, sponsorRes] = await Promise.all([
    supabase
      .schema('db_kanggotan2')
      .from('kemerdekaan_edisi')
      .select('*')
      .eq('year', year)
      .eq('is_published', true)
      .maybeSingle(),
    supabase
      .schema('db_kanggotan2')
      .from('kemerdekaan_pj')
      .select('*')
      .eq('year', year)
      .order('sort_order', { ascending: true })
      .order('id', { ascending: true }),
    supabase
      .schema('db_kanggotan2')
      .from('lomba')
      .select('*')
      .eq('year', year)
      .order('sort_order', { ascending: true })
      .order('id', { ascending: true }),
    supabase
      .schema('db_kanggotan2')
      .from('sponsor')
      .select('*')
      .eq('year', year)
      .eq('program', 'kemerdekaan')
      .order('id', { ascending: true }),
  ])

  return {
    edisi: (edisiRes.data as KemerdekaanEdisi | null) ?? null,
    pjList: (pjRes.data as KemerdekaanPj[] | null) ?? [],
    lombaList: (lombaRes.data as KemerdekaanLomba[] | null) ?? [],
    sponsors: (sponsorRes.data as Sponsor[] | null) ?? [],
  }
})

export const getSponsorsByProgramYear = cache(
  async (program: string, year: number): Promise<Sponsor[]> => {
    const supabase = createPublicClient()
    const { data, error } = await supabase
      .schema('db_kanggotan2')
      .from('sponsor')
      .select('*')
      .eq('program', program)
      .eq('year', year)
      .order('id', { ascending: true })

    if (error || !data) return []
    return data as Sponsor[]
  }
)

// ── RAMADHAN PUBLIC QUERIES ──

export const getRamadhanEdisiPublished = cache(async (): Promise<RamadhanEdisi[]> => {
  const supabase = createPublicClient()
  const { data, error } = await supabase
    .schema('db_kanggotan2')
    .from('ramadhan_edisi')
    .select('*')
    .eq('is_published', true)
    .order('hijri_year', { ascending: false })

  if (error || !data) return []
  return data as RamadhanEdisi[]
})

export const getRamadhanByHijriYear = cache(async (hijriYear: number): Promise<{
  edisi: RamadhanEdisi | null
  panitiaList: RamadhanPanitia[]
  piketList: RamadhanPiket[]
}> => {
  const supabase = createPublicClient()

  const [edisiRes, panitiaRes, piketRes] = await Promise.all([
    supabase
      .schema('db_kanggotan2')
      .from('ramadhan_edisi')
      .select('*')
      .eq('hijri_year', hijriYear)
      .eq('is_published', true)
      .maybeSingle(),
    supabase
      .schema('db_kanggotan2')
      .from('ramadhan_panitia')
      .select('*')
      .eq('hijri_year', hijriYear)
      .order('sort_order', { ascending: true })
      .order('id', { ascending: true }),
    supabase
      .schema('db_kanggotan2')
      .from('ramadhan_piket')
      .select('*')
      .eq('hijri_year', hijriYear)
      .order('hari_ke', { ascending: true, nullsFirst: false })
      .order('tanggal', { ascending: true, nullsFirst: false })
      .order('sort_order', { ascending: true })
      .order('id', { ascending: true }),
  ])

  return {
    edisi: (edisiRes.data as RamadhanEdisi | null) ?? null,
    panitiaList: (panitiaRes.data as RamadhanPanitia[] | null) ?? [],
    piketList: (piketRes.data as RamadhanPiket[] | null) ?? [],
  }
})
