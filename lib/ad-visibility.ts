type AdVisibilityInput = {
  commitment?: string | null
  start_date?: string | null
  end_date?: string | null
}

function todayKey(now = new Date()) {
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, "0")
  const day = String(now.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

// Az utolsó nap, amikor a hirdetés még él: egy alkalomnál a kezdőnap, szezonnál a végdátum.
export function adLastDay(ad: AdVisibilityInput) {
  if (ad.commitment === "egy-verseny") return ad.start_date ?? null
  if (ad.commitment === "szezon") return ad.end_date ?? null
  return null
}

export function isAdVisibleByDate(ad: AdVisibilityInput, now = new Date()) {
  const lastDay = adLastDay(ad)
  return lastDay === null || todayKey(now) <= lastDay
}
