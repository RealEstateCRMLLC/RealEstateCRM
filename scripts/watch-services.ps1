# watch-services.ps1 -- health watchdog for all 12 realestatecrm services
# Probes all 12 service ports every 60s and restarts any that are down at BelowNormal priority.
# Run: powershell -ExecutionPolicy Bypass -File scripts\watch-services.ps1
# Kill: Ctrl+C or stop the PowerShell process.

$Root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)

. (Join-Path $PSScriptRoot 'lib\service-registry.ps1')

$services = @($Services.Values | ForEach-Object {
  @{ Name = $_.Label; Port = $_.Port; WorkDir = $_.WorkDir; Cmd = $_.Cmd; Log = $_.Log; ErrLog = $_.ErrLog }
})

function Test-Port([int]$port) {
  try {
    $c = New-Object System.Net.Sockets.TcpClient
    $iar = $c.BeginConnect('127.0.0.1', $port, $null, $null)
    $ok = $iar.AsyncWaitHandle.WaitOne(400, $false)
    if ($ok -and $c.Connected) {
      $c.EndConnect($iar)
      $c.Close()
      return $true
    }
    $c.Close()
    return $false
  } catch { return $false }
}

function Start-WatchedService($svc) {
  $logPath = Join-Path $svc.WorkDir $svc.Log
  $errPath = Join-Path $svc.WorkDir $svc.ErrLog
  Write-Host "  >> Restarting $($svc.Name) on port $($svc.Port) [BelowNormal]..."
  $proc = Start-Process -FilePath 'cmd.exe' `
    -ArgumentList '/c', ($svc.Cmd + ' > "' + $logPath + '" 2> "' + $errPath + '"') `
    -WorkingDirectory $svc.WorkDir `
    -WindowStyle Hidden `
    -PassThru
  try {
    if ($proc -and -not $proc.HasExited) {
      $proc.PriorityClass = 'BelowNormal'
    }
  } catch { }
}

Write-Host "=== Service Watchdog (12 services) started at $(Get-Date -Format 'HH:mm:ss') ==="
Write-Host "Checking every 60 seconds. Ctrl+C to stop.`n"

while ($true) {
  $down = @()
  foreach ($svc in $services) {
    if (-not (Test-Port $svc.Port)) {
      $down += $svc
    }
  }

  if ($down.Count -eq 0) {
    Write-Host "[$(Get-Date -Format 'HH:mm:ss')] All $($services.Count) services healthy."
  } else {
    Write-Host "[$(Get-Date -Format 'HH:mm:ss')] $($down.Count) service(s) DOWN:"
    foreach ($svc in $down) {
      Write-Host "  - $($svc.Name) (port $($svc.Port)) is DOWN"
      Start-WatchedService $svc
    }
    Write-Host "  Waiting 15s for startup..."
    Start-Sleep -Seconds 15
    foreach ($svc in $down) {
      $up = Test-Port $svc.Port
      $status = if ($up) { 'UP' } else { 'STILL DOWN' }
      Write-Host "  - $($svc.Name): $status"
    }
  }

  Start-Sleep -Seconds 60
}
