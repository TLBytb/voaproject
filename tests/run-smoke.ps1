# Lance le test de fumée de l'interface dans Chrome headless, vérifie que la
# page réelle (index.html) s'affiche, puis contrôle les ressources de la PWA.
# Nécessite le serveur local :  http://localhost:8765/
# Usage : powershell -NoProfile -ExecutionPolicy Bypass -File tests\run-smoke.ps1

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot

$chrome = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
if (-not (Test-Path $chrome)) { $chrome = "${env:ProgramFiles}\Google\Chrome\Application\chrome.exe" }
if (-not (Test-Path $chrome)) { $chrome = "$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe" }
if (-not (Test-Path $chrome)) { Write-Host '[FAIL] Chrome introuvable.'; exit 2 }

$base = 'http://localhost:8765'

function Read-SharedText {
  param([string]$Path, [int]$Retries = 15)
  for ($i = 0; $i -lt $Retries; $i++) {
    try {
      $fs = New-Object System.IO.FileStream(
        $Path, [System.IO.FileMode]::Open, [System.IO.FileAccess]::Read,
        [System.IO.FileShare]::ReadWrite)
      $sr = New-Object System.IO.StreamReader($fs, [Text.Encoding]::UTF8)
      $text = $sr.ReadToEnd()
      $sr.Close(); $fs.Close()
      return $text
    } catch {
      Start-Sleep -Milliseconds 250
    }
  }
  return $null
}

function Invoke-ChromeDump {
  param([string]$Url, [string]$Tag, [int]$TimeoutMs = 90000,
        [string]$Size = '420,900')

  $profile  = Join-Path $env:TEMP "voa-profile-$Tag"
  $outFile  = Join-Path $env:TEMP "voa-dump-$Tag.html"
  $errFile  = Join-Path $env:TEMP "voa-dump-$Tag.err"
  Remove-Item $profile -Recurse -Force -ErrorAction SilentlyContinue
  Remove-Item $outFile, $errFile -Force -ErrorAction SilentlyContinue

  $arguments = @(
    '--headless', '--disable-gpu', '--no-sandbox',
    '--no-first-run', '--no-default-browser-check', '--disable-extensions',
    '--disable-background-timer-throttling', '--disable-breakpad',
    '--mute-audio',
    "--user-data-dir=$profile",
    '--virtual-time-budget=6000',
    "--window-size=$Size",
    '--dump-dom', $Url
  )

  $p = Start-Process -FilePath $chrome -ArgumentList $arguments -NoNewWindow -PassThru `
                     -RedirectStandardOutput $outFile -RedirectStandardError $errFile
  $exited = $p.WaitForExit($TimeoutMs)
  if (-not $exited) { try { $p.Kill() } catch { } }

  $html = ''
  if (Test-Path $outFile) {
    # Chrome peut relâcher le fichier un peu après la fin du processus.
    for ($i = 0; $i -lt 24 -and $html -notmatch '</html>'; $i++) {
      $text = Read-SharedText -Path $outFile -Retries 1
      if ($null -ne $text -and $text.Length -gt 0) { $html = $text }
      if ($html -notmatch '</html>') { Start-Sleep -Milliseconds 250 }
    }
  }

  Remove-Item $profile -Recurse -Force -ErrorAction SilentlyContinue
  Remove-Item $outFile, $errFile -Force -ErrorAction SilentlyContinue

  if (-not $exited) { return $null }
  return $html
}

function Un-Html([string]$s) {
  return $s -replace '&lt;', '<' -replace '&gt;', '>' -replace '&quot;', '"' `
            -replace '&#39;', "'" -replace '&amp;', '&'
}

# ---------------------------------------------------------------- ressources
$failures = 0
$resources = @('/index.html', '/manifest.webmanifest', '/sw.js',
               '/css/styles.css', '/js/rotation.js', '/js/holidays.js',
               '/js/store.js', '/js/app.js',
               '/icons/icon.svg', '/icons/icon-192.png', '/icons/icon-512.png',
               '/icons/icon-maskable-512.png', '/icons/apple-touch-icon.png')
