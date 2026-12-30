export type DriveImageFile = {
  id: string
  name: string
  thumbUrl: string
  fullUrl: string
  viewUrl: string
}

/**
 * Ekstrak Folder ID dari berbagai format URL folder Google Drive:
 * - https://drive.google.com/drive/folders/<ID>
 * - https://drive.google.com/drive/u/0/folders/<ID>?usp=sharing
 * - https://drive.google.com/drive/mobile/folders/<ID>
 * - https://drive.google.com/embeddedfolderview?id=<ID>#grid
 */
export function extractGoogleDriveFolderId(rawUrl: string): string | null {
  const url = rawUrl.trim()
  if (!url) return null

  const folderPathMatch = url.match(
    /drive\.google\.com\/(?:drive\/(?:u\/\d+\/|mobile\/)?)?folders\/([a-zA-Z0-9_-]{10,})/i
  )
  if (folderPathMatch?.[1]) return folderPathMatch[1]

  const embeddedMatch = url.match(
    /drive\.google\.com\/embeddedfolderview\?[^#]*\bid=([a-zA-Z0-9_-]{10,})/i
  )
  if (embeddedMatch?.[1]) return embeddedMatch[1]

  return null
}

/**
 * Ekstrak File ID dari berbagai format URL file Google Drive:
 * - https://drive.google.com/file/d/<ID>/view?usp=sharing
 * - https://drive.google.com/open?id=<ID>
 * - https://drive.google.com/uc?id=<ID>&export=view
 * - https://drive.google.com/thumbnail?id=<ID>&sz=w1200
 */
export function extractGoogleDriveFileId(rawUrl: string): string | null {
  const url = rawUrl.trim()
  if (!url) return null
  if (extractGoogleDriveFolderId(url)) return null

  const filePathMatch = url.match(
    /drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]{10,})/i
  )
  if (filePathMatch?.[1]) return filePathMatch[1]

  const queryMatch = url.match(
    /drive\.google\.com\/(?:open|uc|thumbnail)\?[^#]*\bid=([a-zA-Z0-9_-]{10,})/i
  )
  if (queryMatch?.[1]) return queryMatch[1]

  return null
}

export function isGoogleDriveFolderUrl(url: string): boolean {
  return extractGoogleDriveFolderId(url) !== null
}

export function isGoogleDriveFileUrl(url: string): boolean {
  return extractGoogleDriveFileId(url) !== null
}

export function getGoogleDriveThumbnailUrl(
  fileId: string,
  width: number = 1200
): string {
  return `https://drive.google.com/thumbnail?id=${encodeURIComponent(fileId)}&sz=w${width}`
}

export function getGoogleDriveFileViewUrl(fileId: string): string {
  return `https://drive.google.com/file/d/${encodeURIComponent(fileId)}/view`
}

export function getGoogleDriveFolderViewUrl(folderId: string): string {
  return `https://drive.google.com/drive/folders/${encodeURIComponent(folderId)}`
}

/**
 * Mengubah URL file Google Drive menjadi URL gambar thumbnail yang bisa langsung
 * ditampilkan di tag <img>. URL non-Drive dikembalikan apa adanya.
 */
export function resolveGalleryImageUrl(url: string, width: number = 1200): string {
  const fileId = extractGoogleDriveFileId(url)
  if (fileId) {
    return getGoogleDriveThumbnailUrl(fileId, width)
  }
  return url
}
