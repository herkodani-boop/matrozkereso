"use client"

import { useEffect, type ReactNode } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/components/auth-provider"
import { LoadingFrame } from "@/components/loading-frame"
import { SkeletonCard } from "@/components/loading-shapes"
import { Skeleton } from "@/components/ui/skeleton"

// Ha az oldal nem ad sajátot: egy általános oldal-váz (cím és egy kártya), szöveg helyett.
function GenericPageSkeleton() {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
      <LoadingFrame className="flex flex-col gap-5">
        <Skeleton className="h-8 w-56" />
        <SkeletonCard className="flex flex-col gap-3 p-6 sm:p-8">
          <Skeleton className="h-5 w-2/5" />
          <Skeleton className="h-11 w-full rounded-lg" />
          <Skeleton className="h-11 w-full rounded-lg" />
        </SkeletonCard>
      </LoadingFrame>
    </main>
  )
}

// fallback: az oldal váza, amíg a bejelentkezés kiderül. Az oldalnak ugyanazt a keretet kell adnia, mint a kész tartalom,
// hogy a váz és a tartalom között ne ugorjon a lap.
export function RequireAuth({ children, redirectTo = "/", fallback }: { children: ReactNode; redirectTo?: string; fallback?: ReactNode }) {
  const router = useRouter()
  const { status, user } = useAuth()
  const checking = status === "loading" || !user

  useEffect(() => {
    if (status === "ready" && !user) {
      router.replace(redirectTo)
    }
  }, [status, user, redirectTo, router])

  if (checking) return <>{fallback ?? <GenericPageSkeleton />}</>

  return <>{children}</>
}
