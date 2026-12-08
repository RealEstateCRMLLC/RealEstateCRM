#!/bin/bash
# Add all sub-service proxy locations to nginx config
#
# v0.67.101: this script is the REPO TRUTH for the mount config and must mirror
# the live /etc/nginx/sites-enabled/excellegacyrealtygroup.site byte-for-byte in
# behaviour. Reconciled 2026-12-08 after two drifts were found:
#   1. leadg/foreclosure heredoc blocks still had the pre-v0.67.95 STRIP form
#      (`proxy_pass ...:PORT;` with trailing slash) — running this script would
#      have reverted the mount-asset fixes live.
#   2. The idempotency guard grepped `location /leadg/` but the live config says
#      `location /leadg` — the guard never matched, so the script would rewrite
#      the config even when "already exist".
# It also now writes conf.d/mount-trailing-slash.conf (the map the trailing-slash
# transparency block depends on) and that block itself.
NGINX_CONF=/etc/nginx/sites-available/excellegacyrealtygroup.site
NGINX_MAP=/etc/nginx/conf.d/mount-trailing-slash.conf

# The map lives in http context (conf.d), not in the server block. Idempotent.
if [ ! -f "$NGINX_MAP" ]; then
    cat > "$NGINX_MAP" << 'MAPEOF'
# v0.67.101 — trailing-slash transparency map (redirect-loop class killer).
# Paired with the regex location in sites-enabled/excellegacyrealtygroup.site:
# every Next mount canonicalises /mount/ -> /mount with a bare 308 that carries
# NO Cache-Control. Browsers heuristically cache "permanent" redirects, so a
# client holding both directions cached loops bare<->slash until
# ERR_TOO_MANY_REDIRECTS (reproduced in Edge 2026-12-08). Serving the slashed
# form transparently means no redirect is ever emitted, so nothing gets cached.
# Patterns match with or WITHOUT the trailing slash: the location's rewrite
# strips the slash BEFORE this map resolves, so `~^/legacyleads/` would miss.
map $uri $slash_mount_port {
    ~^/legacyleads(/|$) 3215;
    ~^/leadg(/|$)       3211;
    ~^/foreclosure(/|$) 3212;
    ~^/contentplanner(/|$) 3213;
    ~^/aicrm(/|$)       3218;
    ~^/leadcaller(/|$)  3219;
    ~^/prototype(/|$)   3221;
}
MAPEOF
fi

# Check if sub-services already exist (guard fixed v0.67.101 — see header)
if grep -q "slash_mount_port" "$NGINX_CONF"; then
    echo "Sub-service locations already exist"
else
    # Create new config with all sub-service locations
    cat > /tmp/nginx-subsites.conf << 'NGINXEOF'
    # v0.67.101: trailing-slash transparency. Intercepts every mounted Next app's
    # trailing-slash form (root AND sub-routes) and serves it via an INTERNAL
    # rewrite, so Next never emits its cacheable 308 canonicalisation redirect.
    # Browsers heuristically cache bare 308s (no Cache-Control), which produced
    # bare<->slash loops to ERR_TOO_MANY_REDIRECTS (reproduced 2026-12-08; the
    # cache-state chaos behind the "flaky /legacyleads lead queue" report).
    # The `(/.*)?/$` shape (with backtracking) covers both `/mount/` and
    # `/mount/sub/`; `/mount/sub` (no trailing slash) falls through to the prefix
    # locations below unchanged. Ports: conf.d/mount-trailing-slash.conf map.
    location ~ ^/(legacyleads|leadg|foreclosure|contentplanner|aicrm|leadcaller|prototype)(/.*)?/$ {
        rewrite ^(.*)/$ $1 break;
        proxy_pass http://127.0.0.1:$slash_mount_port;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 86400;
    }
    # Sub-services (v0.67.95/96: FULL-PATH pass-through for the Next apps — no
    # trailing slash on location or proxy_pass. The strip form removed the mount
    # prefix before forwarding so the basePath'd apps 404'd every /_next asset.)
    location /leadg {
        proxy_pass http://127.0.0.1:3211;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 86400;
    }
    location /foreclosure {
        proxy_pass http://127.0.0.1:3212;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 86400;
    }
    # v0.67.96: bare-prefix location (no trailing slash) + full-path proxy_pass.
    # The trailing-slash form made nginx 301-add-slash, which ping-ponged with
    # Next's 308 remove-slash into an infinite loop at the bare /contentplanner root.
    location /contentplanner {
        proxy_pass http://127.0.0.1:3213;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 86400;
    }
    location /media-workflow/ {
        proxy_pass http://127.0.0.1:3214/;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 86400;
    }
    # v0.67.95: full-path pass-through (NO trailing slash on location or proxy_pass).
    # The old strip form (`location /legacyleads/ { proxy_pass .../;}`) removed the
    # /legacyleads prefix before forwarding, so the basePath'd app's own URLs
    # (/legacyleads/_next/...) never reached it and the MAIN app 404'd every asset
    # — an unstyled shell for 34 days. Mirror the /leadg + /aicrm block style.
    # (/legacyleads-api/ below keeps its strip form — it is a bare API, no asset URLs.)
    location /legacyleads {
        proxy_pass http://127.0.0.1:3215;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 86400;
    }

NGINXEOF

    # Insert before "location / {"
    sed -i '/location \/ {/e cat /tmp/nginx-subsites.conf' "$NGINX_CONF"
    echo "Sub-service locations added"
fi

nginx -t && systemctl reload nginx
echo "Nginx reloaded"
