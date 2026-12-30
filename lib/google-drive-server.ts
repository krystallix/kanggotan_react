import {
  getGoogleDriveFileViewUrl,
  getGoogleDriveThumbnailUrl,
  type DriveImageFile,
} from "@/lib/google-drive"

type DriveApiFile = {
  id: string
  name: string
  mimeType?: string
}

type DriveApiResponse = {
  files?: DriveApiFile[]
  error?: {
    code?: number
    message?: string
  }
}

export type DriveFolderResult = {
  files: DriveImageFile[]
  error: string | null
}

/**
 * Ambil daftar gambar dari folder Google Drive publik menggunakan Google Drive API v3.
 * Di-cache via Next.js fetch cache (revalidate 5 menit).
 */
export async function getGoogleDriveFolderImages(
  folderId: string,
  options?: { bypassCache?: boolean }
): Promise<DriveFolderResult> {
  const apiKey = process.env.GOOGLE_DRIVE_API_KEY?.trim()
  if (!apiKey) {
    return {
      files: [],
      error: "GOOGLE_DRIVE_API_KEY belum dikonfigurasi di server.",
    }
  }

  const sanitizedId = folderId.replace(/[^a-zA-Z0-9_-]/g, "")
  if (!sanitizedId) {
    return { files: [], error: "Folder ID Google Drive tidak valid." }
  }

  const query = `'${sanitizedId}' in parents and mimeType contains 'image/' and trashed = false`
  const params = new URLSearchParams({
    q: query,
    fields: "files(id,name,mimeType)",
    orderBy: "name",
    pageSize: "100",
    supportsAllDrives: "true",
    includeItemsFromAllDrives: "true",
    key: apiKey,
  })

  try {
    const res = await fetch(
      `https://www.googleapis.com/drive/v3/files?${params.toString()}`,
      options?.bypassCache
        ? { cache: "no-store" }
        : { next: { revalidate: 300 } }
    )

    const payload = (await res.json().catch(() => ({}))) as DriveApiResponse

    if (!res.ok) {
      const msg =
        payload.error?.message ||
        `Google Drive API error (HTTP ${res.status})`
      return { files: [], error: msg }
    }

    const files: DriveImageFile[] = (payload.files || []).map((f) => ({
      id: f.id,
      name: f.name,
      thumbUrl: getGoogleDriveThumbnailUrl(f.id, 900),
      fullUrl: getGoogleDriveThumbnailUrl(f.id, 2000),
      viewUrl: getGoogleDriveFileViewUrl(f.id),
    }))

    return { files, error: null }
  } catch (err) {
    console.error("Error fetching Google Drive folder:", err)
    return {
      files: [],
      error: "Gagal menghubungi Google Drive API.",
    }
  }
}
