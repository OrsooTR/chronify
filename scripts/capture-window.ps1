# Captures the Chronify window to a PNG using PrintWindow (PW_RENDERFULLCONTENT),
# which works for Chromium/Electron windows even when not in the foreground.
# Usage: powershell -File capture-window.ps1 "C:\out\dashboard.png"
param([string]$OutPath, [string]$TitleLike = "Chronify")
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
Add-Type @"
using System;
using System.Runtime.InteropServices;
public static class Cap {
  [DllImport("user32.dll")] public static extern bool PrintWindow(IntPtr h, IntPtr hdc, uint flags);
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int L,T,R,B; }
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
}
"@

$proc = Get-Process | Where-Object { $_.MainWindowTitle -like "$TitleLike*" -and $_.MainWindowHandle -ne 0 } | Select-Object -First 1
if (-not $proc) { Write-Error "Window '$TitleLike' not found"; exit 1 }
$h = $proc.MainWindowHandle
$rect = New-Object Cap+RECT
[Cap]::GetWindowRect($h, [ref]$rect) | Out-Null
$w = $rect.R - $rect.L
$ht = $rect.B - $rect.T
if ($w -le 0 -or $ht -le 0) { Write-Error "Bad window size"; exit 1 }

$bmp = New-Object System.Drawing.Bitmap $w, $ht
$g = [System.Drawing.Graphics]::FromImage($bmp)
$hdc = $g.GetHdc()
[Cap]::PrintWindow($h, $hdc, 2) | Out-Null  # 2 = PW_RENDERFULLCONTENT
$g.ReleaseHdc($hdc)
$g.Dispose()
New-Item -ItemType Directory -Force (Split-Path $OutPath) | Out-Null
$bmp.Save($OutPath, [System.Drawing.Imaging.ImageFormat]::Png)
$bmp.Dispose()
Write-Output "saved $OutPath ($w x $ht)"
