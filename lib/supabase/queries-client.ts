// lib/supabase/queries-client.ts
import { createClient } from '@/lib/supabase/client'
import { logActivityClient } from '@/lib/activity-log'
import { DeleteArwahResult, DeleteSenderResult } from '@/types/haul'
import type {
  KategoriFormValues, KegiatanFormValues, LombaFormValues, PertandinganFormValues, KegiatanWithKategori, Sponsor, SponsorFormValues
} from '@/types/kegiatan'
import {
  normalizeDataRismaRoles,
  type DataRisma,
  type DataRismaFormValues,
} from '@/types/data-risma'
import type {
  DokumenRisma,
  DokumenRismaFormValues,
  DokumenRismaJenis,
  DokumenTtd,
} from '@/types/dokumen-risma'
import type {
  KemerdekaanEdisi,
  KemerdekaanLomba,
  KemerdekaanPj,
} from '@/types/kemerdekaan'
import type {
  RamadhanEdisi,
  RamadhanPanitia,
  RamadhanPiket,
} from '@/types/ramadhan'
import {
  DEFAULT_ORGANISASI_PROFIL,
  type Artikel,
  type ArtikelFormValues,
  type GaleriFormValues,
  type GaleriItem,
  type OrganisasiProfil,
  type OrganisasiProfilFormValues,
  type Pengurus,
  type PengurusFormValues,
} from '@/types/organisasi'

export async function getSendersNameDistinct() {
  const supabase = createClient()

  const { data, error } = await supabase
    .rpc('get_senders_name_distinct', {
      result_limit: 3000  // unlimited
    })

  if (error) {
    console.error('Error fetching senders:', error)
    return []
  }

  return (data || []).map((item: { name: string }) => item.name)
}

export async function getArwahsNameDistinct() {
  const supabase = createClient()

  const { data, error } = await supabase
    .rpc('get_arwahs_name_distinct', {
      result_limit: 10000  // unlimited
    })

  if (error) {
    console.error('Error fetching arwahs:', error)
    return []
  }

  return (data || []).map((item: { name: string }) => item.name)
}

export async function getAddressDistinct() {
  const supabase = createClient()

  const { data, error } = await supabase
    .rpc('get_address_distinct', {
      result_limit: 10000  // unlimited
    })

  if (error) {
    console.error('Error fetching arwahs:', error)
    return []
  }

  return (data || []).map((item: { name: string }) => item.name)
}


export async function insertDataHaul(data: {
  name: string;
  address: string;
  arwahs: Array<{
    arwah_name: string;
    arwah_address: string;
  }>;
}) {
  const supabase = createClient();

  const { data: result, error } = await supabase
    .rpc('insert_sender_with_arwahs', {
      p_name: data.name,
      p_address: data.address,
      p_arwahs: data.arwahs
    });

  if (error) {
    console.error('Error inserting data:', error);
    throw error;
  }

  logActivityClient({
    module: 'haul',
    action: 'create',
    targetLabel: `${data.name} (${data.arwahs.length} arwah)`,
    changes: { arwah_count: data.arwahs.length, address: data.address },
  })

  return result;
}

export async function insertArwahs(data: Array<{
  sender_id: number;
  arwah_name: string;
  arwah_address: string;
}>) {
  const supabase = createClient();

  const { data: insertedData, error } = await supabase
    .schema('db_kanggotan2')
    .from('arwahs')
    .insert(data.map(item => ({
      sender_id: item.sender_id,
      arwah_name: item.arwah_name,
      arwah_address: item.arwah_address,
      created_at: new Date(),
      updated_at: new Date(),
    })))
    .select('id, arwah_name')

  if (error) {
    console.error('Error inserting arwahs:', error);
    throw error;
  }

  return {
    success: true,
    data: insertedData
  };
}

export async function updateSender(data: {
  id: number;
  name: string;
  address: string;
}) {
  const supabase = createClient();

  const { error } = await supabase
    .schema('db_kanggotan2')
    .from('senders')
    .update({
      name: data.name,
      address: data.address
    })
    .eq('id', data.id)

  if (error) {
    console.error('Error updating data:', error);
    throw error;
  }

  return { success: true }
}

export async function updateArwah(data: {
  id: number;
  name: string;
  address: string;
}) {
  const supabase = createClient();

  const { error } = await supabase
    .schema('db_kanggotan2')
    .from('arwahs')
    .update({
      arwah_name: data.name,
      arwah_address: data.address
    })
    .eq('id', data.id)

  if (error) {
    console.error('Error updating data:', error);
    throw error;
  }

  return { success: true }
}

export async function deleteSender(id: number): Promise<DeleteSenderResult> {
  const supabase = createClient();

  const { error } = await supabase
    .schema('db_kanggotan2')
    .from('senders')
    .delete()
    .eq('id', id)

  if (error) {
    console.error('Error deleting sender:', error);
    throw error;
  }

  return { success: true }
}

export async function deleteArwah(arwahId: number, senderId: number): Promise<DeleteArwahResult> {
  const supabase = createClient();

  const { data: arwahs, error: countError } = await supabase
    .schema('db_kanggotan2')
    .from('arwahs')
    .select('id', { count: 'exact' })
    .eq('sender_id', senderId);

  if (countError) {
    console.error('Error counting arwahs:', countError);
    throw countError;
  }

  if (arwahs && arwahs.length <= 1) {
    throw new Error('Tidak dapat menghapus arwah terakhir. Setiap pengirim harus memiliki minimal 1 arwah.');
  }

  const { error: deleteError } = await supabase
    .schema('db_kanggotan2')
    .from('arwahs')
    .delete()
    .eq('id', arwahId);

  if (deleteError) {
    console.error('Error deleting arwah:', deleteError);
    throw deleteError;
  }

  const { data: remainingArwahs, error: fetchError } = await supabase
    .schema('db_kanggotan2')
    .from('arwahs')
    .select('id, arwah_name')
    .eq('sender_id', senderId)
    .order('created_at', { ascending: false })
    .limit(1);

  if (fetchError) {
    console.error('Error fetching remaining arwahs:', fetchError);
    throw fetchError;
  }

  return {
    success: true,
    nextArwah: remainingArwahs && remainingArwahs.length > 0 ? remainingArwahs[0] : null
  };
}

export async function signOut() {
  const supabase = createClient()

  const { error } = await supabase.auth.signOut()

  if (error) {
    console.error('Error signing out:', error)
    throw error
  }

  return { success: true }
}
export async function getSendersCount(year: number) {
  const supabase = createClient()

  const { count, error } = await supabase
    .schema('db_kanggotan2')
    .from('senders')
    .select('*', { count: 'exact', head: true })
    .gte('created_at', `${year}-01-01`)
    .lt('created_at', `${year + 1}-01-01`)

  if (error) {
    console.error('Error counting senders:', error)
    throw error
  }

  return count
}

