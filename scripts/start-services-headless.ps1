# start-services-headless.ps1 -- headless launcher for the realestatecrm services
#
# Why: system-tray.ps1 starts services only through its WinForms menu and
# watch-services.ps1 only reacts to port state. For automated runs (build
# verification, smoke tests, CI-ish local loops) this starts the shared
# service registry directly, at BelowNormal CPU priority, with the SAME
# log file names the tray's "View Logs" menu expects.
#
# Usage:
#   powershell -ExecutionPolicy Bypass -File scripts\start-services-headless.ps1
#   powershell ... -SkipPorts 3000,3005,8090     # skip ports held by foreign apps
#
# NEVER kills foreign processes: a port that is already listening is left
# alone even when the listener is not ours (report says so).

param(
    # Comma-separated ports to leave alone, e.g. -SkipPorts 3000,3005,8090
    # (string param + split: powershell.exe -File cannot bind native
    # "3000,3005,8090" argv to Int32[] reliably)
    [string]$SkipPorts = '',
    [switch]$Quiet
)

. (Join-Path $PSScriptRoot 'lib\service-registry.ps1')

$skip = @($SkipPorts -split ',' | Where-Object { $_.Trim() } | ForEach-Object { [int]$_.Trim() })

function Get-ListeningPortMap {
    $map = @{}
    $lines = netstat -ano | Select-String 'LISTENING'
    foreach ($line in $lines) {
        $parts = ($line.ToString() -split '\s+') | Where-Object { $_ -ne '' }
        if ($parts.Count -ge 5) {
            $colonIdx = $parts[1].LastIndexOf(':')
            if ($colonIdx -ge 0) {
                $portNum = 0; $pidNum = 0
                if ([int]::TryParse($parts[1].Substring($colonIdx + 1), [ref]$portNum) -and
                    [int]::TryParse($parts[-1], [ref]$pidNum) -and -not $map.ContainsKey($portNum)) {
                    $map[$portNum] = $pidNum
                }
            }
        }
    }
    return $map
}

$portMap = Get-ListeningPortMap
$results = @()

foreach ($key in $Services.Keys) {
    $svc = $Services[$key]
    if ($skip -contains $svc.Port) {
        $results += [pscustomobject]@{ Service = $svc.Label; Action = 'skipped (in -SkipPorts)'; Port = $svc.Port }
        continue
    }
    if ($portMap.ContainsKey($svc.Port)) {
        $results += [pscustomobject]@{ Service = $svc.Label; Action = "already listening (PID $($portMap[$svc.Port]))"; Port = $svc.Port }
        continue
    }

    $logPath = Join-Path $svc.WorkDir $svc.Log
    $errPath = Join-Path $svc.WorkDir $svc.ErrLog
    $proc = Start-Process -FilePath 'cmd.exe' `
        -ArgumentList ('/c', ($svc.Cmd + ' > "' + $logPath + '" 2> "' + $errPath + '"')) `
        -WorkingDirectory $svc.WorkDir -WindowStyle Hidden -PassThru
    try { $proc.PriorityClass = 'BelowNormal' } catch { }
    $results += [pscustomobject]@{ Service = $svc.Label; Action = "started (PID $($proc.Id), BelowNormal)"; Port = $svc.Port }
}

$results | Format-Table -AutoSize | Out-String | Write-Output
if (-not $Quiet) {
    Write-Output "Logs: each service writes <WorkDir>\<Log> / <ErrLog> (see scripts\lib\service-registry.ps1)."
}
