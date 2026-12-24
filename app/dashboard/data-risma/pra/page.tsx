import { redirect } from "next/navigation"

export default function DataRismaPraRedirect() {
  redirect("/dashboard/data-risma?tab=pra")
}