// ── KEGIATAN KATEGORI CRUD ──

export async function insertKategori(data: KategoriFormValues) {
  const supabase = createClient()
  const { error } = await supabase
    .schema('db_kanggotan2')
    .from('kegiatan_kategori')
    .insert({
      name: data.name,
      description: data.description || null,
      icon: data.icon || 'CalendarDays',
      sort_order: data.sort_order,
      is_active: data.is_active,
    })
  if (error) { console.error('Error insert kategori:', error); throw error }
  return { success: true }
}

export async function findOrCreateKategoriByName(rawName: string): Promise<{
  id: number
  name: string
}> {
  const name = rawName.trim().replace(/\s+/g, ' ')
  if (!name) throw new Error('Nama kategori wajib diisi')

  const supabase = createClient()
  const { data: existing } = await supabase
    .schema('db_kanggotan2')
    .from('kegiatan_kategori')
    .select('id, name')
    .ilike('name', name)
    .limit(1)
    .maybeSingle()

  if (existing) {
    return existing as { id: number; name: string }
  }

  const { data: inserted, error } = await supabase
    .schema('db_kanggotan2')
    .from('kegiatan_kategori')
    .insert({
      name,
      description: null,
      icon: 'CalendarDays',
      sort_order: 10,
      is_active: true,
    })
    .select('id, name')
    .single()

  if (error || !inserted) {
    console.error('Error creating kategori:', error)
    throw error || new Error('Gagal membuat kategori baru')
  }

  return inserted as { id: number; name: string }
}

export async function updateKategori(id: number, data: KategoriFormValues) {
  const supabase = createClient()
  const { error } = await supabase
    .schema('db_kanggotan2')
    .from('kegiatan_kategori')
    .update({
      name: data.name,
      description: data.description || null,
      icon: data.icon || 'CalendarDays',
      sort_order: data.sort_order,
      is_active: data.is_active,
    })
    .eq('id', id)
  if (error) { console.error('Error update kategori:', error); throw error }
  return { success: true }
}

export async function deleteKategori(id: number) {
  const supabase = createClient()
  const { error } = await supabase
    .schema('db_kanggotan2')
    .from('kegiatan_kategori')
    .delete()
    .eq('id', id)
  if (error) { console.error('Error delete kategori:', error); throw error }
  return { success: true }
}

// ── KEGIATAN CRUD ──

export async function insertKegiatan(data: KegiatanFormValues) {
  const supabase = createClient()
  const { error } = await supabase
    .schema('db_kanggotan2')
    .from('kegiatan')
    .insert({
      kategori_id: data.kategori_id,
      title: data.title,
      description: data.description || null,
      date: data.date,
      year: data.year,
      is_published: data.is_published,
    })
  if (error) { console.error('Error insert kegiatan:', error); throw error }
  return { success: true }
}

export async function updateKegiatan(id: number, data: KegiatanFormValues) {
  const supabase = createClient()
  const { error } = await supabase
    .schema('db_kanggotan2')
    .from('kegiatan')
    .update({
      kategori_id: data.kategori_id,
      title: data.title,
      description: data.description || null,
      date: data.date,
      year: data.year,
      is_published: data.is_published,
    })
    .eq('id', id)
  if (error) { console.error('Error update kegiatan:', error); throw error }
  return { success: true }
}

export async function deleteKegiatan(id: number) {
  const supabase = createClient()
  const { error } = await supabase
    .schema('db_kanggotan2')
    .from('kegiatan')
    .delete()
    .eq('id', id)
  if (error) { console.error('Error delete kegiatan:', error); throw error }
  return { success: true }
}

// ── LOMBA CRUD ──

export async function insertLomba(data: LombaFormValues) {
  const supabase = createClient()
  const { error } = await supabase
    .schema('db_kanggotan2')
    .from('lomba')
    .insert({
      kegiatan_id: data.kegiatan_id,
      nama: data.nama,
      deskripsi: data.deskripsi || null,
      tanggal: data.tanggal || null,
      jam: data.jam || null,
      pic_nama: data.pic_nama,
      pic_kontak: data.pic_kontak || null,
      sort_order: data.sort_order,
      has_pertandingan: data.has_pertandingan,
    })
  if (error) { console.error('Error insert lomba:', error); throw error }
  return { success: true }
}

export async function updateLomba(id: number, data: LombaFormValues) {
  const supabase = createClient()
  const { error } = await supabase
    .schema('db_kanggotan2')
    .from('lomba')
    .update({
      kegiatan_id: data.kegiatan_id,
      nama: data.nama,
      deskripsi: data.deskripsi || null,
      tanggal: data.tanggal || null,
      jam: data.jam || null,
      pic_nama: data.pic_nama,
      pic_kontak: data.pic_kontak || null,
      sort_order: data.sort_order,
      has_pertandingan: data.has_pertandingan,
    })
    .eq('id', id)
  if (error) { console.error('Error update lomba:', error); throw error }
  return { success: true }
}

export async function deleteLomba(id: number) {
  const supabase = createClient()
  const { error } = await supabase
    .schema('db_kanggotan2')
    .from('lomba')
    .delete()
    .eq('id', id)
  if (error) { console.error('Error delete lomba:', error); throw error }
  return { success: true }
}

// ── PERTANDINGAN CRUD ──

export async function insertPertandingan(data: PertandinganFormValues) {
  const supabase = createClient()
  const { error } = await supabase
    .schema('db_kanggotan2')
    .from('pertandingan')
    .insert({
      lomba_id: data.lomba_id,
      tim_a: data.tim_a,
      tim_b: data.tim_b,
      babak: data.babak,
      tanggal: data.tanggal || null,
      jam: data.jam || null,
      lokasi: data.lokasi || null,
      skor_a: data.skor_a ?? null,
      skor_b: data.skor_b ?? null,
      status: data.status,
      sort_order: data.sort_order,
    })
  if (error) { console.error('Error insert pertandingan:', error); throw error }
  return { success: true }
}

export async function updatePertandingan(id: number, data: PertandinganFormValues) {
  const supabase = createClient()
  const { data: updated, error } = await supabase
    .schema('db_kanggotan2')
    .from('pertandingan')
    .update({
      lomba_id: data.lomba_id,
      tim_a: data.tim_a,
      tim_b: data.tim_b,
      babak: data.babak,
      tanggal: data.tanggal || null,
      jam: data.jam || null,
      lokasi: data.lokasi || null,
      skor_a: data.skor_a ?? null,
      skor_b: data.skor_b ?? null,
      status: data.status,
      sort_order: data.sort_order,
    })
    .eq('id', id)
    .select()
  if (error) { console.error('Error update pertandingan:', error); throw error }
  if (!updated || updated.length === 0) {
    throw new Error('Tidak ada pertandingan yang berubah. Cek izin database (RLS) atau ID salah.')
  }
  return { success: true }
}

