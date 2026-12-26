# Deployment

One machine runs everything with Docker Compose:

| Service | What | Published ports |
|---------|------|-----------------|
| `postgres` | Postgres 18 | none |
| `server` | The [API](../server/README.md), the inbound SMTP server and the sending of mail | 25, to the container's 2525 |
| `web` | Caddy: HTTPS with Let's Encrypt, the [site](../web/README.md), the API routes proxied to `server` | 80, 443 |
| `rspamd` | Rspamd, which [filters](../server/README.md#spam-filter) the mail `server` receives | none |
| `unbound` | A recursive DNS resolver for `rspamd` and `server` | none |

The site and the API share one origin, `SITE_HOST`, because NIP-98 binds each request to the URL the browser signs. Caddy sends `/account`, `/domains/*`, `/members/*`, `/admin/*`, `/.well-known/nostr.json`, `/nip05/*` and `/healthz` to the server and keeps the `Host` header. The site's pages are built as `<name>.html`, so `/admin` is the admin page and `/admin/*` the API.

The relay (`wss://nostr.SITE_HOST`) and the Blossom server (`https://nostr.SITE_HOST`) that clients send mail through have a host name of their own, so that no file anyone uploads shares the origin of the site, where signed-in accounts keep their keys. Caddy sends that name's `/`, `/upload`, blob paths (`/<sha256>`) and pin paths (`/pin/<sha256>`) to the server, and nothing else.

The connected domains point their A record at `PUBLIC_IPV4`, this machine. For any other host name, Caddy gets a certificate on demand once the server says the domain is connected, serves `/.well-known/nostr.json` there and redirects every other path to `https://SITE_HOST/`. A domain that keeps its own website relays that path to `https://SITE_HOST/nip05/<domain>` instead.

`SITE_HOST` is also the MX that connected domains point at, and for now the SPF include they are given. The SMTP server offers STARTTLS with the certificate Caddy obtains for it: the server mounts Caddy's data read-only, both images run as uid 10001 since Caddy keeps its keys readable by their owner only, and Caddy uses Let's Encrypt alone so the files stay at the same path.

## Setup

1. Point an A record for `SITE_HOST` at the machine, and `nostr.SITE_HOST` too, with an A record or a CNAME to `SITE_HOST`. Open ports 25, 80 and 443. Outbound port 25 has to be open too.
2. On the machine, download [`compose.yml`](compose.yml) and [`.env.example`](.env.example):

```sh
mkdir nostr-mail-server && cd nostr-mail-server
curl -fLO https://raw.githubusercontent.com/nogringo/nostr-mail-server/main/deploy/compose.yml
curl -fL -o .env https://raw.githubusercontent.com/nogringo/nostr-mail-server/main/deploy/.env.example
```

3. Set `SITE_HOST`, `PUBLIC_IPV4`, `POSTGRES_PASSWORD` and `ADMIN_PUBKEYS` in `.env`, then start everything:

```sh
sudo docker compose up -d
```

`ADMIN_PUBKEYS` lists the npubs of the admins, who sign in at `https://SITE_HOST/admin`. Only they connect domains, and each of them manages every domain of the server. They also receive the mail sent to `abuse@` and `postmaster@` on every domain. Everyone else gets addresses: those an admin gives them, and those they create on the domains an admin opens to everyone. Caddy gets the certificate when it starts. Logs: `sudo docker compose logs -f server`.

The SMTP server waits for that certificate: on a first start it restarts until Caddy has it, which takes a few seconds once the A record resolves.

## Updating

The [CI](../.github/workflows/ci.yml) publishes the images of `server`, `web`, `rspamd` and `unbound` on every push to `main`, for amd64 and arm64. `compose.yml` changes with them, so download it again too, and keep your own changes in `compose.override.yml`:

```sh
curl -fLO https://raw.githubusercontent.com/nogringo/nostr-mail-server/main/deploy/compose.yml
sudo docker compose pull
sudo docker compose up -d
```

The old server finishes the emails it is sending first and still takes mail meanwhile, so stopping it can take up to 45 seconds.

To run your own code, clone the repository and work from `deploy/`, where `sudo docker compose up -d --build` builds the four images from the sources. The files this page places next to `compose.yml` then go there.

## Next to other services

Caddy takes ports 80 and 443, so on a machine that serves other sites, it serves them too, unless it stays [behind the proxy already there](#behind-another-reverse-proxy). Two things only that machine holds go next to `compose.yml`: `sites/`, whose `.caddy` files are added to the [Caddyfile](../web/Caddyfile), and `compose.override.yml`, which Compose reads along with `compose.yml`. It gives Caddy those files and the Docker network of the other services:

```yaml
services:
  web:
    volumes:
      - ./sites:/etc/caddy/sites:ro
    networks:
      - default
      - other

networks:
  other:
    external: true
```

```
# sites/blog.caddy
blog.example.com {
	reverse_proxy blog:8080
}
```

While another mail server still holds port 25, this one runs without it, and receives nothing over SMTP:

```yaml
services:
  server:
    ports: !reset []
```

Caddy reads a changed file after `sudo docker compose up -d --force-recreate --no-deps web`. Check it first with `sudo docker compose run --rm --no-deps web caddy validate --config /etc/caddy/Caddyfile`.

## Behind another reverse proxy

A machine whose reverse proxy keeps ports 80 and 443 leaves it in front: it holds the certificates, and `web` answers it in plain HTTP. Port 25 still goes straight to `server`. This `compose.override.yml` puts `web` on the Docker network of the proxy, here `proxy`, and gives `server` the certificate of `SITE_HOST` for STARTTLS:

```yaml
services:
  web:
    command: caddy run --config /etc/caddy/Caddyfile.behind-proxy --adapter caddyfile
    ports: !reset []
    networks:
      - default
      - proxy

  server:
    environment:
      TLS_CERT_FILE: /certs/mail.example.com.crt
      TLS_KEY_FILE: /certs/mail.example.com.key
    volumes:
      - /path/to/the/certificates:/certs:ro

networks:
  proxy:
    external: true
```

For a proxy that runs outside Docker, leave out the networks and publish `web` to the machine alone, with `ports: !override ["127.0.0.1:8080:80"]`.

The proxy sends three kinds of hosts to `web`: `SITE_HOST`, `nostr.SITE_HOST`, and each connected domain whose A record points at this machine. With Caddy:

```
mail.example.com, nostr.mail.example.com, example.com {
	reverse_proxy nostr-mail-server-web-1:80
}
```

A connected domain that already has a site on this proxy keeps it, and only sends `/.well-known/nostr.json` to `web`. Any other proxy has to do what Caddy does by default:

- keep the `Host` header, which the signature of each request covers;
- add the address of the client to `X-Forwarded-For`, or every client shares the same hourly limits;
- let WebSockets through on `nostr.SITE_HOST`;
- take request bodies as large as the mail your server sends. Nginx stops at 1 MB by default.

`server` runs as uid 10001 and has to be able to read both certificate files. It reads them again every hour, so mount their directory rather than the files, which a renewal replaces. Caddy keeps its keys readable by their owner only: run it as that uid too (`user: "10001:10001"`), once its data and configuration directories belong to it (`chown -R 10001:10001`). Its certificates are in `caddy/certificates/acme-v02.api.letsencrypt.org-directory/<host>/` of its data directory, with `cert_issuer acme` in its global options so that they stay there.

## Spam

`server` hands every message it receives to `rspamd`, which scores it with its default rules: `server` refuses what Rspamd rejects and marks as spam what it flags. While `rspamd` is down, mail goes through unchecked. `redis` keeps what Rspamd needs between messages. Greylisting answers `451` to a new sender of a message that scores as suspicious, and lets it through when the sender retries after five minutes, remembering it a day. Bayes learns as spam the mail Rspamd rejects and as ham the mail scoring below zero, and scores mail once it learned 200 of each. The neural network, on by default with Redis, trains on the rule results of the messages, never their content. Redis is capped at 256 MB, saved to its volume, and reachable from `rspamd` alone. Rspamd sets no rate limit by default. [`rspamd/`](rspamd/) holds the settings its image carries: no log line per message and no scan history, every message scanned whatever the size limit set on the admin page, Redis and Bayes learning, and Unbound as its resolver.

DNS blocklists refuse the queries of public resolvers, the ones Docker would forward to otherwise, so `unbound` resolves from this machine, on its own network at `192.0.2.254`. `server` uses it too, for its record checks and the [blocklists](../server/README.md#blocklists) set on the admin page, with Docker's resolver behind it while `unbound` does not answer. Spamhaus, which Rspamd queries by default, is free for non-commercial use only: a paid service takes a [DQS key](https://github.com/spamhaus/rspamd-dqs).

## Sending

The server sends mail itself, from `PUBLIC_IPV4`: Docker gives the container no IPv6, so it goes out over IPv4. Two records make receivers trust it:

| Record | Where | Value |
|--------|-------|-------|
| TXT (SPF) | `SITE_HOST` | `v=spf1 ip4:<PUBLIC_IPV4> -all` |
| PTR | `PUBLIC_IPV4`, at the hosting provider | `SITE_HOST` |

The connected domains include `SITE_HOST` in their own SPF record, so this one has to list the machine's address. The admin page, `https://SITE_HOST/admin`, checks both along with the A records of `SITE_HOST`, which should have no AAAA, and of `nostr.SITE_HOST`. No AAAA for `SITE_HOST`, because Docker hands the server the connections it gets over IPv6 from its own gateway address, so SPF would be checked against the wrong address.

## Backups

The database holds the key and DKIM key of every domain, the addresses and the members: without it, every domain has to be connected again. Another machine fetches it every day, encrypted to a key neither machine holds. It connects with an SSH key that can do nothing but ask for a backup, and the mail server has no access to it: whoever breaks into the mail server cannot delete the backups, and whoever breaks into the backup machine cannot read them.

1. On your own computer, create the key that opens the backups, and keep `backup-key.txt` in a password manager: no backup opens without it. `-pq=false` is for the age 1.2 of Ubuntu, which does not know the post-quantum keys newer versions create by default (leave it out if your `age-keygen` refuses it).

```sh
age-keygen -pq=false -o backup-key.txt
```

2. On the backup machine, create its SSH key, and copy [`pull-backup.sh`](pull-backup.sh) there:

```sh
ssh-keygen -t ed25519 -N '' -C nostr-mail-backup -f ~/.ssh/nostr-mail-backup
```

3. On the mail server, run `sudo apt install age`, set `BACKUP_RECIPIENT` in `.env` to the public key of step 1 (`age1...`), and download [`backup.sh`](backup.sh) next to `compose.yml`:

```sh
curl -fLO https://raw.githubusercontent.com/nogringo/nostr-mail-server/main/deploy/backup.sh && chmod +x backup.sh
```

Then add the SSH public key of step 2 to `~/.ssh/authorized_keys`, held to this script. The user needs `sudo` without a password:

```
restrict,command="/home/ubuntu/nostr-mail-server/backup.sh" ssh-ed25519 AAAA... nostr-mail-backup
```

4. On the backup machine, connect once by hand to accept the host key of the mail server, then run the script every day with `crontab -e`:

```sh
ssh -i ~/.ssh/nostr-mail-backup ubuntu@mail.example.com > /dev/null
```

```
17 3 * * * $HOME/pull-backup.sh ubuntu@mail.example.com $HOME/backups/nostr-mail >> $HOME/nostr-mail-backup.log 2>&1
```

Backups are kept 30 days, and the old ones only go after a new one succeeds. Nothing warns of a failure yet: look at the date of the last file now and then. The mail waiting to be sent and its blobs are left out, as a restored queue would send again what already went out. `.env`, the certificates and what Rspamd learned are not backed up either.

To restore, start Postgres alone on the machine (`sudo docker compose up -d --wait postgres`, after `sudo docker compose stop server` if it runs), then from the computer that has the key:

```sh
age -d -i backup-key.txt nostrmail-<date>.dump.age | ssh ubuntu@mail.example.com \
  'cd nostr-mail-server && sudo docker compose exec -T postgres pg_restore -U nostrmail -d nostrmail --clean --if-exists --single-transaction'
```

It replaces the database or, if anything fails, changes nothing. `sudo docker compose up -d` then starts the rest, and applies the migrations the backup lacks.

## Moving from nmail-api

A domain that [nmail-api](https://github.com/nogringo/nmail-api) serves moves here with its accounts:

1. Connect the domain on the admin page, and open it to everyone, so that every npub keeps receiving there. Its DNS records can wait.
2. Export its accounts from the database of nmail-api with [`nmail-api-export.sql`](nmail-api-export.sql), on its machine, with the user its `DATABASE_URL` names:

```sh
sudo docker exec -i <postgres container> psql -U <user> -d nmail -At -v domain=example.com < nmail-api-export.sql > accounts.json
```

3. Import them here. Without `--apply`, the command only prints what it would do:

```sh
sudo docker compose exec -T server node dist/import.js example.com < accounts.json
sudo docker compose exec -T server node dist/import.js example.com --apply < accounts.json
```

Every address keeps its key, its privacy and its date, and its key manages it, however short its name. The keys that sent mail through nmail-api, at least once and from any domain, become [members](../server/README.md#members), brought in by the first key of `ADMIN_PUBKEYS`: look at how many there are before `--apply`. The other keys receive until someone invites them. The keys nmail-api disabled are [blocked](../server/README.md#blocked-keys) and their addresses disabled, but mail to their npub address reaches them again. The command lists the addresses it leaves out: `reserved` ones, like `_smtp` or a name that is a pubkey, those `deleted` here, and those `taken` by another key here.

The import only adds what is missing, so run both commands again right before the DNS records change, to catch the addresses created meanwhile. An address released on nmail-api in between stays here. The plans are not imported: set the [quotas](../server/README.md#quotas) instead, `recipientsPerDay` first.
