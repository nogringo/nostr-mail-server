# nostr-mail-server

SimpleLogin for Nostr: an email address for your npub. Create addresses for your Nostr key, then send and receive SMTP email with them in [Nostr Mail](https://github.com/nogringo/nostr-mail). The admins of a server connect its domains, and open them to everyone for a public service, to the keys of a public list, or keep them for themselves and the people they choose.

## What it does

- **Two kinds of users.** The admins, the keys of `ADMIN_PUBKEYS`, manage every domain and the server itself. Any other key has addresses: those it creates on the domains open to it, and those an admin gives it.
- **Members.** A new key costs nothing, so the addresses a key creates and its npub address only receive until an admin or a member invites it. It can also ask the admins once, with a short message, and trying to send an email asks them too, without one: the requests of the keys the members follow the most come first, and those of robots last. The admins get an email about each request, as do the other keys they name, and the key that asked gets one once it is accepted. A member sends from its addresses and invites others in turn: 5 in all, after 30 days, unless the admins set other limits. The admins block a member alone, or with everyone it brought in. The addresses an admin gives send without any invitation, and so do the keys of a public list the admins choose, such as [nostr-allowlist](https://github.com/nogringo/nostr-allowlist), unless they blocked or refused them.
- **Domains.** An admin connects a domain, gets the DNS records to set and checks them live. Each domain gets a key of its own, published as `_smtp@<domain>`, which the admins can export or replace.
- **Addresses.** `npub1...@<domain>` receives for the keys the domain is open to, everyone or those of the admins' public list, and for the keys with a public address there, and sends for the members. Named addresses receive, and send for the members and for the keys an admin gave them to. The admins can keep a domain for themselves to send from: the addresses others have there then only receive. They can keep the creation of addresses for themselves too: the others then have their `npub1...` address there and no other. An admin writes from any free name, which becomes its address. They deliver to one npub or several, and can be private (hidden from NIP-05) or disabled (mail dropped, sending kept). Each one counts the mail it received, blocked and sent, and drops the mail of the senders it blocks. The server picks a random name on request. A catch-all creates the addresses mail arrives for, for the key an admin picks, and a shared domain lets the keys it is open to create addresses on it. `abuse@` and `postmaster@` always exist and reach the admins.
- **NIP-05.** Served by this server once the domain's A record points here, with a certificate on demand, or by the domain's own website, which can relay the path to this server.
- **Receiving.** SMTP on port 25 with STARTTLS. SPF, DKIM and DMARC are checked, the DNS blocklists an admin picks refuse the servers they list, Rspamd refuses spam, greylists and marks the suspicious mail, and learns from the mail it is sure of, and each message is gift wrapped to the recipients' inbox relays, large ones through Blossom. With an nmail-api to push through, the recipients' phones are notified with the sender and subject.
- **Sending.** Clients gift wrap the mail to the domain key on the server's own relay. The server DKIM signs it, delivers it to the recipients' MX, retries for four days, and returns a bounce to the sender for the recipients that failed.
- **Operating.** An admin page lists every domain and member, answers the requests to become one, blocks the keys that abuse the server, shows the abuse reports, checks the server's own DNS, and holds the settings and quotas. The website, the emails the server writes itself and the reasons its relay refuses an email for are in the eleven languages of Nmail (English, French, German, Spanish, Italian, Portuguese, Brazilian Portuguese, Finnish, Chinese, Japanese and Russian). The emails and the refusals take the first of them the key lists in its profile (NIP-24).

## Layout

| Path | What |
|------|------|
| [`server/`](server/) | The API, SMTP and relay (TypeScript, Fastify, Postgres), [documented here](server/README.md) |
| [`web/`](web/) | The website (Astro, React, Tailwind) and the Caddy that serves it |
| [`deploy/`](deploy/) | Docker Compose for one machine, [with the steps](deploy/README.md) |

## How mail flows

Each connected domain gets its own Nostr key, published as `_smtp@<domain>`.

- Inbound: the server receives SMTP for the connected domains, gift wraps each message with the domain's key and publishes it to the recipient's DM relays, or to its NIP-65 read relays when it lists none.
- Outbound: Nostr Mail clients wrap the mail they send from the domain to `_smtp@<domain>`, and the server sends it over SMTP to the recipients' MX, signed with the domain's DKIM key.

Clients find both the addresses and the `_smtp` key through NIP-05 on the address domain. Either the domain points its A record at this server, which serves its `/.well-known/nostr.json` over HTTPS, or the domain's own website serves it and lists `_smtp` with the domain key, which the check then looks for. That website best relays the path to `/nip05/<domain>` on this server, which answers for every address and keeps the private ones hidden.

## What the server sees

The server is a bridge between SMTP and Nostr, so it reads the mail that goes through it. Pick an operator you trust with that, or run it yourself.

- **Mail received.** SMTP reaches the server in the clear, or under STARTTLS, which ends at the server. The server reads each message to check it, hands it to Rspamd on the same machine, then encrypts it to the recipients and keeps no copy. Rspamd logs no line per message, but asks DNS blocklists about the sending server and the links in the message, and sends hashes of its parts to the public fuzzy storage of rspamd.com. In Redis, it keeps no history of the messages: only hashes of the envelope, sending network and body of the suspicious mail it greylists, for a day, counts of the hashed word pairs of the mail it learns from, for 100 days, and the rule results, without content, its neural network trains on. Mail to `abuse@` is the exception: it is kept in Postgres for the admins. With push notifications set up, the sender and subject of each message that is not spam, the address or npub of a key that asks the admins to become a member, and the fact that it was accepted, also go to nmail-api, which shows them on the recipient's phones through Firebase Cloud Messaging or UnifiedPush.
- **Mail sent.** The server opens each email with the domain key to send it over SMTP. It is queued in Postgres, still gift wrapped, with the key of its sender, until every recipient has an outcome, and the outcomes go a week later. A large email's blob, which the client encrypts with a key the email carries, is served to no one but the keys that pin it and deleted soon after it is sent. Between mail servers, TLS is used when offered, without checking the certificate, as is usual for SMTP.
- **Keys.** The server holds the key of each domain, which its admins can export or replace. Whoever holds a domain key writes the mail its users receive over SMTP, and can send mail as the domain. The users' own keys stay with them: the website signs its NIP-98 requests in the browser or through their signer.
- **Metadata.** The server knows which npubs every address delivers to, private ones included, the senders each address blocks, how many messages it received, blocked and sent, which key invited each member, the message of a request to become one until it is answered, which the admins and the keys they name also get by email, which address a key that is no member first tried to send from, and nothing else of that email, how many recipients each key wrote to over the last day, and the recipients of the mail sent until its outcomes go. The logs leave client IP addresses out, and the rate limits by IP address are counted in memory only. While requests wait, opening the admin page looks up the follow lists of the admins and members on the indexer relays, which therefore see these keys.
- **Backups.** An operator who sets up the [backups](deploy/README.md#backups) keeps the database on another machine for 30 days, encrypted, without the mail waiting to be sent. What is deleted here, an address or a mail to `abuse@`, stays in them until then.

## Development

Each package has its own `npm` scripts: `check` (Biome), `typecheck`, `test` and `build`. The [CI](.github/workflows/ci.yml) runs them on every push and pull request, the server's repository tests against a real Postgres, and publishes the images the deployment runs on every push to `main`. See [`server/README.md`](server/README.md#development) to run the server locally.

## License

MIT