$missing = @()
foreach ($r in $resources) {
  try {
    $resp = Invoke-WebRequest -Uri ($base + $r) -UseBasicParsing -TimeoutSec 5
    if ($resp.StatusCode -ne 200) { $missing += "$r -> $($resp.StatusCode)" }
  } catch { $missing += "$r -> KO" }
}
if ($missing.Count -eq 0) {
  Write-Host "[OK]   Ressources de la PWA servies en HTTP 200 -- $($resources.Count)/$($resources.Count)"
} else {
  Write-Host "[FAIL] Ressources de la PWA -- $($missing -join ', ')"
  $failures++
}

# ------------------------------------------------------------ index.html
$dom = Invoke-ChromeDump -Url ($base + '/index.html') -Tag 'app'
if ($null -eq $dom) {
  Write-Host '[FAIL] Chrome: rendu de index.html interrompu (delai depasse)'
  $failures++
} else {
  $ok = $true
  $detail = ''

  if ($dom -match '(?s)<main id="view"[^>]*>(.*?)</main>') {
    $len = $Matches[1].Length
    if ($len -lt 1000) { $ok = $false; $detail = "vue vide ou trop courte ($len)" }
    else { $detail = "$len caracteres" }
  } else {
    $ok = $false; $detail = 'balise main#view absente'
  }

  if ($ok -and $dom -match '(?s)<div class="brand-sub" id="brand-sub"[^>]*>(.*?)</div>') {
    $sub = (Un-Html $Matches[1]).Trim()
    if ($sub -eq '') { $ok = $false; $detail = "sous-titre de l'entete vide" }
    else { $detail += " / entete: $sub" }
  }

  if ($ok -and $dom -notmatch 'data-act="openDay"') {
    $ok = $false; $detail = 'aucune case cliquable dans le calendrier'
  }

  if ($ok) {
    Write-Host "[OK]   index.html sert et affiche le calendrier  -- $detail"
  } else {
    Write-Host "[FAIL] index.html -- $detail"
    $failures++
  }
}

# ------------------------------------------------- test du viewport 420 px
$vpHtml = Invoke-ChromeDump -Url ($base + '/tests/mobile.html') -Tag 'vp'
if ($null -eq $vpHtml -or $vpHtml -notmatch '<pre id="out"') {
  Write-Host '[FAIL] Mesure du viewport 420 px : pas de bilan.'
  $failures++
} else {
  $null = $vpHtml -match '(?s)<pre id="out"[^>]*>(.*?)</pre>'
  $vpReport = Un-Html $Matches[1]
  Write-Host ''
  Write-Host '--- Rendu mobile 420 px ---'
  Write-Host $vpReport
  Write-Host ''
  $failures += ([regex]::Matches($vpReport, '\[FAIL\]')).Count
}

# ------------------------------------------------- mise en page bureau 1160 px
$lpHtml = Invoke-ChromeDump -Url ($base + '/tests/layout.html') -Tag 'layout' -Size '1180,1052'
if ($null -eq $lpHtml -or $lpHtml -notmatch '<pre id="out"') {
  Write-Host '[FAIL] Mesure de la mise en page bureau : pas de bilan.'
  $failures++
} else {
  $null = $lpHtml -match '(?s)<pre id="out"[^>]*>(.*?)</pre>'
  $lpReport = Un-Html $Matches[1]
  Write-Host ''
  Write-Host '--- Rendu bureau 1160 px ---'
  Write-Host $lpReport
  Write-Host ''
  $failures += ([regex]::Matches($lpReport, '\[FAIL\]')).Count
}

# --------------------------------------------------------- test de fumée
$html = Invoke-ChromeDump -Url ($base + '/tests/smoke.html') -Tag 'smoke'

if ($null -eq $html -or $html -notmatch '<pre id="out"') {
  Write-Host '[FAIL] La page de test n a pas produit de bilan.'
  if ($html) {
    Write-Host '--- DOM recu (500 premiers caracteres) ---'
    Write-Host $html.Substring(0, [Math]::Min(500, $html.Length))
  }
  exit 3
}

$null = $html -match '(?s)<pre id="out"[^>]*>(.*?)</pre>'
$report = Un-Html $Matches[1]

Write-Host ''
Write-Host $report
Write-Host ''

$failed = ([regex]::Matches($report, '\[FAIL\]')).Count
$failures += $failed

if ($failures -gt 0) { exit 1 }
exit 0
