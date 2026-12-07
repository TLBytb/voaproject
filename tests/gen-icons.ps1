param()

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$outDir = Join-Path $PSScriptRoot '..\icons'
if (-not (Test-Path $outDir)) { New-Item -ItemType Directory -Path $outDir | Out-Null }

function New-Color([string]$hex) {
  return [System.Drawing.ColorTranslator]::FromHtml($hex)
}

function Add-RoundRect($g, [float]$x, [float]$y, [float]$w, [float]$h, [float]$r, $brush, $pen) {
  $path = New-Object System.Drawing.Drawing2D.GraphicsPath
  $d = $r * 2
  $path.AddArc($x, $y, $d, $d, 180, 90)
  $path.AddArc($x + $w - $d, $y, $d, $d, 270, 90)
  $path.AddArc($x + $w - $d, $y + $h - $d, $d, $d, 0, 90)
  $path.AddArc($x, $y + $h - $d, $d, $d, 90, 90)
  $path.CloseFigure()
  if ($brush) { $g.FillPath($brush, $path) }
  if ($pen)   { $g.DrawPath($pen, $path) }
  $path.Dispose()
}

function Draw-Icon {
  param(
    [int]$Size,
    [ValidateSet('normal','maskable','apple')] [string]$Mode = 'normal',
    [string]$Path
  )

  $bmp = New-Object System.Drawing.Bitmap($Size, $Size, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic

  $bg      = New-Object System.Drawing.SolidBrush((New-Color '#FAF8F5'))
  $card    = New-Object System.Drawing.SolidBrush((New-Color '#FFFFFF'))
  $header  = New-Object System.Drawing.SolidBrush((New-Color '#2B2F36'))
  $empty   = New-Object System.Drawing.SolidBrush((New-Color '#E9E4DC'))
  $border  = New-Object System.Drawing.Pen((New-Color '#E4DFD7'), 8)
  $borderPen = New-Object System.Drawing.Pen((New-Color '#E4DFD7'), 6)

  $dotBrushes = @(
    (New-Object System.Drawing.SolidBrush((New-Color '#FFD84D'))),
    (New-Object System.Drawing.SolidBrush((New-Color '#FF8FB1'))),
    (New-Object System.Drawing.SolidBrush((New-Color '#FF9B54'))),
    (New-Object System.Drawing.SolidBrush((New-Color '#5B9DFF'))),
    (New-Object System.Drawing.SolidBrush((New-Color '#4CC38A')))
  )

  # Fond pleine page (toujours), pour masquer les angles sous les masques iOS/Android.
  $g.FillRectangle($bg, 0, 0, $Size, $Size)

  $scale = 1.0
  if ($Mode -eq 'maskable') { $scale = 0.70 }

  $g.ResetTransform()
  $g.TranslateTransform(($Size - 512 * $scale) / 2, ($Size - 512 * $scale) / 2)
  $g.ScaleTransform($scale, $scale)

  if ($Mode -ne 'apple' -and $Mode -ne 'maskable') {
    # Icône « classique » : fond légèrement arrondi comme le SVG.
    $g.Clear([System.Drawing.Color]::Transparent)
    Add-RoundRect $g 0 0 512 512 112 $bg $null
  }

  # Carte
  Add-RoundRect $g 72 96 368 320 28 $card $border

  # Bandeau supérieur
  Add-RoundRect $g 72 96 368 88 28 $header $null
  $g.FillRectangle($header, 72, 140, 368, 48)

  # 5 pastilles d'équipe
  $dotX = @(140, 188, 236, 284, 332)
  for ($i = 0; $i -lt 5; $i++) {
    $g.FillEllipse($dotBrushes[$i], ($dotX[$i] - 14), 114, 28, 28)
  }

  # Grille du mois
  $cells = @(
    @(104, 196, 64, 64, '#FFD84D'), @(184, 196, 64, 64, ''), @(264, 196, 64, 64, '#FF9B54'), @(344, 196, 64, 64, ''),
    @(104, 276, 64, 64, ''),        @(184, 276, 64, 64, '#5B9DFF'), @(264, 276, 64, 64, ''),        @(344, 276, 64, 64, '#FF8FB1'),
    @(104, 356, 64, 44, '#4CC38A'), @(184, 356, 64, 44, ''),        @(264, 356, 64, 44, ''),        @(344, 356, 64, 44, '#FFD84D')
  )
  foreach ($c in $cells) {
    $brush = if ($c[4]) { New-Object System.Drawing.SolidBrush((New-Color $c[4])) } else { $empty }
    Add-RoundRect $g ([float]$c[0]) ([float]$c[1]) ([float]$c[2]) ([float]$c[3]) 14 $brush $null
    if ($c[4]) { $brush.Dispose() }
  }

  $g.ResetTransform()

  $bmp.Save($Path, [System.Drawing.Imaging.ImageFormat]::Png)

  $g.Dispose()
  $bmp.Dispose()
  $bg.Dispose(); $card.Dispose(); $header.Dispose(); $empty.Dispose()
  $border.Dispose(); $borderPen.Dispose()
  foreach ($b in $dotBrushes) { $b.Dispose() }
}

Draw-Icon -Size 192 -Mode normal    -Path (Join-Path $outDir 'icon-192.png')
Draw-Icon -Size 512 -Mode normal    -Path (Join-Path $outDir 'icon-512.png')
Draw-Icon -Size 512 -Mode maskable  -Path (Join-Path $outDir 'icon-maskable-512.png')
Draw-Icon -Size 180 -Mode apple     -Path (Join-Path $outDir 'apple-touch-icon.png')

Get-ChildItem $outDir | Select-Object Name, Length
