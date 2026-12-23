import { TriangleAlert } from "lucide-react"
import { Button } from "@/components/ui/button"

interface ReportData {
  id?: number | string
  name?: string
  address?: string
  arwahId?: number | string
  arwahName?: string
  arwahAddress?: string
}

interface ReportActionsProps {
  phoneNumber?: string
  data?: ReportData
  className?: string
}

export const ReportActions = ({
  phoneNumber = "6281247759998",
  data,
}: ReportActionsProps) => {
  const handleWhatsAppClick = () => {
    const message = `
*Data Pengirim*
Nama: ${data?.name || "-"}
Alamat: ${data?.address || "-"}

*Data Arwah*
Nama: ${data?.arwahName || "-"}
Makam: ${data?.arwahAddress || "-"}

ID Sender: ${data?.id || "-"}
ID Arwah: ${data?.arwahId || "-"}

Silahkan jelaskan bagian penulisan yang salah...
        `.trim()

    const encodedMessage = encodeURIComponent(message)
    const whatsappUrl = `https://wa.me/${phoneNumber}?text=${encodedMessage}`
    window.open(whatsappUrl, "_blank", "noopener,noreferrer")
  }

  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label="Laporkan kesalahan penulisan data"
      onClick={handleWhatsAppClick}
      className="hover:bg-amber-50 hover:text-amber-600"
    >
      <TriangleAlert className="h-4 w-4" />
    </Button>
  )
}