export async function deletePertandingan(id: number) {
  const supabase = createClient()
  const { error } = await supabase
    .schema('db_kanggotan2')
    .from('pertandingan')
    .delete()
    .eq('id', id)
  if (error) { console.error('Error delete pertandingan:', error); throw error }
  return { success: true }
}

// ── CLIENT-SIDE FETCH HELPERS ──

export async function getKategoriAllClient() {
  const supabase = createClient()
  const { data, error } = await supabase
    .schema('db_kanggotan2')
    .from('kegiatan_kategori')
    .select('*')
    .eq('is_active', true)
    .order('sort_order', { ascending: true })
  if (error) { console.error('Error:', error); return [] }
  return data || []
}

export async function getKegiatanByYearClient(year: number, kategoriId?: number) {
  const supabase = createClient()
  let query = supabase
    .schema('db_kanggotan2')
    .from('kegiatan')
    .select('*, kegiatan_kategori!inner(name, icon)')
    .eq('year', year)
    .eq('is_published', true)
    .order('date', { ascending: true })
  if (kategoriId) query = query.eq('kategori_id', kategoriId)
  const { data, error } = await query
  if (error) { console.error('Error:', error); return [] }
  return (data || []).map((item) => {
    const row = item as KegiatanWithKategori & { kegiatan_kategori: { name: string; icon: string } }
    return { ...row, kategori_name: row.kegiatan_kategori.name, kategori_icon: row.kegiatan_kategori.icon }
  })
}

export async function getAllLombaPaginatedClient(page = 1, pageSize = 100, kegiatanId?: number) {
  const supabase = createClient()
  const offset = (page - 1) * pageSize
  let query = supabase
    .schema('db_kanggotan2')
    .from('lomba')
    .select('*, kegiatan(title)', { count: 'exact' })
    .order('sort_order', { ascending: true })
  if (kegiatanId) query = query.eq('kegiatan_id', kegiatanId)
  const { data, error, count } = await query.range(offset, offset + pageSize - 1)
  if (error) { console.error('Error:', error); return { data: [], total: 0 } }
  return { data: data || [], total: count || 0 }
}

export async function getAllKegiatanPaginatedClient(
  page = 1, pageSize = 100, year?: number, kategoriId?: number
) {
  const supabase = createClient()
  const offset = (page - 1) * pageSize
  let query = supabase
    .schema('db_kanggotan2')
    .from('kegiatan')
    .select('*, kegiatan_kategori(name, icon)', { count: 'exact' })
    .order('date', { ascending: false })
  if (year) query = query.eq('year', year)
  if (kategoriId) query = query.eq('kategori_id', kategoriId)
  const { data, error, count } = await query.range(offset, offset + pageSize - 1)
  if (error) { console.error('Error:', error); return { data: [], total: 0 } }
  return {
    data: (data || []).map((item) => {
      const row = item as KegiatanWithKategori & { kegiatan_kategori: { name: string } }
      return { ...row, kategori_name: row.kegiatan_kategori.name }
    }),
    total: count || 0,
  }
}

export async function getAllPertandinganPaginatedClient(page = 1, pageSize = 100, lombaId?: number) {
  const supabase = createClient()
  const offset = (page - 1) * pageSize
  let query = supabase
    .schema('db_kanggotan2')
    .from('pertandingan')
    .select('*, lomba(nama)', { count: 'exact' })
    .order('sort_order', { ascending: true })
  if (lombaId) query = query.eq('lomba_id', lombaId)
  const { data, error, count } = await query.range(offset, offset + pageSize - 1)
  if (error) { console.error('Error:', error); return { data: [], total: 0 } }
  return { data: data || [], total: count || 0 }
}

export async function getArwahsCount(year: number) {
  const supabase = createClient()

  const { count, error } = await supabase
    .schema('db_kanggotan2')
    .from('arwahs')
    .select('*', { count: 'exact', head: true })
    .gte('created_at', `${year}-01-01`)
    .lt('created_at', `${year + 1}-01-01`)

  if (error) {
    console.error('Error counting arwahs:', error)
    throw error
  }

  return count
}

// ── SPONSOR CRUD ──

export async function getSponsorsByYearKategoriClient(year: number, kategoriId: number): Promise<Sponsor[]> {
  const supabase = createClient()
  const { data, error } = await supabase
    .schema('db_kanggotan2')
    .from('sponsor')
    .select('*')
    .eq('year', year)
    .eq('kategori_id', kategoriId)
    .order('id', { ascending: true })

  if (error) {
    console.error('Error fetching sponsors client:', error)
    throw error
  }
  return data || []
}

export async function insertSponsor(data: SponsorFormValues) {
  const supabase = createClient()
  const { error } = await supabase
    .schema('db_kanggotan2')
    .from('sponsor')
    .insert({
      year: data.year,
      kategori_id: data.kategori_id,
      nama: data.nama,
      logo_url: data.logo_url || null,
      phone: data.phone || null,
      links: data.links || [],
      photos: data.photos || [],
      deskripsi: data.deskripsi || null,
    })
  if (error) { console.error('Error insert sponsor:', error); throw error }
  return { success: true }
}

export async function updateSponsor(id: number, data: Partial<SponsorFormValues>) {
  const supabase = createClient()
  const { error } = await supabase
    .schema('db_kanggotan2')
    .from('sponsor')
    .update({
      nama: data.nama,
      logo_url: data.logo_url,
      phone: data.phone,
      links: data.links,
      photos: data.photos,
      deskripsi: data.deskripsi,
    })
    .eq('id', id)
  if (error) { console.error('Error update sponsor:', error); throw error }
  return { success: true }
}

export async function deleteSponsor(sponsor: Sponsor) {
  const supabase = createClient()
  await deleteSponsorStorageFiles([sponsor.logo_url, ...sponsor.photos])
  const { error } = await supabase
    .schema('db_kanggotan2')
    .from('sponsor')
    .delete()
    .eq('id', sponsor.id)
  if (error) { console.error('Error delete sponsor:', error); throw error }
  return { success: true }
}

export async function deleteSponsorStorageFiles(urls: (string | null)[]) {
  const supabase = createClient()
  const names = urls
    .filter((url): url is string => !!url)
    .map((url) => url.split("/object/public/sponsors/")[1]?.split("/")[0])
    .filter((name): name is string => !!name)

  if (names.length === 0) return
  const { error } = await supabase.storage.from("sponsors").remove(names)
  if (error) console.error('Error deleting sponsor files:', error)
}

const ALLOWED_SPONSOR_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
])
const MAX_SPONSOR_FILE_BYTES = 5 * 1024 * 1024 // 5MB

