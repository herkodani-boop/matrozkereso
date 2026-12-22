# A Google Playre feltöltendő, aláírt éles csomag (AAB). Te futtatod, saját PowerShell-ablakban:
#   powershell -ExecutionPolicy Bypass -File mobile\scripts\android-release.ps1
# Először létrehozza a feltöltési kulcsot (a repón kívül), utána már csak a jelszavát kéri. A jelszó nem kerül
# fájlba: csak ennek a futásnak a környezetében él. A kulcsfájlt és a jelszót mentsd el (jelszókezelő, másolat).
$ErrorActionPreference = "Stop"

$mobile = Split-Path -Parent $PSScriptRoot
$env:JAVA_HOME = "$env:LOCALAPPDATA\MatrozDev\jdk-21.0.13.1+2"
$keytool = "$env:JAVA_HOME\bin\keytool.exe"
$keyDir = "$env:USERPROFILE\matrozkereso-kulcsok"
$store = "$keyDir\upload.jks"
$outDir = "$env:USERPROFILE\Downloads\bolti-anyag\android"

if (-not (Test-Path $keytool)) { throw "Nincs meg a JDK: $env:JAVA_HOME" }
New-Item -ItemType Directory -Force $keyDir, $outDir | Out-Null
$isNew = -not (Test-Path $store)

function Read-Secret($prompt) {
  $secure = Read-Host $prompt -AsSecureString
  return (New-Object System.Net.NetworkCredential("", $secure)).Password
}

if ($isNew) {
  Write-Host "Uj feltoltesi kulcs keszul: $store"
  $password = Read-Secret "Adj meg egy uj jelszot (legalabb 8 karakter, ekezet nelkul)"
  if ($password.Length -lt 8) { throw "A jelszo legalabb 8 karakter legyen." }
  if ($password -cne (Read-Secret "Ugyanaz meg egyszer")) { throw "A ket jelszo nem egyezik." }
} else {
  $password = Read-Secret "A feltoltesi kulcs jelszava"
}

$env:MATROZ_UPLOAD_PASSWORD = $password
$env:MATROZ_UPLOAD_STORE = $store
try {
  if ($isNew) {
    & $keytool -genkeypair -keystore $store -storetype PKCS12 -alias upload -keyalg RSA -keysize 4096 `
      -validity 10000 -dname "CN=Matrozkereso, C=HU" -storepass:env MATROZ_UPLOAD_PASSWORD -keypass:env MATROZ_UPLOAD_PASSWORD
    if ($LASTEXITCODE -ne 0) { throw "A kulcs nem keszult el." }
  }

  # A nyilvanos ujjlenyomatok (nem titkosak): ez a jelszot is ellenorzi, meg a hosszu epites elott.
  $list = & $keytool -list -v -keystore $store -alias upload -storepass:env MATROZ_UPLOAD_PASSWORD
  if ($LASTEXITCODE -ne 0) { throw "A kulcs nem nyithato meg (hibas jelszo?)." }
  $list | Select-String "SHA1:|SHA256:" | ForEach-Object { $_.Line.Trim() } | Set-Content "$outDir\feltoltesi-kulcs-ujjlenyomat.txt" -Encoding ascii

  Push-Location $mobile
  try {
    & npm.cmd run sync
    if ($LASTEXITCODE -ne 0) { throw "A szinkron nem sikerult." }
    Set-Location "$mobile\android"
    # --no-daemon: ne maradjon a hatterben olyan folyamat, amelyik ismeri a jelszot.
    & .\gradlew.bat --no-daemon --console=plain bundleElesRelease
    if ($LASTEXITCODE -ne 0) { throw "Az epites nem sikerult." }
  } finally {
    Pop-Location
  }

  $aab = "$mobile\android\app\build\outputs\bundle\elesRelease\app-eles-release.aab"
  Copy-Item $aab "$outDir\matrozkereso-eles.aab" -Force
  & "$env:JAVA_HOME\bin\jarsigner.exe" -verify "$outDir\matrozkereso-eles.aab" | Select-Object -First 3
  Write-Host ""
  Write-Host "Kesz: $outDir\matrozkereso-eles.aab" -ForegroundColor Green
  Write-Host "A kulcsot mentsd el masolatban is: $store"
} finally {
  Remove-Item Env:\MATROZ_UPLOAD_PASSWORD, Env:\MATROZ_UPLOAD_STORE -ErrorAction SilentlyContinue
  $password = $null
}
