"use client"

import { useRef, useState } from "react"
import { supabase } from "@/lib/supabase"
import { authorizedFetch } from "@/components/crew/crew-data"
import type { ApplicantStatus, Listing } from "@/components/skipper-dashboard/types"
import { isMatchingListingToEvent } from "@/components/skipper-dashboard/format-utils"
import { listingShareTitle, listingPath } from "@/lib/listing"
import { canShareNatively, shareNatively } from "@/components/listing/share"
import { saveEventAttendeeStatus } from "@/components/skipper-dashboard/event-data"
import type { DashboardData } from "@/components/skipper-dashboard/use-dashboard-data"
import type { ActionFeedback } from "@/components/skipper-dashboard/use-action-feedback"
import type { ListingView } from "@/components/skipper-dashboard/use-listing-view"

export function useListingActions(data: DashboardData, view: ListingView, feedback: ActionFeedback) {
  const { setListings, setSelectedId, events, setEvents, statuses, setStatuses, setTeamMembers } = data
  const { setApplicantFilter, setPinnedApplicantIds, selected, activeApplicantFilter } = view
  const { setActionNotice, setActionError } = feedback

  const [statusSaving, setStatusSaving] = useState<Record<string, boolean>>({})
  const [listingMutatingId, setListingMutatingId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [confirmArchiveId, setConfirmArchiveId] = useState<string | null>(null)
  const [archivingId, setArchivingId] = useState<string | null>(null)
  const [contactSharingId, setContactSharingId] = useState<string | null>(null)
  const [editingListingId, setEditingListingId] = useState<string | null>(null)
  const [sharingListing, setSharingListing] = useState<{ path: string; shareTitle: string } | null>(null)
  const [confirmRevokeApplicantId, setConfirmRevokeApplicantId] = useState<string | null>(null)
  // A dashboard csak kliensen renderelődik (RequireAuth mögött), így a localStorage itt olvasható.
  const [shareContactOnAccept, setShareContactOnAccept] = useState(() => {
    try {
      return window.localStorage.getItem("shareContactOnAccept") !== "false"
    } catch {
      // A tárolás nem elérhető (pl. privát mód); marad az alapértelmezés.
      return true
    }
  })
  const applicantMutationRef = useRef(new Set<string>())
  const listingMutationRef = useRef<string | null>(null)

  function updateShareContactOnAccept(next: boolean) {
    setShareContactOnAccept(next)
    try {
      window.localStorage.setItem("shareContactOnAccept", String(next))
    } catch {
      // A beállítás ilyenkor csak erre a munkamenetre szól.
    }
  }

  async function deleteListing(id: string) {
    if (listingMutationRef.current || applicantMutationRef.current.size > 0) return
    listingMutationRef.current = id
    setListingMutatingId(id)
    setActionError(null)
    setActionNotice(null)
    setDeletingId(id)

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession()

      if (!session?.access_token) {
        throw new Error("A hirdetés törléséhez be kell jelentkezned.")
      }

      const response = await fetch("/api/listings/archive", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ listingId: id, isDeleted: true }),
      })
      const result = (await response.json()) as { id?: string; error?: string }

      if (!response.ok || !result.id) {
        throw new Error(result.error || "A hirdetés törlése nem sikerült.")
      }

      setListings((prev) => prev.filter((listing) => listing.id !== id))
      setEditingListingId(null)
      setSelectedId((prev) => (prev === id ? "" : prev))
      setActionNotice("A hirdetés törölve.")
      setConfirmDeleteId(null)
    } catch (error) {
      console.error("Hirdetés törlési hiba:", error)
      setActionError(error instanceof Error ? error.message : "A hirdetés törlése nem sikerült.")
    } finally {
      setDeletingId(null)
      listingMutationRef.current = null
      setListingMutatingId(null)
    }
  }

  // Telefonon a készülék megosztója nyílik, gépen az ablak a képpel és a másolható linkkel.
  async function shareListing(listing: Listing) {
    const shared = { path: listingPath({ id: listing.id, title: listing.event }), shareTitle: listingShareTitle({ ...listing, title: listing.event }) }
    if (canShareNatively() && (await shareNatively(shared))) return
    setSharingListing(shared)
  }

  async function archiveListing(id: string) {
    if (listingMutationRef.current || applicantMutationRef.current.size > 0) return
    listingMutationRef.current = id
    setListingMutatingId(id)
    setActionError(null)
    setActionNotice(null)
    setArchivingId(id)

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession()

      if (!session?.access_token) {
        throw new Error("A lezáráshoz be kell jelentkezned.")
      }

      const response = await fetch("/api/listings/archive", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ listingId: id }),
      })
      const result = (await response.json()) as { id?: string; error?: string }

      if (!response.ok || !result.id) {
        throw new Error(result.error || "A hirdetés lezárása nem sikerült.")
      }

      setListings((prev) =>
        prev.map((listing) =>
          listing.id === id ? { ...listing, isActive: false, isHistorical: true } : listing,
        ),
      )
      setActionNotice("A hirdetés lezárva. Már nem látható a böngészésben, de itt visszanézhető.")
      setConfirmArchiveId(null)
    } catch (error) {
      console.error("Hirdetés lezárási hiba:", error)
      setActionError(
        error instanceof Error
          ? error.message
          : "A hirdetés lezárása nem sikerült. Ellenőrizd a kapcsolatot, majd próbáld újra.",
      )
    } finally {
      setArchivingId(null)
      listingMutationRef.current = null
      setListingMutatingId(null)
    }
  }

  async function decide(id: string, status: ApplicantStatus) {
    if (selected.isHistorical || listingMutationRef.current === selected.id || applicantMutationRef.current.has(id)) return
    applicantMutationRef.current.add(id)
    setApplicantFilter(activeApplicantFilter)
    setPinnedApplicantIds((previous) => (previous.includes(id) ? previous : [...previous, id]))
    setActionError(null)
    setActionNotice(null)
    const previousStatus = statuses[id] ?? "pending"
    const isRevokingAcceptedContact = status === "pending" && previousStatus === "accepted"
    const isReopeningRejectedApplication = status === "pending" && previousStatus === "rejected"
    const expectedStatus = status === "pending" ? previousStatus : "pending"

    if (status === "pending"
      ? !isRevokingAcceptedContact && !isReopeningRejectedApplication
      : previousStatus !== expectedStatus) {
      applicantMutationRef.current.delete(id)
      setActionError("A jelentkezés állapota időközben megváltozott. Frissítsd az oldalt.")
      return
    }

    setStatuses((prev) => ({ ...prev, [id]: status }))
    setStatusSaving((prev) => ({ ...prev, [id]: true }))

    try {
      const matchingEvent = isRevokingAcceptedContact
        ? events.find((event) => isMatchingListingToEvent(selected, event))
        : undefined
      let mutationError: string | null = null
      let mutationSucceeded = false
      let acceptedWithContact = false
      let decisionEmailSent = false
      let applicantContact: { phone: string | null; email: string | null } | null = null

      if (status === "accepted") {
        const { data: { session } } = await supabase.auth.getSession()
        if (!session?.access_token) {
          throw new Error("A jelentkezés elfogadásához be kell jelentkezned.")
        }

        const response = await fetch("/api/applications/accept", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({ applicationId: id, shareContact: shareContactOnAccept }),
        })
        const payload = (await response.json()) as { ok?: boolean; error?: string; contactShared?: boolean; emailSent?: boolean; applicantContact?: { phone: string | null; email: string | null } | null }
        if (!response.ok || !payload.ok) {
          mutationError = payload.error || "A jelentkezést nem sikerült elfogadni."
        } else {
          mutationSucceeded = true
          acceptedWithContact = payload.contactShared === true
          decisionEmailSent = payload.emailSent === true
          applicantContact = payload.applicantContact ?? null
        }
      } else {
        const response = await authorizedFetch("/api/applications/decide", {
          method: "POST",
          body: JSON.stringify({ applicationId: id, decision: status === "rejected" ? "reject" : isRevokingAcceptedContact ? "revoke" : "reopen" }),
        })
        const payload = (await response.json().catch(() => ({}))) as { ok?: boolean; error?: string; emailSent?: boolean }
        if (!response.ok || !payload.ok) {
          mutationError = payload.error || "A döntést nem sikerült menteni."
        } else {
          mutationSucceeded = true
          decisionEmailSent = payload.emailSent === true
        }
      }

      if (mutationError || !mutationSucceeded) {
        if (mutationError) console.error("Jelentkezés státusz mentési hiba:", mutationError)
        setStatuses((prev) => ({ ...prev, [id]: previousStatus }))
        setActionError(mutationError ?? "A jelentkezés állapota időközben megváltozott. Frissítsd az oldalt.")
        return
      }

      if (status === "accepted") {
        setListings((prev) =>
          prev.map((listing) => listing.id === selected.id
            ? {
                ...listing,
                applicants: listing.applicants.map((applicant) =>
                  applicant.id === id ? { ...applicant, ...applicantContact, contactShared: acceptedWithContact } : applicant,
                ),
              }
            : listing,
          ),
        )
      }

      if (status === "pending") {
        // A visszavont elfogadással a csapatmeghívója is megszűnt.
        const applicantEmail = selected.applicants.find((item) => item.id === id)?.email?.trim().toLowerCase()
        if (applicantEmail) {
          setTeamMembers((prev) => prev.filter((member) => member.status !== "invited" || member.email.toLowerCase() !== applicantEmail))
        }
        setListings((prev) =>
          prev.map((listing) => listing.id === selected.id
            ? {
                ...listing,
                applicants: listing.applicants.map((applicant) =>
                  applicant.id === id ? { ...applicant, phone: null, email: null, contactShared: false } : applicant,
                ),
              }
            : listing,
          ),
        )
        if (matchingEvent) {
          const applicant = selected.applicants.find((item) => item.id === id)
          setEvents((prev) =>
            prev.map((event) => event.id === matchingEvent.id
              ? {
                  ...event,
                  participants: event.participants.filter((participant) => participant.userId !== applicant?.userId),
                }
              : event,
            ),
          )
        }
      }

      setActionNotice(status === "accepted"
        ? (acceptedWithContact
          ? "Jelentkező elfogadva, az elérhetőségeitek kölcsönösen láthatók."
          : "Jelentkező elfogadva, látod az elérhetőségeit. A sajátjaidat alább oszthatod meg vele.")
          + (decisionEmailSent ? " E-mailben is értesítettük." : "")
        : status === "pending"
          ? isReopeningRejectedApplication
            ? "Az elutasítást visszavontad. A jelentkezés újra elbírálás alatt van."
            : `Az elfogadást visszavontad. A jelentkezés újra elbírálás alatt van.${decisionEmailSent ? " E-mailben is értesítettük." : ""}`
          : decisionEmailSent
            ? "Jelentkezés elutasítva, e-mailben értesítettük."
            : "Jelentkezés elutasítva.")
    } catch (error) {
      console.error("Jelentkezés státusz mentési hiba:", error)
      setStatuses((prev) => ({ ...prev, [id]: previousStatus }))
      setActionError("A döntés mentése nem sikerült. Ellenőrizd a kapcsolatot, majd próbáld újra.")
    } finally {
      applicantMutationRef.current.delete(id)
      setStatusSaving((prev) => ({ ...prev, [id]: false }))
    }
  }

  async function shareCaptainContact(applicantId: string) {
    const applicant = selected.applicants.find((item) => item.id === applicantId)
    if (!applicant || applicant.contactShared) {
      return
    }

    setActionError(null)
    setActionNotice(null)
    setContactSharingId(applicantId)

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession()

      if (!session?.access_token) {
        throw new Error("Az elérhetőségek megosztásához be kell jelentkezned.")
      }

      const response = await fetch("/api/applications/share-contact", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ applicationId: applicant.id }),
      })
      const result = (await response.json()) as { ok?: boolean; error?: string; emailSent?: boolean }

      if (!response.ok || !result.ok) {
        throw new Error(result.error || "Az elérhetőségek megosztása nem sikerült.")
      }

      setListings((prev) =>
        prev.map((listing) =>
          listing.id === selected.id
            ? {
                ...listing,
                applicants: listing.applicants.map((item) =>
                  item.id === applicantId ? { ...item, contactShared: true } : item,
                ),
              }
            : listing,
        ),
      )
      setActionNotice(result.emailSent
        ? `Az elérhetőségeid megjelentek ${applicant.name} jelentkezésénél, és e-mailben is elküldtük neki.`
        : `Az elérhetőségeid megjelentek ${applicant.name} jelentkezésénél.`)
    } catch (error) {
      console.error("Kapitányi elérhetőségek megosztási hiba:", error)
      setActionError(error instanceof Error ? error.message : "Az elérhetőségek megosztása nem sikerült.")
    } finally {
      setContactSharingId(null)
    }
  }

  async function addAcceptedApplicantToEvent(applicantId: string) {
    const applicant = selected.applicants.find((item) => item.id === applicantId)
    if (!applicant || !applicant.userId || !selected.id) {
      setActionError("A jelentkező adatainak hozzáadása nem lehetséges.")
      return
    }

    const matchingEvent = events.find((event) => isMatchingListingToEvent(selected, event))
    if (!matchingEvent) {
      setActionError("Ehhez a hirdetéshez nincs megfelelő esemény, ezért a jelentkező nem adható hozzá.")
      return
    }

    const { error: attendeeError } = await saveEventAttendeeStatus(matchingEvent.id, applicant.userId, "confirmed")

    if (attendeeError) {
      console.error("Elfogadott jelentkező eseményhez kötése hiba:", attendeeError)
      setActionError("A jelentkező hozzáadása az eseményhez nem sikerült.")
      return
    }

    setEvents((prev) =>
      prev.map((eventItem) => {
        if (eventItem.id !== matchingEvent.id) {
          return eventItem
        }

        const existing = eventItem.participants.find((participant) => participant.userId === applicant.userId)

        return {
          ...eventItem,
          participants: existing
            ? eventItem.participants.map((participant) =>
                participant.userId === applicant.userId
                  ? { ...participant, status: "confirmed", source: "listing" }
                  : participant,
              )
            : [
                ...eventItem.participants,
                {
                  userId: applicant.userId,
                  name: applicant.name,
                  avatar: applicant.avatar || "/placeholder.svg",
                  status: "confirmed",
                  source: "listing",
                },
              ],
        }
      }),
    )

    setActionNotice(`${applicant.name} hozzáadva az eseményhez.`)
  }

  return {
    statusSaving,
    setStatusSaving,
    listingMutatingId,
    setListingMutatingId,
    deletingId,
    setDeletingId,
    confirmDeleteId,
    setConfirmDeleteId,
    confirmArchiveId,
    setConfirmArchiveId,
    archivingId,
    setArchivingId,
    contactSharingId,
    setContactSharingId,
    editingListingId,
    setEditingListingId,
    sharingListing,
    setSharingListing,
    confirmRevokeApplicantId,
    setConfirmRevokeApplicantId,
    shareContactOnAccept,
    setShareContactOnAccept,
    applicantMutationRef,
    listingMutationRef,
    updateShareContactOnAccept,
    deleteListing,
    shareListing,
    archiveListing,
    decide,
    shareCaptainContact,
    addAcceptedApplicantToEvent,
  }
}

export type ListingActions = ReturnType<typeof useListingActions>
