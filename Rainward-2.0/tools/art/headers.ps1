# Text plates for the independent CPU motion comparison. Windows uses installed
# system fonts. This generates only flattened pixels, never embedded fonts.
param([Parameter(Mandatory = $true)][string]$Destination, [switch]$Sheet)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
[void][IO.Directory]::CreateDirectory($Destination)
$sections = @(
  @('Shield infantry', 'Brow, tusks and jaw in profile'),
  @('Walking', 'Half-metre marks under the feet'),
  @('Turn in place', 'A full turn on level ground'),
  @('On the ladder', 'Climbing the same set of rungs'),
  @('Close combat', 'Windup, strike and recovery'),
  @('Cavalry', 'From a walk to a gallop')
)
function New-PlateBrush([String]$hex) {
  return [Drawing.SolidBrush]::new([Drawing.ColorTranslator]::FromHtml($hex))
}
function New-PlateFont([String]$family, [Single]$size) {
  return [Drawing.Font]::new($family, $size, [Drawing.FontStyle]::Regular, [Drawing.GraphicsUnit]::Pixel)
}
$gold = New-PlateBrush '#D4AD71'
$text = New-PlateBrush '#F2E9D6'
$sub  = New-PlateBrush '#B9CAD0'
$dim  = New-PlateBrush '#3C5157'
$coal = New-PlateBrush '#111C24'
$head = New-PlateFont 'Georgia' 30
$title = New-PlateFont 'Georgia' 27
$number = New-PlateFont 'Segoe UI Semibold' 19
$body = New-PlateFont 'Segoe UI' 20
$small = New-PlateFont 'Segoe UI Semibold' 15
$center = [Drawing.StringFormat]::new()
$center.Alignment = [Drawing.StringAlignment]::Center
$center.LineAlignment = [Drawing.StringAlignment]::Center
$start = [Drawing.StringFormat]::new()
$start.Alignment = [Drawing.StringAlignment]::Near
$start.LineAlignment = [Drawing.StringAlignment]::Center
function Add-PlateLabel($value, $font, $brush, $x, $y, $align) {
  $graphics.DrawString($value, $font, $brush, [Drawing.PointF]::new($x, $y), $align)
}
if ($Sheet) {
  $labels=@(
    @('Shield infantry','CLEAVER'),
    @('Pike infantry','BRACE'),
    @('Ladder climber','HOOK'),
    @('Caelan','RALLY'),
    @('Liswen','BOW'),
    @('Durn Brassbound','HAMMER'),
    @('Ysra','BEACON'),
    @('Hildred','LANCE'),
    @(('Gr'+[char]226+'sh Blacktusk'),'TWIN AXES')
  )
  $bitmap = [Drawing.Bitmap]::new(1536,1536,[Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $graphics = [Drawing.Graphics]::FromImage($bitmap)
  $graphics.TextRenderingHint = [Drawing.Text.TextRenderingHint]::AntiAliasGridFit
  $graphics.FillRectangle($coal,0,0,1536,1536)
  Add-PlateLabel 'Rainward 2.0' $head $text 39 34 $start
  Add-PlateLabel 'FIELD GUIDE     /     ASSAULT TROOPS AND CAPTAINS' $number $gold 759 38 $center
  Add-PlateLabel 'STUDIO LIGHTING' $small $sub 1409 38 $center
  for ($index=0; $index -lt 9; $index++) {
    $x = ($index % 3)*512
    $y = [Math]::Floor($index/3)*488+72
    $graphics.FillRectangle($dim,$x,($y-1),512,1)
    $graphics.FillRectangle($dim,$x,($y+430),512,1)
    if (($index % 3) -ne 0) { $graphics.FillRectangle($dim,$x,($y+442),1,34) }
    Add-PlateLabel ($labels[$index][0]) $title $text ($x+34) ($y+458) $start
    Add-PlateLabel ($labels[$index][1]) $small $gold ($x+417) ($y+460) $center
  }
  $region=[Drawing.Rectangle]::new(0,0,1536,1536)
  $lock=$bitmap.LockBits($region,[Drawing.Imaging.ImageLockMode]::ReadOnly,$bitmap.PixelFormat)
  try {
    $bytes=[byte[]]::new(1536*1536*4)
    [Runtime.InteropServices.Marshal]::Copy($lock.Scan0,$bytes,0,$bytes.Length)
    [IO.File]::WriteAllBytes([IO.Path]::Combine($Destination,'guide.bgra'),$bytes)
  } finally {
    $bitmap.UnlockBits($lock)
    $graphics.Dispose()
    $bitmap.Dispose()
  }
  exit 0
}
for ($index = 0; $index -lt $sections.Count; $index++) {
  $bitmap = [Drawing.Bitmap]::new(1280,720,[Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $graphics = [Drawing.Graphics]::FromImage($bitmap)
  $graphics.TextRenderingHint = [Drawing.Text.TextRenderingHint]::AntiAliasGridFit
  $graphics.SmoothingMode = [Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $graphics.FillRectangle($coal,0,0,1280,720)
  $graphics.FillRectangle($dim,0,63,1280,1)
  $graphics.FillRectangle($dim,0,644,1280,1)
  $graphics.FillRectangle($dim,639,14,2,34)
  foreach ($x in 320,960) {
    $graphics.FillRectangle($dim,($x-240),31,83,1)
    $graphics.FillRectangle($dim,($x+157),31,83,1)
    foreach ($side in -1,1) {
      $cx=$x+147*$side
      $graphics.FillPolygon($gold,[Drawing.PointF[]]@(
        [Drawing.PointF]::new($cx,26),
        [Drawing.PointF]::new(($cx+3.5),31.5),
        [Drawing.PointF]::new($cx,37),
        [Drawing.PointF]::new(($cx-3.5),31.5)
      ))
    }
  }
  Add-PlateLabel 'Original Rainward' $head $text 320 30 $center
  Add-PlateLabel 'Rainward 2.0' $head $text 960 30 $center
  Add-PlateLabel ('{0:00} / 06' -f ($index+1)) $number $gold 70 680 $center
  $graphics.FillRectangle($dim,126,663,1,35)
  Add-PlateLabel ($sections[$index][0]) $title $text 155 680 $start
  Add-PlateLabel ($sections[$index][1]) $body $sub 415 681 $start
  Add-PlateLabel 'RIG STUDY     /     STUDIO LIGHTING' $small $gold 1115 683 $center
  $region=[Drawing.Rectangle]::new(0,0,1280,720)
  $lock=$bitmap.LockBits($region,[Drawing.Imaging.ImageLockMode]::ReadOnly,$bitmap.PixelFormat)
  try {
    $bytes=[byte[]]::new(1280*720*4)
    [Runtime.InteropServices.Marshal]::Copy($lock.Scan0, $bytes, 0, $bytes.Length)
    [IO.File]::WriteAllBytes([IO.Path]::Combine($Destination, "section-$index.bgra"), $bytes)
  } finally {
    $bitmap.UnlockBits($lock)
    $graphics.Dispose()
    $bitmap.Dispose()
  }
}
foreach ($obj in $gold,$text,$sub,$dim,$coal,$head,$title,$number,$body,$small,$start,$center) {
  $obj.Dispose()
}
