#!/bin/bash
# Add ContentPlanner proxy to nginx config
# Live nginx serves the sites-enabled COPY of this site (not a symlink) —
# prefer it when present, else fall back to sites-available.
NGINX_CONF=/etc/nginx/sites-available/excellegacyrealtygroup.site
[ -f /etc/nginx/sites-enabled/excellegacyrealtygroup.site ] && NGINX_CONF=/etc/nginx/sites-enabled/excellegacyrealtygroup.site

# v0.67.96: full-path form (NO trailing slash on the location). The old
# `location /contentplanner/` triggered nginx's documented slash-redirect (301
# add-slash) which ping-ponged with Next's 308 (remove-slash) into an infinite
# loop at the bare /contentplanner root. With the bare-prefix location the app
# receives both forms directly (its :3213 root answers 200).
if grep -q "location /contentplanner {" "$NGINX_CONF" || grep -q "location /contentplanner/" "$NGINX_CONF"; then
    echo "ContentPlanner nginx location already exists (note: trailing-slash form loops at the bare root — see v0.67.96)"
else
    sed -i '/location \/foreclosure\/ {/i\
    location /contentplanner {\
        proxy_pass http://127.0.0.1:3213;\
        proxy_http_version 1.1;\
        proxy_set_header Upgrade $http_upgrade;\
        proxy_set_header Connection "upgrade";\
        proxy_set_header Host $host;\
        proxy_set_header X-Real-IP $remote_addr;\
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;\
        proxy_set_header X-Forwarded-Proto $scheme;\
        proxy_read_timeout 86400;\
    }\
' "$NGINX_CONF"
    echo "ContentPlanner nginx location added"
fi

nginx -t 2>&1 | tail -2 && systemctl reload nginx
echo "Nginx reloaded"
