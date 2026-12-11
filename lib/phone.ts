// Telefonszám: számjegyek, szóköz, zárójel, pont, kötőjel, elején egy + jel; 7–15 számjegy.
export function isValidPhoneNumber(value: string) {
  const phone = value.trim()
  const digitCount = phone.replace(/\D/g, "").length
  return /^\+?[0-9\s().-]+$/.test(phone) && digitCount >= 7 && digitCount <= 15
}

export const PHONE_ERROR = "Adj meg egy érvényes telefonszámot (7–15 számjegy)."
