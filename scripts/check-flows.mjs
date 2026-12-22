// A fő folyamatok és a jogosultságok próbája a TESZT adatbázison, ideiglenes fiókokkal. A végén mindent töröl.
//
//   node scripts/check-flows.mjs                           → a helyi szerver (http://localhost:3000)
//   node scripts/check-flows.mjs https://test.matrozkereso.com
//
// A kulcsokat a .env.local fájlból olvassa. Az éles projekten nem indul el. A próbafiókok a Resend
// próbacímeit használják, ezért valódi postafiókba nem megy levél.
import fs from "node:fs"
import { randomUUID } from "node:crypto"
import { createClient } from "@supabase/supabase-js"

const TEST_PROJECT = "wrwzduvkrgofodpnsvgr"
const site = (process.argv[2] ?? "http://localhost:3000").replace(/\/$/, "")
const env = Object.fromEntries(
  fs.readFileSync(".env.local", "utf8").split(/\r?\n/).filter((line) => /^[A-Z_]+=/.test(line)).map((line) => {
    const index = line.indexOf("=")
    return [line.slice(0, index), line.slice(index + 1).replace(/^"|"$/g, "")]
  }),
)
const url = env.NEXT_PUBLIC_SUPABASE_URL
if (!url?.includes(TEST_PROJECT)) throw new Error("A .env.local nem a teszt projektre mutat, ezért nem indulok el.")

// A levelek személyes linkjeit a szerver kulcsával írjuk alá, ugyanúgy, mint az oldal.
process.env.SUPABASE_SERVICE_ROLE_KEY = env.SUPABASE_SERVICE_ROLE_KEY
const { createAnswerToken, createApplicationToken, createSettingsToken } = await import("../lib/mail-links.ts")

const options = { auth: { persistSession: false, autoRefreshToken: false } }
const admin = createClient(url, env.SUPABASE_SERVICE_ROLE_KEY, options)
const stamp = Date.now()
const people = []
const failures = []
let passed = 0

function check(label, ok, detail = "") {
  if (ok) passed += 1
  else failures.push(`${label}${detail ? ` → ${detail}` : ""}`)
  console.log(`${ok ? "  ok   " : "  HIBA "}${label}${ok || !detail ? "" : ` → ${detail}`}`)
}

const describe = (result) => JSON.stringify(result.error ?? result.data ?? result.body ?? null)?.slice(0, 180)

async function createPerson(key, name, role) {
  const email = `delivered+mk-${key}-${stamp}@resend.dev`
  const password = `Aa1-${randomUUID()}`
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true })
  if (error) throw error
  const client = createClient(url, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, options)
  const person = { id: data.user.id, email, name, client, token: "" }
  people.push(person)
  const signIn = await client.auth.signInWithPassword({ email, password })
  if (signIn.error) throw signIn.error
  person.token = signIn.data.session.access_token
  const profile = await client.from("users").upsert(
    { id: person.id, email, full_name: name, phone: "+36 1 000 0000", birthdate: "1990-01-01", role, level: "kezdo" },
    { onConflict: "id", ignoreDuplicates: true },
  )
  if (profile.error) throw profile.error
  return person
}