export async function uploadSponsorFile(file: File) {
  if (!ALLOWED_SPONSOR_MIME_TYPES.has(file.type)) {
    throw new Error('Format file tidak didukung. Gunakan JPG, PNG, WebP, atau AVIF.')
  }
  if (file.size > MAX_SPONSOR_FILE_BYTES) {
    throw new Error('Ukuran file maksimal 5MB.')
  }

  const extMap: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/avif': 'avif',
  }
  const fileExt = extMap[file.type] || 'webp'
  const uniqueId =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}_${Math.random().toString(36).slice(2, 12)}`
  const filePath = `${uniqueId}.${fileExt}`

  const supabase = createClient()
  const { error: uploadError } = await supabase.storage
    .from('sponsors')
    .upload(filePath, file, {
      contentType: file.type,
      cacheControl: '31536000',
      upsert: false,
    })

  if (uploadError) {
    console.error('Error uploading sponsor file:', uploadError)
    throw uploadError
  }

  const { data } = supabase.storage.from('sponsors').getPublicUrl(filePath)
  return data.publicUrl
}

// ── ORGANISASI PROFIL & PENGURUS CRUD ──

export async function getOrganisasiProfilClient(): Promise<{ data: OrganisasiProfil; isFallback: boolean }> {
  const supabase = createClient()
  const { data, error } = await supabase
    .schema('db_kanggotan2')
    .from('organisasi_profil')
    .select('*')
    .eq('id', 1)
    .maybeSingle()

  if (error || !data) {
    return { data: DEFAULT_ORGANISASI_PROFIL, isFallback: true }
  }

  return {
    data: {
      ...DEFAULT_ORGANISASI_PROFIL,
      ...data,
      misi: Array.isArray(data.misi) ? data.misi : DEFAULT_ORGANISASI_PROFIL.misi,
      peran_bidang: Array.isArray(data.peran_bidang) ? data.peran_bidang : DEFAULT_ORGANISASI_PROFIL.peran_bidang,
    },
    isFallback: false,
  }
}

export async function upsertOrganisasiProfil(values: OrganisasiProfilFormValues) {
  const supabase = createClient()
  const { error } = await supabase
    .schema('db_kanggotan2')
    .from('organisasi_profil')
    .upsert({ id: 1, ...values }, { onConflict: 'id' })

  if (error) {
    console.error('Error saving organisasi profil:', error)
    throw error
  }
  return { success: true }
}

export async function getAllPengurusClient(): Promise<Pengurus[]> {
  const supabase = createClient()
  const { data, error } = await supabase
    .schema('db_kanggotan2')
    .from('pengurus')
    .select('*')
    .order('sort_order', { ascending: true })
    .order('id', { ascending: true })

  if (error) {
    console.error('Error fetching pengurus:', error)
    throw error
  }
  return (data || []) as Pengurus[]
}

export async function insertPengurus(values: PengurusFormValues) {
  const supabase = createClient()
  const { error } = await supabase
    .schema('db_kanggotan2')
    .from('pengurus')
    .insert({
      nama: values.nama.trim(),
      jabatan: values.jabatan.trim(),
      divisi: values.divisi.trim() || 'Pengurus Inti',
      periode: values.periode.trim() || null,
      kontak: values.kontak.trim() || null,
      sort_order: values.sort_order,
      is_active: values.is_active,
    })

  if (error) {
    console.error('Error inserting pengurus:', error)
    throw error
  }
  return { success: true }
}

export async function updatePengurus(id: number, values: PengurusFormValues) {
  const supabase = createClient()
  const { error } = await supabase
    .schema('db_kanggotan2')
    .from('pengurus')
    .update({
      nama: values.nama.trim(),
      jabatan: values.jabatan.trim(),
      divisi: values.divisi.trim() || 'Pengurus Inti',
      periode: values.periode.trim() || null,
      kontak: values.kontak.trim() || null,
      sort_order: values.sort_order,
      is_active: values.is_active,
    })
    .eq('id', id)

  if (error) {
    console.error('Error updating pengurus:', error)
    throw error
  }
  return { success: true }
}

export async function deletePengurus(id: number) {
  const supabase = createClient()
  const { error } = await supabase
    .schema('db_kanggotan2')
    .from('pengurus')
    .delete()
    .eq('id', id)

  if (error) {
    console.error('Error deleting pengurus:', error)
    throw error
  }
  return { success: true }
}

// ── ARTIKEL CRUD ──

export async function getAllArtikelClient(): Promise<Artikel[]> {
  const supabase = createClient()
  const { data, error } = await supabase
    .schema('db_kanggotan2')
    .from('artikel')
    .select('*')
    .order('created_at', { ascending: false })

  if (error) {
    console.error('Error fetching artikel:', error)
    throw error
  }
  return (data || []) as Artikel[]
}

export async function insertArtikel(values: ArtikelFormValues) {
  const supabase = createClient()
  const { error } = await supabase
    .schema('db_kanggotan2')
    .from('artikel')
    .insert({
      slug: values.slug.trim(),
      judul: values.judul.trim(),
      ringkasan: values.ringkasan.trim() || null,
      konten: values.konten.trim(),
      cover_url: values.cover_url.trim() || null,
      penulis: values.penulis.trim() || 'Pengurus RISMA',
      is_published: values.is_published,
      published_at: values.is_published ? new Date().toISOString() : null,
    })

  if (error) {
    console.error('Error inserting artikel:', error)
    throw error
  }
  return { success: true }
}

export async function updateArtikel(id: number, values: ArtikelFormValues, existingPublishedAt?: string | null) {
  const supabase = createClient()
  const { error } = await supabase
    .schema('db_kanggotan2')
    .from('artikel')
    .update({
      slug: values.slug.trim(),
      judul: values.judul.trim(),
      ringkasan: values.ringkasan.trim() || null,
      konten: values.konten.trim(),
      cover_url: values.cover_url.trim() || null,
      penulis: values.penulis.trim() || 'Pengurus RISMA',
      is_published: values.is_published,
      published_at: values.is_published ? existingPublishedAt || new Date().toISOString() : null,
    })
    .eq('id', id)

  if (error) {
    console.error('Error updating artikel:', error)
    throw error
  }
  return { success: true }
}

export async function deleteArtikel(id: number) {
  const supabase = createClient()
  const { error } = await supabase
    .schema('db_kanggotan2')
    .from('artikel')
    .delete()
    .eq('id', id)

  if (error) {
    console.error('Error deleting artikel:', error)
    throw error
  }
  return { success: true }
}

// ── GALERI CRUD ──

export async function getAllGaleriClient(): Promise<GaleriItem[]> {
  const supabase = createClient()
  const { data, error } = await supabase
    .schema('db_kanggotan2')
    .from('galeri')
    .select('*')
    .order('tanggal', { ascending: false, nullsFirst: false })
    .order('id', { ascending: false })

  if (error) {
    console.error('Error fetching galeri:', error)
    throw error
  }
  return (data || []) as GaleriItem[]
}

export async function insertGaleri(values: GaleriFormValues) {
  const supabase = createClient()
  const { error } = await supabase
    .schema('db_kanggotan2')
    .from('galeri')
    .insert({
      judul: values.judul.trim(),
      deskripsi: values.deskripsi.trim() || null,
      image_url: values.image_url.trim(),
      kategori: values.kategori.trim() || null,
      tanggal: values.tanggal || null,
      is_published: values.is_published,
    })

  if (error) {
    console.error('Error inserting galeri:', error)
    throw error
  }
  return { success: true }
}

export async function updateGaleri(id: number, values: GaleriFormValues) {
  const supabase = createClient()
  const { error } = await supabase
    .schema('db_kanggotan2')
    .from('galeri')
    .update({
      judul: values.judul.trim(),
      deskripsi: values.deskripsi.trim() || null,
      image_url: values.image_url.trim(),
      kategori: values.kategori.trim() || null,
      tanggal: values.tanggal || null,
      is_published: values.is_published,
    })
    .eq('id', id)

  if (error) {
    console.error('Error updating galeri:', error)
    throw error
  }
  return { success: true }
}

export async function deleteGaleri(id: number) {
  const supabase = createClient()
  const { error } = await supabase
    .schema('db_kanggotan2')
    .from('galeri')
    .delete()
    .eq('id', id)

  if (error) {
    console.error('Error deleting galeri:', error)
    throw error
  }
  return { success: true }
}

// ── DATA RISMA (roles TEXT[] + jabatan) CRUD ──

export async function getAllDataRismaClient(): Promise<DataRisma[]> {
  const supabase = createClient()
  const { data, error } = await supabase
    .schema('db_kanggotan2')
    .from('data_risma')
    .select('id, nama, rt, roles, jabatan, created_at, updated_at')
    .order('nama', { ascending: true })
    .order('id', { ascending: true })

  if (error) {
    console.error('Error fetching data_risma:', error)
    throw error
  }
  return (data || []) as DataRisma[]
}

export async function insertDataRisma(values: DataRismaFormValues) {
  const supabase = createClient()
  const roles = normalizeDataRismaRoles(values.roles)
  const { error } = await supabase
    .schema('db_kanggotan2')
    .from('data_risma')
    .insert({
      nama: values.nama.trim(),
      rt: values.rt.trim(),
      roles,
      jabatan: values.jabatan.trim(),
    })

  if (error) {
    console.error('Error inserting data_risma:', error)
    throw error
  }
  return { success: true }
}

export async function updateDataRisma(id: number, values: DataRismaFormValues) {
  const supabase = createClient()
  const roles = normalizeDataRismaRoles(values.roles)
  const { error } = await supabase
    .schema('db_kanggotan2')
    .from('data_risma')
    .update({
      nama: values.nama.trim(),
      rt: values.rt.trim(),
      roles,
      jabatan: values.jabatan.trim(),
    })
    .eq('id', id)

  if (error) {
    console.error('Error updating data_risma:', error)
    throw error
  }
  return { success: true }
}

export async function deleteDataRisma(id: number) {
  const supabase = createClient()
  const { error } = await supabase
    .schema('db_kanggotan2')
    .from('data_risma')
    .delete()
    .eq('id', id)

  if (error) {
    console.error('Error deleting data_risma:', error)
    throw error
  }
  return { success: true }
}

// ── DOKUMEN RISMA (UNDANGAN, SURAT IZIN, PAWARTOS) CRUD — RAW DATA ONLY ──

export async function getDokumenRismaByJenisClient(
  jenis: DokumenRismaJenis
): Promise<DokumenRisma[]> {
  const supabase = createClient()
  const { data, error } = await supabase
    .schema('db_kanggotan2')
    .from('dokumen_risma')
    .select('id, jenis, nomor_surat, judul, tanggal_surat, payload, verify_token, signed_at, created_by, created_at, updated_at')
    .eq('jenis', jenis)
    .order('tanggal_surat', { ascending: false })
    .order('id', { ascending: false })

  if (error) {
    console.error('Error fetching dokumen_risma:', error)
    throw error
  }
  return (data || []) as DokumenRisma[]
}

export async function insertDokumenRisma(values: DokumenRismaFormValues) {
  const supabase = createClient()
  const { data, error } = await supabase
    .schema('db_kanggotan2')
    .from('dokumen_risma')
    .insert({
      jenis: values.jenis,
      nomor_surat: values.nomor_surat.trim(),
      judul: values.judul.trim(),
      tanggal_surat: values.tanggal_surat,
      payload: values.payload,
      verify_token: values.verify_token || null,
      signed_at: values.signed_at || new Date().toISOString(),
      created_by: (values.created_by || '').trim(),
    })
    .select('id, jenis, nomor_surat, judul, tanggal_surat, payload, verify_token, signed_at, created_by, created_at, updated_at')
    .single()

  if (error) {
    console.error('Error inserting dokumen_risma:', error)
    throw error
  }
  return data as DokumenRisma
}

export async function updateDokumenRisma(
  id: number,
  values: DokumenRismaFormValues
) {
  const supabase = createClient()
  const { data, error } = await supabase
    .schema('db_kanggotan2')
    .from('dokumen_risma')
    .update({
      nomor_surat: values.nomor_surat.trim(),
      judul: values.judul.trim(),
      tanggal_surat: values.tanggal_surat,
      payload: values.payload,
      ...(values.verify_token ? { verify_token: values.verify_token } : {}),
      ...(values.signed_at ? { signed_at: values.signed_at } : {}),
    })
    .eq('id', id)
    .select('id, jenis, nomor_surat, judul, tanggal_surat, payload, verify_token, signed_at, created_by, created_at, updated_at')
    .single()

  if (error) {
    console.error('Error updating dokumen_risma:', error)
    throw error
  }
  return data as DokumenRisma
}

export async function deleteDokumenRisma(id: number) {
  const supabase = createClient()
  const { error } = await supabase
    .schema('db_kanggotan2')
    .from('dokumen_risma')
    .delete()
    .eq('id', id)

  if (error) {
    console.error('Error deleting dokumen_risma:', error)
    throw error
  }
  return { success: true }
}

// ── DOKUMEN TTD (TANDA TANGAN GLOBAL) CRUD & UPLOAD ──

export async function getDokumenTtdListClient(): Promise<DokumenTtd[]> {
  const supabase = createClient()
  const { data, error } = await supabase
    .schema('db_kanggotan2')
    .from('dokumen_ttd')
    .select('id, nama, jabatan, image_url, is_default, created_at, updated_at')
    .order('is_default', { ascending: false })
    .order('nama', { ascending: true })

  if (error) {
    console.error('Error fetching dokumen_ttd:', error)
    throw error
  }
  return (data || []) as DokumenTtd[]
}

export async function uploadDokumenTtdImage(file: File): Promise<string> {
  const allowed = ['image/png', 'image/jpeg', 'image/webp', 'image/avif']
  if (!allowed.includes(file.type)) {
    throw new Error('Format file harus PNG, JPG, WebP, atau AVIF')
  }
  if (file.size > 2 * 1024 * 1024) {
    throw new Error('Ukuran file tanda tangan maksimal 2 MB')
  }
  const supabase = createClient()
  const ext = file.name.split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '') || 'png'
  const fileName = `ttd/${crypto.randomUUID()}.${ext}`
  const { error } = await supabase.storage
    .from('sponsors')
    .upload(fileName, file, { contentType: file.type, upsert: true })
  if (error) {
    console.error('Error uploading ttd image:', error)
    throw error
  }
  const { data } = supabase.storage.from('sponsors').getPublicUrl(fileName)
  return data.publicUrl
}

export async function insertDokumenTtd(values: {
  nama: string
  jabatan: string
  image_url: string
  is_default: boolean
}): Promise<DokumenTtd> {
  const supabase = createClient()
  if (values.is_default) {
    await supabase
      .schema('db_kanggotan2')
      .from('dokumen_ttd')
      .update({ is_default: false })
      .eq('is_default', true)
  }
  const { data, error } = await supabase
    .schema('db_kanggotan2')
    .from('dokumen_ttd')
    .insert({
      nama: values.nama.trim(),
      jabatan: values.jabatan.trim() || 'Sekretaris',
      image_url: values.image_url,
      is_default: values.is_default,
    })
    .select('id, nama, jabatan, image_url, is_default, created_at, updated_at')
    .single()
  if (error) {
    console.error('Error inserting dokumen_ttd:', error)
    throw error
  }
  return data as DokumenTtd
}

export async function setDefaultDokumenTtd(id: number) {
  const supabase = createClient()
  await supabase
    .schema('db_kanggotan2')
    .from('dokumen_ttd')
    .update({ is_default: false })
    .eq('is_default', true)
  const { error } = await supabase
    .schema('db_kanggotan2')
    .from('dokumen_ttd')
    .update({ is_default: true })
    .eq('id', id)
  if (error) {
    console.error('Error setting default dokumen_ttd:', error)
    throw error
  }
  return { success: true }
}

export async function deleteDokumenTtd(id: number) {
  const supabase = createClient()
  const { error } = await supabase
    .schema('db_kanggotan2')
    .from('dokumen_ttd')
    .delete()
    .eq('id', id)
  if (error) {
    console.error('Error deleting dokumen_ttd:', error)
    throw error
  }
  return { success: true }
}

// ── SEMARAK KEMERDEKAAN CLIENT QUERIES & MUTATIONS ──

export async function getKemerdekaanEdisiAllClient(): Promise<KemerdekaanEdisi[]> {
  const supabase = createClient()
  const { data, error } = await supabase
    .schema('db_kanggotan2')
    .from('kemerdekaan_edisi')
    .select('*')
    .order('year', { ascending: false })

  if (error) {
    console.error('Error fetching kemerdekaan_edisi:', error)
    throw error
  }
  return (data || []) as KemerdekaanEdisi[]
}

export async function upsertKemerdekaanEdisi(payload: {
  year: number
  tema: string
  deskripsi?: string | null
  tanggal_mulai?: string | null
  tanggal_selesai?: string | null
  lokasi?: string
  is_published?: boolean
}): Promise<KemerdekaanEdisi> {
  const supabase = createClient()
  const { data, error } = await supabase
    .schema('db_kanggotan2')
    .from('kemerdekaan_edisi')
    .upsert(
      {
        year: payload.year,
        tema: payload.tema.trim(),
        deskripsi: payload.deskripsi?.trim() || null,
        tanggal_mulai: payload.tanggal_mulai || null,
        tanggal_selesai: payload.tanggal_selesai || null,
        lokasi: payload.lokasi?.trim() || 'Kanggotan Lor',
        is_published: payload.is_published ?? true,
      },
      { onConflict: 'year' }
    )
    .select('*')
    .single()

  if (error) {
    console.error('Error upserting kemerdekaan_edisi:', error)
    throw error
  }
  logActivityClient({
    module: 'kemerdekaan',
    action: 'update',
    targetLabel: `Edisi ${payload.year} · ${payload.tema}`,
  })
  return data as KemerdekaanEdisi
}

export async function getKemerdekaanPjByYearClient(year: number): Promise<KemerdekaanPj[]> {
  const supabase = createClient()
  const { data, error } = await supabase
    .schema('db_kanggotan2')
    .from('kemerdekaan_pj')
    .select('*')
    .eq('year', year)
    .order('sort_order', { ascending: true })
    .order('id', { ascending: true })

  if (error) {
    console.error('Error fetching kemerdekaan_pj:', error)
    throw error
  }
  return (data || []) as KemerdekaanPj[]
}

export async function insertKemerdekaanPj(payload: {
  year: number
  nama: string
  jabatan: string
  seksi?: string
  kontak?: string | null
  catatan?: string | null
  sort_order?: number
}): Promise<KemerdekaanPj> {
  const supabase = createClient()
  const { data, error } = await supabase
    .schema('db_kanggotan2')
    .from('kemerdekaan_pj')
    .insert({
      year: payload.year,
      nama: payload.nama.trim(),
      jabatan: payload.jabatan.trim(),
      seksi: payload.seksi?.trim() || '',
      kontak: payload.kontak?.trim() || null,
      catatan: payload.catatan?.trim() || null,
      sort_order: payload.sort_order ?? 0,
    })
    .select('*')
    .single()

  if (error) {
    console.error('Error inserting kemerdekaan_pj:', error)
    throw error
  }
  logActivityClient({
    module: 'kemerdekaan',
    action: 'create',
    targetLabel: `PJ ${payload.nama} (${payload.jabatan}) · ${payload.year}`,
  })
  return data as KemerdekaanPj
}

export async function updateKemerdekaanPj(
  id: number,
  payload: {
    nama: string
    jabatan: string
    seksi?: string
    kontak?: string | null
    catatan?: string | null
    sort_order?: number
  }
): Promise<KemerdekaanPj> {
  const supabase = createClient()
  const { data, error } = await supabase
    .schema('db_kanggotan2')
    .from('kemerdekaan_pj')
    .update({
      nama: payload.nama.trim(),
      jabatan: payload.jabatan.trim(),
      seksi: payload.seksi?.trim() || '',
      kontak: payload.kontak?.trim() || null,
      catatan: payload.catatan?.trim() || null,
      sort_order: payload.sort_order ?? 0,
    })
    .eq('id', id)
    .select('*')
    .single()

  if (error) {
    console.error('Error updating kemerdekaan_pj:', error)
    throw error
  }
  logActivityClient({
    module: 'kemerdekaan',
    action: 'update',
    targetLabel: `PJ ${payload.nama} (${payload.jabatan})`,
  })
  return data as KemerdekaanPj
}

export async function deleteKemerdekaanPj(id: number) {
  const supabase = createClient()
  const { error } = await supabase
    .schema('db_kanggotan2')
    .from('kemerdekaan_pj')
    .delete()
    .eq('id', id)

  if (error) {
    console.error('Error deleting kemerdekaan_pj:', error)
    throw error
  }
  logActivityClient({
    module: 'kemerdekaan',
    action: 'delete',
    targetLabel: `PJ #${id}`,
  })
  return { success: true }
}

