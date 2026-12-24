import { redirect } from "next/navigation"

export default function DataRismaPengurusRedirect() {
  redirect("/dashboard/data-risma?tab=pengurus")
}