async function api(person, path, body) {
  const response = await fetch(`${site}${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: { "Content-Type": "application/json", ...(person ? { Authorization: `Bearer ${person.token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  return { status: response.status, body: await response.json().catch(() => null) }
}

const applicationStatus = async (id) => (await admin.from("applications").select("status").eq("id", id).maybeSingle()).data?.status ?? null
const memberStatus = async (boatId, email) =>
  (await admin.from("boat_team_members").select("status").eq("boat_id", boatId).eq("email", email).maybeSingle()).data?.status ?? null
const attendance = async (eventId, userId) =>
  (await admin.from("boat_event_attendees").select("status").eq("event_id", eventId).eq("user_id", userId).maybeSingle()).data?.status ?? null
const must = async (query) => {
  const result = await query
  if (result.error) throw result.error
  return result.data
}

async function run() {
  console.log(`Oldal: ${site}`)
  const captain = await createPerson("kapitany", "Próba Kapitány", "skipper")
  const crew = await createPerson("matroz", "Próba Matróz", "mancsaft")
  const outsider = await createPerson("kivulallo", "Próba Kívülálló", "mancsaft")
  const day = new Date(stamp + 60 * 86_400_000).toISOString().slice(0, 10)

  console.log("\nJelentkezés")
  const boat = await must(captain.client.from("boats").insert([{ name: "Próbahajó (törölhető)", type: "Próba", harbor: "Próba", max_crew_size: 5, team_type: "amator", image_url: null, user_id: captain.id }]).select().single())
  const event = await must(captain.client.from("boat_events").insert({ boat_id: boat.id, title: "Próbaesemény (törölhető)", type: "Edzés", start_date: day, end_date: null, is_one_day: true, location: "Próba", notes: "belső megjegyzés" }).select().single())
  const ad = await must(captain.client.from("ads").insert([{ boat_id: boat.id, user_id: captain.id, event_id: event.id, title: "Próbaesemény (törölhető)", date_text: day, start_date: day, end_date: null, commitment: "egy-verseny", location: "Próba", positions: ["mancsaft"], experience_level: "kezdo", crew_needed: 1, max_applicants: 25 }]).select().single())
  const application = await must(crew.client.from("applications").insert([{ ad_id: ad.id, user_id: crew.id, message: "próba" }]).select("id").single())
  check("a jelentkezés függőben van", (await applicationStatus(application.id)) === "pending")

  const applicantRow = async () => (await api(captain, "/api/applications/applicants", { listingId: ad.id })).body?.applicants?.find((row) => row.userId === crew.id)
  let row = await applicantRow()
  check("a kapitány a függő jelentkező nevét látja, az elérhetőségét nem", row?.name === crew.name && row.phone === null && row.email === null && !("birthdate" in row), JSON.stringify(row))

  const profileVisible = async () => ((await captain.client.from("users").select("id").eq("id", crew.id)).data ?? []).length === 1
  check("a függő jelentkező profilsorát az adatbázis sem adja ki", !(await profileVisible()))

  let result = await api(outsider, "/api/applications/applicants", { listingId: ad.id })
  check("kívülálló nem látja a jelentkezőket", result.status === 403, describe(result))
  result = await api(captain, "/api/crew/people", { userIds: [crew.id, outsider.id] })
  check("a csengőhöz csak a jelentkező nevét kapja meg", result.body?.people?.length === 1 && result.body.people[0].name === crew.name, describe(result))
  result = await api(outsider, "/api/applications/decide", { applicationId: application.id, decision: "reject" })
  check("kívülálló nem dönthet", result.status === 403, describe(result))
  result = await api(captain, "/api/applications/decide", { applicationId: application.id, decision: "reject" })
  check("a kapitány elutasíthat, és levél megy róla", result.status === 200 && result.body.emailSent && (await applicationStatus(application.id)) === "rejected", describe(result))
  result = await api(crew, "/api/applications/withdraw", { applicationId: application.id })
  check("elbírált jelentkezés nem vonható vissza", result.status === 409, describe(result))
  result = await api(captain, "/api/applications/decide", { applicationId: application.id, decision: "reopen" })
  check("az elutasítás visszavonható", result.status === 200 && (await applicationStatus(application.id)) === "pending", describe(result))
  result = await api(captain, "/api/applications/accept", { applicationId: application.id, shareContact: true })
  check("a kapitány elfogadhat, és levél megy róla", result.status === 200 && result.body.emailSent && (await applicationStatus(application.id)) === "accepted", describe(result))
  row = await applicantRow()
  check("elfogadás után a jelentkező elérhetősége is megjelenik", row?.email === crew.email && Boolean(row.phone) && result.body.applicantContact?.email === crew.email, JSON.stringify(row))
  check("és a profilsorát az adatbázis is kiadja", await profileVisible())
  result = await api(captain, "/api/applications/share-contact", { applicationId: application.id })
  check("az elérhetőségről nem megy második levél", result.status === 200 && result.body.emailSent === false, describe(result))

  const added = await captain.client.from("boat_event_attendees").insert({ event_id: event.id, user_id: crew.id, status: "confirmed" }).select("id").maybeSingle()
  check("a kapitány felveheti az eseményre", Boolean(added.data) && (await attendance(event.id, crew.id)) === "confirmed", describe(added))
  result = await api(outsider, "/api/applications/withdraw", { applicationId: application.id })
  check("más nem mondhatja le helyette", result.status === 404, describe(result))
  result = await api(crew, "/api/applications/withdraw", { applicationId: application.id })
  check("az elfogadott jelentkező lemondhatja, a kapitány levelet kap", result.status === 200 && result.body.captainNotified && (await applicationStatus(application.id)) === null, describe(result))
  check("a lemondó lekerül az eseményről", (await attendance(event.id, crew.id)) === null)

  console.log("\nCsapat")
  const second = await must(crew.client.from("applications").insert([{ ad_id: ad.id, user_id: crew.id }]).select("id").single())
  result = await api(captain, "/api/boat-team/add-applicant", { applicationId: second.id })
  check("függő jelentkező nem hívható a csapatba", result.status === 409, describe(result))
  await api(captain, "/api/applications/accept", { applicationId: second.id, shareContact: true })
  await captain.client.from("boat_event_attendees").insert({ event_id: event.id, user_id: crew.id, status: "confirmed" })
  await api(captain, "/api/boat-team/add-applicant", { applicationId: second.id })
  result = await api(outsider, "/api/applications/decide", { applicationId: second.id, decision: "revoke" })
  check("kívülálló nem vonhatja vissza az elfogadást", result.status === 403 && (await applicationStatus(second.id)) === "accepted", describe(result))
  result = await api(captain, "/api/applications/decide", { applicationId: second.id, decision: "revoke" })
  check("a visszavont elfogadásról levél megy", result.status === 200 && result.body.emailSent && (await applicationStatus(second.id)) === "pending", describe(result))
  const revoked = await must(admin.from("applications").select("decided_at, captain_contact_shared_at, captain_contact_email").eq("id", second.id).single())
  check("a csengő tud róla, a megosztott elérhetőség eltűnik", Boolean(revoked.decided_at) && !revoked.captain_contact_shared_at && !revoked.captain_contact_email, JSON.stringify(revoked))
  check("az eseményről is lekerül", (await attendance(event.id, crew.id)) === null)
  row = await applicantRow()
  check("a jelentkező elérhetősége is eltűnik a kapitánynál", row?.status === "pending" && row.phone === null && row.email === null, JSON.stringify(row))
  result = await api(crew, "/api/boat-team/my-invitations")
  check("a csapatmeghívója is megszűnik", !result.body?.invitations?.some((item) => item.boat.id === boat.id) && (await memberStatus(boat.id, crew.email)) === "removed", describe(result))
  result = await api(captain, "/api/applications/decide", { applicationId: second.id, decision: "revoke" })
  check("ami nincs elfogadva, azt nem lehet visszavonni", result.status === 409, describe(result))
  await admin.from("boat_team_invitations").update({ created_at: new Date(stamp - 3_600_000).toISOString() }).eq("boat_id", boat.id)

  await api(captain, "/api/applications/accept", { applicationId: second.id, shareContact: false })
  result = await api(captain, "/api/boat-team/add-applicant", { applicationId: second.id })
  check("az elfogadott jelentkező meghívót kap, nem lesz rögtön tag", result.status === 200 && (await memberStatus(boat.id, crew.email)) === "invited", describe(result))
  result = await api(captain, "/api/boat-team/invite", { boatId: boat.id, email: crew.email })
  check("két percen belül nem megy újabb meghívó", result.status === 429, describe(result))
  result = await api(outsider, "/api/boat-team/invite", { boatId: boat.id, email: outsider.email })
  check("más hajójára nem lehet meghívót küldeni", result.status === 403, describe(result))

  result = await api(crew, "/api/boat-team/my-invitations")
  const token = result.body?.invitations?.find((row) => row.boat.id === boat.id)?.token
  check("a meghívott látja a meghívóját", Boolean(token), describe(result))
  result = await api(outsider, "/api/boat-team/accept", { token })
  check("más nem fogadhatja el", result.status === 403, describe(result))
  result = await api(crew, "/api/boat-team/accept", { token })
  check("a meghívott elfogadhatja", result.status === 200 && (await memberStatus(boat.id, crew.email)) === "active", describe(result))
  result = await api(crew, "/api/events/respond", { eventId: event.id, status: "confirmed" })
  check("a tag válaszolhat az eseményre", result.status === 200 && (await attendance(event.id, crew.id)) === "confirmed", describe(result))
  result = await api(crew, "/api/crew/teams")
  check("a tag látja a csapatát", result.body?.teams?.some((team) => team.boatId === boat.id), describe(result))
  result = await api(outsider, "/api/crew/teams")
  check("a kívülálló nem látja", result.status === 200 && !result.body.teams.some((team) => team.boatId === boat.id), describe(result))
  result = await api(captain, "/api/events/message", { eventId: event.id, groups: ["confirmed"], message: "Próbaüzenet" })
  check("a kapitány üzenhet a résztvevőknek", result.status === 200 && result.body.sent === 1, describe(result))

  const leave = await crew.client.rpc("leave_boat_team", { target_boat_id: boat.id })
  check("a tag kiléphet", !leave.error && (await memberStatus(boat.id, crew.email)) === "removed", describe(leave))
  check("kilépéskor törlődik a válasza", (await attendance(event.id, crew.id)) === null)
  const member = await must(admin.from("boat_team_members").select("id").eq("boat_id", boat.id).eq("user_id", crew.id).single())
  await admin.from("boat_team_invitations").update({ created_at: new Date(stamp - 3_600_000).toISOString() }).eq("boat_id", boat.id)
  result = await api(captain, "/api/boat-team/reactivate", { memberId: member.id })
  check("a korábbi tag meghívót kap, nem kerül vissza magától", result.status === 200 && (await memberStatus(boat.id, crew.email)) === "invited", describe(result))

  console.log("\nMeghívó link")
  const joiner = await createPerson("tag", "Próba Tag", "mancsaft")
  const refused = await createPerson("elutasitott", "Próba Elutasított", "mancsaft")
  result = await api(outsider, "/api/boat-team/link", { boatId: boat.id, action: "create" })
  check("más hajójához nem készíthető link", result.status === 403, describe(result))
  result = await api(captain, `/api/boat-team/link?boatId=${boat.id}`)
  check("eleinte nincs link", result.body?.state === "none", describe(result))
  result = await api(captain, "/api/boat-team/link", { boatId: boat.id, action: "create" })
  const code = result.body?.link?.code
  check("a kapitány linket készít", result.status === 200 && code?.length === 12, describe(result))
  let page = await fetch(`${site}/csatlakozas/${code}`)
  const joinPage = await page.text()
  check("a link belépés nélkül megnyílik, elérhetőség nélkül", page.status === 200 && joinPage.includes("Próbahajó (törölhető)") && !joinPage.includes(captain.email) && !joinPage.includes("+36 1 000 0000"), String(page.status))
  check("a megosztási előnézetben a hajó neve áll", joinPage.includes('property="og:title" content="Csatlakozz a Próbahajó (törölhető) csapatához"'))
  page = await fetch(`${site}/csatlakozas/abcdefghjkmn`)
  check("ismeretlen kódnál nincs hajó", (await page.text()).includes("Ez a meghívó már nem él"))
  result = await api(null, "/api/boat-team/join", { code, request: true })
  check("csatlakozni csak belépve lehet", result.status === 401, describe(result))
  result = await api(joiner, "/api/boat-team/join", { code })
  check("a megnyitás még nem küld kérést", result.body?.status === "none" && (await must(admin.from("boat_join_requests").select("id").eq("boat_id", boat.id))).length === 0, describe(result))
  result = await api(joiner, "/api/boat-team/join", { code, request: true })
  check("a csatlakozás jóváhagyásra vár", result.body?.status === "pending" && (await memberStatus(boat.id, joiner.email)) === null, describe(result))
  const notified = await must(admin.from("boat_join_requests").select("captain_notified_at").eq("boat_id", boat.id).eq("user_id", joiner.id).single())
  check("a kapitány levelet kap róla", Boolean(notified.captain_notified_at))
  await api(refused, "/api/boat-team/join", { code, request: true })
  result = await api(outsider, `/api/boat-team/join-requests?boatId=${boat.id}`)
  check("a kéréseket más nem látja", result.status === 403, describe(result))
  result = await api(captain, `/api/boat-team/join-requests?boatId=${boat.id}`)
  const requestOf = (person) => result.body?.requests?.find((row) => row.userId === person.id)
  const [joinRequest, refusedRequest] = [requestOf(joiner), requestOf(refused)]
  check("a kapitány látja a kéréseket, elérhetőség nélkül", joinRequest?.name === "Próba Tag" && Boolean(refusedRequest) && !JSON.stringify(result.body).includes(joiner.email), describe(result))
  result = await api(outsider, "/api/boat-team/join-requests", { boatId: boat.id, requestIds: [joinRequest.id], decision: "approve" })
  check("más nem vehet fel senkit", result.status === 403 && (await memberStatus(boat.id, joiner.email)) === null, describe(result))
  result = await api(captain, "/api/boat-team/join-requests", { boatId: boat.id, requestIds: [joinRequest.id], decision: "approve" })
  check("a jóváhagyott kérő csapattag lesz", result.status === 200 && result.body.members[0]?.email === joiner.email && (await memberStatus(boat.id, joiner.email)) === "active", describe(result))
  result = await api(captain, "/api/boat-team/join-requests", { boatId: boat.id, requestIds: [refusedRequest.id], decision: "reject" })
  check("a kapitány elutasíthat", result.status === 200 && (await memberStatus(boat.id, refused.email)) === null, describe(result))
  result = await api(refused, "/api/boat-team/join", { code, request: true })
  check("elutasítás után nem küldhető rögtön új kérés", result.body?.status === "rejected", describe(result))
  const notices = await must(admin.from("crew_notices").select("user_id, kind").in("user_id", [joiner.id, refused.id]))
  check("mindketten értesítést kapnak", notices.some((row) => row.user_id === joiner.id && row.kind === "team-approved") && notices.some((row) => row.user_id === refused.id && row.kind === "join-rejected"), JSON.stringify(notices))
  result = await api(joiner, "/api/boat-team/join", { code })
  check("a tagnak a link jelzi, hogy már tag", result.body?.status === "member", describe(result))
  result = await api(captain, "/api/boat-team/join", { code })
  check("a kapitánynak jelzi, hogy ez az ő hajója", result.body?.status === "captain", describe(result))
  await api(captain, "/api/boat-team/link", { boatId: boat.id, action: "disable" })
  result = await api(refused, "/api/boat-team/join", { code })
  check("a kikapcsolt link nem él", result.status === 404, describe(result))

  console.log("\nTalálkozó és levelek")
  const soonDay = new Date(stamp + 2 * 86_400_000).toISOString().slice(0, 10)
  const soon = await must(captain.client.from("boat_events").insert({ boat_id: boat.id, title: "Közeli próba (törölhető)", type: "Edzés", start_date: soonDay, end_date: null, is_one_day: true, location: "Próba", notes: "", meeting_time: "08:00" }).select().single())
  check("az eseménynek lehet találkozója", soon.meeting_time === "08:00:00")
  result = await api(outsider, "/api/events/notify", { boatId: boat.id })
  check("más nem küldhet levelet a csapatnak", result.status === 403, describe(result))
  result = await api(captain, "/api/events/notify", { boatId: boat.id })
  check("a közeli új eseményről azonnal levél megy a tagnak", result.body?.urgent === true && result.body.sent === 1, describe(result))
  result = await api(captain, "/api/events/notify", { boatId: boat.id })
  check("ugyanarról nem megy még egy", result.body?.sent === 0, describe(result))
  result = await api(joiner, "/api/crew/teams")
  check("a tag látja a találkozót", result.body?.teams?.[0]?.events?.some((row) => row.id === soon.id && row.meetingTime === "08:00:00"), describe(result))

  const answerToken = createAnswerToken(joiner.id, soon.id, soonDay)
  result = await api(null, "/api/events/answer", { token: answerToken })
  check("a levél linkje megnyitva még nem válaszol", result.status === 200 && result.body.answer === "open" && (await attendance(soon.id, joiner.id)) === null, describe(result))
  check("a levélből nyíló oldal nem ad ki elérhetőséget", !JSON.stringify(result.body).includes("@") && !JSON.stringify(result.body).includes("+36"))
  result = await api(null, "/api/events/answer", { token: answerToken, answer: "confirmed" })
  check("a gomb belépés nélkül menti a választ", result.body?.answer === "confirmed" && (await attendance(soon.id, joiner.id)) === "confirmed", describe(result))
  const other = result.body.others?.find((row) => row.event.title === "Próbaesemény (törölhető)")
  result = await api(null, "/api/events/answer", { token: other?.token, answer: "declined" })
  check("a másik várakozó eseményre is válaszolhat", result.body?.answer === "declined" && (await attendance(event.id, joiner.id)) === "declined", describe(result))
  result = await api(null, "/api/events/answer", { token: `${answerToken.slice(0, -2)}xx`, answer: "declined" })
  check("módosított linkkel nem lehet válaszolni", result.status === 404 && (await attendance(soon.id, joiner.id)) === "confirmed", describe(result))
  result = await api(null, "/api/events/answer", { token: createAnswerToken(outsider.id, soon.id, soonDay), answer: "confirmed" })
  check("aki nem tag, a linkkel sem válaszolhat", result.status === 403, describe(result))
  result = await api(joiner, "/api/events/respond", { eventId: soon.id, status: "unset" })
  check("a válasz visszavonható", result.status === 200 && (await attendance(soon.id, joiner.id)) === "unset", describe(result))
  check("a tag megtudja, hogy a kapitány levelet kap a lemondásról", result.body?.told === "urgent", describe(result))
  const captainKnows = async () => (await admin.from("event_withdrawals").select("captain_knows").eq("event_id", soon.id).eq("user_id", joiner.id).maybeSingle()).data?.captain_knows ?? null
  check("a levél nem azonnal megy, hogy visszavonható legyen", (await captainKnows()) === false)
  for (let waited = 0; waited < 60 && !(await captainKnows()); waited += 2) await new Promise((resolve) => setTimeout(resolve, 2000))
  check("fél perc múlva a kapitány levelet kap", (await captainKnows()) === true)

  const settingsToken = createSettingsToken(joiner.id)
  result = await api(null, "/api/email-preferences", { token: settingsToken })
  check("alapból mindkét levél jár", result.body?.daily === true && result.body.urgent === true, describe(result))
  result = await api(null, `/api/email-preferences/unsubscribe?token=${settingsToken}&kind=urgent`, {})
  check("a levelező leiratkozás gombja működik", result.status === 200, describe(result))
  result = await api(joiner, "/api/email-preferences", {})
  check("a profilban is kikapcsolva látszik", result.body?.daily === true && result.body.urgent === false, describe(result))
  await must(captain.client.from("boat_events").update({ meeting_time: "07:30" }).eq("id", soon.id).select("id"))
  result = await api(captain, "/api/events/notify", { boatId: boat.id })
  check("aki kikapcsolta, nem kap sürgős levelet", result.body?.urgent === true && result.body.sent === 0, describe(result))
  await api(joiner, "/api/email-preferences", { urgent: true })
  await must(captain.client.from("boat_events").delete().eq("id", soon.id).select("id"))
  result = await api(captain, "/api/events/notify", { boatId: boat.id })
  check("a közeli esemény lemondásáról levél megy", result.body?.sent === 1, describe(result))
  result = await api(null, "/api/events/answer", { token: answerToken, answer: "confirmed" })
  check("a lemondott esemény linkje nem ment választ", result.status === 404, describe(result))
  // Délután 4 és este 10 között ez valóban elindítaná a napi futást, ezért akkor kihagyjuk.
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hourCycle: "h23", timeZone: "Europe/Budapest" }).format(new Date()))
  if (hour < 16 || hour >= 22) {
    result = await api(null, "/api/cron/daily")
    check("a napi futás az idősávján kívül nem indul el", result.body?.skipped === "outside-window", describe(result))
  }

  console.log("\nHirdetés oldala, szerkesztése, és ahogy az eseményét követi")
  const race = await must(captain.client.from("boat_events").insert({ boat_id: boat.id, title: "Próbaverseny (törölhető)", type: "Verseny", start_date: day, end_date: null, is_one_day: true, location: "Próba", notes: "" }).select().single())
  const listing = await must(captain.client.from("ads").insert([{ boat_id: boat.id, user_id: captain.id, event_id: race.id, title: race.title, date_text: day, start_date: day, end_date: null, commitment: "egy-verseny", location: "Próba", positions: ["mancsaft", "jib-trim"], experience_level: "kezdo", crew_needed: 2, max_applicants: 25, captain_note: "Próbaüzenet" }]).select().single())
  const listingPath = `/hirdetes/probaverseny-torolheto-${listing.id.slice(0, 8)}`
  page = await fetch(site + listingPath)
  let html2 = await page.text()
  check("belépés nélkül megnyílik, a kapitánynak csak a keresztnevével", page.status === 200 && html2.includes("Próbaüzenet") && html2.includes("Kapitány") && !html2.includes("Próba Kapitány") && !html2.includes(captain.email), String(page.status))
  check("a megosztás címe a hirdetésé", html2.includes('property="og:title" content="2 főt keresünk: Próbaverseny (törölhető)'))
  page = await fetch(`${site}${listingPath}/kep`)
  check("a megosztási kép elkészül", page.status === 200 && page.headers.get("content-type") === "image/jpeg" && (await page.arrayBuffer()).byteLength > 10_000, `${page.status} ${page.headers.get("content-type")}`)
  const edit = { listingId: listing.id, positions: ["kormanyos"], crewNeeded: 3, beginner: false, note: "Új üzenet", maxApplicants: 10, title: "Hamis cím", location: "Máshol", startDate: "2030-01-01", endDate: "" }
  result = await api(outsider, "/api/listings/update", edit)
  check("más nem szerkesztheti", result.status === 404, describe(result))
  result = await api(captain, "/api/listings/update", edit)
  check("a kapitány szerkeszti; a név, a nap és a hely az eseményé marad", result.status === 200 && result.body.listing.crew_needed === 3 && result.body.listing.title === race.title && result.body.listing.start_date === day && result.body.applicants === 0, describe(result))
  const hopeful = await must(refused.client.from("applications").insert([{ ad_id: listing.id, user_id: refused.id }]).select("id").single())
  const knownDay = async () => (await admin.from("applications").select("known_facts").eq("id", hopeful.id).maybeSingle()).data?.known_facts?.start_date ?? null
  const nextDay = new Date(stamp + 61 * 86_400_000).toISOString().slice(0, 10)
  await must(captain.client.from("boat_events").update({ start_date: nextDay }).eq("id", race.id).select("id"))
  check("az esemény új napja a hirdetésen is átíródik", (await must(admin.from("ads").select("start_date").eq("id", listing.id).single())).start_date === nextDay)
  result = await api(captain, "/api/events/notify", { boatId: boat.id })
  check("a jelentkezőnek írunk róla, de nem azonnal", result.body?.applicants === 1 && (await knownDay()) === day, describe(result))
  for (let waited = 0; waited < 60 && (await knownDay()) === day; waited += 2) await new Promise((resolve) => setTimeout(resolve, 2000))
  check("fél perc múlva megkapja", (await knownDay()) === nextDay, String(await knownDay()))
  const withdrawToken = createApplicationToken(hopeful.id)
  page = await fetch(`${site}/jelentkezes/${withdrawToken}`)
  check("a levél linkje megnyitva még nem von vissza", page.status === 200 && (await applicationStatus(hopeful.id)) === "pending", String(page.status))
  result = await api(null, "/api/applications/withdraw", { token: `${withdrawToken.slice(0, -2)}xx` })
  check("módosított linkkel nem lehet visszalépni", result.status === 404 && (await applicationStatus(hopeful.id)) === "pending", describe(result))
  result = await api(null, "/api/applications/withdraw", { token: withdrawToken })
  check("a gomb belépés nélkül visszavonja", result.status === 200 && (await applicationStatus(hopeful.id)) === null, describe(result))
  await must(captain.client.from("boat_events").delete().eq("id", race.id).select("id"))
  const ended = await must(admin.from("ads").select("is_active, cancelled_at").eq("id", listing.id).single())
  check("az esemény törlésével a hirdetés lezárul", ended.is_active === false && ended.cancelled_at !== null, JSON.stringify(ended))
  html2 = await (await fetch(site + listingPath)).text()
  check("a linkje azt írja, hogy elmarad", html2.includes("Ez az alkalom elmarad"))

  console.log("\nAdatbázis-szabályok")
  const anonymous = createClient(url, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, options)
  for (const [who, client] of [["látogató", anonymous], ["felhasználó", outsider.client]]) {
    const create = await client.rpc("create_boat_team_invitation", { p_boat_id: boat.id, p_inviter_id: captain.id, p_invitee_email: outsider.email, p_invited_name: null, p_expires_in_days: 1 })
    check(`${who} nem hozhat létre meghívót közvetlenül`, create.error?.code === "42501", describe(create))
    const accept = await client.rpc("accept_boat_team_invitation", { p_token: randomUUID(), p_user_id: outsider.id })
    check(`${who} nem fogadhat el meghívót közvetlenül`, accept.error?.code === "42501", describe(accept))
  }
  await admin.from("boat_team_members").update({ status: "active", user_id: crew.id }).eq("id", member.id)
  const self = await outsider.client.from("boat_event_attendees").insert({ event_id: event.id, user_id: outsider.id, status: "confirmed" })
  check("kívülálló nem írhatja fel magát egy eseményre", self.error?.code === "42501", describe(self))
  await crew.client.from("boat_event_attendees").update({ status: "declined" }).eq("event_id", event.id).eq("user_id", captain.id)
  check("tag nem írhatja át más válaszát", (await attendance(event.id, captain.id)) === "confirmed")
  const own = await crew.client.from("boat_event_attendees").insert({ event_id: event.id, user_id: crew.id, status: "confirmed" })
  check("tag a saját válaszát megadhatja", !own.error, describe(own))
  const twice = await crew.client.from("applications").insert([{ ad_id: ad.id, user_id: crew.id }])
  check("egy hirdetésre egyszer lehet jelentkezni", twice.error?.code === "23505", describe(twice))
  await crew.client.rpc("leave_boat_team", { target_boat_id: boat.id })
  await captain.client.from("boat_team_members").update({ status: "active" }).eq("id", member.id)
  check("a kapitány nem teheti vissza a kilépőt beleegyezés nélkül", (await memberStatus(boat.id, crew.email)) === "removed")
  await admin.from("applications").delete().eq("user_id", crew.id)
  const former = await captain.client.from("users").select("phone").eq("id", crew.id)
  check("a kilépett tag elérhetősége nem látszik a kapitánynak", former.data?.length === 0, describe(former))
  const names = await anonymous.from("public_profiles").select("full_name")
  check("a kapitányok teljes neve nem nyilvános", Boolean(names.error), describe(names))
  const withdrawals = await captain.client.from("event_withdrawals").select("id")
  check("a lemondások naplója kívülről zárt", withdrawals.error?.code === "42501", describe(withdrawals))
  const html = await outsider.client.storage.from("boats").upload(`boats/${outsider.id}-proba.html`, new Blob(["x"], { type: "text/html" }), { contentType: "text/html" })
  check("hajóképnek csak kép tölthető fel", Boolean(html.error), describe(html))

  console.log("\nFióktörlés")
  const pixel = new Blob([Buffer.from("UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA", "base64")], { type: "image/webp" })
  await must(captain.client.storage.from("avatars").upload(`avatars/${captain.id}-regi.webp`, pixel, { contentType: "image/webp" }))
  await must(captain.client.storage.from("avatars").upload(`avatars/${captain.id}-uj.webp`, pixel, { contentType: "image/webp" }))
  await must(captain.client.storage.from("boats").upload(`boats/${captain.id}-hajo.webp`, pixel, { contentType: "image/webp" }))
  await admin.from("test_feedback").insert({ message: "próba", user_id: captain.id, user_email: captain.email })
  result = await api(captain, "/api/account/delete", {})
  check("a fiók törölhető", result.status === 200, describe(result))
  const left = await Promise.all([
    admin.from("users").select("id").eq("id", captain.id),
    admin.from("boats").select("id").eq("user_id", captain.id),
    admin.from("ads").select("id").eq("user_id", captain.id),
    admin.from("boat_events").select("id").eq("id", event.id),
    admin.from("test_feedback").select("id").eq("user_id", captain.id),
    admin.from("boat_invite_links").select("id").eq("boat_id", boat.id),
    admin.from("boat_join_requests").select("id").eq("boat_id", boat.id),
    admin.storage.from("avatars").list("avatars", { search: captain.id }),
    admin.storage.from("boats").list("boats", { search: captain.id }),
  ])
  check("nem marad utána adat és kép", left.every((row) => !row.error && row.data.length === 0), left.map((row) => row.data?.length ?? "hiba").join(", "))
  result = await api(captain, "/api/crew/teams")
  check("a törölt fiókkal nem lehet belépni", result.status === 401, describe(result))
}

