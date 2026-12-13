import { redirect } from "next/navigation"
import { AdminDashboard } from "./admin-dashboard"
import { createSupabaseServerClient } from "@/lib/supabase-server"

export const metadata = { title: "Adminisztráció | Matrózkereső" }

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ terulet?: string | string[] }> }) {
  const supabase = await createSupabaseServerClient()
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()

  if (!user) {
    redirect("/")
  }

  if (userError) {
    throw new Error(`Nem sikerült ellenőrizni a bejelentkezést: ${userError.message}`)
  }

  const { data: isAdmin, error: adminError } = await supabase.rpc("is_admin")

  if (adminError) {
    throw new Error(`Nem sikerült ellenőrizni az admin jogosultságot: ${adminError.message}`)
  }

  if (!isAdmin) {
    redirect("/")
  }

  // A bejelentésekről szóló levél linkje: /admin?terulet=bejelentesek; az esti jelentésé: /admin?terulet=ugyfelszolgalat
  // és /admin?terulet=moderalas, szerdánként /admin?terulet=marketing
  const { terulet } = await searchParams
  return (
    <AdminDashboard
      initialArea={terulet === "bejelentesek" ? "reports" : undefined}
      initialSection={terulet === "ugyfelszolgalat" ? "support" : terulet === "moderalas" ? "moderation" : terulet === "marketing" ? "marketing" : undefined}
    />
  )
}
