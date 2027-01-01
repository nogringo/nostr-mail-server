import type { Messages } from './en'

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`
const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

const de: Messages = {
  language: 'Deutsch',
  languageMenu: (language: string) => `Sprache: ${language}`,
  exampleDomain: 'deinedomain.de',

  pages: {
    index: {
      title: 'Nostr Mail, eine E-Mail-Adresse für deinen npub',
      description:
        'Erstelle E-Mail-Adressen für deinen Nostr-Schlüssel. Ihre E-Mails liest und sendest du in Nostr Mail.',
    },
    dashboard: {
      title: 'Deine Adressen auf Nostr Mail',
      description: 'Die E-Mail-Adressen, deren E-Mails an deinen Nostr-Schlüssel gehen.',
    },
    connect: {
      title: 'Eine Domain mit Nostr Mail verbinden',
      description: 'Verbinde eine Domain mit diesem Server von Nostr Mail.',
    },
    domain: {
      title: 'Domain auf Nostr Mail',
      description: 'Die Adressen, DNS-Einträge und Einstellungen einer mit Nostr Mail verbundenen Domain.',
    },
    admin: {
      title: 'Admin von Nostr Mail',
      description:
        'Die Domains, Mitgliedsanträge, Mitglieder, Kontingente, Missbrauchsmeldungen und Einstellungen dieses Servers von Nostr Mail.',
    },
  },

  common: {
    signIn: 'Anmelden',
    cancel: 'Abbrechen',
    yourAddresses: 'Deine Adressen',
    yourKey: 'dein Schlüssel',
    yourNpub: 'deinen npub',
    deliveredTo: (to: string) => `Zugestellt an: ${to}`,
    noReport: 'Noch keine Meldung.',
    checked: (when: string) => `${when} geprüft`,
    justNow: 'gerade eben',
    loading: 'Wird geladen',
    saving: 'Wird gespeichert',
    save: 'Speichern',
    remove: 'Entfernen',
    removing: 'Wird entfernt',
    domain: 'Domain',
  },

  copy: {
    action: 'Kopieren',
    done: 'Kopiert',
    failed: 'Kopieren fehlgeschlagen',
    label: (what: string) => `${what} kopieren`,
  },

  landing: {
    title: 'Eine E-Mail-Adresse für deinen npub.',
    intro:
      'Melde dich mit deinem Nostr-Schlüssel an und erstelle Adressen: eine für deine Kontakte, weitere für die Websites, die eine verlangen. Ihre E-Mails erreichen dich in Nostr Mail, und sobald dich ein Mitglied einlädt, sendest du auch von ihnen.',
    getAddress: 'Hol dir eine Adresse',
    getApp: 'Hol dir Nostr Mail',
    caption:
      'Dein npub ist eine Adresse, und du erstellst weitere. Alle empfangen, und sie senden, sobald dich ein Mitglied des Servers einlädt. Eine öffentliche Adresse ist auch deine NIP-05-Kennung, eine private dagegen hält deinen Schlüssel verborgen.',
    how: 'So funktioniert es',
    steps: [
      {
        title: 'Melde dich mit deinem Nostr-Schlüssel an',
        text: 'Nutze eine Browser-Erweiterung, eine Signier-App oder einen Bunker. Du eröffnest kein Konto und wählst kein Passwort.',
      },
      {
        title: 'Erstelle eine Adresse',
        text: 'Wähle einen Namen, oder nimm einen zufälligen für eine Website, der du nicht traust. Deaktiviere sie, entferne sie oder blockiere ihre Absender, wann immer du willst.',
      },
      {
        title: 'Lies und sende ihre E-Mails in Nostr Mail',
        text: 'E-Mails an die Adresse erreichen deinen Schlüssel über Nostr. Sobald dich ein Mitglied einlädt, gehen die E-Mails, die du von ihr sendest, für ihre Domain signiert hinaus, sodass die Empfänger ihnen vertrauen.',
      },
    ],
    selfHost: 'Du hast eine Domain? Betreibe diesen Server selbst und verbinde sie.',
    source: 'Quellcode',
  },

  app: {
    subtitle: { addresses: 'für deinen npub', admin: 'Admin' },
    signIn: {
      addresses: {
        title: 'Melde dich mit deinem Nostr-Schlüssel an',
        intro:
          'Die E-Mails an die Adressen, die du erstellst, gehen an diesen Schlüssel: Melde dich später mit demselben an, um sie zu verwalten.',
      },
      admin: {
        title: 'Server-Admin',
        intro:
          'Melde dich mit einem Schlüssel aus ADMIN_PUBKEYS an, um die Domains und Einstellungen dieses Servers zu verwalten.',
      },
    },
    nav: 'Website',
    admin: 'Admin',
    addAccount: 'Konto hinzufügen',
    addAccountIntro:
      'Melde dich mit einem anderen Schlüssel an. Mit dem Menü oben auf jeder Seite wechselst du zwischen deinen Konten.',
  },

  account: {
    methods: { extension: 'Browser-Erweiterung', bunker: 'Remote-Signierer', key: 'Geheimer Schlüssel' },
    menu: 'Konto',
    signedInAs: 'Angemeldet als',
    switchTo: 'Wechseln zu',
    switching: 'Wird gewechselt',
    signOut: 'Abmelden',
    signingOut: 'Wird abgemeldet',
  },

  signIn: {
    connecting: 'Wird verbunden',
    unlocking: 'Wird entsperrt',
    withExtension: 'Mit Erweiterung anmelden',
    waitingForExtension: 'Warte auf die Erweiterung',
    noExtension: 'Keine Nostr-Erweiterung in diesem Browser gefunden.',
    signerApp: 'Oder nutze eine Signier-App',
    qrTitle: 'QR-Code zum Verbinden einer Signier-App',
    scan: 'Scanne ihn mit Amber oder einem anderen NIP-46-Signierer und bestätige dann die Verbindung.',
    openInApp: 'In einer Signier-App öffnen',
    connectionLink: 'den Verbindungslink',
    hideQr: 'QR-Code ausblenden',
    showQr: 'QR-Code anzeigen',
    credential: 'Oder nutze einen Bunker oder deinen geheimen Schlüssel',
    credentialPlaceholder: 'bunker://..., name@domain, nsec1... oder ncryptsec1...',
    passwordLabel: 'Passwort des ncryptsec',
    keyStays: 'Der Schlüssel bleibt in diesem Browser und wird nie gesendet. Melde dich ab, um ihn zu entfernen.',
    waitingForBunker:
      'Dein Bunker hat noch nicht geantwortet. Bestätige die Anfrage dort oder prüfe, ob er online ist.',
    approve: 'Dein Bunker bittet dich, diese Website zu bestätigen.',
    openApproval: 'Bestätigungsseite öffnen',
  },

  dashboard: {
    intro:
      'Erstelle Adressen, deren E-Mails an deinen Schlüssel gehen, und entferne sie, wann immer du willst. Die Admins dieses Servers können sie ebenfalls entfernen.',
    blocked:
      'Die Admins dieses Servers haben diesen Schlüssel blockiert: Er sendet keine E-Mails und erstellt keine Adressen. Deine Adressen empfangen weiterhin.',
    adminEmpty:
      'Noch geht keine Adresse an deinen Schlüssel. Füge eine auf der Seite einer Domain hinzu, oder öffne eine Domain für alle.',
    quotas: {
      title: 'Limits auf diesem Server',
      addressesPerHour: (limit: number) => `${count(limit, 'neue Adresse', 'neue Adressen')} pro Stunde`,
      recipientsPerDay: (limit: number) =>
        `${count(limit, 'Empfänger', 'Empfänger')} pro Tag für die E-Mails, die du sendest`,
      addressesPerIpPerHour: (limit: number) =>
        `${count(limit, 'neue Adresse', 'neue Adressen')} pro Stunde von einer IP-Adresse, alle Schlüssel zusammen`,
      recipientsPerIpPerHour: (limit: number) =>
        `${count(limit, 'Empfänger', 'Empfänger')} pro Stunde für die E-Mails, die von einer IP-Adresse gesendet werden, alle Schlüssel zusammen`,
    },
  },

  privateServer: {
    title: 'Dieser Server ist privat',
    text: 'Die Adressen vergibt sein Admin. Schick ihm deinen npub, um eine zu bekommen.',
  },

  joinRequest: {
    title: 'Die Adressen, die du erstellst, empfangen nur',
    text: 'Um von ihnen und von deiner npub-Adresse zu senden, bitte ein Mitglied oder einen Admin dieses Servers, dich einzuladen, und gib ihm deinen npub.',
    label:
      'Oder frag hier, sobald du eine Adresse erstellt hast: Sag den Admins, wer du bist und wem du schreiben willst.',
    submit: 'Antrag senden',
    submitting: 'Wird gesendet',
    waiting: (when: string) =>
      `Du hast die Admins ${when} um Aufnahme gebeten. Wenn sie dich aufnehmen, bekommst du eine E-Mail.`,
    refused: 'Die Admins haben deinen Antrag abgelehnt. Ein Mitglied kann dich trotzdem einladen.',
    tried: (when: string) =>
      `Du hast ${when} versucht, eine E-Mail zu senden, daher wurden die Admins um deine Aufnahme gebeten. Wenn sie dich aufnehmen, bekommst du eine E-Mail.`,
    triedRefused:
      'Du hast versucht, eine E-Mail zu senden, und die Admins haben dich nicht aufgenommen. Du kannst ihnen trotzdem schreiben, ein einziges Mal, und ein Mitglied kann dich weiterhin einladen.',
    triedLabel: 'Sag den Admins, wer du bist und wem du schreiben willst.',
  },

  invitations: {
    title: 'Einladungen',
    note: 'Du bist Mitglied: Du sendest E-Mails von deiner npub-Adresse und den Adressen, die du erstellst, und die Personen, die du einlädst, ebenfalls. Lade Menschen ein, denen du vertraust: Missbraucht eine von ihnen den Server, können seine Admins dich zusammen mit allen blockieren, die du dazugeholt hast.',
    invited: (when: string) => `${capitalize(when)} eingeladen`,
    left: (n: number) => (n ? `${count(n, 'Einladung', 'Einladungen')} übrig` : 'Keine Einladung mehr übrig'),
    waiting: (when: string) => `Du kannst ${when} anfangen, andere einzuladen.`,
    newKey: 'Schlüssel zum Einladen',
    submit: 'Einladen',
    submitting: 'Wird eingeladen',
  },

  connect: {
    title: 'Domain verbinden',
    intro:
      'Gib eine Domain ein, die dir gehört. E-Mails an diese Domain erreichen dich in Nostr Mail, sobald ihre DNS-Einträge veröffentlicht sind.',
    connecting: 'Wird verbunden',
    submit: 'Domain verbinden',
  },

  domainStatus: {
    unchecked: 'Veröffentliche die DNS-Einträge und prüfe sie dann',
    noMx: 'Wartet auf den MX-Eintrag',
    waitingForA: 'Empfängt E-Mails, wartet auf den A-Eintrag',
    waitingForNip05: 'Empfängt E-Mails, wartet auf _smtp in deinem NIP-05',
    waitingForSending: 'Empfängt E-Mails, wartet zum Senden auf SPF und DKIM',
    ok: 'Sendet und empfängt E-Mails',
  },

  record: {
    name: (type: string) => `den ${type}-Namen`,
    value: (type: string) => `den ${type}-Wert`,
    priority: (priority: number) => `Priorität ${priority}`,
    found: 'Gefunden:',
    status: { ok: 'Gefunden', missing: 'Fehlt', mismatch: 'Anderer Wert', error: 'Abfrage fehlgeschlagen' },
    unchecked: 'Nicht geprüft',
    optional: 'Optional',
  },

  domainPage: {
    documentTitle: (domain: string) => `${domain} auf Nostr Mail`,
    tabs: { addresses: 'Adressen', dns: 'DNS', settings: 'Einstellungen' },
    sections: (domain: string) => `Bereiche von ${domain}`,
    missing: 'Diese Domain ist nicht mit diesem Server verbunden.',
    shared: {
      title: 'Für wen die Domain offen ist',
      audiences: {
        admins: 'Nur die Admins',
        allowlist: 'Die Admins und die Liste zugelassener Schlüssel',
        everyone: 'Alle',
      },
      note: 'Die Schlüssel, für die du die Domain öffnest, empfangen E-Mails unter npub1...@ auf der Domain und erstellen dort weitere Adressen, wenn du es erlaubst. Die Liste zugelassener Schlüssel legst du in den Einstellungen der Admin-Seite fest. Schließt du die Domain wieder, bleiben die schon erstellten Adressen erhalten, ebenso die npub-Adressen der Schlüssel, die dort eine öffentliche Adresse haben.',
      blocked: 'Schalte zuerst den Catch-all aus.',
    },
    creating: {
      title: 'Wer Adressen erstellen darf',
      creators: { users: 'Alle Schlüssel, für die die Domain offen ist', admins: 'Nur die Admins' },
      note: 'Die Adressen, die Schlüssel für sich selbst erstellen, erscheinen in der Liste oben, wo du sie entfernen kannst. Namen wie abuse, postmaster und support bleiben den Admins vorbehalten. Wenn nur die Admins Adressen erstellen, haben die anderen Schlüssel npub1...@ auf der Domain und die schon erstellten Adressen, sonst nichts.',
    },
    sending: {
      title: 'Wer E-Mails senden darf',
      senders: { members: 'Die Mitglieder, die Liste zugelassener Schlüssel und die Admins', admins: 'Nur die Admins' },
      note: 'Von den Adressen, die Schlüssel für sich selbst erstellen, und von npub1...@ auf der Domain. Schlüssel, die nicht senden dürfen, empfangen dort trotzdem. Eine Adresse, die du einem Schlüssel gibst, kann immer senden, ebenso die des Catch-alls.',
    },
    receive: {
      title: 'Zum Empfangen von E-Mails',
      note: 'Der MX-Eintrag leitet alle E-Mails der Domain hierher. Manche DNS-Anbieter wollen nur den Teil des Namens vor deiner Domain, wie _dmarc, und nichts für die Domain selbst.',
    },
    send: {
      title: 'Zum Senden von E-Mails',
      note: 'SPF und DKIM beweisen, dass E-Mails der Domain wirklich von ihr kommen. Hat die Domain schon einen SPF-Eintrag, füge das include dort hinzu, statt einen zweiten zu veröffentlichen.',
    },
    checking: 'Wird geprüft',
    check: 'DNS prüfen',
    remove: {
      title: 'Domain entfernen',
      effect: (domain: string) =>
        `${domain} empfängt und sendet keine E-Mails mehr, und ihre Adressen werden gelöscht. E-Mails an abuse@${domain} erreichen weiterhin die Admins dieses Servers.`,
      confirm: (domain: string) => `${domain} entfernen?`,
      button: 'Domain entfernen',
    },
  },

  catchAll: {
    title: 'Catch-all',
    on: 'an',
    off: 'aus',
    note: 'Eine Adresse, die noch nicht existiert, wie shop@ oder you+news@, wird bei ihrer ersten E-Mail für den Schlüssel deiner Wahl erstellt, als private Adresse, und erscheint in der Liste oben. Einmal entfernt, wird sie nicht wieder erstellt.',
    blocked: 'Öffne die Domain zuerst nur für die Admins.',
    key: 'Schlüssel, der die E-Mails bekommt',
    change: 'Schlüssel ändern',
    turnOn: 'Einschalten',
    turnOff: 'Ausschalten',
  },

  addresses: {
    intro:
      'E-Mails an eine Adresse erreichen die Nostr-Schlüssel, auf die sie zeigt, und jeder davon kann von ihr senden. Jeder kann den Schlüssel einer öffentlichen Adresse nachschlagen (NIP-05), eine private hält ihn dagegen verborgen, ebenso eine mit mehreren Schlüsseln. Eine deaktivierte Adresse verwirft ihre E-Mails, ohne dass der Absender es merkt, und kann weiterhin senden.',
    createdBy: (key: string) => `${key} (hat sie erstellt)`,
    deleted: (n: number) => `Gelöschte Adressen (${n})`,
    deletedNote:
      'E-Mails an sie werden abgelehnt, und niemand erstellt sie neu, weder von Hand noch über den Catch-all, bis du sie wieder zulässt.',
    allowing: 'Wird zugelassen',
    allowAll: 'Alle zulassen',
    allowAgain: 'Wieder zulassen',
    private: 'Privat',
    disabled: 'Deaktiviert',
    receiveOnly: 'Nur Empfang',
    makePublic: 'Öffentlich machen',
    makePrivate: 'Privat machen',
    enable: 'Aktivieren',
    disable: 'Deaktivieren',
    keys: 'Schlüssel',
    keysNote:
      'Jeder Schlüssel bekommt die E-Mails an die Adresse und kann von ihr senden. Mit mehr als einem ist die Adresse privat: NIP-05 zeigt nur einen Schlüssel, daher müssen E-Mails aus Nostr-Apps über diesen Server laufen, um alle zu erreichen.',
    newKey: 'Neuer Schlüssel',
    addKey: 'Schlüssel hinzufügen',
    removeKey: 'Entfernen',
    removingKey: 'Wird entfernt',
    counts: (received: number, blocked: number, sent: number) =>
      `${received} empfangen, ${blocked} blockiert, ${sent} gesendet`,
    senders: (n: number) => (n ? `Blockierte Absender (${n})` : 'Absender blockieren'),
    sendersNote:
      'E-Mails dieser Absender werden angenommen und verworfen, ohne dass sie es erfahren, wie bei einer deaktivierten Adresse. Eine Domain blockiert auch ihre Subdomains. Jede Nachricht wird mit ihrem From-Feld und ihrem Envelope-Absender abgeglichen.',
    newSender: 'Absender zum Blockieren',
    senderPlaceholder: 'spam@example.com oder example.com',
    block: 'Blockieren',
    blocking: 'Wird blockiert',
    unblock: 'Entsperren',
    unblocking: 'Wird entsperrt',
    newAddress: 'Neue Adresse',
    namePlaceholder: 'name',
    nameLength: (n: number) => `Mindestens ${count(n, 'Zeichen', 'Zeichen')}.`,
    deliveredTo: 'Zugestellt an',
    privateNote: 'E-Mails kommen weiterhin an, aber niemand kann den Schlüssel nachschlagen, den sie erreichen.',
    adding: 'Wird hinzugefügt',
    add: 'Adresse hinzufügen',
    addRandom: 'Zufällige Adresse hinzufügen',
    randomNote: 'Der Server wählt einen Namen, den noch niemand hat, wie ribbon_forest042.',
  },

  yourAddresses: {
    withOthers: (others: number) => `dein Schlüssel und ${count(others, 'weiterer', 'weitere')}`,
    given: 'dein Schlüssel, verwaltet von den Admins dieses Servers',
  },

  abuseReport: {
    noSubject: '(Kein Betreff)',
    from: (sender: string) => `Von ${sender}`,
    emptySender: 'einem leeren Absender',
    to: (domain: string) => `an abuse@${domain}`,
    hide: 'Nachricht ausblenden',
    show: 'Nachricht anzeigen',
    download: '.eml herunterladen',
    confirm: 'Diese Meldung löschen?',
    deleting: 'Wird gelöscht',
    delete: 'Löschen',
    cutShort: 'Hier gekürzt: Lade die .eml herunter, um den Rest zu lesen.',
  },

  domainKey: {
    title: 'Schlüssel der Domain',
    intro: (domain: string) =>
      `Apps finden diesen Schlüssel als _smtp@${domain}. Er schreibt die E-Mails, die die Domain empfängt, und öffnet die, die sie sendet.`,
    publicKey: 'Öffentlicher Schlüssel',
    thePublicKey: 'den öffentlichen Schlüssel',
    hidden: 'Verborgen',
    secretKey: 'Geheimer Schlüssel. Wer ihn hat, kann die E-Mails lesen, die von der Domain gesendet werden.',
    theSecretKey: 'den geheimen Schlüssel',
    hide: 'Ausblenden',
    show: 'Anzeigen',
    ownKey: 'Eigenen Schlüssel verwenden',
    ownKeyNote: (domain: string) =>
      `Füge den nsec eines Schlüssels ein, der nur für diese Domain erstellt wurde. Der Server öffnet jede Nachricht an den Schlüssel und ersetzt seine Relay-Listen. Dein Schlüssel ersetzt den aktuellen von ${domain}, sichere also zuerst den aktuellen nsec, falls du ihn brauchst.`,
    placeholder: 'nsec1...',
    replacing: 'Wird ersetzt',
    submit: 'Diesen Schlüssel verwenden',
  },

  nip05: {
    title: 'Für Nostr-Apps (NIP-05)',
    intro: (domain: string) =>
      `Nostr-Apps schlagen die Adressen von ${domain} und den _smtp-Schlüssel, über den sie ihre E-Mails senden, unter https://${domain}/.well-known/nostr.json nach.`,
    hosts: { server: 'Dieser Server, über einen A-Eintrag', owner: 'Meine eigene Website' },
    hostLegend: (domain: string) => `Wer NIP-05 für ${domain} bereitstellt`,
    serverAnswers: (domain: string) =>
      `Dieser Server antwortet dort, sobald der A-Eintrag hierher zeigt, anstelle jeder Website auf ${domain}.`,
    relay:
      'Leite diesen Pfad mit einem Proxy an diese Adresse weiter, nicht mit einer Umleitung, denn NIP-05-Clients ignorieren sie. Dieser Server antwortet dann für jede Adresse der Domain und hält die privaten verborgen.',
    relayAddress: 'die Weiterleitungsadresse',
    nginx: 'nginx, im server-Block der Domain',
    caddy: 'Caddy, im Site-Block der Domain',
    withoutRelay: 'Ohne Weiterleitung',
    staticNote:
      'Füge diese Namen der Datei hinzu, ausgeliefert mit Access-Control-Allow-Origin: *, und aktualisiere sie bei jeder Änderung einer Adresse. Private Adressen und solche mit mehreren Schlüsseln gehören nicht hinein.',
    names: 'die Namen für nostr.json',
  },

  admin: {
    tabs: {
      domains: 'Domains',
      requests: 'Anträge',
      members: 'Mitglieder',
      blocked: 'Blockierte Schlüssel',
      quotas: 'Kontingente',
      abuse: 'Missbrauch',
      server: 'Server',
      settings: 'Einstellungen',
    },
    sections: 'Bereiche der Admin-Seite',
    noDomain: 'Noch ist keine Domain verbunden.',
    summary: (connected: number, sending: number, addresses: number) =>
      `${count(connected, 'Domain', 'Domains')} verbunden, ${sending} ${sending === 1 ? 'sendet und empfängt' : 'senden und empfangen'}. ${count(addresses, 'benannte Adresse', 'benannte Adressen')}.`,
    abuseNote:
      'E-Mails an abuse@ der Domains, die neuesten zuerst. Eine Meldung, die du löschst, ist für alle Admins gelöscht.',
    toFix: (n: number) => `${count(n, 'Eintrag', 'Einträge')} zu korrigieren`,
    allFound: 'Alle Einträge gefunden',
    serverHints: {
      host: 'Der MX der verbundenen Domains. Kein AAAA.',
      ptr: 'Wird beim Hosting-Anbieter eingestellt.',
      spf: 'Im SPF der verbundenen Domains enthalten.',
      nostr: 'Das Relay und der Blossom-Server. Ein CNAME auf die Website geht auch.',
    },
    namedAddresses: (n: number) => count(n, 'benannte Adresse', 'benannte Adressen'),
    sharedWith: { allowlist: 'offen für die Liste zugelassener Schlüssel', everyone: 'für alle offen' },
  },

  requests: {
    note: 'Die Schlüssel, die Mitglied werden wollen oder ohne Mitgliedschaft versucht haben, eine E-Mail zu senden, zuerst die, denen die meisten deiner Mitglieder folgen. Ein abgelehnter Schlüssel kann keinen neuen Antrag stellen, aber einer, der nur zu senden versucht hat, kann dir trotzdem ein einziges Mal schreiben. Bei den Mitgliedern kannst du jeden von ihnen weiterhin hinzufügen.',
    empty: 'Kein Antrag wartet.',
    followers: (n: number) => `Gefolgt von ${count(n, 'Mitglied', 'Mitgliedern')}`,
    addressSince: (when: string) => `Erste Adresse ${when} erstellt`,
    noAddress: 'Keine Adresse erstellt',
    asked: (when: string) => `${capitalize(when)} beantragt`,
    tried: (address: string) => `Hat versucht, eine E-Mail von ${address} zu senden, und keine Nachricht geschrieben.`,
    triedWhen: (when: string) => `${capitalize(when)} versucht`,
    accept: 'Annehmen',
    refuse: 'Ablehnen',
    more: (n: number) =>
      `Noch ${count(n, 'Antrag', 'Anträge')} mit weniger Followern. Beantworte diese und lade die Seite neu, um ${n === 1 ? 'ihn' : 'sie'} zu sehen.`,
  },

  members: {
    note: 'Ein Mitglied sendet E-Mails von seiner npub-Adresse und den Adressen, die es erstellt, und lädt im Rahmen der Kontingente andere ein. Die übrigen Schlüssel senden nur von den Adressen, die du ihnen gibst, außer denen auf der Liste aus den Einstellungen. Ein blockiertes Mitglied ist wieder Mitglied, sobald du seinen Schlüssel entsperrst.',
    empty: 'Noch kein Mitglied.',
    invitedBy: (npub: string, when: string) => `${capitalize(when)} von ${npub} eingeladen`,
    broughtIn: (n: number) => `Hat ${count(n, 'Mitglied', 'Mitglieder')} dazugeholt`,
    blocked: 'Blockiert',
    blockBranch: 'Zweig blockieren',
    confirmBranch: (n: number) =>
      n === 1
        ? 'Diesen Schlüssel und das Mitglied blockieren, das er dazugeholt hat?'
        : `Diesen Schlüssel und die ${n} Mitglieder blockieren, die er direkt oder indirekt dazugeholt hat?`,
    newKey: 'Schlüssel zum Hinzufügen',
    submit: 'Mitglied hinzufügen',
    submitting: 'Wird hinzugefügt',
  },

  keySearch: {
    label: 'Schlüssel suchen',
    notFound: 'Kein Schlüssel passt zu dieser Suche.',
    more: (n: number) => `${count(n, 'weiterer Schlüssel ist', 'weitere Schlüssel sind')} über die Suche zu finden.`,
  },

  blockedKeys: {
    note: 'Ein blockierter Schlüssel sendet keine E-Mails und erstellt keine Adressen. Seine Adressen empfangen weiterhin.',
    empty: 'Kein Schlüssel ist blockiert.',
    blocked: (when: string) => `${capitalize(when)} blockiert`,
    newKey: 'Schlüssel zum Blockieren',
    submit: 'Schlüssel blockieren',
  },

  quotas: {
    names: {
      minNameLength: 'Kürzester Name einer Adresse',
      addressesPerHour: 'Erstellte Adressen pro Stunde',
      recipientsPerDay: 'Empfänger pro Schlüssel und Tag',
      addressesPerIpPerHour: 'Erstellte Adressen pro Stunde von einer IP-Adresse',
      recipientsPerIpPerHour: 'Empfänger pro Stunde von einer IP-Adresse',
      invitations: 'Einladungen pro Mitglied',
      daysBeforeInviting: 'Tage bis zur ersten Einladung',
      requestsPerIpPerHour: 'Mitgliedsanträge pro Stunde von einer IP-Adresse',
    },
    notes: {
      minNameLength:
        'In Zeichen, für die Namen, die Schlüssel selbst wählen. Kürzere vergeben nur die Admins. Zufällige Namen, der Catch-all und bestehende Adressen sind davon ausgenommen.',
      addressesPerHour:
        'Pro Schlüssel und pro Catch-all einer Domain, in der letzten Stunde, gelöschte Adressen eingeschlossen. Erreicht ein Catch-all das Limit, werden E-Mails an unbekannte Adressen seiner Domain abgelehnt.',
      recipientsPerDay:
        'In den letzten 24 Stunden, über alle Adressen des Schlüssels. Eine E-Mail, die das Limit überschreiten würde, wird nicht gesendet.',
      addressesPerIpPerHour:
        'In der letzten Stunde, alle Schlüssel zusammen, gelöschte Adressen eingeschlossen. IPv6-Adressen zählen pro /64. Die Zählung bleibt im Arbeitsspeicher: Keine IP-Adresse wird gespeichert, und ein Neustart setzt sie zurück.',
      recipientsPerIpPerHour:
        'Die Empfänger der E-Mails, die in der letzten Stunde über das Relay dieses Servers gesendet wurden, alle Schlüssel zusammen. Eine E-Mail, die das Limit überschreiten würde, wartet, und der Client sendet sie später erneut. IPv6-Adressen zählen pro /64, und die Zählung bleibt nur im Arbeitsspeicher.',
      invitations: 'Insgesamt, blockierte Mitglieder eingeschlossen. Bei 0 holen nur die Admins Mitglieder dazu.',
      daysBeforeInviting:
        'Wie lange ein neues Mitglied auf seine erste Einladung wartet, damit niemand an einem Tag eine Kette falscher Konten aufbaut.',
      requestsPerIpPerHour:
        'Alle Schlüssel zusammen. Ein Schlüssel, der ohne Mitgliedschaft zu senden versucht, stellt ebenfalls einen Antrag. Bei 0 kann niemand einen Antrag stellen. IPv6-Adressen zählen pro /64, und die Zählung bleibt nur im Arbeitsspeicher.',
    },
    serverTitle: 'Kontingente des Servers',
    serverNote:
      'Sie gelten für alle Schlüssel außer denen der Admins, und für den Catch-all jeder Domain. Ein leeres Feld bedeutet kein Limit.',
    noLimit: 'Kein Limit',
  },

  settings: {
    receivedSize: {
      title: 'Größte empfangene Nachricht',
      note: 'E-Mails von anderen Servern über dieser Größe werden bei der Ankunft abgelehnt. Anhänge wachsen beim Kodieren um ein Drittel: Gmail und Outlook senden Nachrichten von etwa 35 MB.',
      label: 'Größte empfangene Nachricht, in MB',
      unit: 'MB',
    },
    sentSize: {
      title: 'Größte gesendete Nachricht',
      note: 'E-Mails über dieser Größe werden nicht gesendet, wenn ein Client sie übergibt. Gmail erlaubt Anhänge bis 25 MB, kodiert etwa 34 MB. Die Server der Empfänger haben ihr eigenes Limit.',
      label: 'Größte gesendete Nachricht, in MB',
      unit: 'MB',
    },
    blobStorage: {
      title: 'Blob-Speicher',
      note: 'Uploads auf den integrierten Blossom-Server werden abgelehnt, sobald die Blobs, die er hält, zusammen diese Größe erreichen. Ein Blob verschwindet kurz nach dem Senden seiner E-Mail, oder einen Tag nach seinem Upload. Halte den Wert deutlich über der größten gesendeten Nachricht.',
      label: 'Blob-Speicher, in MB',
      unit: 'MB',
    },
    blossom: {
      title: 'Blossom-Server',
      note: 'Neue Domains bekommen sie für empfangene E-Mails, die zu groß für einen Gift Wrap sind, und der eigene Schlüssel des Servers nutzt sie. Verbundene Domains behalten ihre. Die E-Mails, die Domains senden, laufen über den integrierten Blossom-Server.',
    },
    indexerRelays: {
      title: 'Indexer-Relays',
      note: 'Dort sucht der Server die Relays und Blossom-Server anderer Schlüssel, und dort veröffentlichen die Domain-Schlüssel ihre Listen. Beim Speichern werden die Listen aller Domain-Schlüssel erneut veröffentlicht.',
    },
    dnsbl: {
      title: 'DNS-Blocklisten',
      note: 'E-Mails von einem Server, den diese Zonen listen, werden bei der Ankunft abgelehnt, außer Beschwerden an abuse@. Spamhaus lehnt Anfragen ab, die über öffentliche Resolver kommen: Trage einen eigenen Resolver in DNS_SERVERS ein, oder nutze die Zone eines DQS-Schlüssels von Spamhaus, wie deinschluessel.zen.dq.spamhaus.net. Lass das Feld leer, um keine zu prüfen.',
    },
    requestWatchers: {
      title: 'Schlüssel, die von Mitgliedsanträgen erfahren',
      note: 'Die Admins bekommen zu jedem Antrag auf Mitgliedschaft eine E-Mail und eine Benachrichtigung in Nmail. Füge die npubs anderer Schlüssel hinzu, um sie ebenfalls zu informieren, höchstens zehn: Sie sehen den npub, eine Adresse und die Nachricht des Schlüssels, der den Antrag stellt, und werden nicht zu Admins. Lass das Feld leer, um nur die Admins zu informieren.',
    },
    allowlist: {
      title: 'Liste zugelassener Schlüssel',
      note: 'Die Schlüssel auf dieser Liste senden E-Mails wie Mitglieder, ohne Einladung, laden aber niemanden ein. Gib die https://-Adresse einer Textdatei mit einem npub oder Hex-Pubkey pro Zeile ein. Der Server liest sie beim Speichern, danach stündlich, und behält seine letzte Kopie, wenn das nicht gelingt. Ein Schlüssel, den du blockierst oder dessen Antrag du abgelehnt hast, sendet nicht. Lass das Feld leer, um keine Liste zu verwenden.',
    },
    onePerLine: (title: string) => `${title}, ein Eintrag pro Zeile`,
  },

  errors: {
    codes: {
      invalid_domain: 'Gib einen Domainnamen ein, wie example.com.',
      domain_not_found: 'Diese Domain ist nicht mehr mit diesem Server verbunden. Lade die Seite neu.',
      invalid_local_part: 'Nutze Buchstaben, Ziffern, Punkte, Bindestriche und Unterstriche, höchstens 64 Zeichen.',
      reserved_local_part: 'Dieser Name ist reserviert.',
      local_part_too_short:
        'Dieser Name ist zu kurz. Wähle einen längeren, oder bitte einen Admin dieses Servers darum.',
      invalid_pubkey: 'Gib einen npub oder einen Hex-Pubkey ein.',
      invalid_pubkeys: 'Gib einen npub oder einen Hex-Pubkey ein.',
      too_many_pubkeys: 'Eine Adresse hat höchstens 50 Schlüssel. Entferne zuerst einen.',
      address_not_found: 'Diese Adresse existiert nicht mehr. Lade die Seite neu.',
      address_taken: 'Diese Adresse ist vergeben. Wähle einen anderen Namen.',
      address_deleted:
        'Diese Adresse wurde gelöscht. Ein Admin dieses Servers muss sie wieder zulassen, bevor jemand sie erstellen kann.',
      deleted_address_not_found: 'Diese Adresse ist nicht mehr gelöscht. Lade die Seite neu.',
      domain_not_shared: 'Auf dieser Domain kann dein Schlüssel keine Adressen mehr erstellen. Lade die Seite neu.',
      invalid_shared: 'Der Server hat diese Änderung nicht verstanden. Lade die Seite neu.',
      invalid_creating: 'Der Server hat diese Änderung nicht verstanden. Lade die Seite neu.',
      invalid_sending: 'Der Server hat diese Änderung nicht verstanden. Lade die Seite neu.',
      domain_shared: 'Diese Domain ist für andere Schlüssel offen. Öffne sie zuerst nur für die Admins.',
      domain_catch_all: 'Der Catch-all ist an. Schalte ihn zuerst aus.',
      invalid_nsec: 'Gib einen geheimen Schlüssel ein, der mit nsec1 beginnt.',
      admin_key: 'Dieser Schlüssel gehört einem Admin dieses Servers. Nutze einen anderen.',
      key_in_use: 'Eine andere Domain nutzt diesen Schlüssel bereits.',
      not_admin: 'Dieser Schlüssel ist kein Admin dieses Servers. Füge seinen npub zu ADMIN_PUBKEYS hinzu.',
      key_blocked: 'Die Admins dieses Servers haben diesen Schlüssel blockiert.',
      not_member: 'Nur Mitglieder dieses Servers laden andere ein.',
      already_member: 'Dieser Schlüssel ist bereits Mitglied.',
      invitation_too_early:
        'Du bist erst seit Kurzem Mitglied und kannst noch niemanden einladen. Versuche es später erneut.',
      invitation_limit: 'Du hast keine Einladung mehr übrig.',
      invalid_message: 'Schreib eine Nachricht mit höchstens 500 Zeichen.',
      no_address: 'Erstelle zuerst eine Adresse und stelle dann deinen Antrag.',
      already_requested: 'Du hast schon einen Antrag gestellt. Lade die Seite neu.',
      request_ip_quota:
        'Von deiner IP-Adresse kamen in der letzten Stunde zu viele Anträge. Versuche es später erneut.',
      request_not_found: 'Dieser Antrag wurde schon beantwortet. Lade die Seite neu.',
      blocked_key_not_found: 'Dieser Schlüssel ist nicht mehr blockiert. Lade die Seite neu.',
      abuse_report_not_found: 'Diese Meldung existiert nicht mehr. Lade die Seite neu.',
      invalid_max_received_message_bytes: 'Gib eine Größe zwischen 1 und 1024 MB ein.',
      invalid_max_sent_message_bytes: 'Gib eine Größe zwischen 1 und 1024 MB ein.',
      invalid_max_blob_storage_bytes: 'Gib eine Größe zwischen 1 MB und 1 TB ein.',
      invalid_blossom_servers: 'Gib mindestens eine https://-URL eines öffentlichen Servers ein, eine pro Zeile.',
      invalid_indexer_relays: 'Gib mindestens eine wss://-URL eines öffentlichen Relays ein, eine pro Zeile.',
      invalid_dnsbl_zones: 'Gib höchstens fünf Zonennamen ein, wie zen.spamhaus.org, einen pro Zeile.',
      invalid_request_watchers: 'Gib höchstens zehn npubs oder Hex-Pubkeys ein, einen pro Zeile.',
      invalid_allowlist_url: 'Gib die https://-Adresse einer öffentlichen Datei ein.',
      unreadable_allowlist:
        'Unter dieser Adresse wurde kein Schlüssel gefunden. Es muss eine Textdatei mit einem npub oder Hex-Pubkey pro Zeile sein.',
      invalid_quotas: 'Gib ganze Zahlen ein, oder lass ein Feld leer.',
      address_rate_quota:
        'Du hast so viele Adressen erstellt, wie dieser Server pro Stunde erlaubt. Versuche es später erneut.',
      address_ip_quota:
        'Von deiner IP-Adresse wurden in der letzten Stunde so viele Adressen erstellt, wie dieser Server erlaubt. Versuche es später erneut.',
      invalid_sender: 'Gib eine Adresse ein, wie spam@example.com, oder eine Domain, wie example.com.',
      blocked_senders_limit:
        'Diese Adresse blockiert schon so viele Absender, wie sie kann. Entsperre zuerst einen, oder blockiere ihre Domain.',
      blocked_sender_not_found: 'Dieser Absender ist nicht mehr blockiert. Lade die Seite neu.',
      no_extension: 'Keine Nostr-Erweiterung in diesem Browser gefunden.',
      invalid_bunker:
        'Gib einen bunker://-Link, die Adresse name@domain deines Bunkers, einen nsec oder einen ncryptsec ein.',
      bunker_canceled: 'Du hast die Anfrage abgebrochen, bevor dein Bunker geantwortet hat.',
      bunker_unreachable: 'Dein Bunker ist über seine Relays nicht erreichbar. Versuche es noch einmal.',
      stale_event:
        'Diese Signatur ist älter als 10 Minuten, oder die Uhr dieses Geräts geht falsch. Versuche es noch einmal.',
      nostr_connect_closed: 'Die Relays haben die Verbindung geschlossen. Zeige den QR-Code erneut an.',
      invalid_secret_key: 'Gib einen geheimen Schlüssel ein, der mit nsec1 oder ncryptsec1 beginnt.',
      wrong_password: 'Dieses Passwort öffnet diesen ncryptsec nicht.',
      account_signed_out: 'Dieses Konto wurde in einem anderen Tab abgemeldet. Melde dich erneut damit an.',
    },
    signatureRefused: (code: string) => `Der Server hat die Signatur abgelehnt (${code}).`,
    status: (status: number, code: string) => `Der Server hat mit ${status} geantwortet (${code}).`,
    unreachable: 'Der Server ist nicht erreichbar.',
  },
}

export default de