async function cleanUp() {
  const ids = people.map((person) => person.id)
  if (ids.length === 0) return
  const { data: ads } = await admin.from("ads").select("id").in("user_id", ids)
  if (ads?.length) await admin.from("applications").delete().in("ad_id", ads.map((row) => row.id))
  await admin.from("ads").delete().in("user_id", ids)
  const { data: boats } = await admin.from("boats").select("id").in("user_id", ids)
  await admin.from("boats").delete().in("user_id", ids)
  for (const bucket of ["avatars", "boats"]) {
    for (const id of ids) {
      const { data } = await admin.storage.from(bucket).list(bucket, { search: id })
      if (data?.length) await admin.storage.from(bucket).remove(data.map((file) => `${bucket}/${file.name}`))
    }
  }
  // A változásnaplónak nincs külső kulcsa, ezért a próbahajó sorait külön töröljük. A hajóval együtt törölt
  // események sorában már nincs ott a hajó neve, azokat az azonosító alapján.
  if (boats?.length) await admin.from("event_updates").delete().in("boat_id", boats.map((row) => row.id))
  await admin.from("event_updates").delete().eq("boat_name", "Próbahajó (törölhető)")
  await admin.from("users").delete().in("id", ids)
  for (const id of ids) await admin.auth.admin.deleteUser(id)
  const { count } = await admin.from("users").select("id", { count: "exact", head: true }).in("id", ids)
  console.log(`\nTakarítás: ${count === 0 ? "kész" : `${count} próbafiók megmaradt`}`)
}

try {
  await run()
} catch (error) {
  failures.push(`megszakadt: ${error?.message ?? error}`)
  console.error("\nMEGSZAKADT:", error)
} finally {
  await cleanUp()
}
console.log(`\n${passed} rendben, ${failures.length} hiba`)
if (failures.length > 0) process.exitCode = 1
