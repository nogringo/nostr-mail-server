# nostr-mail-server website

`/` is the home page: what the service does and how it works, rendered at build time. The other pages ask for a Nostr key first.

`/dashboard` is for everyone: the addresses that deliver to the key. It creates addresses on the domains open to the key, but for those where only the admins do, and manages them, lists those an admin gave the key, and shows the limits of the server. A key that is neither a member nor on the server's allowlist sees that the addresses it creates and its npub address only receive, with its npub to send to a member and a form to ask the admins, and a member invites others there. The addresses of a domain where only the admins send, or whose SPF and DKIM records are not found yet, are marked as receive only, and that form does not show when the key has no others. On a server without any domain open to it, a key without addresses sees that the server is private, with its npub to send to the admin.

The other pages are for the keys of the server's `ADMIN_PUBKEYS`. `/connect` connects a new domain and opens its page. `/domain?name=<domain>` is the page of one domain, in tabs:

- Addresses: `npub...@<domain>`, on a domain open to everyone or where the admin's key has a public address, and the named ones the admins and the users add. An admin points an address at an npub or a hex public key, or at several. A named address can be made private, so that NIP-05 does not show the key it reaches, and disabled, so that its mail is dropped while it still sends. Each one shows how much mail it received, blocked and sent, and lists the senders it blocks. The server can also pick a random name. Below come the catch-all, with the key that gets its mail, the choice of who the domain is open to (only the admins, the keys of the allowlist too, or everyone), that of who creates addresses there (these keys, or only the admins, which leaves the others their npub address), and that of who sends from them (the members and the allowlist, or only the admins).
- DNS: the records to publish, and their check.
- Settings: the domain key (`_smtp@<domain>`), whose nsec an admin can show or replace with another one, and removing the domain.

The page opens on DNS until the domain sends and receives mail, then on Addresses. Each tab has its own URL fragment (`#dns`, `#settings`, etc.).

`/admin` sums up the server, then splits it in tabs:

- Domains: every domain of the server, with its state and its count of named addresses, and the button to connect another one.
- Requests: the keys that ask to become members, with their message, how many members follow them and the age of their first address, the most followed first. An admin accepts or refuses each one.
- Members: the keys that send from the addresses they create, the newest first, each with who invited it and how many it brought in. An admin adds one, and blocks one alone or with its whole branch.
- Blocked keys: the keys that neither send mail nor create addresses, with the blocking and unblocking of a key.
- Quotas: what the keys of the users may do.
- Abuse: the mail sent to `abuse@` of every domain, each message shown or downloaded as `.eml`.
- Server: the server's own DNS records (A, PTR, SPF, and the A of the relay and Blossom host), checked when the page loads and again with its button. The page opens on this tab while a record needs fixing.
- Settings: the largest message received and sent, the blob storage, the Blossom servers given to new domains, the indexer relays, the DNS blocklists, the keys told about membership requests and the allowlist. Each one is saved on its own.

`/admin/*` is the API, so the tabs are URL fragments (`/admin#abuse`).

Signed in, the header of every page links to the key's addresses. It links to `/admin` too once the server told this browser that one of the signed-in keys is an admin: the site remembers these keys in `localStorage` rather than asking on every page, and the admin pages open on such a key.

Several keys can stay signed in at once. The account menu of the header switches between them, adds one and signs out of the one in use. Each tab keeps its own account, and a new tab opens on the last one picked. Only the account in use connects to its bunker. A browser holds one extension account: the one selected in the extension.

Sign-in uses a NIP-07 extension, a NIP-46 signer app that scans a `nostrconnect://` QR code (Amber), a NIP-46 bunker (`bunker://` link or `name@domain`), or a secret key (`nsec` or NIP-49 `ncryptsec`). Every session stays in `localStorage` until sign-out, a secret key too, so it survives a restart of the browser. The site waits for a bunker without a time limit: after two seconds a notice says so on every page, links to the approval page when the bunker has one, and lets the user cancel. The server takes a signature up to 10 minutes after the request. Every API call is signed with [NIP-98](https://github.com/nostr-protocol/nips/blob/master/98.md) for the page's own origin, so the site and the API must be served on the same origin.

The site speaks the eleven languages of Nmail: German, English, Spanish, French, Italian, European and Brazilian Portuguese, Finnish, Chinese, Japanese and Russian. English pages sit at the root, the others under their code (`/fr`, `/pt-BR/dashboard`, `/ja/domain?name=<domain>`, etc.), and a menu in the header of every page leads to the same page in another language. An English page reached from outside the site opens in the language picked last on the site (`localStorage`), or else in the browser's, matched with its region first (`pt-BR`) then on its language (`de-AT` reads German), while a `/fr` link stays in French. The texts live in `src/i18n/<code>.ts`, and TypeScript refuses a file that misses a text of the English one.

Astro builds a static site, one `<name>.html` per page and per language, each mounting the same React app on its own view.

## Development

Start the [API](../server/README.md) on port 3000, then:

```sh
npm install
npm run dev         # http://localhost:4321, /account, /domains/*, /members/* and /admin/* proxied to the API
```

`API_URL` points the proxy at another API (default `http://localhost:3000`).

```sh
npm run check       # Biome
npm run typecheck   # astro check
npm test            # Vitest
npm run build       # static site in dist/, each page as <name>.html and fr/<name>.html
```
