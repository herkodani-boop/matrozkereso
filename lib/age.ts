export const MINIMUM_AGE = 18
export const MINIMUM_AGE_MESSAGE = `A Matrózkeresőt csak ${MINIMUM_AGE} év felettiek használhatják.`

// Betöltött évek száma egy YYYY-MM-DD születési dátumból; null, ha a dátum nem értelmezhető.
export function ageOn(birthdate: string, now = new Date()): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(birthdate)
  if (!match) return null
  const [year, month, day] = match.slice(1).map(Number)
  const hadBirthday = now.getMonth() + 1 > month || (now.getMonth() + 1 === month && now.getDate() >= day)
  return now.getFullYear() - year - (hadBirthday ? 0 : 1)
}

// A születési dátum hibája regisztrációkor és a profilban, vagy null, ha rendben van.
export function birthdateError(birthdate: string, now = new Date()): string | null {
  if (!birthdate) return "A születési dátum megadása kötelező."
  const age = ageOn(birthdate, now)
  if (age === null || age > 120) return "Adj meg egy érvényes születési dátumot."
  if (age < 0) return "A születési dátum nem lehet a jövőben."
  return age < MINIMUM_AGE ? MINIMUM_AGE_MESSAGE : null
}
