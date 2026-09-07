ARG START_OS_REF=f7dcde71be804af424350b48c8b73aba03f41321

FROM node:24.17.0-trixie-slim AS builder
ARG START_OS_REF

RUN apt-get update \
  && apt-get install -y --no-install-recommends \
    ca-certificates \
    git \
    make \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /src
RUN git init start-technologies \
  && cd start-technologies \
  && git remote add origin https://github.com/Start9Labs/start-technologies.git \
  && git fetch --depth=1 origin "${START_OS_REF}" \
  && git checkout --detach FETCH_HEAD
COPY brochure/brochure-custom-registry.patch /tmp/brochure-custom-registry.patch

WORKDIR /src/start-technologies
RUN git apply /tmp/brochure-custom-registry.patch
RUN npm ci
RUN npm run build:deps
RUN npm run build:brochure
RUN test -f projects/brochure-marketplace/dist/raw/brochure-marketplace/index.html

FROM debian:trixie-slim

RUN apt-get update \
  && apt-get install -y --no-install-recommends \
    ca-certificates \
    nginx-light \
  && rm -rf /var/lib/apt/lists/* \
  && rm -f /etc/nginx/sites-enabled/default

COPY --from=builder /src/start-technologies/projects/brochure-marketplace/dist/raw/brochure-marketplace/ /usr/share/nginx/html/

RUN cat > /etc/nginx/conf.d/brochure.conf <<'EOF'
map $http_upgrade $connection_upgrade {
  default upgrade;
  '' close;
}

server {
  listen 8080;
  server_name _;
  root /usr/share/nginx/html;
  index index.html;

  location = /config.json {
    default_type application/json;
    add_header Cache-Control "no-store";
    try_files /config.json =404;
  }

  location ~ ^/(rpc|rest/rpc|ws/rpc)/ {
    client_max_body_size 0;
    proxy_request_buffering off;
    proxy_buffering off;
    proxy_read_timeout 3600s;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection $connection_upgrade;
    proxy_set_header Host $http_host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Host $http_host;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_pass http://127.0.0.1:5959;
  }

  location / {
    try_files $uri $uri/ /index.html;
  }
}
EOF

RUN cat > /usr/local/bin/start-brochure <<'EOF' \
  && chmod +x /usr/local/bin/start-brochure
#!/bin/sh
set -eu

default_config='{"marketplace":{"default":"","registries":{}}}'
brochure_config="${BROCHURE_CONFIG_JSON:-$default_config}"

printf '%s\n' "$brochure_config" > /usr/share/nginx/html/config.json

exec nginx -g 'daemon off;'
EOF

EXPOSE 8080

CMD ["/usr/local/bin/start-brochure"]
