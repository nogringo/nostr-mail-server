const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

const en = {
  language: 'English',
  languageMenu: (language: string) => `Language: ${language}`,
  exampleDomain: 'yourdomain.com',

  pages: {
    index: {
      title: 'Nostr Mail, an email address for your npub',
      description: 'Create email addresses for your Nostr key, and read and send their mail in Nostr Mail.',
    },
    dashboard: {
      title: 'Your addresses on Nostr Mail',
      description: 'The email addresses that deliver to your Nostr key.',
    },
    connect: {
      title: 'Connect a domain to Nostr Mail',
      description: 'Connect a domain to this Nostr Mail server.',
    },
    domain: {
      title: 'Domain on Nostr Mail',
      description: 'The addresses, DNS records and settings of a domain connected to Nostr Mail.',
    },
    admin: {
      title: 'Nostr Mail admin',
      description:
        'The domains, membership requests, members, quotas, abuse reports and settings of this Nostr Mail server.',
    },
  },

  common: {
    signIn: 'Sign in',
    cancel: 'Cancel',
    yourAddresses: 'Your addresses',
    yourKey: 'your key',
    yourNpub: 'your npub',
    deliveredTo: (to: string) => `Delivered to ${to}`,
    noReport: 'No report yet.',
    checked: (when: string) => `checked ${when}`,
    justNow: 'just now',
    loading: 'Loading',
    saving: 'Saving',
    save: 'Save',
    remove: 'Remove',
    removing: 'Removing',
    domain: 'Domain',
  },

  copy: {
    action: 'Copy',
    done: 'Copied',
    failed: 'Copy failed',
    label: (what: string) => `Copy ${what}`,
  },

  landing: {
    title: 'An email address for your npub.',
    intro:
      'Sign in with your Nostr key and create addresses: one for people, others for the sites that ask for one. Their mail reaches you in Nostr Mail, and you send from them too once a member invites you.',
    getAddress: 'Get an address',
    getApp: 'Get Nostr Mail',
    caption:
      'Your npub is an address, and you create others. They all receive, and send once a member of the server invites you. A public address is also your NIP-05 identifier, while a private one keeps your key hidden.',
    how: 'How it works',
    steps: [
      {
        title: 'Sign in with your Nostr key',
        text: 'Use a browser extension, a signer app or a bunker. There is no account to open and no password to choose.',
      },
      {
        title: 'Create an address',
        text: 'Pick a name, or take a random one for a site you do not trust. Disable it, remove it or block its senders whenever you want.',
      },
      {
        title: 'Read and send its mail in Nostr Mail',
        text: 'Mail sent to the address reaches your key over Nostr. Once a member invites you, the mail you send from it leaves signed for its domain, so receivers trust it.',
      },
    ],
    selfHost: 'Have a domain? Run this server yourself and connect it.',
    source: 'Source code',
  },

  app: {
    subtitle: { addresses: 'for your npub', admin: 'admin' },
    signIn: {
      addresses: {
        title: 'Sign in with your Nostr key',
        intro: 'The addresses you create deliver to this key: sign in with the same one to manage them later.',
      },
      admin: {
        title: 'Server admin',
        intro: 'Sign in with a key listed in ADMIN_PUBKEYS to manage the domains and settings of this server.',
      },
    },
    nav: 'Site',
    admin: 'Admin',
    addAccount: 'Add an account',
    addAccountIntro: 'Sign in with another key. The menu at the top of every page switches between your accounts.',
  },

  account: {
    methods: { extension: 'Extension', bunker: 'Remote signer', key: 'Secret key' },
    menu: 'Account',
    signedInAs: 'Signed in as',
    switchTo: 'Switch to',
    switching: 'Switching',
    signOut: 'Sign out',
    signingOut: 'Signing out',
  },

  signIn: {
    connecting: 'Connecting',
    unlocking: 'Unlocking',
    withExtension: 'Sign in with extension',
    waitingForExtension: 'Waiting for the extension',
    noExtension: 'No Nostr extension found in this browser.',
    signerApp: 'Or use a signer app',
    qrTitle: 'QR code to connect a signer app',
    scan: 'Scan it with Amber or another NIP-46 signer, then approve the connection.',
    openInApp: 'Open in a signer app',
    connectionLink: 'the connection link',
    hideQr: 'Hide QR code',
    showQr: 'Show QR code',
    credential: 'Or use a bunker or your secret key',
    credentialPlaceholder: 'bunker://..., name@domain, nsec1... or ncryptsec1...',
    passwordLabel: 'Password of the ncryptsec',
    keyStays: 'The key stays in this browser and is never sent. Sign out to remove it.',
    waitingForBunker: 'Your bunker has not answered yet. Approve the request there, or check that it is online.',
    approve: 'Your bunker asks you to approve this site.',
    openApproval: 'Open the approval page',
  },

  dashboard: {
    intro:
      'Create addresses that deliver to your key, and remove them whenever you want. The admins of this server can remove them too.',
    blocked:
      'The admins of this server blocked this key: it sends no mail and creates no address. Your addresses still receive.',
    adminEmpty: 'No address delivers to your key yet. Add one from the page of a domain, or open a domain to everyone.',
    quotas: {
      title: 'Limits on this server',
      addressesPerHour: (limit: number) => `${count(limit, 'new address', 'new addresses')} an hour`,
      recipientsPerDay: (limit: number) => `${count(limit, 'recipient')} a day for the mail you send`,
      addressesPerIpPerHour: (limit: number) =>
        `${count(limit, 'new address', 'new addresses')} an hour from one IP address, all keys together`,
      recipientsPerIpPerHour: (limit: number) =>
        `${count(limit, 'recipient')} an hour for the mail sent from one IP address, all keys together`,
    },
  },

  privateServer: {
    title: 'This server is private',
    text: 'Its admin gives the addresses. Send them your npub to get one.',
  },

  joinRequest: {
    title: 'The addresses you create only receive',
    text: 'To send from them and from your npub address, ask a member or an admin of this server to invite you, and give them your npub.',
    label: 'Or ask here, once you created an address: tell the admins who you are and whom you want to write to.',
    submit: 'Send request',
    submitting: 'Sending',
    waiting: (when: string) => `You asked the admins ${when}. You will get an email if they accept.`,
    refused: 'The admins refused your request. A member can still invite you.',
    tried: (when: string) =>
      `You tried to send an email ${when}, so the admins were asked to let you in. You will get an email if they accept.`,
    triedRefused:
      'You tried to send an email, and the admins did not let you in. You can still write to them, once, and a member can still invite you.',
    triedLabel: 'Tell the admins who you are and whom you want to write to.',
  },

  invitations: {
    title: 'Invitations',
    note: 'You are a member: you send mail from your npub address and the addresses you create, and the people you invite do too. Invite people you trust: if one of them abuses the server, its admins can block you with everyone you brought in.',
    invited: (when: string) => `Invited ${when}`,
    left: (n: number) => (n ? `${count(n, 'invitation')} left` : 'No invitation left'),
    waiting: (when: string) => `You can start inviting ${when}.`,
    newKey: 'Key to invite',
    submit: 'Invite',
    submitting: 'Inviting',
  },

  connect: {
    title: 'Connect a domain',
    intro:
      'Type a domain you own. Mail sent to this address will reach you in Nostr Mail once its DNS records are published.',
    connecting: 'Connecting',
    submit: 'Connect domain',
  },

  domainStatus: {
    unchecked: 'Publish the DNS records, then check them',
    noMx: 'Waiting for the MX record',
    waitingForA: 'Receiving mail, waiting for the A record',
    waitingForNip05: 'Receiving mail, waiting for _smtp in your NIP-05',
    waitingForSending: 'Receiving mail, waiting for SPF and DKIM to send',
    ok: 'Sending and receiving mail',
  },

  record: {
    name: (type: string) => `${type} name`,
    value: (type: string) => `${type} value`,
    priority: (priority: number) => `Priority ${priority}`,
    found: 'Found:',
    status: { ok: 'Found', missing: 'Missing', mismatch: 'Different value', error: 'Lookup failed' },
    unchecked: 'Not checked',
    optional: 'Optional',
  },

  domainPage: {
    documentTitle: (domain: string) => `${domain} on Nostr Mail`,
    tabs: { addresses: 'Addresses', dns: 'DNS', settings: 'Settings' },
    sections: (domain: string) => `Sections of ${domain}`,
    missing: 'This domain is not connected to this server.',
    shared: {
      title: 'Who the domain is open to',
      audiences: {
        admins: 'Only the admins',
        allowlist: 'The admins and the allowlist',
        everyone: 'Everyone',
      },
      note: 'Each key you open the domain to receives mail at npub1...@ on the domain, and creates other addresses there if you let it. The allowlist is set in the Settings of the Admin page. Closing the domain again keeps the addresses already created, and the npub addresses of the keys that have a public one.',
      blocked: 'Turn the catch-all off first.',
    },
    creating: {
      title: 'Who can create addresses',
      creators: { users: 'Every key the domain is open to', admins: 'Only the admins' },
      note: 'The addresses that keys create for themselves show in the list above, where you can remove them. Names like abuse, postmaster and support stay with the admins. If only the admins create addresses, the other keys have npub1...@ on the domain and those they already created, nothing else.',
    },
    sending: {
      title: 'Who can send mail',
      senders: { members: 'The members, the allowlist and the admins', admins: 'Only the admins' },
      note: 'From the addresses that keys create for themselves, and from npub1...@ on the domain. The keys that cannot send still receive there. An address you give to a key always sends, and so do those of the catch-all.',
    },
    receive: {
      title: 'To receive mail',
      note: 'The MX record sends all mail for the domain here. Some DNS providers want only the part of the name before your domain, like _dmarc, and nothing for the domain itself.',
    },
    send: {
      title: 'To send mail',
      note: 'SPF and DKIM prove that mail from the domain really comes from it. If the domain already has an SPF record, add the include to it rather than publishing a second one.',
    },
    checking: 'Checking',
    check: 'Check DNS',
    remove: {
      title: 'Remove the domain',
      effect: (domain: string) =>
        `${domain} stops receiving and sending mail, and its addresses are deleted. Mail to abuse@${domain} still reaches the admins of this server.`,
      confirm: (domain: string) => `Remove ${domain}?`,
      button: 'Remove domain',
    },
  },

  catchAll: {
    title: 'Catch-all',
    on: 'on',
    off: 'off',
    note: 'An address that does not exist yet, like shop@ or you+news@, is created on its first mail for the key you choose, private, and shows in the list above. Once removed, it is not created again.',
    blocked: 'Open the domain to the admins alone first.',
    key: 'Key that gets the mail',
    change: 'Change key',
    turnOn: 'Turn on',
    turnOff: 'Turn off',
  },

  addresses: {
    intro:
      'Mail sent to an address reaches the Nostr keys it points at, and each of them can send from it. Anyone can look up the key of a public address (NIP-05), while a private one keeps it hidden, as does one with several keys. A disabled address drops its mail without the sender knowing, and can still send.',
    createdBy: (key: string) => `${key}, who created it`,
    deleted: (n: number) => `Deleted addresses (${n})`,
    deletedNote:
      'Mail to them is refused, and nobody creates them again, neither by hand nor through the catch-all, until you allow them.',
    allowing: 'Allowing',
    allowAll: 'Allow them all',
    allowAgain: 'Allow again',
    private: 'Private',
    disabled: 'Disabled',
    receiveOnly: 'Receive only',
    makePublic: 'Make public',
    makePrivate: 'Make private',
    enable: 'Enable',
    disable: 'Disable',
    keys: 'Keys',
    keysNote:
      'Every key gets the mail sent to the address and can send from it. With more than one, the address is private: NIP-05 shows a single key, so mail from Nostr apps has to come through this server to reach them all.',
    newKey: 'New key',
    addKey: 'Add key',
    removeKey: 'Remove',
    removingKey: 'Removing',
    counts: (received: number, blocked: number, sent: number) =>
      `${received} received, ${blocked} blocked, ${sent} sent`,
    senders: (n: number) => (n ? `Blocked senders (${n})` : 'Block senders'),
    sendersNote:
      'Mail from these senders is taken and dropped without telling them, as a disabled address does. A domain blocks its subdomains too. Each message is checked against its From field and its envelope sender.',
    newSender: 'Sender to block',
    senderPlaceholder: 'spam@example.com or example.com',
    block: 'Block',
    blocking: 'Blocking',
    unblock: 'Unblock',
    unblocking: 'Unblocking',
    newAddress: 'New address',
    namePlaceholder: 'name',
    nameLength: (n: number) => `${count(n, 'character')} at least.`,
    deliveredTo: 'Delivered to',
    privateNote: 'Mail still arrives, but nobody can look up the key it reaches.',
    adding: 'Adding',
    add: 'Add address',
    addRandom: 'Add a random address',
    randomNote: 'The server picks a name nobody holds, like ribbon_forest042.',
  },

  yourAddresses: {
    withOthers: (others: number) => `your key and ${count(others, 'other')}`,
    given: 'your key, managed by the admins of this server',
  },

  abuseReport: {
    noSubject: '(no subject)',
    from: (sender: string) => `From ${sender}`,
    emptySender: 'an empty sender',
    to: (domain: string) => `to abuse@${domain}`,
    hide: 'Hide message',
    show: 'Show message',
    download: 'Download .eml',
    confirm: 'Delete this report?',
    deleting: 'Deleting',
    delete: 'Delete',
    cutShort: 'Cut short here: download the .eml to read the rest.',
  },

  domainKey: {
    title: 'Domain key',
    intro: (domain: string) =>
      `Apps find this key as _smtp@${domain}. It writes the mail the domain receives and opens the mail it sends.`,
    publicKey: 'Public key',
    thePublicKey: 'the public key',
    hidden: 'Hidden',
    secretKey: 'Secret key. Whoever has it can read the mail sent from the domain.',
    theSecretKey: 'the secret key',
    hide: 'Hide',
    show: 'Show',
    ownKey: 'Use your own key',
    ownKeyNote: (domain: string) =>
      `Paste the nsec of a key made for this domain only. The server opens every message sent to the key and replaces its relay lists. Your key replaces the current one of ${domain}, so save the current nsec first if you need it.`,
    placeholder: 'nsec1...',
    replacing: 'Replacing',
    submit: 'Use this key',
  },

  nip05: {
    title: 'For Nostr apps (NIP-05)',
    intro: (domain: string) =>
      `Nostr apps look up the addresses of ${domain}, and the _smtp key they send its mail through, at https://${domain}/.well-known/nostr.json.`,
    hosts: { server: 'This server, through an A record', owner: 'My own website' },
    hostLegend: (domain: string) => `Who serves NIP-05 for ${domain}`,
    serverAnswers: (domain: string) =>
      `This server answers there once the A record points here, in place of any website on ${domain}.`,
    relay:
      'Relay that path to this address with a proxy, not a redirect, which NIP-05 clients ignore. This server then answers for every address of the domain and keeps the private ones hidden.',
    relayAddress: 'relay address',
    nginx: 'nginx, in the server block of the domain',
    caddy: 'Caddy, in the site block of the domain',
    withoutRelay: 'Without a relay',
    staticNote:
      'Add these names to the file, served with Access-Control-Allow-Origin: *, and update it whenever an address changes. Private addresses, and those with several keys, stay out of it.',
    names: 'nostr.json names',
  },

  admin: {
    tabs: {
      domains: 'Domains',
      requests: 'Requests',
      members: 'Members',
      blocked: 'Blocked keys',
      quotas: 'Quotas',
      abuse: 'Abuse',
      server: 'Server',
      settings: 'Settings',
    },
    sections: 'Sections of the admin',
    noDomain: 'No domain is connected yet.',
    summary: (connected: number, sending: number, addresses: number) =>
      `${count(connected, 'domain')} connected, ${sending} sending and receiving. ${count(addresses, 'named address', 'named addresses')}.`,
    abuseNote: 'Mail sent to abuse@ of the domains, newest first. A report you delete is deleted for every admin.',
    toFix: (n: number) => `${count(n, 'record')} to fix`,
    allFound: 'Every record found',
    serverHints: {
      host: 'The MX of the connected domains. No AAAA.',
      ptr: 'Set at the hosting provider.',
      spf: 'Included in the SPF of the connected domains.',
      nostr: 'The relay and Blossom server. A CNAME to the site works too.',
    },
    namedAddresses: (n: number) => count(n, 'named address', 'named addresses'),
    sharedWith: { allowlist: 'open to the allowlist', everyone: 'open to everyone' },
  },

  requests: {
    note: 'The keys that ask to become members, or tried to send an email without being one, those your members follow the most first. A refused key cannot ask again, but one that only tried to send can still write to you once. You can still add any of them from the members.',
    empty: 'No request is waiting.',
    followers: (n: number) => `Followed by ${count(n, 'member')}`,
    addressSince: (when: string) => `First address created ${when}`,
    noAddress: 'No address created',
    asked: (when: string) => `Asked ${when}`,
    tried: (address: string) => `Tried to send an email from ${address}, and wrote no message.`,
    triedWhen: (when: string) => `Tried ${when}`,
    accept: 'Accept',
    refuse: 'Refuse',
    more: (n: number) => `${count(n, 'more request')}, less followed. Answer these and reload the page to see them.`,
  },

  members: {
    note: 'A member sends mail from its npub address and the addresses it creates, and invites others within the quotas. The other keys only send from the addresses you give them, except those of the list chosen in the settings. A blocked member comes back once you unblock its key.',
    empty: 'No member yet.',
    invitedBy: (npub: string, when: string) => `Invited by ${npub} ${when}`,
    broughtIn: (n: number) => `Brought in ${count(n, 'member')}`,
    blocked: 'Blocked',
    blockBranch: 'Block the branch',
    confirmBranch: (n: number) => `Block this key and the ${count(n, 'member')} it brought in, directly or not?`,
    newKey: 'Key to add',
    submit: 'Add member',
    submitting: 'Adding',
  },

  keySearch: {
    label: 'Search for a key',
    notFound: 'No key matches this search.',
    more: (n: number) => `${count(n, 'more key')} to find through the search.`,
  },

  blockedKeys: {
    note: 'A blocked key sends no mail and creates no address. The addresses it has still receive.',
    empty: 'No key is blocked.',
    blocked: (when: string) => `Blocked ${when}`,
    newKey: 'Key to block',
    submit: 'Block key',
  },

  quotas: {
    names: {
      minNameLength: 'Shortest name of an address',
      addressesPerHour: 'Addresses created per hour',
      recipientsPerDay: 'Recipients per key per day',
      addressesPerIpPerHour: 'Addresses created per hour from one IP address',
      recipientsPerIpPerHour: 'Recipients per hour from one IP address',
      invitations: 'Invitations per member',
      daysBeforeInviting: 'Days before inviting',
      requestsPerIpPerHour: 'Membership requests per hour from one IP address',
    },
    notes: {
      minNameLength:
        'In characters, for the names the keys pick. Shorter ones only come from the admins. Random names, the catch-all and the existing addresses are not held to it.',
      addressesPerHour:
        'By one key, and by the catch-all of one domain, over the last hour, deleted addresses included. Once a catch-all reaches it, mail to unknown addresses of its domain is refused.',
      recipientsPerDay: 'Over the last 24 hours, from every address of the key. A mail that would go over is not sent.',
      addressesPerIpPerHour:
        'Over the last hour, by every key together, deleted addresses included. IPv6 addresses count by /64. The count stays in memory: no IP address is stored, and a restart resets it.',
      recipientsPerIpPerHour:
        'The recipients of the mail sent through the relay of this server over the last hour, by every key together. A mail that would go over waits, and the client sends it again later. IPv6 addresses count by /64, and the count stays in memory only.',
      invitations: 'In all, blocked members included. With 0, only the admins bring members in.',
      daysBeforeInviting:
        'How long a new member waits before its first invitation, so that nobody grows a chain of fake accounts in a day.',
      requestsPerIpPerHour:
        'By every key together. A key that tries to send without being a member asks too. With 0, nobody can ask. IPv6 addresses count by /64, and the count stays in memory only.',
    },
    serverTitle: 'Quotas of the server',
    serverNote:
      'They apply to every key except those of the admins, and to the catch-all of every domain. An empty field is no limit.',
    noLimit: 'No limit',
  },

  settings: {
    receivedSize: {
      title: 'Largest message received',
      note: 'Mail from other servers over this size is refused when it arrives. Attachments grow by a third once encoded: Gmail and Outlook send messages of about 35 MB.',
      label: 'Largest message received, in MB',
      unit: 'MB',
    },
    sentSize: {
      title: 'Largest message sent',
      note: 'Mail over this size is not sent when a client hands it over. Gmail lets its users attach 25 MB, about 34 MB once encoded. The servers of the recipients have their own limit.',
      label: 'Largest message sent, in MB',
      unit: 'MB',
    },
    blobStorage: {
      title: 'Blob storage',
      note: "Uploads to the server's built-in Blossom server are refused once the blobs it holds reach this size together. A blob goes soon after its email is sent, or a day after its upload. Keep it well above the largest message sent.",
      label: 'Blob storage, in MB',
      unit: 'MB',
    },
    blossom: {
      title: 'Blossom servers',
      note: "Given to new domains for the mail they receive that is too large for a gift wrap, and used by the server's own key. Connected domains keep theirs. The mail domains send goes through the server's built-in Blossom server.",
    },
    indexerRelays: {
      title: 'Indexer relays',
      note: 'Where the server looks up the relays and Blossom servers of other keys, and where domain keys publish their lists. Saving publishes the lists of every domain key again.',
    },
    dnsbl: {
      title: 'DNS blocklists',
      note: 'Mail from a server these zones list is refused when it arrives, except complaints to abuse@. Spamhaus refuses queries that come through public resolvers: name a resolver of your own in DNS_SERVERS, or use the zone of a Spamhaus DQS key, like yourkey.zen.dq.spamhaus.net. Leave it empty to check none.',
    },
    requestWatchers: {
      title: 'Keys told about membership requests',
      note: 'The admins get an email, and a notification in Nmail, about each request to become a member. Add the npubs of other keys to tell them too, ten at most: they see the npub, an address and the message of the key that asks, and do not become admins. Leave it empty to tell the admins only.',
    },
    allowlist: {
      title: 'Allowlist',
      note: 'The keys on this list send mail like members do, without an invitation, but invite nobody. Enter the https:// address of a text file with one npub or hex key per line. The server reads it when you save, then every hour, and keeps its last copy when it cannot. A key you block, or whose request you refused, does not send. Leave it empty to use no list.',
    },
    onePerLine: (title: string) => `${title}, one per line`,
  },

  errors: {
    codes: {
      invalid_domain: 'Enter a domain name, like example.com.',
      domain_not_found: 'This domain is no longer connected to this server. Reload the page.',
      invalid_local_part: 'Use letters, digits, dots, hyphens and underscores, 64 characters at most.',
      reserved_local_part: 'This name is reserved.',
      local_part_too_short: 'This name is too short. Pick a longer one, or ask an admin of this server for it.',
      invalid_pubkey: 'Enter an npub or a hex public key.',
      invalid_pubkeys: 'Enter an npub or a hex public key.',
      too_many_pubkeys: 'An address has 50 keys at most. Remove one first.',
      address_not_found: 'This address no longer exists. Reload the page.',
      address_taken: 'This address is taken. Pick another name.',
      address_deleted:
        'This address was deleted. An admin of this server has to allow it again before anyone creates it.',
      deleted_address_not_found: 'This address is no longer deleted. Reload the page.',
      domain_not_shared: 'This domain no longer lets your key create addresses. Reload the page.',
      invalid_shared: 'The server did not understand this change. Reload the page.',
      invalid_creating: 'The server did not understand this change. Reload the page.',
      invalid_sending: 'The server did not understand this change. Reload the page.',
      domain_shared: 'This domain is open to other keys. Open it to the admins alone first.',
      domain_catch_all: 'The catch-all is on. Turn it off first.',
      invalid_nsec: 'Enter a secret key starting with nsec1.',
      admin_key: 'This key belongs to an admin of this server. Use another one.',
      key_in_use: 'Another domain already uses this key.',
      not_admin: 'This key is not an admin of this server. Add its npub to ADMIN_PUBKEYS.',
      key_blocked: 'The admins of this server blocked this key.',
      not_member: 'Only the members of this server invite others.',
      already_member: 'This key is already a member.',
      invitation_too_early: 'You joined too recently to invite anyone. Try again later.',
      invitation_limit: 'You have no invitation left.',
      invalid_message: 'Write a message of 500 characters at most.',
      no_address: 'Create an address first, then ask.',
      already_requested: 'You already asked. Reload the page.',
      request_ip_quota: 'Too many requests came from your IP address in the last hour. Try again later.',
      request_not_found: 'This request was already answered. Reload the page.',
      blocked_key_not_found: 'This key is no longer blocked. Reload the page.',
      abuse_report_not_found: 'This report no longer exists. Reload the page.',
      invalid_max_received_message_bytes: 'Enter a size between 1 and 1024 MB.',
      invalid_max_sent_message_bytes: 'Enter a size between 1 and 1024 MB.',
      invalid_max_blob_storage_bytes: 'Enter a size between 1 MB and 1 TB.',
      invalid_blossom_servers: 'Enter at least one https:// URL of a public server, one per line.',
      invalid_indexer_relays: 'Enter at least one wss:// URL of a public relay, one per line.',
      invalid_dnsbl_zones: 'Enter at most five zone names, like zen.spamhaus.org, one per line.',
      invalid_request_watchers: 'Enter at most ten npubs or hex public keys, one per line.',
      invalid_allowlist_url: 'Enter the https:// address of a public file.',
      unreadable_allowlist:
        'No key was found at this address. It must be a text file with one npub or hex key per line.',
      invalid_quotas: 'Enter whole numbers, or leave a field empty.',
      address_rate_quota: 'You created as many addresses as this server allows in an hour. Try again later.',
      address_ip_quota:
        'As many addresses were created from your IP address in the last hour as this server allows. Try again later.',
      invalid_sender: 'Enter an address, like spam@example.com, or a domain, like example.com.',
      blocked_senders_limit: 'This address blocks as many senders as it can. Unblock one first, or block their domain.',
      blocked_sender_not_found: 'This sender is no longer blocked. Reload the page.',
      no_extension: 'No Nostr extension found in this browser.',
      invalid_bunker: 'Enter a bunker:// link, the name@domain of your bunker, an nsec or an ncryptsec.',
      bunker_canceled: 'You canceled the request before your bunker answered.',
      bunker_unreachable: 'Could not reach your bunker through its relays. Try again.',
      stale_event: 'This signature is more than 10 minutes old, or the clock of this device is wrong. Try again.',
      nostr_connect_closed: 'The relays closed the connection. Show the QR code again.',
      invalid_secret_key: 'Enter a secret key starting with nsec1 or ncryptsec1.',
      wrong_password: 'This password does not open this ncryptsec.',
      account_signed_out: 'This account was signed out in another tab. Sign in with it again.',
    },
    signatureRefused: (code: string) => `The server refused the signature (${code}).`,
    status: (status: number, code: string) => `The server answered ${status} (${code}).`,
    unreachable: 'Could not reach the server.',
  },
}

export type Messages = typeof en

export default en
