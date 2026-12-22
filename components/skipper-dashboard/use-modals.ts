"use client"

import { useState } from "react"
import type { EventItem } from "@/components/skipper-dashboard/types"

export function useModals() {
  const [modalOpen, setModalOpen] = useState(false)
  const [modalView, setModalView] = useState<"boat" | "listing">("listing")
  const [listingPrefill, setListingPrefill] = useState<{
    eventId?: string
    title?: string
    location?: string
    startDate?: string
    endDate?: string
    oneDay?: boolean
  } | null>(null)
  const [nonce, setNonce] = useState(0)
  const [isBoatModalOpen, setIsBoatModalOpen] = useState(false)
  const [boatModalMode, setBoatModalMode] = useState<"create" | "edit">("create")
  const [isDeleteBoatOpen, setIsDeleteBoatOpen] = useState(false)

  function openModal(
    view: "boat" | "listing",
    prefill: {
      eventId?: string
      title?: string
      location?: string
      startDate?: string
      endDate?: string
      oneDay?: boolean
    } | null = null,
  ) {
    setListingPrefill(view === "listing" ? prefill : null)
    setModalView(view)
    setNonce((n) => n + 1)
    setModalOpen(true)
  }

  function openListingModalFromEvent(event: EventItem) {
    openModal("listing", {
      eventId: event.id,
      title: event.title,
      location: event.location,
      startDate: event.startDate,
      endDate: event.endDate,
      oneDay: event.oneDay,
    })
  }

  return {
    modalOpen,
    setModalOpen,
    modalView,
    setModalView,
    listingPrefill,
    setListingPrefill,
    nonce,
    setNonce,
    isBoatModalOpen,
    setIsBoatModalOpen,
    boatModalMode,
    setBoatModalMode,
    isDeleteBoatOpen,
    setIsDeleteBoatOpen,
    openModal,
    openListingModalFromEvent,
  }
}

export type Modals = ReturnType<typeof useModals>