export async function getKemerdekaanLombaByYearClient(year: number): Promise<KemerdekaanLomba[]> {
  const supabase = createClient()
  const { data, error } = await supabase
    .schema('db_kanggotan2')
    .from('lomba')
    .select('*')
    .eq('year', year)
    .order('sort_order', { ascending: true })
    .order('id', { ascending: true })

  if (error) {
    console.error('Error fetching kemerdekaan lomba:', error)
    throw error
  }
  return (data || []) as KemerdekaanLomba[]
}

export async function insertKemerdekaanLomba(payload: {
  year: number
  nama: string
  deskripsi?: string | null
  kategori_peserta?: string
  tanggal?: string | null
  jam?: string | null
  lokasi?: string | null
  pic_nama: string
  pic_kontak?: string | null
  sort_order?: number
  has_pertandingan?: boolean
}): Promise<KemerdekaanLomba> {
  const supabase = createClient()
  const { data, error } = await supabase
    .schema('db_kanggotan2')
    .from('lomba')
    .insert({
      year: payload.year,
      kegiatan_id: null,
      nama: payload.nama.trim(),
      deskripsi: payload.deskripsi?.trim() || null,
      kategori_peserta: payload.kategori_peserta?.trim() || '',
      tanggal: payload.tanggal || null,
      jam: payload.jam || null,
      lokasi: payload.lokasi?.trim() || null,
      pic_nama: payload.pic_nama.trim(),
      pic_kontak: payload.pic_kontak?.trim() || null,
      sort_order: payload.sort_order ?? 0,
      has_pertandingan: payload.has_pertandingan ?? false,
    })
    .select('*')
    .single()

  if (error) {
    console.error('Error inserting kemerdekaan lomba:', error)
    throw error
  }
  logActivityClient({
    module: 'kemerdekaan',
    action: 'create',
    targetLabel: `Lomba ${payload.nama} · ${payload.year}`,
    changes: { pic: payload.pic_nama },
  })
  return data as KemerdekaanLomba
}

