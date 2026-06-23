# Chronify windows watcher.
# Emits one compact JSON line per poll describing ALL open application windows
# (alt-tab style: visible, titled, top-level, not tool windows, not cloaked),
# plus which process id is currently in the foreground:
#   {"fgPid":1234,"wins":[{"exe":"discord.exe","name":"Discord","path":"..","pid":1234,"fg":true,"title":".."}, ...]}
# Long-lived child process, read line-by-line by the main process. No native build.

$ErrorActionPreference = 'SilentlyContinue'
$OutputEncoding = [System.Text.Encoding]::UTF8
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

Add-Type @"
using System;
using System.Text;
using System.Runtime.InteropServices;
public static class CWin {
  public delegate bool EnumProc(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc cb, IntPtr l);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] static extern int GetWindowTextLength(IntPtr h);
  [DllImport("user32.dll")] static extern IntPtr GetWindow(IntPtr h, uint cmd);
  [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr h, int idx);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr h, int attr, out int val, int size);
  const int GWL_EXSTYLE = -20;
  const long WS_EX_TOOLWINDOW = 0x80;
  const uint GW_OWNER = 4;
  const int DWMWA_CLOAKED = 14;

  public static uint ForegroundPid() {
    uint pid; GetWindowThreadProcessId(GetForegroundWindow(), out pid); return pid;
  }

  // One window per line: "<pid>\t<title>". Tabs/newlines stripped from titles.
  public static string List() {
    var sb = new StringBuilder();
    EnumProc cb = (h, l) => {
      if (!IsWindowVisible(h)) return true;
      int len = GetWindowTextLength(h);
      if (len == 0) return true;
      if (GetWindow(h, GW_OWNER) != IntPtr.Zero) return true;
      long ex = (long)GetWindowLong(h, GWL_EXSTYLE);
      if ((ex & WS_EX_TOOLWINDOW) != 0) return true;
      int cloaked = 0;
      DwmGetWindowAttribute(h, DWMWA_CLOAKED, out cloaked, sizeof(int));
      if (cloaked != 0) return true;
      uint pid; GetWindowThreadProcessId(h, out pid);
      var t = new StringBuilder(len + 1);
      GetWindowText(h, t, t.Capacity);
      string title = t.ToString().Replace('\t', ' ').Replace('\r', ' ').Replace('\n', ' ');
      sb.Append(pid); sb.Append('\t'); sb.Append(title); sb.Append('\n');
      return true;
    };
    EnumWindows(cb, IntPtr.Zero);
    return sb.ToString();
  }
}
"@

function Escape-Json([string]$s) {
  if ($null -eq $s) { return "" }
  $s = $s.Replace('\', '\\').Replace('"', '\"')
  $s = $s.Replace("`r", ' ').Replace("`n", ' ').Replace("`t", ' ')
  return $s
}

# Ignore shell / system windows that aren't real "apps".
$IGNORE = @('explorer', 'ApplicationFrameHost', 'TextInputHost', 'SystemSettings',
            'ShellExperienceHost', 'StartMenuExperienceHost', 'SearchHost', 'LockApp',
            'PeopleExperienceHost', 'Widgets', 'WidgetService', 'dwm')

$intervalMs = 1000
if ($args.Count -ge 1) { $intervalMs = [int]$args[0] }

$procCache = @{}

while ($true) {
  $fgPid = [CWin]::ForegroundPid()
  $raw = [CWin]::List()
  $entries = $raw.Split([char]10)

  $seen = @{}
  $items = New-Object System.Collections.ArrayList

  foreach ($e in $entries) {
    if (-not $e) { continue }
    $tab = $e.IndexOf([char]9)
    if ($tab -lt 1) { continue }
    $procId = [uint32]$e.Substring(0, $tab)
    $title = $e.Substring($tab + 1)
    if ($seen.ContainsKey($procId) -and $procId -ne $fgPid) { continue }
    $seen[$procId] = $true

    if (-not $procCache.ContainsKey($procId)) {
      $p = Get-Process -Id $procId -ErrorAction SilentlyContinue
      if ($p) {
        $path = $null
        try { $path = $p.Path } catch { $path = $null }
        $procCache[$procId] = @{ name = $p.ProcessName; path = $path }
      } else {
        $procCache[$procId] = $null
      }
    }
    $info = $procCache[$procId]
    if (-not $info) { continue }
    if ($IGNORE -contains $info.name) { continue }

    $exe = "$($info.name).exe"
    $fg = if ($procId -eq $fgPid) { 'true' } else { 'false' }
    $json = '{"exe":"' + (Escape-Json $exe) + '","name":"' + (Escape-Json $info.name) +
            '","path":"' + (Escape-Json $info.path) + '","pid":' + $procId +
            ',"fg":' + $fg + ',"title":"' + (Escape-Json $title) + '"}'
    [void]$items.Add($json)
  }

  $line = '{"fgPid":' + $fgPid + ',"wins":[' + ($items -join ',') + ']}'
  [Console]::Out.WriteLine($line)
  [Console]::Out.Flush()

  if ($procCache.Count -gt 200) { $procCache.Clear() }

  Start-Sleep -Milliseconds $intervalMs
}
