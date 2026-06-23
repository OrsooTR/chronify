# Extracts the associated icon of an executable and prints it as base64 PNG.
# Usage: powershell -File extract-icon.ps1 "C:\path\to\app.exe"
param([string]$Path)
$ErrorActionPreference = 'SilentlyContinue'
try {
  Add-Type -AssemblyName System.Drawing
  if (-not (Test-Path $Path)) { return }
  $icon = [System.Drawing.Icon]::ExtractAssociatedIcon($Path)
  if ($null -eq $icon) { return }
  $bmp = $icon.ToBitmap()
  $ms = New-Object System.IO.MemoryStream
  $bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
  [Console]::Out.Write([Convert]::ToBase64String($ms.ToArray()))
  $ms.Dispose(); $bmp.Dispose(); $icon.Dispose()
} catch { }
