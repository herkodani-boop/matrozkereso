import { after, NextResponse, type NextRequest } from "next/server"
import { apiError, readJsonBody, readUuid, requireUser } from "@/lib/api-request"
import { placeName } from "@/lib/event-format"
import { checkListingForm, listingDateText, readListingForm, toCommitment } from "@/lib/listing"
import { scheduleListingLetters } from "@/lib/listing-letters"
import { moderate } from "@/lib/moderation"
import { findProfanity, PROFANITY_ERROR } from "@/lib/profanity"

// Ha változik a nap vagy a helyszín, a jelentkezők levele fél perccel a mentés után megy ki.
export const maxDuration = 60

// A kapitány szerkeszti a hirdetését. Az eseményhez tartozó hirdetés neve, napja és helyszíne az eseményből jön, azt itt
// nem lehet átírni.
export async function POST(request: NextRequest) {
  const auth = await requireUser(request, "A szerkesztéshez be kell jelentkezned.")
  if (auth.response) return auth.response
  const { user, adminClient } = auth.context

  const body = await readJsonBody(request)
  const listingId = readUuid(body?.listingId)
  if (!body || !listingId) return apiError("Érvénytelen kérés.", 400)

  const { data: ad, error: loadError } = await adminClient
    .from("ads")
    .select("id, boat_id, event_id, commitment, start_date, end_date, experience_level, is_active, location")
    .eq("id", listingId)
    .eq("user_id", user.id)
    .eq("is_deleted", false)
    .maybeSingle()
  if (loadError) {
    console.error("Szerkesztés: hirdetés lekérdezési hiba:", loadError)
    return apiError("A hirdetést most nem sikerült betölteni. Próbáld újra.", 500)
  }
  if (!ad) return apiError("Ez a hirdetés nem található, vagy nem a tiéd.", 404)
  if (!ad.is_active) return apiError("Ezt a hirdetést közben lezárták, már nem szerkeszthető.", 409)

  const form = readListingForm(body)
  const errors = checkListingForm(form, ad)
  if (Object.keys(errors).length > 0) return NextResponse.json({ error: "Nézd át a megjelölt mezőket.", errors }, { status: 400 })
  if (findProfanity(form.title, form.location, form.note)) return NextResponse.json({ error: PROFANITY_ERROR, errors: {} }, { status: 400 })

  const endDate = form.endDate && (toCommitment(ad.commitment) === "szezon" || form.endDate !== form.startDate) ? form.endDate : null
  const { data: saved, error: saveError } = await adminClient
    .from("ads")
    .update({
      positions: form.positions,
      crew_needed: form.crewNeeded,
      // A régi „profi” szint megmarad, amíg a kapitány nem teszi kezdőbaráttá.
      experience_level: form.beginner ? "kezdo" : ad.experience_level === "profi" ? "profi" : "halado",
      captain_note: form.note || null,
      // A jelentkezői korlátot (max_applicants) nem írjuk: az új hirdetés korlátlan, a régiek korlátja marad.
      ...(ad.event_id
        ? {}
        : { title: form.title, location: placeName(form.location, ad.location), start_date: form.startDate, end_date: endDate, date_text: listingDateText(form.startDate, endDate) }),
    })
    .eq("id", listingId)
    .eq("is_active", true)
    .select("*")
    .maybeSingle()
  if (saveError) {
    console.error("Hirdetés szerkesztési hiba:", saveError)
    return apiError("A hirdetést most nem sikerült menteni. Próbáld újra.", 500)
  }
  if (!saved) return apiError("Ezt a hirdetést közben lezárták, már nem szerkeszthető.", 409)

  // Claude a háttérben megnézi az új szöveget (lib/moderation.ts).
  const deadline = Date.now() + 55_000
  after(() => moderate(adminClient, "listing", listingId, { deadline }))

  return NextResponse.json({ ok: true, listing: saved, applicants: await scheduleListingLetters(adminClient, String(ad.boat_id)) })
}
