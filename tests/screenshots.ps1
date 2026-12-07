# Captures d'écran de l'application (clair + sombre, mobile + bureau).
# Usage : powershell -NoProfile -ExecutionPolicy Bypass -File tests\screenshots.ps1

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$shots = Join-Path $root 'tests\shots'
if (-not (Test-Path $shots)) { New-Item -ItemType Directory -Path $shots | Out-Null }

$chrome = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
if (-not (Test-Path $chrome)) { $chrome = "${env:ProgramFiles}\Google\Chrome\Application\chrome.exe" }
if (-not (Test-Path $chrome)) { $chrome = "$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe" }

# Pages à thème forcé : même index.html, préférence posée avant le démarrage.
# Elles vivent dans tests/ donc on ajoute <base href="/"> pour que tous les
# liens relatifs restent résolus depuis la racine de l'application.
$src = [IO.File]::ReadAllText((Join-Path $root 'index.html'), [Text.Encoding]::UTF8)
$baseTag = '<meta charset="utf-8"><base href="/">'

function New-ThemedPage {
  param([string]$Theme, [string]$File)
  $inject = '<script>try{localStorage.setItem(''voa-planning-v1'',' +
            "JSON.stringify({version:1,prefs:{theme:'$Theme'}}));}catch(e){}</script>"
  $html = $src -replace '<meta charset="utf-8">', $baseTag
  # Chrome headless fige les animations CSS : sans cela la capture est prise
  # pendant l'apparition et les cases du calendrier restent transparentes.
  # Le bandeau d'installation dépend d'un événement aléatoire de Chrome :
  # on le bloque ici pour que deux captures soient identiques.
  $html = $html -replace '(<script src="js/app\.js"></script>)',
          ('<style>*{animation:none!important;transition:none!important}</style>' +
           '<script>window.addEventListener(''beforeinstallprompt'',' +
           'function(e){e.stopImmediatePropagation();},true);</script>' +
           $inject + '$1')
  [IO.File]::WriteAllText((Join-Path $root ("tests\" + $File)), $html,
                          (New-Object Text.UTF8Encoding($false)))
}

New-ThemedPage -Theme 'light' -File 'shot-light.html'
New-ThemedPage -Theme 'dark'  -File 'shot-dark.html'

function Shoot {
  param([string]$Url, [string]$Out, [int]$W, [int]$H)
  $tag = [Guid]::NewGuid().ToString('N')
  $profile = Join-Path $env:TEMP "voa-shot-$tag"
  $errFile = Join-Path $env:TEMP "voa-shot-$tag.err"
  $outFile = Join-Path $env:TEMP "voa-shot-$tag.out"
  $ud = "--user-data-dir=$profile"
  $sz = "--window-size=$W,$H"
  $out2 = "--screenshot=$Out"
  # On supprime l'ancien fichier : sinon une capture non écrite passerait pour
  # une réussite en conservant l'image du tour précédent.
  Remove-Item $Out -Force -ErrorAction SilentlyContinue
  $args = @('--headless', '--disable-gpu', '--no-sandbox', '--no-first-run',
            '--disable-breakpad', '--hide-scrollbars', '--mute-audio',
            $ud, '--virtual-time-budget=8000', $sz, $out2, $Url)
  $p = Start-Process -FilePath $chrome -ArgumentList $args -NoNewWindow -PassThru `
                     -RedirectStandardOutput $outFile -RedirectStandardError $errFile
  $null = $p.WaitForExit(60000)
  Start-Sleep -Milliseconds 500
  if (Test-Path $Out) {
    $len = (Get-Item $Out).Length
    Write-Host "[OK]   $([IO.Path]::GetFileName($Out))  $W x $H  $len octets"
  } else {
    Write-Host "[FAIL] capture manquante : $Out"
    if (Test-Path $errFile) {
      $e = [IO.File]::ReadAllText($errFile)
      if ($e.Trim()) { Write-Host ('       ' + ($e -split "`n")[0]) }
    }
  }
  Remove-Item $profile -Recurse -Force -ErrorAction SilentlyContinue
  Remove-Item $errFile, $outFile -Force -ErrorAction SilentlyContinue
}

$base = 'http://localhost:8765'

# Chrome refuse une fenêtre de moins de ~500 px : le rendu mobile réel à 420 px
# est donc obtenu via l'iframe de tests/mobile.html.
Shoot -Url ($base + '/tests/mobile.html?theme=light') -Out (Join-Path $shots 'clair-mobile.png')  -W 504 -H 1052
Shoot -Url ($base + '/tests/mobile.html?theme=dark')  -Out (Join-Path $shots 'sombre-mobile.png') -W 504 -H 1052
Shoot -Url ($base + '/tests/shot-light.html')         -Out (Join-Path $shots 'clair-bureau.png')  -W 1180 -H 1052
Shoot -Url ($base + '/tests/shot-dark.html')          -Out (Join-Path $shots 'sombre-bureau.png') -W 1180 -H 1052
