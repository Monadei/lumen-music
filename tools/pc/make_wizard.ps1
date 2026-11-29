param(
  [Parameter(Mandatory = $true)][string]$Icon,
  [Parameter(Mandatory = $true)][string]$LargeTarget,
  [Parameter(Mandatory = $true)][string]$SmallTarget
)

Add-Type -AssemblyName System.Drawing

function New-WizardImage {
  param([int]$Width, [int]$Height, [string]$Target, [double]$IconScale, [double]$IconY)

  $bitmap = New-Object System.Drawing.Bitmap $Width, $Height
  $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
  $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
  $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality

  $rect = New-Object System.Drawing.Rectangle 0, 0, $Width, $Height
  $brush = New-Object System.Drawing.Drawing2D.LinearGradientBrush $rect, ([System.Drawing.Color]::FromArgb(248, 249, 251)), ([System.Drawing.Color]::FromArgb(228, 233, 241)), 90
  $graphics.FillRectangle($brush, $rect)

  $size = [int]($Width * $IconScale)
  $image = [System.Drawing.Image]::FromFile($Icon)
  $graphics.DrawImage($image, [int](($Width - $size) / 2), [int]$IconY, $size, $size)
  $image.Dispose()

  $bitmap.Save($Target, [System.Drawing.Imaging.ImageFormat]::Bmp)

  $brush.Dispose()
  $graphics.Dispose()
  $bitmap.Dispose()
}

New-WizardImage -Width 164 -Height 314 -Target $LargeTarget -IconScale 0.68 -IconY 100
New-WizardImage -Width 55 -Height 55 -Target $SmallTarget -IconScale 0.78 -IconY 6
