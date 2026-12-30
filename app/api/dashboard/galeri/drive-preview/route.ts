import { NextRequest, NextResponse } from "next/server"
import { requireDashboardUser } from "@/lib/haul/server"
import { extractGoogleDriveFolderId } from "@/lib/google-drive"
import { getGoogleDriveFolderImages } from "@/lib/google-drive-server"

export const dynamic = "force-dynamic"

export async function GET(request: NextRequest) {
  const auth = await requireDashboardUser()
  if (auth.error) return auth.error

  const rawUrl = request.nextUrl.searchParams.get("url") || ""
  const folderId = extractGoogleDriveFolderId(rawUrl)

  if (!folderId) {
    return NextResponse.json(
      { error: "URL bukan link folder Google Drive yang valid." },
      { status: 400 }
    )
  }

  const { files, error } = await getGoogleDriveFolderImages(folderId, {
    bypassCache: true,
  })

  if (error) {
    return NextResponse.json(
      { error, folderId, total: 0, preview: [] },
      { status: 422 }
    )
  }

  return NextResponse.json({
    folderId,
    total: files.length,
    preview: files.slice(0, 4).map((f) => ({
      id: f.id,
      name: f.name,
      thumbUrl: f.thumbUrl,
    })),
  })
}
