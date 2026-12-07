# Exécute la suite de tests du moteur de rotation sous JScript (cscript.exe).
# Aucune dépendance externe : concatène les sources puis les exécute.
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
if (-not $root) { $root = (Get-Location).Path }

$files = @(
  (Join-Path $root 'js\rotation.js'),
  (Join-Path $PSScriptRoot 'rotation-tests-core.js'),
  (Join-Path $PSScriptRoot 'run-tests.js')
)

$sb = New-Object System.Text.StringBuilder
foreach ($f in $files) {
  [void]$sb.AppendLine([IO.File]::ReadAllText($f, [Text.Encoding]::UTF8))
}

$tmp = Join-Path $env:TEMP 'voa-rotation-tests.js'
# cscript/JScript ignore le BOM UTF-8 et lit en ANSI : on écrit en cp1252 sans BOM.
$ansi = [Text.Encoding]::GetEncoding(1252)
[IO.File]::WriteAllText($tmp, $sb.ToString(), $ansi)

cscript //nologo $tmp
exit $LASTEXITCODE