export async function updateKemerdekaanLomba(
  id: number,
  payload: {
    nama: string
    deskripsi?: string | null
    kategori_peserta?: string
    tanggal?: string | null
    jam?: string | null
    lokasi?: string | null
    pic_nama: string
    pic_kontak?: string | null
    sort_order?: number
    has_pertandingan?: boolean
  }
): Promise<KemerdekaanLomba> {
  const supabase = createClient()
  const { data, error } = await supabase
    .schema('db_kanggotan2')
    .from('lomba')
    .update({
      nama: payload.nama.trim(),
      deskripsi: payload.deskripsi?.trim() || null,
      kategori_peserta: payload.kategori_peserta?.trim() || '',
      tanggal: payload.tanggal || null,
      jam: payload.jam || null,
      lokasi: payload.lokasi?.trim() || null,
      pic_nama: payload.pic_nama.trim(),
      pic_kontak: payload.pic_kontak?.trim() || null,
      sort_order: payload.sort_order ?? 0,
      has_pertandingan: payload.has_pertandingan ?? false,
    })
    .eq('id', id)
    .select('*')
    .single()

  if (error) {
    console.error('Error updating kemerdekaan lomba:', error)
    throw error
  }
  logActivityClient({
    module: 'kemerdekaan',
    action: 'update',
    targetLabel: `Lomba ${payload.nama}`,
    changes: { pic: payload.pic_nama },
  })
  return data as KemerdekaanLomba
}

