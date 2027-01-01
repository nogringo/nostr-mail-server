# nostr-mail-server API

Lets the admins connect domains, tells them which DNS records to publish and checks them. The admins declare addresses on these domains, any key creates its own on those they share, and NIP-05 serves them. Mail sent to those addresses over SMTP is delivered to their pubkeys over Nostr, and mail their pubkeys send from them over Nostr goes out over SMTP.

## Authentication

Every route below, up to [NIP-05](#nip-05), is authenticated with [NIP-98](https://github.com/nostr-protocol/nips/blob/master/98.md) (`Authorization: Nostr <base64 kind-27235 event>`), bound to the method and to the host and path of the request. The signing pubkey decides what the request may do: the keys of `ADMIN_PUBKEYS` are the admins, who manage every domain and every address, and any other key is a user, who manages the addresses it created.

A request with a body needs the SHA-256 of that exact body, hex, in a `payload` tag, and a `payload` tag on a request without one names the hash of an empty body: otherwise `401 payload_mismatch`. A token is taken once: sent again while it is fresh, it answers `401 replayed_event`, so one that leaked from a log or a proxy is no use. The other refusals are `401 missing_auth`, `invalid_token`, `invalid_event`, `invalid_signature`, `stale_event` (more than 10 minutes old, or more than 60 seconds in the future), `method_mismatch` and `url_mismatch`.

## Account

`GET /account` tells any key what it has on the server:

```json
{
  "admin": false,
  "blocked": false,
  "sends": true,
  "membership": {
    "joinedAt": "2026-10-20T12:00:00.000Z",
    "invitesFrom": "2026-11-19T12:00:00.000Z",
    "invited": [{ "pubkey": "<hex>", "joinedAt": "2026-11-20T12:00:00.000Z" }]
  },
  "request": null,
  "sharedDomains": ["example.com"],
  "npubOnlyDomains": [],
  "receiveOnlyDomains": [],
  "addresses": [],
  "givenAddresses": ["team@example.org"],
  "quotas": { "minNameLength": 6, "addressesPerHour": 12, "recipientsPerDay": null, "addressesPerIpPerHour": null, "recipientsPerIpPerHour": null, "invitations": 5, "daysBeforeInviting": 30, "requestsPerIpPerHour": 3 }
}
```

`blocked` tells whether the key is a [blocked key](#blocked-keys), and `sends` whether it sends from the addresses it creates, as an admin, a [member](#members) or a key of the [allowlist](#allowlist) that is not blocked. `membership` is `null` for a key that is no [member](#members), and for an admin. `request` is the [request](#requests) of a key that asked to become one, `{"triedFrom": null, "requestedAt": "<date>", "refused": false, "written": true}`. `sharedDomains` are the [domains shared](#shared-domains) with the key, where it has its npub address, and `npubOnlyDomains` those among them where [only the admins create others](#who-creates-addresses): always empty for an admin. `receiveOnlyDomains` are those, among `sharedDomains` and the domains of its `addresses`, where the key would not send even as a member, since [only the admins do](#who-sends) or since the last check did not find SPF and DKIM: always empty for an admin. `addresses` are the [addresses](#addresses) that deliver to the key and that it manages, and `givenAddresses` those an admin gave it, by name only since their other pubkeys are not its business. `quotas` are the [quotas](#quotas) of the key, every one `null` for an admin.

## Members

A new key costs nothing, so a key nobody vouches for only receives. A member sends mail from the addresses it creates and from its [npub addresses](#addresses), and brings other members in. The admins do both without being members, and an address an admin gives a key sends without the key being one: an address another key created, or any address of the key on a domain whose [catch-all](#catch-all) it is. The keys of the [allowlist](#allowlist) send too, and invite nobody. An admin can keep a domain [for the admins to send from](#who-sends).

| Method | Path | Action |
|--------|------|--------|
| `PUT` | `/members/{npub or hex}` | Bring the key in, for an admin or a member: `201` with `{"member": {"pubkey": "<hex>", "invitedBy": "<hex>", "joinedAt": "<date>"}}`, `409 already_member`, `400 invalid_pubkey`, `400 admin_key` for an admin, `403 key_blocked` when the key or the caller is [blocked](#blocked-keys) |
| `POST` | `/members/requests` | Body `{"message": "..."}`: [ask the admins](#requests) to become a member |

A member invites within its [quotas](#quotas): `403 invitation_too_early` until it has been one for `daysBeforeInviting` days, then `403 invitation_limit` once it brought `invitations` keys in. Any other key gets `403 not_member`.

The server remembers who invited each member, so that an admin can [block](#blocked-keys) a member with everyone it brought in. Only the admins see it: a member sees the keys it invited, and not who invited it.

### Requests

A key that created an address asks the admins to become a member, once, with a message of 500 characters at most: `201` with `{"request": {"triedFrom": null, "requestedAt": "<date>", "refused": false, "written": true}}`. It answers `400 invalid_message`, `403 no_address` for a key that created no address and never tried to send, `403 key_blocked`, `409 already_member`, `409 already_requested`, refused or not, and `429 request_ip_quota` past the [quota](#quotas) of the client.

An email [refused](#receiving-the-wraps) because its sender is no member asks too, once, within the same quota: such a request has no message (`written` is `false`) and keeps the address the key tried to send from in `triedFrom`, and nothing else of the email, which is not sent once the key is accepted unless the client sends it again. The key can then write its message, once, even after the admins refused the attempt, which makes the request wait again. Another attempt never does.

Each request, and the message a key writes after an attempt, sends every admin, and every key of the [setting](#settings) `requestWatchers`, an email from `postmaster@<domain>`, [pushed to their phones](#push-notifications). It gives the npub, the message and the link to answer, `https://<MX_HOST>/admin#requests`. Its `Reply-To` is the address the key tried to send from, or else one it created, or else its npub address on the first shared domain, so that answering the email writes to the key. The key of the domain of that address writes it, or that of the first domain when the key has no address left. It is sent once, like a [bounce](#delivery): when no relay takes it, the request still waits on the admin page.

`GET /admin/requests` lists those that wait, the 100 first out of `total`:

```json
{
  "requests": [
    {
      "pubkey": "<hex>",
      "message": "I am Alice, and I write to my clients",
      "triedFrom": null,
      "requestedAt": "2026-10-20T12:00:00.000Z",
      "addressSince": "2026-10-12T12:00:00.000Z",
      "followers": 3
    }
  ],
  "total": 1
}
```

`followers` counts the admins and the members, blocked ones left out, whose follow list (kind 3) on the indexer relays names the key, or is `null` when none of their lists was found. The most followed keys come first, then those that wrote a message (`message` is `null` for the others), then those with the oldest address they created (`addressSince`, `null` without one), then the oldest requests: keys made by a robot end up last.

Bringing the key in with `PUT /members/{key}` accepts its request, which goes away, whoever invites it. A key that asked, refused since or not, then gets an email from `postmaster@<domain>`, [pushed to its phones](#push-notifications) too, written by the key of the domain of the address it tried to send from, or else of an address it created, or else of the first shared domain. The domains where [only the admins send](#who-sends), and those whose last check did not find SPF and DKIM, are left out, and a key with no other gets no email. It has an empty `mail-from` and is sent once, like a [bounce](#delivery). Refusing it drops the message and keeps the key from writing another, while an admin or a member can still bring it in.

### Allowlist

With the [setting](#settings) `allowlistUrl`, the keys of a list kept elsewhere send like members, from their first email and without asking, such as [nostr-allowlist](https://github.com/nogringo/nostr-allowlist), whose keys are at `https://raw.githubusercontent.com/nogringo/nostr-allowlist/main/pubkeys.txt`. They are no members: they invite nobody, stay out of the admin page, and stop sending once the list drops them. The [quotas](#quotas) apply to them. A key that is not on the list is only unknown: it asks the admins like before. An admin can also [share a domain](#shared-domains) with the keys of the list alone.

The admins have the last word: a [blocked](#blocked-keys) key does not send, nor one whose request they refused, until it is made a member.

The list is a text file with one key per line, in hex or npub, 16 MiB at most. The other lines are left out. The server reads it when an admin sets it, when it starts and every hour, and keeps the keys in Postgres: while the list cannot be read, or names no key, those read last still count. The site that serves the list sees the server ask for the whole file, and none of the keys that use the server.

## Domains

A domain belongs to the server: every admin manages every one of them. Any other key gets `403 not_admin`.

| Method | Path | Action |
|--------|------|--------|
| `PUT` | `/domains/{domain}` | Connect a domain: `201` when created, `200` when it already was, `400 invalid_domain` |
| `GET` | `/domains/{domain}` | One domain |
| `POST` | `/domains/{domain}/check` | Look the records up now and store the result |
| `PUT` | `/domains/{domain}/nip05` | Body `{"nip05": "server"}` or `{"nip05": "owner"}`: who serves the [NIP-05](#nip-05) of the domain, this server or the domain's own website, then check the records, `400 invalid_nip05` |
| `GET` | `/domains/{domain}/key` | `{"nsec": "nsec1..."}`, the secret of the [domain key](#domain-key) |
| `PUT` | `/domains/{domain}/key` | Body `{"nsec": "nsec1..."}`: the domain key becomes this one, see [Domain key](#domain-key) |
| `PUT` | `/domains/{domain}/shared` | Body `{"shared": "everyone"}` or `{"shared": "allowlist"}`: [share](#shared-domains) the domain with any key, or with those of the [allowlist](#allowlist), or keep it to the admins with `null`, `400 invalid_shared`, `409 domain_catch_all` while the catch-all is on |
| `PUT` | `/domains/{domain}/creating` | Body `{"creating": "users"}` or `{"creating": "admins"}`: [who creates addresses](#who-creates-addresses) on the domain, `400 invalid_creating` |
| `PUT` | `/domains/{domain}/sending` | Body `{"sending": "members"}` or `{"sending": "admins"}`: [who sends](#who-sends) from the domain, `400 invalid_sending` |
| `PUT` | `/domains/{domain}/catch-all` | Body `{"pubkey": "<hex or npub>"}`: turn the [catch-all](#catch-all) on for this key, or off with `null`, `400 invalid_pubkey`, `409 domain_shared` while the domain is [shared](#shared-domains) |
| `DELETE` | `/domains/{domain}` | Remove the domain with its addresses: `204` |

Every route but the first answers `404 domain_not_found` for a domain that is not connected.

A domain is returned as:

```json
{
  "domain": "example.com",
  "bridgePubkey": "<hex of the domain key>",
  "checkedAt": "2026-10-20T12:00:00.000Z",
  "blossomServers": ["https://blossom.nmail.li"],
  "nip05": "server",
  "shared": null,
  "creating": "users",
  "sending": "members",
  "catchAllPubkey": null,
  "createdAt": "2026-10-20T11:58:00.000Z",
  "records": [
    {
      "id": "mx",
      "type": "MX",
      "name": "example.com",
      "value": "mx.example.org",
      "priority": 10,
      "required": true,
      "check": { "status": "missing", "found": [] }
    }
  ]
}
```

`check` is `null` until the first check. Its `status` is `ok`, `missing`, `mismatch` or `error` (the lookup failed), and `found` holds what DNS returned, so a client can show what is wrong.

A domain is in service as soon as it is connected, whatever its records say: mail reaches it once its MX record leads here, and NIP-05 once its A record does. Only [sending](#receiving-the-wraps) waits for a check that found SPF and DKIM. The server remembers for good the domains it served: their [`abuse@`](#abuse-reports) still takes mail once they are removed.

### Records

| id | Type | Name | Value | Passes when |
|----|------|------|-------|-------------|
| `mx` | MX | `<domain>` | `MX_HOST`, priority 10 | Every MX is `MX_HOST` |
| `nip05`, served here | A | `<domain>` | `PUBLIC_IPV4` | Every A record is `PUBLIC_IPV4`, and there is no AAAA record |
| `nip05`, served by the domain's website | NIP-05 | `_smtp@<domain>` | The domain key, hex | The `nostr.json` of the domain gives this key for `_smtp` |
| `spf` | TXT | `<domain>` | `v=spf1 include:<SPF_INCLUDE> ~all` | One SPF record, which includes `SPF_INCLUDE` |
| `dkim` | TXT | `<selector>._domainkey.<domain>` | `v=DKIM1; k=rsa; p=<key>` | Its `p=` is the domain's public key |
| `dmarc` | TXT | `_dmarc.<domain>` | `v=DMARC1; p=none` | One DMARC record, any policy (recommended, not required) |

Each domain gets its own 2048-bit DKIM key and its own Nostr key pair, served as `_smtp@<domain>` (see [NIP-05](#nip-05)), both generated when it is connected. The DKIM private key stays on the server. It also gets the [Blossom servers](#settings) of the server at that time, which store the large mail it receives.

### Domain key

An admin reads the nsec of the domain key with `GET /domains/{domain}/key`, answered with `Cache-Control: no-store`.

`PUT /domains/{domain}/key` replaces it with the key of the given nsec, and answers the domain. A replaced key is gone for good, and so is the mail clients wrapped to it that waits to be sent, since only that key opens it. The [lists](#lists-of-the-domain-key) of the new key are published at once, and the [server's relay](#receiving-the-wraps) takes the mail wrapped to it right away. Giving the nsec the server already holds changes nothing. It answers `400 invalid_nsec`, `400 admin_key` for the key of an admin (the server opens every gift wrap sent to the domain key and replaces its lists), `409 key_in_use` for the key of another domain and `404 domain_not_found`.

### Lists of the domain key

The domain key writes the mail the domain receives, so clients read its lists to find what it refers to. Every check publishes, signed by that key, on the indexer relays of the [settings](#settings):

| Kind | Content |
|------|---------|
| 10002 (NIP-65) | The [server's relay](#receiving-the-wraps), as a read relay only, since it serves nothing |
| 10050 (NIP-17) | The server's relay, where clients send the mail the domain relays |
| 10063 (BUD-03) | The server's [Blossom endpoint](#receiving-the-blobs), for the clients that know no inbox server |
| 11708 ([inbox servers](https://openspecs.uid.ovh/spec/npub1kg4sdvz3l4fr99n2jdz2vdxe2mpacva87hkdetv76ywacsfq5leqquw5te/bud-inbox-servers)) | The server's Blossom endpoint, where clients upload the large mail the domain sends |

A failed publication is logged and does not fail the check: checking again publishes the lists again. Every domain key publishes its lists again when an admin changes the indexer relays, and when the server starts with a relay or Blossom server its lists do not name yet (a new `MX_HOST`, or a release that adds a list).

## Addresses

An address points a local part of a domain at one pubkey or more. The admins declare them on every domain. On a [shared domain](#shared-domains), other keys create addresses for themselves with the same routes. An address is managed by the key that created it and by the admins.

| Method | Path | Action |
|--------|------|--------|
| `GET` | `/domains/{domain}/addresses` | `{"addresses": [...], "deletedAddresses": [...]}`: the addresses of the domain and the [deleted](#deleted-addresses) ones, for an admin |
| `PUT` | `/domains/{domain}/addresses/{localPart}` | Body `{"pubkeys": ["<hex or npub>"], "private": false, "enabled": true}`: `201` when created, `200` when an existing address now points at these pubkeys with this privacy and state, `409 address_deleted` for a deleted one, `403 key_blocked` for a new one from a [blocked key](#blocked-keys), `429 address_rate_quota` or `429 address_ip_quota` for a new one past the caller's [quotas](#quotas). Without `pubkeys`, an address keeps its own and a new one gets the caller's |
| `POST` | `/domains/{domain}/addresses` | The same body: `201` with a new address under a [random name](#random-names), or the errors of `PUT` for a new one |
| `DELETE` | `/domains/{domain}/addresses/{localPart}` | `204`, or `404 address_not_found`. The address joins the deleted ones |
| `PUT` | `/domains/{domain}/addresses/{localPart}/blocked-senders/{sender}` | [Block a sender](#blocked-senders): `200` with the address, `404 address_not_found`, `400 invalid_sender`, `403 blocked_senders_limit` |
| `DELETE` | `/domains/{domain}/addresses/{localPart}/blocked-senders/{sender}` | Unblock it: `204`, or `404 blocked_sender_not_found` |
| `DELETE` | `/domains/{domain}/deleted-addresses/{localPart}` | Let a deleted address be created again, for an admin: `204`, or `404 deleted_address_not_found` |
| `DELETE` | `/domains/{domain}/deleted-addresses` | Let every deleted address be created again, for an admin: `204` |

The routes for an admin answer `403 not_admin` to any other key. Every route answers `404` for a domain that is not connected. `PUT` also answers `400` with `invalid_local_part`, `reserved_local_part`, `invalid_pubkeys`, `too_many_pubkeys` (more than 50), `invalid_private` or `invalid_enabled`.

An address is returned as:

```json
{
  "domain": "example.com",
  "localPart": "alice",
  "address": "alice@example.com",
  "pubkeys": ["<hex>"],
  "createdBy": "<hex>",
  "private": false,
  "enabled": true,
  "receivedCount": 12,
  "blockedCount": 3,
  "sentCount": 5,
  "blockedSenders": ["promo.example", "spam@sender.example"],
  "createdAt": "2026-10-20T12:00:00.000Z"
}
```

The counts are those SimpleLogin shows for an alias: the messages delivered to its pubkeys, those it dropped because it is disabled or blocks the sender, and those sent from it. They are counts only: no message is kept. An npub address is not stored, so it counts nothing and blocks no sender.

An address delivers its mail to every pubkey it lists, each in its own wrap, and each of them sends from it, the key that created it only as a [member](#members), a key of the [allowlist](#allowlist) or an admin, as a SimpleLogin alias does with its mailboxes. A repeated pubkey is kept once, and a pubkey without inbox relays is skipped while another one has some. [NIP-05](#nip-05) shows one pubkey per name, and a Nostr client that finds it writes to it directly, so it shows none for an address with several: mail from Nostr clients then comes through SMTP and reaches them all. Once the address is back to one pubkey, NIP-05 shows it again unless the address is private. Only an admin gives an address other pubkeys than the caller's.

An admin sends from any name of a domain that is free, without declaring it: the name becomes its private address as the email is queued, so that the replies reach it and no other key takes the name afterwards. That leaves out the addresses of other keys, the deleted ones and the reserved names.

An address is public unless `private` is `true`. A private address receives and sends like a public one, but [NIP-05](#nip-05) does not show its pubkey: nobody can link the address to the key it reaches. `PUT` without `private` makes the address public.

An address is enabled unless `enabled` is `false`. A disabled address takes its mail and drops it, answering `250` like a delivery so the sender cannot tell, as SimpleLogin does. NIP-05 hides it too, or Nostr clients would write to its key around it. It still sends, and the catch-all does not create it again, since it exists. A disabled `abuse` or `postmaster` still reaches the admins, just not its own pubkeys. `PUT` without `enabled` enables the address.

A local part is lowercased and keeps to the NIP-05 characters: dot-separated runs of `a-z`, `0-9`, `-` and `_`, 64 characters at most. The [catch-all](#catch-all), and an admin that writes from them, create other ones too, like `you+news`, which are then managed like the rest, URL-encoded in the path. Reserved names cannot be declared:

- `_smtp`, the domain's own key.
- Anything starting with `npub1`, and a pubkey in hex or in base36 (48 to 50 characters), the two other forms Nostr Mail clients offer, which work the same: an npub local part resolves to its pubkey without being declared, for the keys the domain is [shared](#shared-domains) with, and for those [NIP-05](#nip-05) already shows there, those with an address that is neither private nor disabled and has one pubkey. Any other key, an admin's or that of a private address included, has no npub address there: otherwise, trying npubs would tell whose the domain and its private addresses are. A key [sends](#receiving-the-wraps) from its npub address as a [member](#members), a key of the [allowlist](#allowlist) or an admin, and only receives there otherwise, even when an admin gave it another address of the domain.

The addresses are deleted with their domain. [Those of nmail-api](../deploy/README.md#moving-from-nmail-api) can be imported.

### Random names

`POST` creates an address under a name the server picks, as SimpleLogin's word scheme does: two words of the BIP-39 English list and three digits, like `ribbon_forest042`. The name is one nobody holds and that was never deleted. It counts in the quotas like any new address.

### Blocked senders

Whoever manages an address blocks senders on it, as SimpleLogin blocks a contact: mail from them is taken and dropped, answered `250` like a delivery so the sender cannot tell, and counted as blocked. A sender is an address, like `spam@sender.example`, or a domain, like `sender.example`, which blocks its subdomains too. Both are lowercased, the domain in ASCII, and URL-encoded in the path. A message is checked against the addresses of its `From` field and its envelope sender. An address blocks 500 senders at most, and they go with it when it is deleted.

A key behind an address that blocks the sender still gets the message when another address of the same transaction reaches it.

### Shared domains

An admin shares a domain with everyone or with the keys of the [allowlist](#allowlist). Each of these keys receives at its npub address, creates addresses that deliver to itself unless [only the admins do](#who-creates-addresses), and keeps managing them once the domain is no longer shared with it. It sends from all of them as a [member](#members) or a key of the allowlist.

A domain shared with the allowlist does everything for the keys of the list, and nothing for the others, members included: an admin still gives them addresses. A key the list drops, or whose request an admin refused, creates no more addresses there and loses its npub address, unless it has a public address on the domain. The addresses it created still receive. Without an allowlist, the domain is shared with nobody. The admins can still change or remove them, and take over those they point at other pubkeys.

The routes are those of the [addresses](#addresses). For a key that is not an admin:

- `PUT` and `POST` leave `pubkeys` out, or name the pubkeys the address already has, the caller's own for a new one: anything else answers `400 invalid_pubkeys`. A new address answers `403 domain_not_shared` when the domain is not shared with the caller, or when only the admins create addresses there.
- `PUT` answers `409 address_taken` when another key has the address, and `400 reserved_local_part` for a new address under one of the [names only the admins give](#names-of-the-domain). A name shorter than the [quota](#quotas) `minNameLength` answers `400 local_part_too_short`.
- `DELETE` and the blocked senders work on the addresses the caller created. The others answer `404 address_not_found`.
- [`GET /account`](#account) lists the addresses of the caller.

### Who creates addresses

`creating` tells who creates addresses on a domain: with `users`, the default, the keys it is [shared](#shared-domains) with, and with `admins` the admins alone. The keys a domain is shared with then have their npub address there and no other: everyone receives, and nobody picks a name. Those who created addresses before keep them, and still manage them. Alone, the setting opens nothing: on a domain that is not shared, only the admins create addresses either way.

### Who sends

`sending` tells who sends from the addresses it creates on a domain, and from its npub address there: with `members`, the default, the admins, the [members](#members) and the keys of the [allowlist](#allowlist), and with `admins` the admins alone. Everyone else only receives on such a domain, which can still be [shared](#shared-domains) with everyone. It suits the domain of a product, where mail from a stranger would pass for the product's own.

An address an admin gives a key sends either way, like those of the [catch-all](#catch-all) for its key. An email refused because only the admins send asks them for [nothing](#requests), since being a member would not change the answer. The mail already queued is checked against the setting again as it goes out.

### Names of the domain

Mail from `billing@` or `recovery@` passes for the domain's own, and mail to `contact@` is meant for whoever runs it. So only the admins give the names that speak for a domain: the mailboxes of RFC 2142, those of support, money, sign-in and security, the roles of a company, the technical ones, their main translations in the languages of the website, and the name of the domain itself (`example` on `example.com`). The list is in [`src/names.ts`](src/names.ts). A name made of several of them is one too, whatever the separators and with a number at the end or not: `security-team`, `support24`, `examplebilling`.

A key that created such an address before its name joined the list keeps it. Mail to one that nobody declared is refused like for any unknown address, but for [`abuse@`](#abuse-reports) and [`postmaster@`](#postmaster), which always exist.

### Deleted addresses

A deleted address is kept aside, and nothing creates it again, neither an admin, nor a key on a shared domain, nor the catch-all, until an admin lets it go. Mail to it is refused meanwhile: an address that leaked is dropped for good, and nobody gets the mail meant for whoever used it before. A deleted address is returned as:

```json
{
  "domain": "example.com",
  "localPart": "shop",
  "address": "shop@example.com",
  "deletedAt": "2026-10-23T12:00:00.000Z"
}
```

The deleted addresses go with the domain, like the addresses.

### Catch-all

With the catch-all on, mail to an address the domain does not know creates it for the key the admin picked, private, once the first message to it is delivered: `shop@` or `you+news@` need no declaring. A sender that only names the address in `RCPT TO`, or whose message is refused, creates nothing, so nobody can use up the [quota](#quotas) of the domain by trying names. A `+` is no separator: `you+news` is an address of its own, which can be deleted without touching `you`. Reserved names and deleted addresses are never created, nor any address past the hourly [quota](#quotas) of the domain: the mail is then refused like for an unknown address, as SimpleLogin does.

A domain is shared or catch-all, not both, since the catch-all would take the names a shared domain leaves to the keys that create them: sharing a catch-all domain answers `409 domain_catch_all`. The key of the catch-all manages the addresses created for it, and sends from them while the catch-all is on, or as a [member](#members) or a key of the [allowlist](#allowlist).

## Admin

The routes of the server itself, for the admins. Any other key gets `403 not_admin`.

| Method | Path | Action |
|--------|------|--------|
| `GET` | `/admin/domains` | `{"domains": [...], "members": [...], "blockedKeys": [...], "settings": {...}, "abuseReports": [...], "serverRecords": [...]}`: every [domain](#domains), with the count of its named addresses in `addressCount`, the [members](#members), oldest first, each with the count of those it brought in, directly or not, in `broughtIn`, the [blocked keys](#blocked-keys), the [settings](#settings), every [abuse report](#abuse-reports), newest first, and the [server's own records](#server-records) |
| `GET` | `/admin/abuse-reports/{id}` | The message of an [abuse report](#abuse-reports), or `404 abuse_report_not_found` |
| `DELETE` | `/admin/abuse-reports/{id}` | Delete the abuse report: `204`, or `404 abuse_report_not_found` |
| `PUT` | `/admin/blocked-keys/{npub or hex}` | [Block the key](#blocked-keys): `201` when blocked, `200` when it already was, `400 invalid_pubkey`, `400 admin_key` for an admin |
| `PUT` | `/admin/blocked-keys/{npub or hex}/branch` | Block the key and every member it brought in, directly or not: `200` with `{"blockedKeys": [...]}`, the key first, `400 invalid_pubkey`, `400 admin_key` for an admin |
| `GET` | `/admin/requests` | The [requests](#requests) to become a member |
| `DELETE` | `/admin/requests/{npub or hex}` | Refuse the request: `204`, or `404 request_not_found` |
| `DELETE` | `/admin/blocked-keys/{npub or hex}` | Unblock it: `204`, or `404 blocked_key_not_found` |
| `PATCH` | `/admin/settings` | Body with any of the [settings](#settings), the others keep their value, and so do the quotas left out of `quotas`: returns them all as `{"settings": {...}}`, or `400` with `invalid_max_received_message_bytes`, `invalid_max_sent_message_bytes`, `invalid_max_blob_storage_bytes`, `invalid_blossom_servers`, `invalid_indexer_relays`, `invalid_dnsbl_zones`, `invalid_request_watchers`, `invalid_allowlist_url`, `unreadable_allowlist` when no key was found at that URL, or `invalid_quotas` |

### Blocked keys

A blocked key sends no mail, whatever the address, creates no address and invites nobody. The addresses it has still receive, and it still manages them: an admin removes those that should stop too. A blocked [member](#members) stays one, and sends again once unblocked. Blocking a branch leaves out a member who became an admin, with those it invited. Each blocked key is returned as `{"pubkey": "<hex>", "blockedAt": "<date>"}`.

### Settings

What the admins change from the site, stored in Postgres and applied without a restart:

| Setting | Default | Description |
|---------|---------|-------------|
| `maxReceivedMessageBytes` | `52428800` (50 MiB) | Largest message accepted over SMTP, advertised with `SIZE` from the next connection. Like Gmail's, it leaves room for 25 MB of attachments, which base64 grows by a third. Between 64 KiB and 1 GiB |
| `maxSentMessageBytes` | `35651584` (34 MiB) | Largest blob the server's Blossom server takes, and largest one the outbox reads to send. Like Gmail's, it takes 25 MB of attachments once base64 grows them by a third. Between 64 KiB and 1 GiB |
| `maxBlobStorageBytes` | `1073741824` (1 GiB) | Largest size of the [blobs](#receiving-the-blobs) the server holds together, past which uploads are refused. Between 64 KiB and 1 TiB |
| `blossomServers` | `https://blossom.nmail.li`, `https://nostr.download`, `https://blossom.ditto.pub` | `https://` Blossom servers given to new domains for the large mail they receive, and used by the server's own key; connected domains keep theirs |
| `indexerRelays` | `wss://purplepag.es/`, `wss://user.kindpag.es/`, `wss://indexer.coracle.social/` | `wss://` relays where the lists of other pubkeys (kinds 3, 10002, 10050, 10063 and 11708) are looked up, and where the domain keys publish their [lists](#lists-of-the-domain-key) |
| `dnsblZones` | none | Five DNS [blocklists](#blocklists) at most, like `zen.spamhaus.org`, that refuse mail from the servers they list. Empty checks none |
| `requestWatchers` | none | Ten pubkeys at most, in npub or hex, told about each [request](#requests) to become a member besides the admins, without any right of theirs. Returned in hex |
| `allowlistUrl` | none | `https://` URL on a public host of the [allowlist](#allowlist), or `null` for none. It is read before anything is stored |
| `quotas` | `minNameLength` 6, `invitations` 5, `daysBeforeInviting` 30, `requestsPerIpPerHour` 3, the others `null` | The [quotas](#quotas) |

URLs must point at public hosts, and each list of URLs needs one at least.

### Quotas

What the users may do. The quotas apply to every key but the admins', and the one on new addresses to the catch-all of every domain, as anyone who writes to a domain makes it create some. A quota is a whole number, or `null` for no limit.

| Quota | Counts | Once reached |
|-------|--------|--------------|
| `minNameLength` | The characters in the name of an address a key creates, which leaves the short names for the admins to give. [Random names](#random-names), the catch-all and the addresses a key already has are not held to it | A shorter name answers `400 local_part_too_short` |
| `addressesPerHour` | The addresses one key created over the last hour, and those the catch-all of one domain did, deleted since or not | A new address answers `429 address_rate_quota`, and the catch-all creates none |
| `recipientsPerDay` | The recipients one key sent to over the last 24 hours, from every domain together | A mail that would go over is [refused](#receiving-the-wraps) |
| `addressesPerIpPerHour` | The addresses every key created over the last hour from the [client](#client-address) of this request, deleted since or not. IPv6 addresses count by /64. The count stays in memory: no IP address is stored, and a restart starts it over | A new address answers `429 address_ip_quota`. The catch-all has no client and counts nothing |
| `recipientsPerIpPerHour` | The recipients of the mail every key sent over the last hour from the client that gave the wraps to the [server relay](#receiving-the-wraps), counted like `addressesPerIpPerHour`. The mail of the admins is not limited | A mail that would go over is answered `rate-limited`, and the client sends it again later. One with more recipients than the quota is refused |
| `invitations` | The keys a [member](#members) brought in, blocked since or not. With `0`, only the admins bring members in | An invitation answers `403 invitation_limit` |
| `daysBeforeInviting` | The days since a key became a member | Until then, an invitation answers `403 invitation_too_early` |
| `requestsPerIpPerHour` | The [requests](#requests) every key sent over the last hour from one client, attempts to send included, counted like `addressesPerIpPerHour`. With `0`, nobody asks | A request answers `429 request_ip_quota`, and an attempt to send asks nothing |

### Server records

`serverRecords` are the records the server itself needs, looked up on every call through `DNS_SERVERS`:

| `id` | Record | Found when |
|------|--------|------------|
| `host` | A of `MX_HOST` | Its only address is `PUBLIC_IPV4`: any other A or any AAAA is a mismatch |
| `ptr` | PTR of `PUBLIC_IPV4` | It names `MX_HOST`, the name the server greets with when it sends |
| `spf` | TXT of `SPF_INCLUDE` | A record with `include:<SPF_INCLUDE>` passes SPF for `PUBLIC_IPV4`, so `a`, `mx` or a wider `ip4` range count too |
| `nostr` | A of `nostr.MX_HOST` | Its only address is `PUBLIC_IPV4`, like `host`, whether an A record or a CNAME gives it: the [relay](#receiving-the-wraps) and [Blossom server](#receiving-the-blobs) the domain keys announce answer there |

Each is returned as:

```json
{
  "id": "spf",
  "type": "TXT",
  "name": "_spf.example.org",
  "value": "v=spf1 ip4:203.0.113.10 -all",
  "check": { "status": "ok", "found": ["v=spf1 ip4:203.0.113.10 -all"] }
}
```

`value` is the suggested record. `status` is `ok`, `missing`, `mismatch` or `error` when a lookup failed, as for the records of a domain.

## NIP-05

`GET /.well-known/nostr.json?name=<local part>` answers on the connected domains themselves: the domain is taken from the `Host` header, so their HTTPS has to reach this server. It needs no authentication and sends `Access-Control-Allow-Origin: *`.

On a connected domain, `name` resolves to:

| `name` | Pubkey |
|--------|--------|
| `_smtp` | The domain's own key, which clients wrap the mail they send from the domain to |
| `npub1...`, or a pubkey in hex or base36 | The pubkey it encodes, when it has an [npub address](#addresses) on the domain |
| A declared address with one pubkey, neither private nor disabled | Its pubkey |

```json
{ "names": { "alice": "<hex>" } }
```

An unknown, private or disabled name, one with several pubkeys, or any name on a domain that is not connected, returns `{"names": {}}`. A missing `name` is `400 name_required`. There is no `relays` field: Nostr Mail finds relays through kind 10050.

The domain's A record points it at `PUBLIC_IPV4`, where the reverse proxy gets its certificate on demand. Before that, it asks `GET /certificates/allowed?domain=<domain>`, which answers `200` for a connected domain and `404` otherwise, so pointing any name at the server does not make it request certificates. The proxy should not expose this route.

## Receiving mail

The server also speaks SMTP on `SMTP_PORT`, where the `MX_HOST` of the connected domains points (port 25 in production). There is no queue: a message is published to Nostr before the server answers, and anything that fails is answered with a temporary error so the sending server retries, unless the recipient's relays refuse the message for good. When only some recipients got the message, the retry goes to the others alone: the server remembers it by `email-id`, in memory, so a restart forgets it.

| Step | Answer |
|------|--------|
| A connection from a public address that has 20 open already | `421 4.7.0`, closed |
| `RCPT TO` from a client a [blocklist](#blocklists) lists, except to `abuse` | `554 5.7.1` |
| `RCPT TO` on a domain that is not connected, or a local part that is neither a declared address, an npub that has an [address](#addresses) on the domain, `abuse`, `postmaster`, nor one the [catch-all](#catch-all) creates (`abuse` is also taken on a domain the server served once, and `abuse` and `postmaster` on `MX_HOST`) | `550 5.1.1` |
| `RCPT TO` on an address none of whose pubkeys has inbox relays (neither DM relays in a kind 10050 nor read relays in a kind 10002), except to `abuse` | `450 4.2.0` |
| `RCPT TO` on a [disabled](#addresses) address | `250`, and the message is dropped for it |
| A message from a sender an address [blocks](#blocked-senders) | `250`, and the message is dropped for that address |
| More than 50 recipients | `452 4.5.3` |
| A 21st `RCPT TO` after 20 refused ones on the connection, as Postfix's `smtpd_hard_error_limit` | `421 4.7.0`, closed |
| Message above [`maxReceivedMessageBytes`](#settings) | `552 5.3.4` |
| Message failing DMARC from a domain whose policy is `reject` | `550 5.7.1` |
| The same, while the SPF or a DKIM lookup failed | `451 4.7.0` |
| Message the [spam filter](#spam-filter) rejects, or wants to see again later, except to `abuse` | `550 5.7.1`, or `451 4.7.1` |
| No Blossom server stores a large message, none of a recipient's relays takes it, or the database fails | `451` |
| None of the relays of an address takes it, and each of them refuses it for good, with a `restricted:` or `blocked:` reason (NIP-01), as a paid relay does, except to `abuse` | `550 5.2.1` |
| Every recipient's wrap accepted by at least one of its relays | `250` |

An address with several pubkeys needs one of them to get the message: those whose relays all refuse it for good miss it. Each time no relay of a pubkey takes a message, the server logs the pubkey, the relays and their reasons.

Each recipient pubkey gets its own gift wrap (NIP-59) of a kind 1301 rumor written by the `_smtp` key of the recipient's domain, as the Nostr Mail protocol describes for mail from a legacy sender:

- `content` is the MIME, after the `Return-Path`, `Received-SPF`, `Authentication-Results`, `X-Spam` for suspicious mail, and `Received` headers the server adds on top. It is always UTF-8 text, in a blob too: a body part in another charset that came as 8bit or binary goes to base64 and keeps its charset, and raw header fields or text without a charset are read as Windows-1252. The DKIM signature of such a message no longer matches, its result is in `Authentication-Results`.
- `email-id` is the SHA-256 of the message as received, so a retried delivery keeps the same id.
- `mail-from` is the SMTP envelope sender.

The inbox of a pubkey is looked up once in five minutes, once a minute while it has no relays, so that a sender naming the addresses of a key over and over, or random npub addresses, makes no more queries to the relays.

### Blocklists

With [`dnsblZones`](#settings) set, the address of each client is looked up in those DNS blocklists (RFC 5782) at its first `RCPT TO`, the answer kept fifteen minutes. A client one of them lists is refused, except for its mail to `abuse@` and [`postmaster@`](#postmaster), so that it can complain or ask to be delisted. Private addresses are never looked up, and a blocklist that fails or refuses the query lets the mail through, the refusal logged.

Spamhaus refuses queries that come through public resolvers, and charges for commercial use: name a resolver of your own in `DNS_SERVERS`, as `deploy/` does with Unbound, or the zone of a Spamhaus DQS key, like `yourkey.zen.dq.spamhaus.net`, which works from any resolver. Over IPv6, Docker connects the client from its gateway, a private address: it is then neither looked up nor counted in the connection limit.

### Spam filter

With `RSPAMD_URL` set, each message that passes DMARC and reaches someone goes to Rspamd's `/checkv2` with its envelope: client address, HELO, reverse DNS name, sender and recipients. Its action decides:

| Rspamd action | What the server does |
|---------------|----------------------|
| `reject` | `550 5.7.1` |
| `soft reject` | `451 4.7.1`, so the sender retries. Greylisting answers it to the first attempt of a new sender of suspicious mail |
| `add header`, `rewrite subject` | Delivered with `X-Spam: Yes` on top, which clients file mail by |
| `no action`, `greylist` | Delivered: a `greylist` action is left once greylisting lets the message through, or when Rspamd runs without Redis |

Once Rspamd checked a message, an `X-Spam` field the sender wrote is dropped. A message to `abuse@` or `postmaster@` is never refused: it is delivered marked as spam instead, for the other recipients of the transaction too. A filter that fails or does not answer in 20 seconds lets the message through unchecked and logs it, so that no mail is lost while Rspamd is down. Each message refused or deferred is logged with its score, without the client address.

### Push notifications

With `INBOUND_NOTIFICATION_URL` and `INBOUND_NOTIFICATION_TOKEN` set, the server announces each wrap of a message to that URL, following the inbound notification protocol of [nmail-api](https://github.com/nogringo/nmail-api), which pushes it to the phones the recipient registered there. The request is a `POST` with `Authorization: Bearer <token>`:

```json
{
  "recipientPubkey": "6e3ab85d79988fe2d8c64c8d45e17a1d0dd73c8f4d4514fd02d9bf5f5dc11f2a",
  "relays": ["wss://inbox.example.net/"],
  "event": { "id": "...", "pubkey": "...", "created_at": 1790000000, "kind": 1059, "tags": [["p", "6e3a..."]] },
  "email": { "from": { "address": "alice@example.net", "name": "Alice" }, "subject": "Hello" }
}
```

`relays` are the recipient's inbox relays the wrap goes to, and `event` is the wrap without its content and signature. `email` holds the first address of the From field with its decoded name, and the decoded subject cut at 300 characters: never the body. The request goes before the wrap is published, because nmail-api pushes once per wrap and a relay that notifies on its own would otherwise come first, saying only that a message came. Mail marked as spam, dropped for a disabled address or blocked by its sender is not announced. Neither is a message the sender retries, announced on its first attempt. Of the emails the server writes itself, those about a [request](#requests), to the admins and the keys they name, and to the key once it is accepted, are announced, and the [bounces](#delivery) are not. A notification that fails or takes more than 5 seconds is logged and changes nothing for the mail.

### Abuse reports

`abuse@<domain>` (RFC 2142) always exists. It reaches every key of `ADMIN_PUBKEYS`, plus the pubkeys it is declared to, if any. Each of them gets one wrap. A pubkey without inbox relays is skipped rather than deferring the complaint, which the server keeps anyway.

`abuse@` keeps taking mail after its domain is removed, as complaints about the mail it sent can come later. No domain key is left to write it then, so the admins get it written by the server's own key. `abuse@MX_HOST`, where complaints about the server's address go, also reaches the admins under that key. A domain the server never served takes no mail at all.

The server's key is created on its first start and stored in the database; its hex pubkey is logged as `serverPubkey` when SMTP starts listening. When nobody can get a complaint over Nostr (no admin, or no inbox relays), the server answers `250` with `Kept on this server`.

The server also keeps every message sent to `abuse@`, once per domain, before publishing it to Nostr: a delivery the sender retries is not kept twice, and the report is kept even while the relays refuse it. A report is listed as:

```json
{
  "id": 3,
  "domain": "example.com",
  "mailFrom": "reports@isp.example",
  "from": "ISP Abuse Desk <reports@isp.example>",
  "subject": "Spam from your domain",
  "size": 4812,
  "receivedAt": "2026-10-20T12:00:00.000Z"
}
```

`from` and `subject` are the decoded fields, cut at 300 characters. The message itself, as delivered over Nostr with the trace fields on top, is read as `message/rfc822` from `GET /admin/abuse-reports/{id}`. `DELETE` on the same path deletes the report for every admin. The wraps already delivered over Nostr stay with their recipients.

### Postmaster

`postmaster@<domain>` (RFC 5321 4.5.1) always exists on a connected domain. Like `abuse@`, it reaches the admins, plus the pubkeys it is declared to while that address is enabled. A catch-all does not create it. `postmaster@MX_HOST`, where other servers write about the mail this one sends, reaches the admins too, written by the server's key. Both are refused when there is nobody to get them.

Unlike `abuse@`, no copy is kept on the server, the message waits for inbox relays like any other, and a removed domain refuses it. `RCPT TO:<Postmaster>` without a domain, which RFC 5321 also asks servers to take, is refused with `501` by the SMTP library before the server sees it.

### Large messages

Relays commonly refuse events over 64 KB, the default of strfry, and NIP-59 encrypts twice with padding. So once the rumor, as JSON with its tags, is over 28 KB, the MIME goes to Blossom, as Nostr Mail clients expect:

1. The MIME is encrypted with AES-256-GCM under a random key and nonce. The blob is the ciphertext followed by the 16-byte tag.
2. The blob is uploaded (BUD-02) to the inbox servers of each recipient (kind 11708, else its kind 10063) and to the Blossom servers of the recipient's domain, with a BUD-11 token signed by a domain key and scoped to each server and to the blob. On an inbox server, the token's `p` tags name the recipients that list it, so that the server keeps the blob for them ([blob pinning](https://openspecs.uid.ovh/spec/npub1kg4sdvz3l4fr99n2jdz2vdxe2mpacva87hkdetv76ywacsfq5leqquw5te/bud-blob-pinning)) and not for the domain key. One server storing it is enough.
3. The rumor's `content` is empty and it carries `x` (SHA-256 of the blob), `encryption-algorithm` (`aes-gcm`), `decryption-key` and `decryption-nonce` (both base64). Every recipient gets the same blob.

A client that knows inbox servers looks for the blob on the recipient's. Other clients look on the servers of the kind 10063 of the author (the domain key) and of the recipient, then on their own defaults. The domain key's list names the server's [Blossom endpoint](#receiving-the-blobs), which only holds the mail the domains send, so the blob is found on the recipient's servers or on the domain's: the default [Blossom servers](#settings) are the ones Nostr Mail clients always check as a last resort.

A recipient's wrap goes to its inbox relays: its DM relays (kind 10050) when it lists any, else the read relays of its NIP-65 list (kind 10002). The NIP-65 list is looked up on the [indexer relays](#settings). The DM relays, the Blossom servers (kind 10063) and the inbox servers (kind 11708) are looked up there too and on the pubkey's NIP-65 write relays, and the most recent list wins. A list is written by whoever holds the key, so only public `wss://` and `https://` hosts are contacted, at most 8 of each per recipient. The server answers NIP-42 AUTH with the domain's key.

### STARTTLS

With `TLS_CERT_FILE` and `TLS_KEY_FILE`, the server offers STARTTLS with that certificate, which should be valid for `MX_HOST`. It does not start when the files cannot be read. It reads them again every hour, so a renewed certificate applies to the next connections without a restart; a pair that does not match is logged and the previous one stays. Without these settings STARTTLS is not offered.

### SPF, DKIM and DMARC

Every message is checked with [mailauth](https://github.com/postalsys/mailauth) before it is delivered: SPF of the envelope sender (of the HELO name for a bounce) against the client address, each `DKIM-Signature`, DMARC of the `From` domain, and ARC. The results go above the server's `Received` line, under the `MX_HOST` name:

```
Return-Path: <alice@sender.example>
Received-SPF: pass (mx.example.org: domain of alice@sender.example designates 192.0.2.1 as permitted sender) ...
Authentication-Results: mx.example.org;
 dkim=pass header.i=@sender.example header.s=mail header.a=rsa-sha256 header.b=cFGJUfAx;
 spf=pass (...) smtp.mailfrom=alice@sender.example smtp.helo=mail.sender.example;
 dmarc=pass (p=REJECT arc=none) policy.dmarc=reject header.from=sender.example header.d=sender.example
Received: from ...
```

Only a DMARC failure on a domain whose policy is `reject` refuses the message, as that domain asks. When a lookup of SPF or of a DKIM key failed, the message might pass once it works, so it is deferred instead. Everything else is delivered with its results, and the recipient's client decides: `quarantine`, `none`, a `reject` in test mode (`t=y`), or SPF failing alone, which forwarding often causes. ARC is reported, never used to override DMARC, since anyone can seal a message.

An `Authentication-Results` field that arrives with the message under the `MX_HOST` name is removed (RFC 8601 section 5), so the only one left with that name is the server's. `email-id` stays the hash of the message as received.

SPF reads the address of the sending server, so it has to reach the server unchanged. Docker keeps it for IPv4 port publishing, not for IPv6, where its proxy connects from the gateway: give `MX_HOST` no AAAA record unless IPv6 reaches the container directly.

## Sending mail

A Nostr Mail client sends mail for a legacy recipient through the domain of its From address: it resolves `_smtp@<domain>` and gift wraps a kind 1301 rumor to that key, the SMTP envelope in its tags (`mail-from`, then one `rcpt-to` per recipient, Cc and Bcc included). The server delivers it over SMTP, DKIM signed by the domain.

### Receiving the wraps

The domain keys announce one relay, the server's own: `wss://nostr.MX_HOST`. It is a NIP-01 relay that takes the gift wraps (kind 1059) tagged with a domain key, checks each one as it arrives, and answers `OK`:

| Answer | When |
|--------|------|
| `true` | The email is queued, or the wrap was taken before |
| `false`, `blocked: <refusal>` | The wrap is refused, for one of the reasons below |
| `false`, `rate-limited: ...` | The wrap cannot be checked now, while the database is down for instance, or its client sent to as many recipients as its [quota](#quotas) allows this hour: Nostr Mail clients send it again later |
| `false`, `blocked: ...` or `invalid: ...` | Another kind, a wrap tagged with no domain key of the server, a bad id or signature, or a date in the future |

It serves nothing: a `REQ` is answered `CLOSED`. A wrap that comes again while it is checked gets the same answer.

Each refusal is logged: a wrap refused before it is opened as `Refused an event`, with its id, its kind, the key its `p` tag names and the reason, so that a client still writing to a key the server no longer holds shows up, and an email the outbox refuses as `Refused an email`.

A wrap is refused, and never sent, when:

| Check | Refusal |
|-------|---------|
| The domain's last check found SPF and DKIM | `<domain> does not send mail until its SPF and DKIM records are found` |
| The wrap opens with the domain key, its seal is signed by the rumor's author, and the rumor is a kind 1301 | The wrap does not hold an email |
| A blob, if the rumor points to one, is in the clear or named with `aes-gcm`, its key and its nonce | The email points to a blob it gives no way to decrypt |
| The author is not a [blocked key](#blocked-keys) | `This key is blocked on this server` |
| `mail-from` is a declared address of the domain that delivers to the author, private or not, the author's own [npub address](#addresses) there, or a [free name](#addresses) of the domain when the author is an admin | `<address> is not an address of the sender`, or `<address> does not exist: ...` when the author has no npub address there |
| The author is an admin, or an admin gave it the declared address, or the domain lets [others than the admins send](#who-sends) | `<address> only receives mail: only the admins send from <domain>` |
| The author is a [member](#members), a key of the [allowlist](#allowlist) or an admin, or an admin gave it the declared address | `<address> only receives mail until a member of this server invites its key`, followed by `The admins were asked to let it in` while its [request](#requests) waits, and by the link to write them a message, `https://<MX_HOST>/dashboard`, until it did |
| 1 to 50 `rcpt-to` tags, each `local@domain` with a dot-atom local part | Not an address mail can be relayed to |
| The author stays within its daily [quota](#quotas), this mail's recipients included, or is an admin | `One key sends mail to <n> recipients a day at most` |
| The mail has no more recipients than the hourly quota of its client | `One IP address sends mail to <n> recipients an hour at most` |

The refusal is logged and not kept: a client that sends the wrap again has it checked anew, so a mail refused before its author became a member then goes out.

### Receiving the blobs

Clients move the MIME of a large email to a Blossom blob, uploaded to the inbox servers of the domain key (kind 11708), or else to the servers of its kind 10063: in both lists the server's own, `https://nostr.MX_HOST`. It has a host name of its own, apart from the site, so that no blob anyone uploads shares the site's origin, and it serves every blob with `X-Content-Type-Options: nosniff`.

It is a private inbox server ([blob pinning](https://openspecs.uid.ovh/spec/npub1kg4sdvz3l4fr99n2jdz2vdxe2mpacva87hkdetv76ywacsfq5leqquw5te/bud-blob-pinning)): each blob is pinned for the keys the upload names in `p` tags, which must be domain keys of this server, or else for the key that signed the upload. A blob is served to the keys that pin it alone, and any other key is answered as if the server did not hold it.

| Method | Path | Action |
|--------|------|--------|
| `PUT` | `/upload` | BUD-02 upload, the blob as the body: `200` with its descriptor (`url`, `sha256`, `size`, `type`, `uploaded`), `401 missing_auth` or `invalid_auth`, `403 pin_refused` when a `p` tag names no domain key of this server, `400 empty_blob`, `413 blob_too_large` above [`maxSentMessageBytes`](#settings) and the 16-byte tag, or `507 blob_storage_full` when the blobs held would go past [`maxBlobStorageBytes`](#settings) |
| `HEAD` | `/upload` | BUD-06: answers as the upload would, from `X-SHA-256` (else `400`) and `X-Content-Length` (else `411`), with an `upload` token naming the hash |
| `GET`, `HEAD` | `/<sha256>`, an extension allowed | With a `get` token from a key that pins it: the blob, or `404 blob_not_found` |
| `DELETE` | `/<sha256>`, an extension allowed | BUD-12 with a `delete` token naming the hash: removes the signer's pin, `204`, or `404 blob_not_found` when it pins none. The blob goes with its last pin, unless an email waits for it |
| `PUT` | `/pin/<sha256>` | With a `pin` token naming the hash, from a key that pins the blob: pins it for the token's `p` tags (domain keys of this server, else `403 pin_refused`), `200` with its descriptor, or `404 blob_not_found` |
| `GET` | `/pin/<sha256>` | With a `pin` token naming the hash: `{"sha256", "pinned"}`, the Unix time the signer pinned the blob, or `404 pin_not_found` |

A request carries `Authorization: Nostr <base64 kind 24242 event>` (BUD-11), signed by any key since clients often upload with a throwaway one, with a `t` tag for the verb, an `expiration` in the future, `x` tags that name the blob if any, and `server` tags that name `MX_HOST` if any. A refusal gives its reason in `X-Reason`, and every answer lets any origin read it. `OPTIONS` on each path lists its methods in `Allow` (BUD-01).

A pin does not keep a blob longer. A blob is kept while an email in it waits: the outbox reads it from here, and an email that was waiting for it goes out as soon as it comes. It is deleted within the hour once its email has an outcome for every recipient, or a day after its upload when no email took it.

### Delivery

An accepted wrap is queued in Postgres, the wrap itself and the key of its sender kept until every recipient has an outcome. Ten emails are sent at once, three of them from the same key at most, so that a mail server that drags on only holds back the mail of those who write to it. A server that stops finishes the emails it is sending, for 30 seconds at most, and starts no other. Delivery then:

1. Reads the MIME: the rumor's `content`, or for a large email the Blossom blob its tags point to, [uploaded to the server](#receiving-the-blobs), else looked for on the domain's servers and the default ones, then on the sender's kind 10063, checked against its hash. The blob is decrypted with its `encryption-algorithm` (`aes-gcm`), `decryption-key` and `decryption-nonce` tags, or read as it is when the rumor has none of them, as a public email may leave its blob in the clear.
2. Checks the `From` field: one address, which belongs to the sender like `mail-from`. DMARC aligns it with the DKIM signature, so it cannot name anyone else. Otherwise every recipient fails.
3. Signs the message with the domain's DKIM key (relaxed/relaxed, rsa-sha256), lines turned into CRLF first.
4. Sends one transaction per recipient domain, straight to its MX hosts in order of preference (the domain itself without MX), on port 25, greeting as `MX_HOST` and with STARTTLS when offered, without checking the certificate.

| Answer | Outcome |
|--------|---------|
| 2xx | Delivered |
| 5xx, a domain that does not exist or has a null MX, a refused From | Failed |
| 4xx, a host that cannot be reached, a blob not found | Tried again after 5, 15, 30 minutes, 1, 2, 4 then every 8 hours, failed after 4 days |

A temporary answer moves on to the next MX host, a permanent one stops. Each recipient keeps the last answer. Messages that wait for nothing are deleted a week after they arrived.

Once recipients fail, the sender gets a bounce, as from any mail server: a kind 1301 email written by the domain key from `MAILER-DAEMON@<domain>`, with an empty `mail-from` (RFC 5321 4.5.5), gift wrapped to the sender's inbox relays. It is a `multipart/report` (RFC 3464 and RFC 6522): a text part, a `message/delivery-status` part with the status and the SMTP answer of each failed recipient, and the headers of the email when they fit inline. A bounce no relay takes is not tried again. The server sends no delivery status notification of the Nostr Mail protocol (kind 7679).

Receivers check SPF against the server's address, through `include:SPF_INCLUDE` in the domain's record, and many check that the address resolves back to `MX_HOST`. So `SPF_INCLUDE` has to list the address the server sends from, and its PTR record has to name `MX_HOST`.

## Configuration

```sh
cp .env.example .env
```

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `DATABASE_URL` | yes | | Postgres connection string |
| `MX_HOST` | yes | | SMTP host that connected domains point their MX at, and the name the server greets with when it sends. The server's relay and Blossom server answer at `nostr.MX_HOST` |
| `SPF_INCLUDE` | yes | | Domain whose SPF record lists the address the server sends from |
| `PUBLIC_IPV4` | yes | | IPv4 address that connected domains point their A record at, so that their HTTPS reaches this server |
| `ADMIN_PUBKEYS` | no | nobody | Comma-separated npubs or hex public keys of the admins, the only ones to connect [domains](#domains) and call the [admin routes](#admin). They also receive the mail to [`abuse@`](#abuse-reports) and [`postmaster@`](#postmaster), and an email about each [request](#requests) to become a member |
| `DKIM_SELECTOR` | no | `nostrmail` | Selector given to new domains; connected domains keep theirs |
| `DNS_SERVERS` | no | system resolver | Comma-separated IP addresses used for the record checks, SPF, DKIM, DMARC and the [blocklists](#blocklists) |
| `RSPAMD_URL` | no | no filter | `http://` URL of the Rspamd worker that [filters spam](#spam-filter), like `http://rspamd:11333` |
| `INBOUND_NOTIFICATION_URL` | no | no push | `http://` or `https://` URL of nmail-api's `/inbound/notifications`, which [pushes the mail received](#push-notifications) to phones, set together with `INBOUND_NOTIFICATION_TOKEN` |
| `INBOUND_NOTIFICATION_TOKEN` | no | | Bearer token of that route, nmail-api's own `INBOUND_NOTIFICATION_TOKEN` |
| `PORT` | no | `3000` | HTTP port |
| `SMTP_PORT` | no | `2525` | SMTP port that receives mail for the connected domains |
| `TLS_CERT_FILE` | no | | PEM certificate for `MX_HOST` offered with STARTTLS, set together with `TLS_KEY_FILE` |
| `TLS_KEY_FILE` | no | | PEM private key of that certificate |

The pending files of `migrations/` are applied at startup.

### Client address

The client of a request is the address a reverse proxy on the same host or on a private network names last in `X-Forwarded-For`, such as Caddy in `deploy/`, which replaces the value the client sent. Behind several such proxies, it is the last address that is not one of theirs. A client reaching the server directly is never trusted with that header. The logs leave the client address out.

Docker's IPv6 port publishing hides the client behind the gateway, as for [SMTP](#spf-dkim-and-dmarc): with an AAAA record on `MX_HOST`, every IPv6 client would count as one.

## Development

```sh
npm install
docker compose -f docker-compose.dev.yml up -d   # Postgres on localhost:5432
npm run dev
```

```sh
npm run check       # Biome: format, lint and import order (check:write fixes)
npm run typecheck
npm test            # Vitest, once (test:watch reruns on change)
```

The Biome configuration is [`biome.json`](../biome.json) at the repository root, so it also covers the other packages.

The repository test runs against a real Postgres when `TEST_DATABASE_URL` is set, inside a throwaway schema it drops afterwards. The [CI](../.github/workflows/ci.yml) runs it on every push and pull request, with the checks, the tests and the build of both packages:

```sh
TEST_DATABASE_URL=postgres://nostrmail:nostrmail@localhost:5432/nostrmail npm test
```
