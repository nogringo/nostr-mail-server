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
2. Copy the repository to the machine, then:

```sh
cd deploy
cp .env.example .env    # set SITE_HOST, PUBLIC_IPV4, POSTGRES_PASSWORD and ADMIN_PUBKEYS
sudo docker compose up -d --build
```

`ADMIN_PUBKEYS` lists the npubs of the admins, who sign in at `https://SITE_HOST/admin`. Only they connect domains, and each of them manages every domain of the server. They also receive the mail sent to `abuse@` and `postmaster@` on every domain. Everyone else gets addresses: those an admin gives them, and those they create on the domains an admin opens to everyone. Caddy gets the certificate when it starts. To update, copy the new code and run `sudo docker compose up -d --build` again. Logs: `sudo docker compose logs -f server`.

The SMTP server waits for that certificate: on a first start it restarts until Caddy has it, which takes a few seconds once the A record resolves.

## Spam

`server` hands every message it receives to `rspamd`, which scores it with its default rules: `server` refuses what Rspamd rejects and marks as spam what it flags. While `rspamd` is down, mail goes through unchecked. `redis` keeps what Rspamd needs between messages. Greylisting answers `451` to a new sender of a message that scores as suspicious, and lets it through when the sender retries after five minutes, remembering it a day. Bayes learns as spam the mail Rspamd rejects and as ham the mail scoring below zero, and scores mail once it learned 200 of each. The neural network, on by default with Redis, trains on the rule results of the messages, never their content. Redis is capped at 256 MB, saved to its volume, and reachable from `rspamd` alone. Rspamd sets no rate limit by default. `rspamd/` holds its settings: no log line per message and no scan history, Redis and Bayes learning, and Unbound as its resolver.

DNS blocklists refuse the queries of public resolvers, the ones Docker would forward to otherwise, so `unbound` resolves from this machine, on its own network at `192.0.2.254`. `server` uses it too, for its record checks and the [blocklists](../server/README.md#blocklists) set on the admin page, with Docker's resolver behind it while `unbound` does not answer. Spamhaus, which Rspamd queries by default, is free for non-commercial use only: a paid service takes a [DQS key](https://github.com/spamhaus/rspamd-dqs).

## Sending

The server sends mail itself, from `PUBLIC_IPV4`: Docker gives the container no IPv6, so it goes out over IPv4. Two records make receivers trust it:

| Record | Where | Value |
|--------|-------|-------|
| TXT (SPF) | `SITE_HOST` | `v=spf1 ip4:<PUBLIC_IPV4> -all` |
| PTR | `PUBLIC_IPV4`, at the hosting provider | `SITE_HOST` |

The connected domains include `SITE_HOST` in their own SPF record, so this one has to list the machine's address. The admin page, `https://SITE_HOST/admin`, checks both along with the A records of `SITE_HOST`, which should have no AAAA, and of `nostr.SITE_HOST`. No AAAA for `SITE_HOST`, because Docker hands the server the connections it gets over IPv6 from its own gateway address, so SPF would be checked against the wrong address.

## Moving from nmail-api

A domain that [nmail-api](https://github.com/nogringo/nmail-api) serves moves here with its accounts:

1. Connect the domain on the admin page, and open it to everyone, so that every npub keeps receiving there. Its DNS records can wait.
2. Export its accounts from the database of nmail-api, on its machine:

```sh
sudo docker exec -i <postgres container> psql -U nmail -d nmail -At -v domain=example.com < nmail-api-export.sql > accounts.json
```

3. Import them here. Without `--apply`, the command only prints what it would do:

```sh
sudo docker compose exec -T server node dist/import.js example.com < accounts.json
sudo docker compose exec -T server node dist/import.js example.com --apply < accounts.json
```

Every address keeps its key, its privacy and its date, and its key manages it, however short its name. The keys that sent mail through nmail-api, at least once and from any domain, become [members](../server/README.md#members), brought in by the first key of `ADMIN_PUBKEYS`: look at how many there are before `--apply`. The other keys receive until someone invites them. The keys nmail-api disabled are [blocked](../server/README.md#blocked-keys) and their addresses disabled, but mail to their npub address reaches them again. The command lists the addresses it leaves out: `reserved` ones, like `_smtp` or a name that is a pubkey, those `deleted` here, and those `taken` by another key here.

The import only adds what is missing, so run both commands again right before the DNS records change, to catch the addresses created meanwhile. An address released on nmail-api in between stays here. The plans are not imported: set the [quotas](../server/README.md#quotas) instead, `recipientsPerDay` first.
