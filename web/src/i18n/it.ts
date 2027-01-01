import type { Messages } from './en'

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

const it: Messages = {
  language: 'Italiano',
  languageMenu: (language: string) => `Lingua: ${language}`,
  exampleDomain: 'tuodominio.it',

  pages: {
    index: {
      title: 'Nostr Mail, un indirizzo email per il tuo npub',
      description: 'Crea indirizzi email per la tua chiave Nostr, e leggi e invia le loro email in Nostr Mail.',
    },
    dashboard: {
      title: 'I tuoi indirizzi su Nostr Mail',
      description: 'Gli indirizzi email che consegnano la posta alla tua chiave Nostr.',
    },
    connect: {
      title: 'Collega un dominio a Nostr Mail',
      description: 'Collega un dominio a questo server Nostr Mail.',
    },
    domain: {
      title: 'Dominio su Nostr Mail',
      description: 'Gli indirizzi, i record DNS e le impostazioni di un dominio collegato a Nostr Mail.',
    },
    admin: {
      title: 'Amministrazione di Nostr Mail',
      description:
        'I domini, le richieste di adesione, i membri, le quote, le segnalazioni di abuso e le impostazioni di questo server Nostr Mail.',
    },
  },

  common: {
    signIn: 'Accedi',
    cancel: 'Annulla',
    yourAddresses: 'I tuoi indirizzi',
    yourKey: 'la tua chiave',
    yourNpub: 'il tuo npub',
    deliveredTo: (to: string) => `Consegnato ${to.startsWith('la ') ? 'al' : 'a '}${to}`,
    noReport: 'Ancora nessuna segnalazione.',
    checked: (when: string) => `verificato ${when}`,
    justNow: 'poco fa',
    loading: 'Caricamento',
    saving: 'Salvataggio',
    save: 'Salva',
    remove: 'Rimuovi',
    removing: 'Rimozione',
    domain: 'Dominio',
  },

  copy: {
    action: 'Copia',
    done: 'Copiato',
    failed: 'Copia non riuscita',
    label: (what: string) => `Copia ${what}`,
  },

  landing: {
    title: 'Un indirizzo email per il tuo npub.',
    intro:
      'Accedi con la tua chiave Nostr e crea degli indirizzi: uno per le persone, altri per i siti che ne chiedono uno. Le loro email ti arrivano in Nostr Mail e, dopo che un membro ti ha invitato, puoi anche inviare da questi indirizzi.',
    getAddress: 'Ottieni un indirizzo',
    getApp: 'Ottieni Nostr Mail',
    caption:
      'Il tuo npub è un indirizzo, e puoi crearne altri. Tutti ricevono, e inviano dopo che un membro del server ti ha invitato. Un indirizzo pubblico è anche il tuo identificativo NIP-05, mentre uno privato tiene nascosta la tua chiave.',
    how: 'Come funziona',
    steps: [
      {
        title: 'Accedi con la tua chiave Nostr',
        text: "Usa un'estensione del browser, un'app di firma o un bunker. Nessun account da aprire, nessuna password da scegliere.",
      },
      {
        title: 'Crea un indirizzo',
        text: 'Scegli un nome, oppure prendine uno casuale per un sito di cui non ti fidi. Disattivalo, rimuovilo o blocca i suoi mittenti quando vuoi.',
      },
      {
        title: 'Leggi e invia le sue email in Nostr Mail',
        text: "Le email inviate all'indirizzo arrivano alla tua chiave tramite Nostr. Dopo che un membro ti ha invitato, le email che invii da questo indirizzo partono firmate per il suo dominio, così i destinatari se ne fidano.",
      },
    ],
    selfHost: 'Hai un dominio? Installa tu stesso questo server e collegalo.',
    source: 'Codice sorgente',
  },

  app: {
    subtitle: { addresses: 'per il tuo npub', admin: 'amministrazione' },
    signIn: {
      addresses: {
        title: 'Accedi con la tua chiave Nostr',
        intro:
          'Gli indirizzi che crei consegnano la posta a questa chiave: accedi con la stessa per gestirli in seguito.',
      },
      admin: {
        title: 'Amministrazione del server',
        intro:
          'Accedi con una chiave elencata in ADMIN_PUBKEYS per gestire i domini e le impostazioni di questo server.',
      },
    },
    nav: 'Sito',
    admin: 'Amministrazione',
    addAccount: 'Aggiungi account',
    addAccountIntro:
      "Accedi con un'altra chiave. Il menu in alto in ogni pagina ti fa passare da un account all'altro.",
  },

  account: {
    methods: { extension: 'Estensione', bunker: 'Firmatario remoto', key: 'Chiave segreta' },
    menu: 'Account',
    signedInAs: 'Accesso effettuato come',
    switchTo: 'Passa a',
    switching: 'Cambio in corso',
    signOut: 'Esci',
    signingOut: 'Disconnessione',
  },

  signIn: {
    connecting: 'Connessione',
    unlocking: 'Sblocco',
    withExtension: "Accedi con l'estensione",
    waitingForExtension: "In attesa dell'estensione",
    noExtension: 'Nessuna estensione Nostr trovata in questo browser.',
    signerApp: "Oppure usa un'app di firma",
    qrTitle: "Codice QR per collegare un'app di firma",
    scan: 'Scansionalo con Amber o un altro firmatario NIP-46, poi approva la connessione.',
    openInApp: "Apri in un'app di firma",
    connectionLink: 'il link di connessione',
    hideQr: 'Nascondi il codice QR',
    showQr: 'Mostra il codice QR',
    credential: 'Oppure usa un bunker o la tua chiave segreta',
    credentialPlaceholder: 'bunker://..., name@domain, nsec1... o ncryptsec1...',
    passwordLabel: 'Password del ncryptsec',
    keyStays: 'La chiave resta in questo browser e non viene mai inviata. Esci per rimuoverla.',
    waitingForBunker: 'Il tuo bunker non ha ancora risposto. Approva la richiesta lì o controlla che sia online.',
    approve: 'Il tuo bunker ti chiede di approvare questo sito.',
    openApproval: 'Apri la pagina di approvazione',
  },

  dashboard: {
    intro:
      'Crea indirizzi che consegnano la posta alla tua chiave, e rimuovili quando vuoi. Anche gli amministratori di questo server possono rimuoverli.',
    blocked:
      'Gli amministratori di questo server hanno bloccato questa chiave: non invia email e non crea indirizzi. I tuoi indirizzi continuano a ricevere.',
    adminEmpty:
      'Nessun indirizzo consegna ancora la posta alla tua chiave. Aggiungine uno dalla pagina di un dominio, oppure apri un dominio a tutti.',
    quotas: {
      title: 'Limiti su questo server',
      addressesPerHour: (limit: number) => `${count(limit, 'nuovo indirizzo', 'nuovi indirizzi')} all'ora`,
      recipientsPerDay: (limit: number) =>
        `${count(limit, 'destinatario', 'destinatari')} al giorno per le email che invii`,
      addressesPerIpPerHour: (limit: number) =>
        `${count(limit, 'nuovo indirizzo', 'nuovi indirizzi')} all'ora da uno stesso indirizzo IP, per tutte le chiavi insieme`,
      recipientsPerIpPerHour: (limit: number) =>
        `${count(limit, 'destinatario', 'destinatari')} all'ora per le email inviate da uno stesso indirizzo IP, per tutte le chiavi insieme`,
    },
  },

  privateServer: {
    title: 'Questo server è privato',
    text: "Gli indirizzi li assegna l'amministratore. Inviagli il tuo npub per averne uno.",
  },

  joinRequest: {
    title: 'Gli indirizzi che crei ricevono soltanto',
    text: 'Per inviare da questi e dal tuo indirizzo npub, chiedi a un membro o a un amministratore di questo server di invitarti, e dagli il tuo npub.',
    label: "Oppure chiedilo qui, dopo aver creato un indirizzo: di' agli amministratori chi sei e a chi vuoi scrivere.",
    submit: 'Invia richiesta',
    submitting: 'Invio in corso',
    waiting: (when: string) =>
      `Hai inviato la richiesta agli amministratori ${when}. Riceverai un'email se la accettano.`,
    refused: 'Gli amministratori hanno rifiutato la tua richiesta. Un membro può comunque invitarti.',
    tried: (when: string) =>
      `Hai provato a inviare un'email ${when}, quindi agli amministratori è stato chiesto di farti entrare. Riceverai un'email se accettano.`,
    triedRefused:
      "Hai provato a inviare un'email, e gli amministratori non ti hanno fatto entrare. Puoi ancora scrivere loro, una volta sola, e un membro può comunque invitarti.",
    triedLabel: "Di' agli amministratori chi sei e a chi vuoi scrivere.",
  },

  invitations: {
    title: 'Inviti',
    note: 'Sei un membro: invii email dal tuo indirizzo npub e dagli indirizzi che crei, e lo stesso vale per le persone che inviti. Invita persone di cui ti fidi: se una di loro abusa del server, i suoi amministratori possono bloccare te insieme a tutte le persone che hai fatto entrare.',
    invited: (when: string) => `Invitato ${when}`,
    left: (n: number) => (n ? count(n, 'invito rimasto', 'inviti rimasti') : 'Nessun invito rimasto'),
    waiting: (when: string) => `Potrai iniziare a invitare ${when}.`,
    newKey: 'Chiave da invitare',
    submit: 'Invita',
    submitting: 'Invito in corso',
  },

  connect: {
    title: 'Collega un dominio',
    intro:
      'Digita un dominio che possiedi. Le email inviate a questo indirizzo ti arriveranno in Nostr Mail una volta pubblicati i suoi record DNS.',
    connecting: 'Collegamento in corso',
    submit: 'Collega dominio',
  },

  domainStatus: {
    unchecked: 'Pubblica i record DNS, poi verificali',
    noMx: 'In attesa del record MX',
    waitingForA: 'Riceve email, in attesa del record A',
    waitingForNip05: 'Riceve email, in attesa di _smtp nel tuo NIP-05',
    waitingForSending: 'Riceve email, in attesa di SPF e DKIM per inviare',
    ok: 'Invia e riceve email',
  },

  record: {
    name: (type: string) => `il nome ${type}`,
    value: (type: string) => `il valore ${type}`,
    priority: (priority: number) => `Priorità ${priority}`,
    found: 'Trovato:',
    status: { ok: 'Trovato', missing: 'Mancante', mismatch: 'Valore diverso', error: 'Ricerca non riuscita' },
    unchecked: 'Non verificato',
    optional: 'Facoltativo',
  },

  domainPage: {
    documentTitle: (domain: string) => `${domain} su Nostr Mail`,
    tabs: { addresses: 'Indirizzi', dns: 'DNS', settings: 'Impostazioni' },
    sections: (domain: string) => `Sezioni di ${domain}`,
    missing: 'Questo dominio non è collegato a questo server.',
    shared: {
      title: 'A chi è aperto il dominio',
      audiences: {
        admins: 'Solo gli amministratori',
        allowlist: "Gli amministratori e l'elenco di chiavi autorizzate",
        everyone: 'Tutti',
      },
      note: "Le chiavi a cui apri il dominio ricevono email a npub1...@ sul dominio, e vi creano altri indirizzi se lo permetti. L'elenco di chiavi autorizzate si sceglie nelle Impostazioni della pagina Amministrazione. Se richiudi il dominio, restano gli indirizzi già creati, e gli indirizzi npub delle chiavi che ne hanno uno pubblico.",
      blocked: 'Disattiva prima il catch-all.',
    },
    creating: {
      title: 'Chi può creare indirizzi',
      creators: { users: 'Tutte le chiavi a cui è aperto il dominio', admins: 'Solo gli amministratori' },
      note: "Gli indirizzi che le chiavi creano per sé stesse compaiono nell'elenco qui sopra, dove puoi rimuoverli. Nomi come abuse, postmaster e support restano agli amministratori. Se solo gli amministratori creano indirizzi, le altre chiavi hanno npub1...@ sul dominio e quelli che hanno già creato, nient'altro.",
    },
    sending: {
      title: 'Chi può inviare email',
      senders: {
        members: "I membri, l'elenco di chiavi autorizzate e gli amministratori",
        admins: 'Solo gli amministratori',
      },
      note: 'Dagli indirizzi che le chiavi creano per sé stesse, e da npub1...@ sul dominio. Le chiavi che non possono inviare vi ricevono comunque. Un indirizzo che dai a una chiave invia sempre, come quelli del catch-all.',
    },
    receive: {
      title: 'Per ricevere email',
      note: 'Il record MX manda qui tutta la posta del dominio. Alcuni provider DNS vogliono solo la parte del nome prima del tuo dominio, come _dmarc, e niente per il dominio stesso.',
    },
    send: {
      title: 'Per inviare email',
      note: "SPF e DKIM dimostrano che le email del dominio vengono davvero da esso. Se il dominio ha già un record SPF, aggiungici l'include invece di pubblicarne un secondo.",
    },
    checking: 'Verifica in corso',
    check: 'Verifica DNS',
    remove: {
      title: 'Rimuovi il dominio',
      effect: (domain: string) =>
        `${domain} smette di ricevere e inviare email, e i suoi indirizzi vengono eliminati. Le email ad abuse@${domain} arrivano comunque agli amministratori di questo server.`,
      confirm: (domain: string) => `Rimuovere ${domain}?`,
      button: 'Rimuovi dominio',
    },
  },

  catchAll: {
    title: 'Catch-all',
    on: 'attivo',
    off: 'disattivo',
    note: "Un indirizzo che non esiste ancora, come shop@ o you+news@, viene creato alla sua prima email per la chiave che scegli, privato, e compare nell'elenco qui sopra. Una volta rimosso, non viene più creato.",
    blocked: 'Riserva prima il dominio agli amministratori.',
    key: 'Chiave che riceve la posta',
    change: 'Cambia chiave',
    turnOn: 'Attiva',
    turnOff: 'Disattiva',
  },

  addresses: {
    intro:
      "Le email inviate a un indirizzo arrivano alle chiavi Nostr a cui punta, e ognuna di esse può inviare da quell'indirizzo. Chiunque può trovare la chiave di un indirizzo pubblico (NIP-05), mentre uno privato la tiene nascosta, come uno con più chiavi. Un indirizzo disattivato scarta le sue email senza che il mittente lo sappia, e può comunque inviare.",
    createdBy: (key: string) => `${key}, che l'ha creato`,
    deleted: (n: number) => `Indirizzi eliminati (${n})`,
    deletedNote:
      'Le email a questi indirizzi vengono rifiutate, e nessuno li ricrea, né a mano né tramite il catch-all, finché non li autorizzi.',
    allowing: 'Autorizzazione in corso',
    allowAll: 'Autorizzali tutti',
    allowAgain: 'Autorizza di nuovo',
    private: 'Privato',
    disabled: 'Disattivato',
    receiveOnly: 'Solo ricezione',
    makePublic: 'Rendi pubblico',
    makePrivate: 'Rendi privato',
    enable: 'Attiva',
    disable: 'Disattiva',
    keys: 'Chiavi',
    keysNote:
      "Ogni chiave riceve le email inviate all'indirizzo e può inviare da esso. Con più di una chiave, l'indirizzo è privato: NIP-05 mostra una sola chiave, quindi le email dalle app Nostr devono passare da questo server per raggiungerle tutte.",
    newKey: 'Nuova chiave',
    addKey: 'Aggiungi chiave',
    removeKey: 'Rimuovi',
    removingKey: 'Rimozione',
    counts: (received: number, blocked: number, sent: number) =>
      `${count(received, 'ricevuta', 'ricevute')}, ${count(blocked, 'bloccata', 'bloccate')}, ${count(sent, 'inviata', 'inviate')}`,
    senders: (n: number) => (n ? `Mittenti bloccati (${n})` : 'Blocca mittenti'),
    sendersNote:
      'Le email di questi mittenti vengono accettate e scartate senza avvisarli, come fa un indirizzo disattivato. Un dominio blocca anche i suoi sottodomini. Ogni messaggio viene confrontato con il suo campo From e con il mittente della busta.',
    newSender: 'Mittente da bloccare',
    senderPlaceholder: 'spam@example.com o example.com',
    block: 'Blocca',
    blocking: 'Blocco in corso',
    unblock: 'Sblocca',
    unblocking: 'Sblocco in corso',
    newAddress: 'Nuovo indirizzo',
    namePlaceholder: 'nome',
    nameLength: (n: number) => `Almeno ${count(n, 'carattere', 'caratteri')}.`,
    deliveredTo: 'Consegnato a',
    privateNote: 'Le email arrivano comunque, ma nessuno può trovare la chiave che le riceve.',
    adding: 'Aggiunta in corso',
    add: 'Aggiungi indirizzo',
    addRandom: 'Aggiungi un indirizzo casuale',
    randomNote: 'Il server sceglie un nome che nessuno ha, come ribbon_forest042.',
  },

  yourAddresses: {
    withOthers: (others: number) => `la tua chiave e ${count(others, 'altra', 'altre')}`,
    given: 'la tua chiave, gestito dagli amministratori di questo server',
  },

  abuseReport: {
    noSubject: '(nessun oggetto)',
    from: (sender: string) => `Da ${sender}`,
    emptySender: 'un mittente vuoto',
    to: (domain: string) => `ad abuse@${domain}`,
    hide: 'Nascondi il messaggio',
    show: 'Mostra il messaggio',
    download: 'Scarica il file .eml',
    confirm: 'Eliminare questa segnalazione?',
    deleting: 'Eliminazione',
    delete: 'Elimina',
    cutShort: 'Troncato qui: scarica il file .eml per leggere il resto.',
  },

  domainKey: {
    title: 'Chiave del dominio',
    intro: (domain: string) =>
      `Le app trovano questa chiave come _smtp@${domain}. Scrive le email che il dominio riceve e apre quelle che invia.`,
    publicKey: 'Chiave pubblica',
    thePublicKey: 'la chiave pubblica',
    hidden: 'Nascosta',
    secretKey: 'Chiave segreta. Chi la possiede può leggere le email inviate dal dominio.',
    theSecretKey: 'la chiave segreta',
    hide: 'Nascondi',
    show: 'Mostra',
    ownKey: 'Usa la tua chiave',
    ownKeyNote: (domain: string) =>
      `Incolla l'nsec di una chiave creata solo per questo dominio. Il server apre ogni messaggio inviato alla chiave e sostituisce i suoi elenchi di relay. La tua chiave sostituisce quella attuale di ${domain}, quindi salva prima l'nsec attuale se ti serve.`,
    placeholder: 'nsec1...',
    replacing: 'Sostituzione in corso',
    submit: 'Usa questa chiave',
  },

  nip05: {
    title: 'Per le app Nostr (NIP-05)',
    intro: (domain: string) =>
      `Le app Nostr cercano gli indirizzi di ${domain}, e la chiave _smtp tramite cui inviano le sue email, su https://${domain}/.well-known/nostr.json.`,
    hosts: { server: 'Questo server, tramite un record A', owner: 'Il mio sito web' },
    hostLegend: (domain: string) => `Chi fornisce il NIP-05 di ${domain}`,
    serverAnswers: (domain: string) =>
      `Questo server risponde lì una volta che il record A punta qui, al posto di qualsiasi sito web su ${domain}.`,
    relay:
      'Inoltra quel percorso a questo indirizzo con un proxy, non con un reindirizzamento: i client NIP-05 ignorano i reindirizzamenti. Questo server risponde allora per ogni indirizzo del dominio e tiene nascosti quelli privati.',
    relayAddress: "l'indirizzo di inoltro",
    nginx: 'nginx, nel blocco server del dominio',
    caddy: 'Caddy, nel blocco del sito del dominio',
    withoutRelay: 'Senza inoltro',
    staticNote:
      'Aggiungi questi nomi al file, servito con Access-Control-Allow-Origin: *, e aggiornalo ogni volta che un indirizzo cambia. Gli indirizzi privati, e quelli con più chiavi, restano fuori.',
    names: 'i nomi di nostr.json',
  },

  admin: {
    tabs: {
      domains: 'Domini',
      requests: 'Richieste',
      members: 'Membri',
      blocked: 'Chiavi bloccate',
      quotas: 'Quote',
      abuse: 'Abusi',
      server: 'Server',
      settings: 'Impostazioni',
    },
    sections: "Sezioni dell'amministrazione",
    noDomain: 'Ancora nessun dominio collegato.',
    summary: (connected: number, sending: number, addresses: number) =>
      `${count(connected, 'dominio collegato', 'domini collegati')}, ${count(sending, 'invia e riceve', 'inviano e ricevono')}. ${count(addresses, 'indirizzo con nome', 'indirizzi con nome')}.`,
    abuseNote:
      'Le email inviate ad abuse@ dei domini, dalla più recente. Una segnalazione che elimini viene eliminata per tutti gli amministratori.',
    toFix: (n: number) => `${n} record da correggere`,
    allFound: 'Tutti i record trovati',
    serverHints: {
      host: 'Il MX dei domini collegati. Nessun AAAA.',
      ptr: 'Si imposta presso il provider di hosting.',
      spf: 'Incluso nello SPF dei domini collegati.',
      nostr: 'Il relay e il server Blossom. Va bene anche un CNAME verso il sito.',
    },
    namedAddresses: (n: number) => count(n, 'indirizzo con nome', 'indirizzi con nome'),
    sharedWith: { allowlist: "aperto all'elenco di chiavi autorizzate", everyone: 'aperto a tutti' },
  },

  requests: {
    note: "Le chiavi che chiedono di diventare membri, o che hanno provato a inviare un'email senza esserlo, a partire da quelle più seguite dai tuoi membri. Una chiave rifiutata non può chiedere di nuovo, ma una che ha solo provato a inviare può ancora scriverti una volta. Puoi comunque aggiungerne una qualsiasi dai membri.",
    empty: 'Nessuna richiesta in attesa.',
    followers: (n: number) => `Seguita da ${count(n, 'membro', 'membri')}`,
    addressSince: (when: string) => `Primo indirizzo creato ${when}`,
    noAddress: 'Nessun indirizzo creato',
    asked: (when: string) => `Richiesta inviata ${when}`,
    tried: (address: string) => `Ha provato a inviare un'email da ${address}, senza scrivere alcun messaggio.`,
    triedWhen: (when: string) => `Tentativo di invio ${when}`,
    accept: 'Accetta',
    refuse: 'Rifiuta',
    more: (n: number) =>
      n === 1
        ? "Un'altra richiesta, meno seguita. Rispondi a queste e ricarica la pagina per vederla."
        : `Altre ${n} richieste, meno seguite. Rispondi a queste e ricarica la pagina per vederle.`,
  },

  members: {
    note: "Un membro invia email dal suo indirizzo npub e dagli indirizzi che crea, e invita altre persone entro le quote. Le altre chiavi inviano solo dagli indirizzi che assegni loro, tranne quelle dell'elenco scelto nelle impostazioni. Un membro bloccato torna membro quando sblocchi la sua chiave.",
    empty: 'Ancora nessun membro.',
    invitedBy: (npub: string, when: string) => `Invitato da ${npub} ${when}`,
    broughtIn: (n: number) => `Ha fatto entrare ${count(n, 'membro', 'membri')}`,
    blocked: 'Bloccato',
    blockBranch: 'Blocca il ramo',
    confirmBranch: (n: number) =>
      n === 1
        ? 'Bloccare questa chiave e il membro che ha fatto entrare?'
        : `Bloccare questa chiave e ${n} membri che ha fatto entrare, direttamente o no?`,
    newKey: 'Chiave da aggiungere',
    submit: 'Aggiungi membro',
    submitting: 'Aggiunta in corso',
  },

  keySearch: {
    label: 'Cerca una chiave',
    notFound: 'Nessuna chiave corrisponde a questa ricerca.',
    more: (n: number) => `${n === 1 ? "Un'altra chiave" : `Altre ${n} chiavi`} da trovare con la ricerca.`,
  },

  blockedKeys: {
    note: 'Una chiave bloccata non invia email e non crea indirizzi. Gli indirizzi che ha continuano a ricevere.',
    empty: 'Nessuna chiave bloccata.',
    blocked: (when: string) => `Bloccata ${when}`,
    newKey: 'Chiave da bloccare',
    submit: 'Blocca chiave',
  },

  quotas: {
    names: {
      minNameLength: 'Lunghezza minima del nome di un indirizzo',
      addressesPerHour: "Indirizzi creati all'ora",
      recipientsPerDay: 'Destinatari per chiave al giorno',
      addressesPerIpPerHour: "Indirizzi creati all'ora da uno stesso indirizzo IP",
      recipientsPerIpPerHour: "Destinatari all'ora da uno stesso indirizzo IP",
      invitations: 'Inviti per membro',
      daysBeforeInviting: 'Giorni prima di poter invitare',
      requestsPerIpPerHour: "Richieste di adesione all'ora da uno stesso indirizzo IP",
    },
    notes: {
      minNameLength:
        'In caratteri, per i nomi che scelgono le chiavi. Quelli più corti li assegnano solo gli amministratori. I nomi casuali, il catch-all e gli indirizzi esistenti non sono soggetti a questo limite.',
      addressesPerHour:
        "Da una stessa chiave, e dal catch-all di uno stesso dominio, nell'ultima ora, indirizzi eliminati compresi. Quando un catch-all lo raggiunge, le email agli indirizzi sconosciuti del suo dominio vengono rifiutate.",
      recipientsPerDay:
        "Nelle ultime 24 ore, da tutti gli indirizzi della chiave. Un'email che supererebbe il limite non viene inviata.",
      addressesPerIpPerHour:
        "Nell'ultima ora, da tutte le chiavi insieme, indirizzi eliminati compresi. Gli indirizzi IPv6 contano per /64. Il conteggio resta in memoria: nessun indirizzo IP viene salvato, e un riavvio lo azzera.",
      recipientsPerIpPerHour:
        "I destinatari delle email inviate tramite il relay di questo server nell'ultima ora, da tutte le chiavi insieme. Un'email che supererebbe il limite resta in attesa, e il client la invia di nuovo più tardi. Gli indirizzi IPv6 contano per /64, e il conteggio resta solo in memoria.",
      invitations: 'In totale, membri bloccati compresi. Con 0, solo gli amministratori fanno entrare membri.',
      daysBeforeInviting:
        'Quanto aspetta un nuovo membro prima del suo primo invito, perché nessuno crei una catena di account falsi in un giorno.',
      requestsPerIpPerHour:
        'Da tutte le chiavi insieme. Anche una chiave che prova a inviare senza essere membro fa una richiesta. Con 0, nessuno può chiedere. Gli indirizzi IPv6 contano per /64, e il conteggio resta solo in memoria.',
    },
    serverTitle: 'Quote del server',
    serverNote:
      'Si applicano a tutte le chiavi tranne quelle degli amministratori, e al catch-all di ogni dominio. Un campo vuoto significa nessun limite.',
    noLimit: 'Nessun limite',
  },

  settings: {
    receivedSize: {
      title: 'Dimensione massima dei messaggi ricevuti',
      note: "Le email da altri server oltre questa dimensione vengono rifiutate all'arrivo. Gli allegati crescono di un terzo una volta codificati: Gmail e Outlook inviano messaggi di circa 35 MB.",
      label: 'Dimensione massima dei messaggi ricevuti, in MB',
      unit: 'MB',
    },
    sentSize: {
      title: 'Dimensione massima dei messaggi inviati',
      note: 'Le email oltre questa dimensione non vengono inviate quando un client le consegna. Gmail permette ai suoi utenti di allegare 25 MB, circa 34 MB una volta codificati. I server dei destinatari hanno un proprio limite.',
      label: 'Dimensione massima dei messaggi inviati, in MB',
      unit: 'MB',
    },
    blobStorage: {
      title: 'Spazio per i blob',
      note: "I caricamenti sul server Blossom integrato vengono rifiutati quando i blob che conserva raggiungono insieme questa dimensione. Un blob viene rimosso poco dopo l'invio della sua email, o un giorno dopo il suo caricamento. Tieni questo valore ben al di sopra della dimensione massima dei messaggi inviati.",
      label: 'Spazio per i blob, in MB',
      unit: 'MB',
    },
    blossom: {
      title: 'Server Blossom',
      note: 'Assegnati ai nuovi domini per le email ricevute troppo grandi per un gift wrap, e usati dalla chiave propria del server. I domini collegati mantengono i loro. Le email che i domini inviano passano dal server Blossom integrato.',
    },
    indexerRelays: {
      title: 'Relay indicizzatori',
      note: 'Dove il server cerca i relay e i server Blossom delle altre chiavi, e dove le chiavi dei domini pubblicano i loro elenchi. Salvare pubblica di nuovo gli elenchi di ogni chiave di dominio.',
    },
    dnsbl: {
      title: 'Liste di blocco DNS',
      note: "Le email da un server elencato in queste zone vengono rifiutate all'arrivo, tranne i reclami ad abuse@. Spamhaus rifiuta le query che passano da resolver pubblici: indica un tuo resolver in DNS_SERVERS, oppure usa la zona di una chiave Spamhaus DQS, come tuachiave.zen.dq.spamhaus.net. Lascia vuoto per non controllarne nessuna.",
    },
    requestWatchers: {
      title: 'Chiavi avvisate delle richieste di adesione',
      note: "Gli amministratori ricevono un'email, e una notifica in Nmail, per ogni richiesta di diventare membro. Aggiungi gli npub di altre chiavi per avvisare anche loro, dieci al massimo: vedono l'npub, un indirizzo e il messaggio della chiave che chiede, e non diventano amministratori. Lascia vuoto per avvisare solo gli amministratori.",
    },
    allowlist: {
      title: 'Elenco di chiavi autorizzate',
      note: "Le chiavi di questo elenco inviano email come i membri, senza invito, ma non invitano nessuno. Inserisci l'indirizzo https:// di un file di testo con un npub o una chiave pubblica esadecimale per riga. Il server lo legge quando salvi, poi ogni ora, e conserva l'ultima copia quando non ci riesce. Una chiave che blocchi, o di cui hai rifiutato la richiesta, non invia. Lascia vuoto per non usare nessun elenco.",
    },
    onePerLine: (title: string) => `${title}, uno per riga`,
  },

  errors: {
    codes: {
      invalid_domain: 'Inserisci un nome di dominio, come example.com.',
      domain_not_found: 'Questo dominio non è più collegato a questo server. Ricarica la pagina.',
      invalid_local_part: 'Usa lettere, cifre, punti, trattini e trattini bassi, 64 caratteri al massimo.',
      reserved_local_part: 'Questo nome è riservato.',
      local_part_too_short:
        'Questo nome è troppo corto. Scegline uno più lungo, oppure chiedilo a un amministratore di questo server.',
      invalid_pubkey: 'Inserisci un npub o una chiave pubblica esadecimale.',
      invalid_pubkeys: 'Inserisci un npub o una chiave pubblica esadecimale.',
      too_many_pubkeys: 'Un indirizzo ha 50 chiavi al massimo. Rimuovine prima una.',
      address_not_found: 'Questo indirizzo non esiste più. Ricarica la pagina.',
      address_taken: 'Questo indirizzo è già preso. Scegli un altro nome.',
      address_deleted:
        'Questo indirizzo è stato eliminato. Un amministratore di questo server deve autorizzarlo di nuovo prima che qualcuno lo crei.',
      deleted_address_not_found: 'Questo indirizzo non è più eliminato. Ricarica la pagina.',
      domain_not_shared: 'Questo dominio non permette più alla tua chiave di creare indirizzi. Ricarica la pagina.',
      invalid_shared: 'Il server non ha capito questa modifica. Ricarica la pagina.',
      invalid_creating: 'Il server non ha capito questa modifica. Ricarica la pagina.',
      invalid_sending: 'Il server non ha capito questa modifica. Ricarica la pagina.',
      domain_shared: 'Questo dominio è aperto ad altre chiavi. Riservalo prima agli amministratori.',
      domain_catch_all: 'Il catch-all è attivo. Disattivalo prima.',
      invalid_nsec: 'Inserisci una chiave segreta che inizi con nsec1.',
      admin_key: "Questa chiave appartiene a un amministratore di questo server. Usane un'altra.",
      key_in_use: 'Un altro dominio usa già questa chiave.',
      not_admin: 'Questa chiave non è tra gli amministratori di questo server. Aggiungi il suo npub ad ADMIN_PUBKEYS.',
      key_blocked: 'Gli amministratori di questo server hanno bloccato questa chiave.',
      not_member: 'Solo i membri di questo server invitano altre persone.',
      already_member: 'Questa chiave è già membro.',
      invitation_too_early: 'Sei membro da troppo poco tempo per invitare qualcuno. Riprova più tardi.',
      invitation_limit: 'Non ti resta nessun invito.',
      invalid_message: 'Scrivi un messaggio di 500 caratteri al massimo.',
      no_address: 'Crea prima un indirizzo, poi fai la richiesta.',
      already_requested: 'Hai già fatto una richiesta. Ricarica la pagina.',
      request_ip_quota: "Troppe richieste sono arrivate dal tuo indirizzo IP nell'ultima ora. Riprova più tardi.",
      request_not_found: 'Questa richiesta ha già ricevuto una risposta. Ricarica la pagina.',
      blocked_key_not_found: 'Questa chiave non è più bloccata. Ricarica la pagina.',
      abuse_report_not_found: 'Questa segnalazione non esiste più. Ricarica la pagina.',
      invalid_max_received_message_bytes: 'Inserisci una dimensione tra 1 e 1024 MB.',
      invalid_max_sent_message_bytes: 'Inserisci una dimensione tra 1 e 1024 MB.',
      invalid_max_blob_storage_bytes: 'Inserisci una dimensione tra 1 MB e 1 TB.',
      invalid_blossom_servers: 'Inserisci almeno una URL https:// di un server pubblico, una per riga.',
      invalid_indexer_relays: 'Inserisci almeno una URL wss:// di un relay pubblico, una per riga.',
      invalid_dnsbl_zones: 'Inserisci al massimo cinque nomi di zona, come zen.spamhaus.org, uno per riga.',
      invalid_request_watchers: 'Inserisci al massimo dieci npub o chiavi pubbliche esadecimali, uno per riga.',
      invalid_allowlist_url: "Inserisci l'indirizzo https:// di un file pubblico.",
      unreadable_allowlist:
        'Nessuna chiave trovata a questo indirizzo. Deve essere un file di testo con un npub o una chiave pubblica esadecimale per riga.',
      invalid_quotas: 'Inserisci numeri interi, oppure lascia vuoto un campo.',
      address_rate_quota: "Hai creato tutti gli indirizzi che questo server permette in un'ora. Riprova più tardi.",
      address_ip_quota:
        "Dal tuo indirizzo IP sono stati creati, nell'ultima ora, tutti gli indirizzi che questo server permette. Riprova più tardi.",
      invalid_sender: 'Inserisci un indirizzo, come spam@example.com, o un dominio, come example.com.',
      blocked_senders_limit:
        'Questo indirizzo blocca già tutti i mittenti che può. Sbloccane prima uno, oppure blocca il loro dominio.',
      blocked_sender_not_found: 'Questo mittente non è più bloccato. Ricarica la pagina.',
      no_extension: 'Nessuna estensione Nostr trovata in questo browser.',
      invalid_bunker: 'Inserisci un link bunker://, il name@domain del tuo bunker, un nsec o un ncryptsec.',
      bunker_canceled: 'Hai annullato la richiesta prima che il tuo bunker rispondesse.',
      bunker_unreachable: 'Impossibile raggiungere il tuo bunker tramite i suoi relay. Riprova.',
      stale_event: "Questa firma ha più di 10 minuti, o l'orologio di questo dispositivo è sbagliato. Riprova.",
      nostr_connect_closed: 'I relay hanno chiuso la connessione. Mostra di nuovo il codice QR.',
      invalid_secret_key: 'Inserisci una chiave segreta che inizi con nsec1 o ncryptsec1.',
      wrong_password: 'Questa password non apre questo ncryptsec.',
      account_signed_out: "Questo account è stato disconnesso in un'altra scheda. Accedi di nuovo con questo account.",
    },
    signatureRefused: (code: string) => `Il server ha rifiutato la firma (${code}).`,
    status: (status: number, code: string) => `Il server ha risposto ${status} (${code}).`,
    unreachable: 'Impossibile raggiungere il server.',
  },
}

export default it
