// A GitHub macOS-gépén minden iOS-építés új „Apple Development” tanúsítványt kér (az automatikus aláírás az archiváláshoz),
// mert a gép kulcstartója minden futásnál üres. A régiek kulcsa a futással elveszett, így használhatatlanok, de a fiók
// korlátjába (10) beszámítanak: ha betelik, az archiválás „Your account has reached the maximum number of certificates”
// hibával áll le. Ez a szkript az archiválás előtt visszavonja a korábbi futások által készített fejlesztői tanúsítványokat.
//
// Csak azokat, amelyek neve „Created via API” (vagyis API-kulccsal készültek), és legalább 60 perce jöttek létre (egy
// párhuzamosan futó építés friss tanúsítványát nem bántja). A terjesztési tanúsítványt (Distribution Managed) és a
// kiadott buildeket nem érinti.
//
// Használat: ASC_KEY_ID=… ASC_ISSUER_ID=… node revoke-ci-dev-certs.mjs <AuthKey.p8 útvonala>
import { createPrivateKey, sign } from "node:crypto"
import { readFileSync } from "node:fs"

const API = "https://api.appstoreconnect.apple.com/v1"
const MIN_AGE_MS = 60 * 60 * 1000

function base64url(input) {
  return Buffer.from(input).toString("base64url")
}

function token(keyId, issuerId, p8) {
  const now = Math.floor(Date.now() / 1000)
  const header = base64url(JSON.stringify({ alg: "ES256", kid: keyId, typ: "JWT" }))
  const payload = base64url(JSON.stringify({ iss: issuerId, iat: now, exp: now + 600, aud: "appstoreconnect-v1" }))
  const signature = sign("sha256", Buffer.from(`${header}.${payload}`), {
    key: createPrivateKey(p8),
    dsaEncoding: "ieee-p1363",
  })
  return `${header}.${payload}.${base64url(signature)}`
}

async function main() {
  const [keyPath] = process.argv.slice(2)
  const keyId = process.env.ASC_KEY_ID
  const issuerId = process.env.ASC_ISSUER_ID
  if (!keyPath || !keyId || !issuerId) throw new Error("Kell: ASC_KEY_ID, ASC_ISSUER_ID és a .p8 útvonala.")

  const auth = { Authorization: `Bearer ${token(keyId, issuerId, readFileSync(keyPath, "utf8"))}` }
  const url = `${API}/certificates?filter[certificateType]=DEVELOPMENT,IOS_DEVELOPMENT&limit=200`
  const response = await fetch(url, { headers: auth })
  if (!response.ok) throw new Error(`A tanúsítványok listája nem jött le: ${response.status} ${await response.text()}`)
  const { data } = await response.json()

  const now = Date.now()
  let revoked = 0
  for (const cert of data) {
    const { name = "", displayName = "", expirationDate } = cert.attributes ?? {}
    if (!/Created via API/i.test(`${name} ${displayName}`)) continue
    // A fejlesztői tanúsítvány egy évig él: a létrehozás ideje a lejárat mínusz egy év.
    const expires = new Date(expirationDate)
    const created = new Date(expires)
    created.setFullYear(created.getFullYear() - 1)
    if (Number.isNaN(created.getTime()) || now - created.getTime() < MIN_AGE_MS) continue

    const deleted = await fetch(`${API}/certificates/${cert.id}`, { method: "DELETE", headers: auth })
    if (deleted.ok || deleted.status === 404) {
      revoked += 1
    } else {
      console.log(`::warning::A(z) ${cert.id} tanúsítvány visszavonása nem sikerült: ${deleted.status}`)
    }
  }
  console.log(`Fejlesztői tanúsítványok: ${data.length}, visszavonva (korábbi építésekből): ${revoked}.`)
}

main().catch((error) => {
  // Ne állítsa meg az építést: ha a korlát nincs betelve, az archiválás e nélkül is lefut.
  console.log(`::warning::${error.message}`)
})
