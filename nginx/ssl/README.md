# TLS certificates

Place production certificates here (never commit private keys):

- `fullchain.pem` — server + intermediate chain
- `privkey.pem` — private key (chmod 600)

## Internal CA / lab (mkcert)

```bash
mkcert -install
mkcert -cert-file fullchain.pem -key-file privkey.pem ai-chat.corp.local localhost 127.0.0.1
```

Ensure `nginx/conf.d/00-server-name.conf` matches the certificate SAN.

## Corporate PKI

Request a cert for the FQDN in `00-server-name.conf` from your internal CA and copy PEM files here.

## Let's Encrypt (only if internal DNS allows ACME)

Use certbot on the host or a sidecar; mount `/etc/letsencrypt/live/<domain>/` to `/etc/nginx/ssl/`.
