#!/usr/bin/env sh
# Самоподписанный сертификат на 365 дней для lab (НЕ для production PKI).
set -e
DIR="$(cd "$(dirname "$0")/.." && pwd)/ssl"
NAME="${1:-ai-chat.corp.local}"
mkdir -p "$DIR"
openssl req -x509 -nodes -days 365 -newkey rsa:2048 \
  -keyout "$DIR/privkey.pem" \
  -out "$DIR/fullchain.pem" \
  -subj "/CN=$NAME" \
  -addext "subjectAltName=DNS:$NAME,DNS:localhost,IP:127.0.0.1"
chmod 600 "$DIR/privkey.pem"
echo "Wrote $DIR/fullchain.pem and $DIR/privkey.pem for $NAME"