export async function deleteKemerdekaanLomba(id: number) {
  const supabase = createClient()
  const { error } = await supabase
    .schema('db_kanggotan2')
    .from('lomba')
    .delete()
    .eq('id', id)

  if (error) {
    console.error('Error deleting kemerdekaan lomba:', error)
    throw error
  }
  logActivityClient({
    module: 'kemerdekaan',
    action: 'delete',
    targetLabel: `Lomba #${id}`,
  })
  return { success: true }
}

// ── RAMADHAN CLIENT QUERIES & MUTATIONS ──

export async function getRamadhanEdisiAllClient(): Promise<RamadhanEdisi[]> {
  const supabase = createClient()
  const { data, error } = await supabase
    .schema('db_kanggotan2')
    .from('ramadhan_edisi')
    .select('*')
    .order('hijri_year', { ascending: false })

  if (error) {
    console.error('Error fetching ramadhan_edisi:', error)
    throw error
  }
  return (data || []) as RamadhanEdisi[]
}

export async function upsertRamadhanEdisi(payload: {
  hijri_year: number
  masehi_year?: number | null
  tema: string
  deskripsi?: string | null
  tanggal_mulai?: string | null
  tanggal_selesai?: string | null
  lokasi?: string
  is_published?: boolean
}): Promise<RamadhanEdisi> {
  const supabase = createClient()
  const { data, error } = await supabase
    .schema('db_kanggotan2')
    .from('ramadhan_edisi')
    .upsert(
      {
        hijri_year: payload.hijri_year,
        masehi_year: payload.masehi_year ?? null,
        tema: payload.tema.trim(),
        deskripsi: payload.deskripsi?.trim() || null,
        tanggal_mulai: payload.tanggal_mulai || null,
        tanggal_selesai: payload.tanggal_selesai || null,
        lokasi: payload.lokasi?.trim() || "Masjid At-Ta'awun Kanggotan Lor",
        is_published: payload.is_published ?? true,
      },
      { onConflict: 'hijri_year' }
    )
    .select('*')
    .single()

  if (error) {
    console.error('Error upserting ramadhan_edisi:', error)
    throw error
  }
  return data as RamadhanEdisi
}

export async function getRamadhanPanitiaByYearClient(
  hijriYear: number
): Promise<RamadhanPanitia[]> {
  const supabase = createClient()
  const { data, error } = await supabase
    .schema('db_kanggotan2')
    .from('ramadhan_panitia')
    .select('*')
    .eq('hijri_year', hijriYear)
    .order('sort_order', { ascending: true })
    .order('id', { ascending: true })

  if (error) {
    console.error('Error fetching ramadhan_panitia:', error)
    throw error
  }
  return (data || []) as RamadhanPanitia[]
}

