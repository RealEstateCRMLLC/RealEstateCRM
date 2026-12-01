# service-registry.ps1 -- canonical service registry for realestatecrm (12 services)
#
# Why: the service list (ports, commands, work dirs, log names) used to be
# duplicated in system-tray.ps1 and watch-services.ps1 and drifted whenever
# one was edited. This is now the single source of truth; both scripts
# dot-source it. Add or change a service HERE only.
#
# Dot-source from a script sitting in scripts\:
#   . (Join-Path $PSScriptRoot 'lib\service-registry.ps1')
# Defines: $Root (repo root) and $Services (ordered hashtable).

$Root = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)

$Services = [ordered]@{
    'main-crm' = @{
        Label = 'Main CRM (Next.js :3000)'
        Port = 3000
        Cmd = 'node node_modules\next\dist\bin\next start -p 3000'
        WorkDir = $Root
        HealthPath = '/auth/signin'
        Log = 'server.log'
        ErrLog = 'server-err.log'
    }
    'live-audio' = @{
        Label = 'Live Audio WS (:8090)'
        Port = 8090
        Cmd = 'node scripts\live-audio-server.mjs'
        WorkDir = $Root
        HealthPath = '/health'
        Log = 'live-audio.log'
        ErrLog = 'live-audio-err.log'
    }
    'leadg' = @{
        Label = 'LeadG (:3001)'
        Port = 3001
        Cmd = 'set PORT=3001 && set NEXTAUTH_SECRET=dev_secret_change_me && set NEXTAUTH_URL=http://localhost:3001 && node .next\standalone\server.js'
        WorkDir = (Join-Path $Root 'apps\leadg')
        HealthPath = '/leadg/login'
        Log = 'server.log'
        ErrLog = 'server-err.log'
    }
    'foreclosure' = @{
        Label = 'Foreclosure Workflow (:3002)'
        Port = 3002
        Cmd = 'set NODE_ENV=production && set PORT=3002 && set NEXTAUTH_SECRET=dev_secret_change_me && set NEXTAUTH_URL=http://localhost:3002 && node start-3002.js'
        WorkDir = (Join-Path $Root 'apps\foreclosureworkflow')
        HealthPath = '/foreclosure/login'
        Log = 'server.out.log'
        ErrLog = 'server.err5.log'
    }
    'contentplanner' = @{
        Label = 'Content Planner Web (:3003)'
        Port = 3003
        Cmd = 'node ..\..\node_modules\next\dist\bin\next start -p 3003'
        WorkDir = (Join-Path $Root 'apps\contentplanner\apps\web')
        HealthPath = '/contentplanner/'
        Log = 'server.log'
        ErrLog = 'server-err.log'
    }
    'contentplanner-api' = @{
        Label = 'Content Planner API (:3031)'
        Port = 3031
        # Inlined from start-api.bat: its `npx tsx` goes to the npm registry
        # when local tsx is absent, and the laptop registry intermittently
        # fails TLS (ERR_SSL_TLSV1_ALERT_PROTOCOL_VERSION). The global tsx
        # on PATH is the stable runner.
        Cmd = 'set PORT=3031 && tsx src\server.ts'
        WorkDir = (Join-Path $Root 'apps\contentplanner\packages\api')
        HealthPath = '/health'
        Log = 'server.log'
        ErrLog = 'server-err.log'
    }
    'media-workflow' = @{
        Label = 'Media Workflow (:3004)'
        Port = 3004
        Cmd = 'set PORT=3004 && node dist\src\index.js'
        WorkDir = (Join-Path $Root 'apps\media-workflow')
        HealthPath = '/health'
        Log = 'server.log'
        ErrLog = 'server-err.log'
    }
    'legacyleads-web' = @{
        Label = 'Legacy Leads Web (:3005)'
        Port = 3005
        Cmd = 'set NEXTAUTH_SECRET=dev_secret_change_me && set NEXTAUTH_URL=http://localhost:3005 && node node_modules\next\dist\bin\next start -p 3005'
        WorkDir = (Join-Path $Root 'apps\legacyleads\frontend')
        HealthPath = '/login'
        Log = 'server.log'
        ErrLog = 'server-err.log'
    }
    'legacyleads-api' = @{
        Label = 'Legacy Leads API (:3006)'
        Port = 3006
        # Global tsx on PATH — `npx tsx` fetches from the flaky registry (see above).
        Cmd = 'set PORT=3006 && tsx src\index.ts'
        WorkDir = (Join-Path $Root 'apps\legacyleads\backend')
        HealthPath = '/health'
        Log = 'server.log'
        ErrLog = 'server-err.log'
    }
    'aicrm' = @{
        Label = 'AI CRM (:3007)'
        Port = 3007
        Cmd = 'node node_modules\next\dist\bin\next start -p 3007'
        WorkDir = (Join-Path $Root 'apps\aicrm')
        HealthPath = '/aicrm/login'
        Log = 'server.log'
        ErrLog = 'server-err.log'
    }
    'leadcaller' = @{
        Label = 'Lead Caller (:3008)'
        Port = 3008
        Cmd = 'node node_modules\next\dist\bin\next start -p 3008'
        WorkDir = (Join-Path $Root 'apps\leadcaller')
        HealthPath = '/leadcaller/login'
        Log = 'server.log'
        ErrLog = 'server-err.log'
    }
    'prototype' = @{
        Label = 'Prototype API (:3009)'
        Port = 3009
        Cmd = 'set PORT=3009 && node dist\index.js'
        WorkDir = (Join-Path $Root 'apps\prototype\server')
        HealthPath = '/api/health'
        Log = 'server.log'
        ErrLog = 'server-err.log'
    }
}
