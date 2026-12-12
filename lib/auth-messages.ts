// A Supabase bejelentkezési hibái angolul érkeznek; a felhasználó ezeket látja helyettük.
const MESSAGES: Record<string, string> = {
  user_already_exists: "Ezzel az e-mail-címmel már van fiók. Jelentkezz be, vagy kérj új jelszót.",
  email_exists: "Ezzel az e-mail-címmel már van fiók. Jelentkezz be, vagy kérj új jelszót.",
  invalid_credentials: "Hibás e-mail-cím vagy jelszó.",
  email_not_confirmed: "Még nem erősítetted meg az e-mail-címedet. Nézd meg a leveleidet.",
  email_address_invalid: "Ez az e-mail-cím nem használható. Ellenőrizd, hogy jól írtad-e.",
  email_address_not_authorized: "Erre az e-mail-címre most nem tudunk levelet küldeni.",
  weak_password: "A jelszó túl gyenge. Legyen legalább 8 karakter, betűvel és számmal.",
  same_password: "Az új jelszó nem egyezhet meg a régivel.",
  over_email_send_rate_limit: "Most túl sok levelet küldtünk. Próbáld újra egy óra múlva.",
  over_request_rate_limit: "Túl sok próbálkozás. Várj pár percet, és próbáld újra.",
  signup_disabled: "A regisztráció most nem érhető el.",
  user_banned: "Ez a fiók le van tiltva. Kérdésed van? Írj a matrozkereso@gmail.com címre.",
  otp_expired: "A link lejárt vagy már felhasználták. Kérj újat.",
  session_not_found: "Lejárt a bejelentkezésed. Jelentkezz be újra.",
  session_expired: "Lejárt a bejelentkezésed. Jelentkezz be újra.",
  reauthentication_needed: "A módosításhoz jelentkezz be újra.",
}

// Régebbi vagy kód nélküli hibák: a szövegükből ismerjük fel őket.
const PATTERNS: [RegExp, string][] = [
  [/already (been )?registered|already exists/i, MESSAGES.user_already_exists],
  [/invalid login credentials/i, MESSAGES.invalid_credentials],
  [/email not confirmed/i, MESSAGES.email_not_confirmed],
  [/rate limit/i, MESSAGES.over_request_rate_limit],
  [/password should/i, MESSAGES.weak_password],
  [/failed to fetch|network|load failed/i, "Nincs kapcsolat a szerverrel. Ellenőrizd az internetet, és próbáld újra."],
]

function errorParts(error: unknown) {
  const { code, message } = (error && typeof error === "object" ? error : {}) as { code?: unknown; message?: unknown }
  return { code, text: typeof message === "string" ? message : "" }
}

// Ugyanarra a címre a Supabase percenként egy levelet enged: „…you can only request this after 42 seconds.” → 42
export function authRetryAfterSeconds(error: unknown): number | null {
  const seconds = /only request this after (\d+) seconds?/i.exec(errorParts(error).text)?.[1]
  return seconds ? Number(seconds) : null
}

// Rossz jelszó vagy nem létező fiók: a Supabase a kettőt szándékosan nem különbözteti meg.
export function isWrongLogin(error: unknown) {
  const { code, text } = errorParts(error)
  return code === "invalid_credentials" || /invalid login credentials/i.test(text)
}

export function authErrorMessage(error: unknown, fallback = "Valami hiba történt. Próbáld újra."): string {
  const { code, text } = errorParts(error)

  const waitSeconds = authRetryAfterSeconds(error)
  if (waitSeconds) return `Biztonsági okokból csak ${waitSeconds} másodperc múlva próbálhatod újra.`
  if (typeof code === "string" && MESSAGES[code]) return MESSAGES[code]
  return PATTERNS.find(([pattern]) => pattern.test(text))?.[1] ?? fallback
}

// Megerősítő levél mellett a Supabase a foglalt címre is sikert jelez, hogy ne lehessen címeket próbálgatni.
// Ilyenkor üres az identities lista, és levél sem megy ki, ezért külön kell szólni.
export function isExistingAccount(user: { identities?: unknown[] | null } | null | undefined) {
  return Array.isArray(user?.identities) && user.identities.length === 0
}