export async function insertRamadhanPanitia(payload: {
  hijri_year: number
  nama: string
  jabatan: string
  seksi?: string
  kontak?: string | null
  catatan?: string | null
  sort_order?: number
}): Promise<RamadhanPanitia> {
  const supabase = createClient()
  const { data, error } = await supabase
    .schema('db_kanggotan2')
    .from('ramadhan_panitia')
    .insert({
      hijri_year: payload.hijri_year,
      nama: payload.nama.trim(),
      jabatan: payload.jabatan.trim(),
      seksi: payload.seksi?.trim() || '',
      kontak: payload.kontak?.trim() || null,
      catatan: payload.catatan?.trim() || null,
      sort_order: payload.sort_order ?? 0,
    })
    .select('*')
    .single()

  if (error) {
    console.error('Error inserting ramadhan_panitia:', error)
    throw error
  }
  logActivityClient({
    module: 'ramadhan',
    action: 'create',
    targetLabel: `Panitia ${payload.nama} (${payload.jabatan}) · ${payload.hijri_year} H`,
  })
  return data as RamadhanPanitia
}

export async function updateRamadhanPanitia(
  id: number,
  payload: {
    nama: string
    jabatan: string
    seksi?: string
    kontak?: string | null
    catatan?: string | null
    sort_order?: number
  }
): Promise<RamadhanPanitia> {
  const supabase = createClient()
  const { data, error } = await supabase
    .schema('db_kanggotan2')
    .from('ramadhan_panitia')
    .update({
      nama: payload.nama.trim(),
      jabatan: payload.jabatan.trim(),
      seksi: payload.seksi?.trim() || '',
      kontak: payload.kontak?.trim() || null,
      catatan: payload.catatan?.trim() || null,
      sort_order: payload.sort_order ?? 0,
    })
    .eq('id', id)
    .select('*')
    .single()

  if (error) {
    console.error('Error updating ramadhan_panitia:', error)
    throw error
  }
  logActivityClient({
    module: 'ramadhan',
    action: 'update',
    targetLabel: `Panitia ${payload.nama} (${payload.jabatan})`,
  })
  return data as RamadhanPanitia
}

export async function deleteRamadhanPanitia(id: number) {
  const supabase = createClient()
  const { error } = await supabase
    .schema('db_kanggotan2')
    .from('ramadhan_panitia')
    .delete()
    .eq('id', id)

  if (error) {
    console.error('Error deleting ramadhan_panitia:', error)
    throw error
  }
  logActivityClient({
    module: 'ramadhan',
    action: 'delete',
    targetLabel: `Panitia #${id}`,
  })
  return { success: true }
}

export async function getRamadhanPiketByYearClient(
  hijriYear: number
): Promise<RamadhanPiket[]> {
  const supabase = createClient()
  const { data, error } = await supabase
    .schema('db_kanggotan2')
    .from('ramadhan_piket')
    .select('*')
    .eq('hijri_year', hijriYear)
    .order('hari_ke', { ascending: true, nullsFirst: false })
    .order('tanggal', { ascending: true, nullsFirst: false })
    .order('sort_order', { ascending: true })
    .order('id', { ascending: true })

  if (error) {
    console.error('Error fetching ramadhan_piket:', error)
    throw error
  }
  return (data || []) as RamadhanPiket[]
}

export async function insertRamadhanPiket(payload: {
  hijri_year: number
  hari_ke?: number | null
  tanggal?: string | null
  jenis_piket: string
  petugas: string
  koordinator?: string | null
  kontak?: string | null
  waktu?: string | null
  catatan?: string | null
  sort_order?: number
}): Promise<RamadhanPiket> {
  const supabase = createClient()
  const { data, error } = await supabase
    .schema('db_kanggotan2')
    .from('ramadhan_piket')
    .insert({
      hijri_year: payload.hijri_year,
      hari_ke: payload.hari_ke ?? null,
      tanggal: payload.tanggal || null,
      jenis_piket: payload.jenis_piket.trim() || 'Piket Ramadhan',
      petugas: payload.petugas.trim(),
      koordinator: payload.koordinator?.trim() || null,
      kontak: payload.kontak?.trim() || null,
      waktu: payload.waktu?.trim() || null,
      catatan: payload.catatan?.trim() || null,
      sort_order: payload.sort_order ?? 0,
    })
    .select('*')
    .single()

  if (error) {
    console.error('Error inserting ramadhan_piket:', error)
    throw error
  }
  logActivityClient({
    module: 'ramadhan',
    action: 'create',
    targetLabel: `Piket ${payload.jenis_piket} #${payload.sort_order ?? 0} · ${payload.hijri_year} H`,
    changes: { petugas: payload.petugas },
  })
  return data as RamadhanPiket
}

export async function updateRamadhanPiket(
  id: number,
  payload: {
    hari_ke?: number | null
    tanggal?: string | null
    jenis_piket: string
    petugas: string
    koordinator?: string | null
    kontak?: string | null
    waktu?: string | null
    catatan?: string | null
    sort_order?: number
  }
): Promise<RamadhanPiket> {
  const supabase = createClient()
  const { data, error } = await supabase
    .schema('db_kanggotan2')
    .from('ramadhan_piket')
    .update({
      hari_ke: payload.hari_ke ?? null,
      tanggal: payload.tanggal || null,
      jenis_piket: payload.jenis_piket.trim() || 'Piket Ramadhan',
      petugas: payload.petugas.trim(),
      koordinator: payload.koordinator?.trim() || null,
      kontak: payload.kontak?.trim() || null,
      waktu: payload.waktu?.trim() || null,
      catatan: payload.catatan?.trim() || null,
      sort_order: payload.sort_order ?? 0,
    })
    .eq('id', id)
    .select('*')
    .single()

  if (error) {
    console.error('Error updating ramadhan_piket:', error)
    throw error
  }
  logActivityClient({
    module: 'ramadhan',
    action: 'update',
    targetLabel: `Piket ${payload.jenis_piket} #${payload.sort_order ?? 0}`,
    changes: { petugas: payload.petugas },
  })
  return data as RamadhanPiket
}

export async function deleteRamadhanPiket(id: number) {
  const supabase = createClient()
  const { error } = await supabase
    .schema('db_kanggotan2')
    .from('ramadhan_piket')
    .delete()
    .eq('id', id)

  if (error) {
    console.error('Error deleting ramadhan_piket:', error)
    throw error
  }
  logActivityClient({
    module: 'ramadhan',
    action: 'delete',
    targetLabel: `Piket #${id}`,
  })
  return { success: true }
}
