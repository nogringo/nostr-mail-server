import type { Messages } from './en'

// French puts 0 in the singular too.
const count = (n: number, one: string, many: string) => `${n} ${n < 2 ? one : many}`

const fr: Messages = {
  language: 'Français',
  languageMenu: (language: string) => `Langue : ${language}`,
  exampleDomain: 'votredomaine.com',

  pages: {
    index: {
      title: 'Nostr Mail, une adresse e-mail pour votre npub',
      description: 'Créez des adresses e-mail pour votre clé Nostr, et lisez et envoyez leurs e-mails dans Nostr Mail.',
    },
    dashboard: {
      title: 'Vos adresses sur Nostr Mail',
      description: 'Les adresses e-mail distribuées à votre clé Nostr.',
    },
    connect: {
      title: 'Connecter un domaine à Nostr Mail',
      description: 'Connectez un domaine à ce serveur Nostr Mail.',
    },
    domain: {
      title: 'Domaine sur Nostr Mail',
      description: "Les adresses, les enregistrements DNS et les paramètres d'un domaine connecté à Nostr Mail.",
    },
    admin: {
      title: 'Admin de Nostr Mail',
      description:
        "Les domaines, les demandes, les membres, les quotas, les signalements d'abus et les paramètres de ce serveur Nostr Mail.",
    },
  },

  common: {
    signIn: 'Se connecter',
    cancel: 'Annuler',
    yourAddresses: 'Vos adresses',
    yourKey: 'votre clé',
    yourNpub: 'votre npub',
    deliveredTo: (to: string) => `Distribué à ${to}`,
    noReport: "Aucun signalement pour l'instant.",
    checked: (when: string) => `vérifié ${when}`,
    justNow: "à l'instant",
    loading: 'Chargement',
    saving: 'Enregistrement',
    save: 'Enregistrer',
    remove: 'Supprimer',
    removing: 'Suppression',
    domain: 'Domaine',
  },

  copy: {
    action: 'Copier',
    done: 'Copié',
    failed: 'Échec de la copie',
    label: (what: string) => `Copier ${what}`,
  },

  landing: {
    title: 'Une adresse e-mail pour votre npub.',
    intro:
      "Connectez-vous avec votre clé Nostr et créez des adresses : une pour vos contacts, d'autres pour les sites qui en demandent une. Leurs e-mails vous parviennent dans Nostr Mail, et vous envoyez aussi depuis ces adresses une fois invité par un membre.",
    getAddress: 'Obtenir une adresse',
    getApp: 'Obtenir Nostr Mail',
    caption:
      "Votre npub est une adresse, et vous en créez d'autres. Toutes reçoivent, et envoient une fois qu'un membre du serveur vous a invité. Une adresse publique est aussi votre identifiant NIP-05, alors qu'une adresse privée garde votre clé cachée.",
    how: 'Comment ça marche',
    steps: [
      {
        title: 'Connectez-vous avec votre clé Nostr',
        text: 'Utilisez une extension de navigateur, une app de signature ou un bunker. Aucun compte à ouvrir, aucun mot de passe à choisir.',
      },
      {
        title: 'Créez une adresse',
        text: 'Choisissez un nom, ou prenez-en un aléatoire pour un site dont vous vous méfiez. Désactivez-la, supprimez-la ou bloquez ses expéditeurs quand vous voulez.',
      },
      {
        title: 'Lisez et envoyez ses e-mails dans Nostr Mail',
        text: "Les e-mails envoyés à l'adresse arrivent à votre clé via Nostr. Une fois invité par un membre, ceux que vous en envoyez partent signés pour son domaine, et les destinataires leur font donc confiance.",
      },
    ],
    selfHost: 'Vous avez un domaine ? Installez ce serveur chez vous et connectez-le.',
    source: 'Code source',
  },

  app: {
    subtitle: { addresses: 'pour votre npub', admin: 'admin' },
    signIn: {
      addresses: {
        title: 'Connectez-vous avec votre clé Nostr',
        intro:
          'Les adresses que vous créez sont distribuées à cette clé : reconnectez-vous avec la même pour les gérer plus tard.',
      },
      admin: {
        title: 'Admin du serveur',
        intro:
          'Connectez-vous avec une clé listée dans ADMIN_PUBKEYS pour gérer les domaines et les paramètres de ce serveur.',
      },
    },
    nav: 'Site',
    admin: 'Admin',
    addAccount: 'Ajouter un compte',
    addAccountIntro: "Connectez-vous avec une autre clé. Le menu en haut de chaque page passe d'un compte à l'autre.",
  },

  account: {
    methods: { extension: 'Extension', bunker: 'Signataire distant', key: 'Clé secrète' },
    menu: 'Compte',
    signedInAs: 'Compte connecté',
    switchTo: 'Passer à',
    switching: 'Changement',
    signOut: 'Se déconnecter',
    signingOut: 'Déconnexion',
  },

  signIn: {
    connecting: 'Connexion',
    unlocking: 'Déverrouillage',
    withExtension: "Se connecter avec l'extension",
    waitingForExtension: "En attente de l'extension",
    noExtension: 'Aucune extension Nostr trouvée dans ce navigateur.',
    signerApp: 'Ou utilisez une app de signature',
    qrTitle: 'QR code pour connecter une app de signature',
    scan: 'Scannez-le avec Amber ou un autre signataire NIP-46, puis approuvez la connexion.',
    openInApp: 'Ouvrir dans une app de signature',
    connectionLink: 'le lien de connexion',
    hideQr: 'Masquer le QR code',
    showQr: 'Afficher le QR code',
    credential: 'Ou utilisez un bunker ou votre clé secrète',
    credentialPlaceholder: 'bunker://..., nom@domaine, nsec1... ou ncryptsec1...',
    passwordLabel: 'Mot de passe du ncryptsec',
    keyStays: "La clé reste dans ce navigateur et n'est jamais envoyée. Déconnectez-vous pour l'effacer.",
    waitingForBunker: "Votre bunker n'a pas encore répondu. Approuvez-y la demande, ou vérifiez qu'il est en ligne.",
    approve: "Votre bunker vous demande d'approuver ce site.",
    openApproval: "Ouvrir la page d'approbation",
  },

  dashboard: {
    intro:
      'Créez des adresses distribuées à votre clé, et supprimez-les quand vous voulez. Les admins de ce serveur peuvent aussi les supprimer.',
    blocked:
      "Les admins de ce serveur ont bloqué cette clé : elle n'envoie aucun e-mail et ne crée aucune adresse. Vos adresses reçoivent toujours.",
    adminEmpty:
      "Aucune adresse n'est distribuée à votre clé pour l'instant. Ajoutez-en une depuis la page d'un domaine, ou ouvrez un domaine à tous.",
    quotas: {
      title: 'Limites sur ce serveur',
      addressesPerHour: (limit: number) => `${count(limit, 'nouvelle adresse', 'nouvelles adresses')} par heure`,
      recipientsPerDay: (limit: number) =>
        `${count(limit, 'destinataire', 'destinataires')} par jour pour les e-mails que vous envoyez`,
      addressesPerIpPerHour: (limit: number) =>
        `${count(limit, 'nouvelle adresse', 'nouvelles adresses')} par heure depuis une même adresse IP, toutes clés confondues`,
      recipientsPerIpPerHour: (limit: number) =>
        `${count(limit, 'destinataire', 'destinataires')} par heure pour les e-mails envoyés depuis une même adresse IP, toutes clés confondues`,
    },
  },

  privateServer: {
    title: 'Ce serveur est privé',
    text: 'Son admin attribue les adresses. Envoyez-lui votre npub pour en obtenir une.',
  },

  joinRequest: {
    title: 'Les adresses que vous créez reçoivent seulement',
    text: 'Pour envoyer depuis celles-ci et depuis votre adresse npub, demandez à un membre ou à un admin de ce serveur de vous inviter, en lui donnant votre npub.',
    label:
      'Ou faites une demande ici, une fois une adresse créée : dites aux admins qui vous êtes et à qui vous voulez écrire.',
    submit: 'Envoyer la demande',
    submitting: 'Envoi',
    waiting: (when: string) => `Demande envoyée aux admins ${when}. Vous recevrez un e-mail s'ils l'acceptent.`,
    refused: 'Les admins ont refusé votre demande. Un membre peut toujours vous inviter.',
    tried: (when: string) =>
      `Vous avez essayé d'envoyer un e-mail ${when} : une demande a été transmise aux admins. Vous recevrez un e-mail s'ils l'acceptent.`,
    triedRefused:
      "Vous avez essayé d'envoyer un e-mail, et les admins ne vous ont pas accepté. Vous pouvez encore leur écrire, une seule fois, et un membre peut toujours vous inviter.",
    triedLabel: 'Dites aux admins qui vous êtes et à qui vous voulez écrire.',
  },

  invitations: {
    title: 'Invitations',
    note: "Vous êtes membre : vous envoyez des e-mails depuis votre adresse npub et les adresses que vous créez, et les personnes que vous invitez aussi. Invitez des personnes de confiance : si l'une d'elles abuse du serveur, ses admins peuvent vous bloquer avec toutes celles que vous avez fait entrer.",
    invited: (when: string) => `Invité ${when}`,
    left: (n: number) =>
      n ? `${count(n, 'invitation restante', 'invitations restantes')}` : 'Aucune invitation restante',
    waiting: (when: string) => `Vous pourrez commencer à inviter ${when}.`,
    newKey: 'Clé à inviter',
    submit: 'Inviter',
    submitting: 'Invitation',
  },

  connect: {
    title: 'Connecter un domaine',
    intro:
      'Saisissez un domaine qui vous appartient. Les e-mails envoyés à cette adresse vous parviendront dans Nostr Mail une fois ses enregistrements DNS publiés.',
    connecting: 'Connexion',
    submit: 'Connecter le domaine',
  },

  domainStatus: {
    unchecked: 'Publiez les enregistrements DNS, puis vérifiez-les',
    noMx: "En attente de l'enregistrement MX",
    waitingForA: "Reçoit les e-mails, en attente de l'enregistrement A",
    waitingForNip05: 'Reçoit les e-mails, en attente de _smtp dans votre NIP-05',
    waitingForSending: 'Reçoit les e-mails, en attente de SPF et DKIM pour envoyer',
    ok: 'Envoie et reçoit les e-mails',
  },

  record: {
    name: (type: string) => `le nom ${type}`,
    value: (type: string) => `la valeur ${type}`,
    priority: (priority: number) => `Priorité ${priority}`,
    found: 'Trouvé :',
    status: { ok: 'Trouvé', missing: 'Absent', mismatch: 'Valeur différente', error: 'Échec de la recherche' },
    unchecked: 'Non vérifié',
    optional: 'Facultatif',
  },

  domainPage: {
    documentTitle: (domain: string) => `${domain} sur Nostr Mail`,
    tabs: { addresses: 'Adresses', dns: 'DNS', settings: 'Paramètres' },
    sections: (domain: string) => `Sections de ${domain}`,
    missing: "Ce domaine n'est pas connecté à ce serveur.",
    shared: {
      title: 'À qui le domaine est ouvert',
      audiences: {
        admins: 'Seulement les admins',
        allowlist: 'Les admins et la liste de clés autorisées',
        everyone: 'Tout le monde',
      },
      note: "Les clés à qui vous ouvrez le domaine reçoivent des e-mails à npub1...@ sur le domaine, et y créent d'autres adresses si vous le permettez. La liste de clés autorisées se choisit dans les Paramètres de la page Admin. Refermer le domaine garde les adresses déjà créées, et les adresses npub des clés qui en ont une publique.",
      blocked: "Désactivez d'abord le catch-all.",
    },
    creating: {
      title: 'Qui peut créer des adresses',
      creators: { users: 'Toutes les clés à qui le domaine est ouvert', admins: 'Seulement les admins' },
      note: "Les adresses que les clés créent pour elles-mêmes apparaissent dans la liste ci-dessus, où vous pouvez les supprimer. Les noms comme abuse, postmaster et support restent aux admins. Si seuls les admins créent des adresses, les autres clés ont npub1...@ sur le domaine et celles qu'elles ont déjà créées, rien d'autre.",
    },
    sending: {
      title: 'Qui peut envoyer des e-mails',
      senders: { members: 'Les membres, la liste de clés autorisées et les admins', admins: 'Seulement les admins' },
      note: 'Depuis les adresses que les clés créent pour elles-mêmes, et depuis npub1...@ sur le domaine. Les clés qui ne peuvent pas envoyer y reçoivent quand même. Une adresse que vous donnez à une clé envoie toujours, comme celles du catch-all.',
    },
    receive: {
      title: 'Pour recevoir des e-mails',
      note: "L'enregistrement MX envoie ici tous les e-mails du domaine. Certains fournisseurs DNS ne veulent que la partie du nom avant votre domaine, comme _dmarc, et rien pour le domaine lui-même.",
    },
    send: {
      title: 'Pour envoyer des e-mails',
      note: "SPF et DKIM prouvent que les e-mails du domaine viennent bien de lui. Si le domaine a déjà un enregistrement SPF, ajoutez-y l'include plutôt que d'en publier un second.",
    },
    checking: 'Vérification',
    check: 'Vérifier le DNS',
    remove: {
      title: 'Retirer le domaine',
      effect: (domain: string) =>
        `${domain} cesse de recevoir et d'envoyer des e-mails, et ses adresses sont supprimées. Les e-mails à abuse@${domain} parviennent toujours aux admins de ce serveur.`,
      confirm: (domain: string) => `Retirer ${domain} ?`,
      button: 'Retirer le domaine',
    },
  },

  catchAll: {
    title: 'Catch-all',
    on: 'activé',
    off: 'désactivé',
    note: "Une adresse qui n'existe pas encore, comme boutique@ ou vous+infos@, est créée à son premier e-mail pour la clé que vous choisissez, privée, et apparaît dans la liste ci-dessus. Une fois supprimée, elle n'est plus recréée.",
    blocked: "Réservez d'abord le domaine aux admins.",
    key: 'Clé qui reçoit les e-mails',
    change: 'Changer la clé',
    turnOn: 'Activer',
    turnOff: 'Désactiver',
  },

  addresses: {
    intro:
      "Les e-mails envoyés à une adresse arrivent aux clés Nostr vers lesquelles elle pointe, et chacune peut envoyer depuis l'adresse. Tout le monde peut retrouver la clé d'une adresse publique (NIP-05), alors qu'une adresse privée la garde cachée, tout comme une adresse à plusieurs clés. Une adresse désactivée jette ses e-mails sans que l'expéditeur le sache, et peut toujours envoyer.",
    createdBy: (key: string) => `${key}, qui l'a créée`,
    deleted: (n: number) => `Adresses supprimées (${n})`,
    deletedNote:
      'Les e-mails qui leur sont adressés sont refusés, et personne ne les recrée, ni à la main ni par le catch-all, tant que vous ne les autorisez pas.',
    allowing: 'Autorisation',
    allowAll: 'Toutes les autoriser',
    allowAgain: 'Autoriser à nouveau',
    private: 'Privée',
    disabled: 'Désactivée',
    receiveOnly: 'Réception seule',
    makePublic: 'Rendre publique',
    makePrivate: 'Rendre privée',
    enable: 'Activer',
    disable: 'Désactiver',
    keys: 'Clés',
    keysNote:
      "Chaque clé reçoit les e-mails envoyés à l'adresse et peut envoyer depuis celle-ci. Avec plus d'une clé, l'adresse est privée : le NIP-05 ne montre qu'une seule clé, donc les e-mails des apps Nostr doivent passer par ce serveur pour les atteindre toutes.",
    newKey: 'Nouvelle clé',
    addKey: 'Ajouter la clé',
    removeKey: 'Retirer',
    removingKey: 'Retrait',
    counts: (received: number, blocked: number, sent: number) =>
      `${count(received, 'reçu', 'reçus')}, ${count(blocked, 'bloqué', 'bloqués')}, ${count(sent, 'envoyé', 'envoyés')}`,
    senders: (n: number) => (n ? `Expéditeurs bloqués (${n})` : 'Bloquer des expéditeurs'),
    sendersNote:
      "Les e-mails de ces expéditeurs sont acceptés puis jetés sans les prévenir, comme le fait une adresse désactivée. Un domaine bloque aussi ses sous-domaines. Chaque e-mail est comparé à son champ From et à l'expéditeur de son enveloppe.",
    newSender: 'Expéditeur à bloquer',
    senderPlaceholder: 'spam@example.com ou example.com',
    block: 'Bloquer',
    blocking: 'Blocage',
    unblock: 'Débloquer',
    unblocking: 'Déblocage',
    newAddress: 'Nouvelle adresse',
    namePlaceholder: 'nom',
    nameLength: (n: number) => `${count(n, 'caractère', 'caractères')} au moins.`,
    deliveredTo: 'Distribué à',
    privateNote: 'Les e-mails arrivent toujours, mais personne ne peut retrouver la clé qui les reçoit.',
    adding: 'Ajout',
    add: "Ajouter l'adresse",
    addRandom: 'Ajouter une adresse aléatoire',
    randomNote: 'Le serveur choisit un nom que personne ne détient, comme ribbon_forest042.',
  },

  yourAddresses: {
    withOthers: (others: number) => `votre clé et ${count(others, 'autre', 'autres')}`,
    given: 'votre clé, gérée par les admins de ce serveur',
  },

  abuseReport: {
    noSubject: '(sans objet)',
    from: (sender: string) => `De ${sender}`,
    emptySender: 'un expéditeur vide',
    to: (domain: string) => `à abuse@${domain}`,
    hide: 'Masquer le message',
    show: 'Afficher le message',
    download: 'Télécharger le .eml',
    confirm: 'Supprimer ce signalement ?',
    deleting: 'Suppression',
    delete: 'Supprimer',
    cutShort: 'Coupé ici : téléchargez le .eml pour lire la suite.',
  },

  domainKey: {
    title: 'Clé du domaine',
    intro: (domain: string) =>
      `Les apps trouvent cette clé sous _smtp@${domain}. Elle écrit les e-mails que le domaine reçoit et ouvre ceux qu'il envoie.`,
    publicKey: 'Clé publique',
    thePublicKey: 'la clé publique',
    hidden: 'Masquée',
    secretKey: 'Clé secrète. Quiconque la possède peut lire les e-mails envoyés depuis le domaine.',
    theSecretKey: 'la clé secrète',
    hide: 'Masquer',
    show: 'Afficher',
    ownKey: 'Utiliser votre propre clé',
    ownKeyNote: (domain: string) =>
      `Collez le nsec d'une clé créée pour ce domaine seulement. Le serveur ouvre chaque message envoyé à la clé et remplace ses listes de relais. Votre clé remplace la clé actuelle de ${domain}, alors enregistrez d'abord le nsec actuel si vous en avez besoin.`,
    placeholder: 'nsec1...',
    replacing: 'Remplacement',
    submit: 'Utiliser cette clé',
  },

  nip05: {
    title: 'Pour les apps Nostr (NIP-05)',
    intro: (domain: string) =>
      `Les apps Nostr cherchent les adresses de ${domain}, et la clé _smtp par laquelle elles envoient ses e-mails, à https://${domain}/.well-known/nostr.json.`,
    hosts: { server: 'Ce serveur, via un enregistrement A', owner: 'Mon propre site web' },
    hostLegend: (domain: string) => `Qui sert le NIP-05 de ${domain}`,
    serverAnswers: (domain: string) =>
      `Ce serveur y répond une fois que l'enregistrement A pointe ici, à la place de tout site web sur ${domain}.`,
    relay:
      'Relayez ce chemin vers cette adresse avec un proxy, pas une redirection, que les clients NIP-05 ignorent. Ce serveur répond alors pour chaque adresse du domaine et garde les privées cachées.',
    relayAddress: "l'adresse du relais",
    nginx: 'nginx, dans le bloc server du domaine',
    caddy: 'Caddy, dans le bloc du site du domaine',
    withoutRelay: 'Sans relais',
    staticNote:
      "Ajoutez ces noms au fichier, servi avec Access-Control-Allow-Origin: *, et mettez-le à jour à chaque changement d'adresse. Les adresses privées, et celles à plusieurs clés, n'y figurent pas.",
    names: 'les noms de nostr.json',
  },

  admin: {
    tabs: {
      domains: 'Domaines',
      requests: 'Demandes',
      members: 'Membres',
      blocked: 'Clés bloquées',
      quotas: 'Quotas',
      abuse: 'Abus',
      server: 'Serveur',
      settings: 'Paramètres',
    },
    sections: "Sections de l'admin",
    noDomain: "Aucun domaine n'est connecté pour l'instant.",
    summary: (connected: number, sending: number, addresses: number) =>
      `${count(connected, 'domaine connecté', 'domaines connectés')}, ${sending} en envoi et réception. ${count(addresses, 'adresse nommée', 'adresses nommées')}.`,
    abuseNote:
      "Les e-mails envoyés à abuse@ des domaines, du plus récent au plus ancien. Un signalement que vous supprimez l'est pour tous les admins.",
    toFix: (n: number) => count(n, 'enregistrement à corriger', 'enregistrements à corriger'),
    allFound: 'Tous les enregistrements trouvés',
    serverHints: {
      host: 'Le MX des domaines connectés. Aucun AAAA.',
      ptr: "Se règle chez l'hébergeur.",
      spf: 'Inclus dans le SPF des domaines connectés.',
      nostr: 'Le relais et le serveur Blossom. Un CNAME vers le site convient aussi.',
    },
    namedAddresses: (n: number) => count(n, 'adresse nommée', 'adresses nommées'),
    sharedWith: { allowlist: 'ouvert à la liste de clés autorisées', everyone: 'ouvert à tous' },
  },

  requests: {
    note: "Les clés qui demandent à devenir membres, ou qui ont essayé d'envoyer un e-mail sans l'être, en commençant par celles que vos membres suivent le plus. Une clé refusée ne peut plus faire de demande, mais celle qui a seulement essayé d'envoyer peut encore vous écrire une fois. Vous pouvez toujours les ajouter depuis les membres.",
    empty: 'Aucune demande en attente.',
    followers: (n: number) => `Suivi par ${count(n, 'membre', 'membres')}`,
    addressSince: (when: string) => `Première adresse créée ${when}`,
    noAddress: 'Aucune adresse créée',
    asked: (when: string) => `Demande envoyée ${when}`,
    tried: (address: string) => `A essayé d'envoyer un e-mail depuis ${address}, sans écrire de message.`,
    triedWhen: (when: string) => `Essai d'envoi ${when}`,
    accept: 'Accepter',
    refuse: 'Refuser',
    more: (n: number) =>
      `${count(n, 'autre demande moins suivie', 'autres demandes moins suivies')}. Répondez à celles-ci et rechargez la page pour voir la suite.`,
  },

  members: {
    note: "Un membre envoie des e-mails depuis son adresse npub et les adresses qu'il crée, et invite d'autres personnes dans la limite des quotas. Les autres clés n'envoient que depuis les adresses que vous leur donnez, sauf celles de la liste choisie dans les paramètres. Un membre bloqué retrouve ses droits une fois sa clé débloquée.",
    empty: "Aucun membre pour l'instant.",
    invitedBy: (npub: string, when: string) => `Invité par ${npub} ${when}`,
    broughtIn: (n: number) => `A fait entrer ${count(n, 'membre', 'membres')}`,
    blocked: 'Bloqué',
    blockBranch: 'Bloquer la branche',
    confirmBranch: (n: number) =>
      n < 2
        ? "Bloquer cette clé et le membre qu'elle a fait entrer ?"
        : `Bloquer cette clé et les ${n} membres qu'elle a fait entrer, directement ou non ?`,
    newKey: 'Clé à ajouter',
    submit: 'Ajouter le membre',
    submitting: 'Ajout',
  },

  keySearch: {
    label: 'Chercher une clé',
    notFound: 'Aucune clé ne correspond à cette recherche.',
    more: (n: number) => `${count(n, 'autre clé', 'autres clés')} à trouver par la recherche.`,
  },

  blockedKeys: {
    note: "Une clé bloquée n'envoie aucun e-mail et ne crée aucune adresse. Les adresses qu'elle a reçoivent toujours.",
    empty: "Aucune clé n'est bloquée.",
    blocked: (when: string) => `Bloquée ${when}`,
    newKey: 'Clé à bloquer',
    submit: 'Bloquer la clé',
  },

  quotas: {
    names: {
      minNameLength: "Longueur minimale du nom d'une adresse",
      addressesPerHour: 'Adresses créées par heure',
      recipientsPerDay: 'Destinataires par clé et par jour',
      addressesPerIpPerHour: 'Adresses créées par heure depuis une même adresse IP',
      recipientsPerIpPerHour: 'Destinataires par heure depuis une même adresse IP',
      invitations: 'Invitations par membre',
      daysBeforeInviting: 'Jours avant de pouvoir inviter',
      requestsPerIpPerHour: 'Demandes pour devenir membre par heure depuis une même adresse IP',
    },
    notes: {
      minNameLength:
        'En caractères, pour les noms que les clés choisissent. Les noms plus courts ne viennent que des admins. Les noms aléatoires, le catch-all et les adresses existantes ne sont pas concernés.',
      addressesPerHour:
        "Par une même clé, et par le catch-all d'un même domaine, sur la dernière heure, adresses supprimées comprises. Une fois la limite atteinte par un catch-all, les e-mails aux adresses inconnues de son domaine sont refusés.",
      recipientsPerDay:
        "Sur les dernières 24 heures, depuis toutes les adresses de la clé. Un e-mail qui dépasserait la limite n'est pas envoyé.",
      addressesPerIpPerHour:
        "Sur la dernière heure, toutes clés confondues, adresses supprimées comprises. Les adresses IPv6 comptent par /64. Le compte reste en mémoire : aucune adresse IP n'est enregistrée, et un redémarrage le remet à zéro.",
      recipientsPerIpPerHour:
        'Les destinataires des e-mails envoyés par le relais de ce serveur sur la dernière heure, toutes clés confondues. Un e-mail qui dépasserait attend, et le client le renvoie plus tard. Les adresses IPv6 comptent par /64, et le compte reste en mémoire seulement.',
      invitations: 'Au total, membres bloqués compris. Avec 0, seuls les admins font entrer des membres.',
      daysBeforeInviting:
        "Le temps qu'attend un nouveau membre avant sa première invitation, pour que personne ne crée une chaîne de faux comptes en un jour.",
      requestsPerIpPerHour:
        "Toutes clés confondues. Une clé qui essaie d'envoyer sans être membre fait aussi une demande. Avec 0, personne ne peut en faire. Les adresses IPv6 comptent par /64, et le compte reste en mémoire seulement.",
    },
    serverTitle: 'Quotas du serveur',
    serverNote:
      'Ils concernent toutes les clés sauf celles des admins, et le catch-all de chaque domaine. Un champ vide signifie sans limite.',
    noLimit: 'Sans limite',
  },

  settings: {
    receivedSize: {
      title: 'Taille maximale des messages reçus',
      note: "Les e-mails venus d'autres serveurs au-delà de cette taille sont refusés à l'arrivée. Une pièce jointe grossit d'un tiers une fois encodée : Gmail et Outlook envoient des messages d'environ 35 Mo.",
      label: 'Taille maximale des messages reçus, en Mo',
      unit: 'Mo',
    },
    sentSize: {
      title: 'Taille maximale des messages envoyés',
      note: 'Les e-mails au-delà de cette taille ne sont pas envoyés quand un client les transmet. Gmail laisse joindre 25 Mo, environ 34 Mo une fois encodés. Les serveurs des destinataires ont leur propre limite.',
      label: 'Taille maximale des messages envoyés, en Mo',
      unit: 'Mo',
    },
    blobStorage: {
      title: 'Stockage des blobs',
      note: "Les dépôts sur le Blossom intégré au serveur sont refusés une fois que les blobs qu'il garde atteignent ensemble cette taille. Un blob part peu après l'envoi de son e-mail, ou un jour après son dépôt. Gardez-la bien au-dessus de la taille maximale des messages envoyés.",
      label: 'Stockage des blobs, en Mo',
      unit: 'Mo',
    },
    blossom: {
      title: 'Serveurs Blossom',
      note: 'Donnés aux nouveaux domaines pour les e-mails reçus trop gros pour un gift wrap, et utilisés par la clé du serveur lui-même. Les domaines connectés gardent les leurs. Les e-mails envoyés passent par le Blossom intégré au serveur.',
    },
    indexerRelays: {
      title: "Relais d'indexation",
      note: 'Là où le serveur cherche les relais et les serveurs Blossom des autres clés, et où les clés de domaine publient leurs listes. Enregistrer republie les listes de chaque clé de domaine.',
    },
    dnsbl: {
      title: 'Listes de blocage DNS',
      note: "Le courrier d'un serveur que ces zones listent est refusé à son arrivée, sauf les plaintes à abuse@. Spamhaus refuse les requêtes qui passent par un résolveur public : indiquez votre propre résolveur dans DNS_SERVERS, ou utilisez la zone d'une clé Spamhaus DQS, comme votrecle.zen.dq.spamhaus.net. Laissez vide pour n'en consulter aucune.",
    },
    requestWatchers: {
      title: "Clés prévenues des demandes d'adhésion",
      note: "Les admins reçoivent un e-mail, et une notification dans Nmail, pour chaque demande à devenir membre. Ajoutez les npubs d'autres clés pour les prévenir aussi, dix au plus : elles voient le npub, une adresse et le message de la clé qui demande, sans devenir admins. Laissez vide pour ne prévenir que les admins.",
    },
    allowlist: {
      title: 'Liste de clés autorisées',
      note: "Les clés de cette liste envoient des e-mails comme les membres, sans invitation, mais n'invitent personne. Saisissez l'adresse https:// d'un fichier texte avec une clé par ligne, npub ou hexadécimale. Le serveur le lit à l'enregistrement, puis toutes les heures, et garde sa dernière copie quand il n'y arrive pas. Une clé que vous bloquez, ou dont vous avez refusé la demande, n'envoie pas. Laissez vide pour n'utiliser aucune liste.",
    },
    onePerLine: (title: string) => `${title}, un par ligne`,
  },

  errors: {
    codes: {
      invalid_domain: 'Saisissez un nom de domaine, comme example.com.',
      domain_not_found: "Ce domaine n'est plus connecté à ce serveur. Rechargez la page.",
      invalid_local_part: 'Utilisez des lettres, chiffres, points, tirets et tirets bas, 64 caractères au plus.',
      reserved_local_part: 'Ce nom est réservé.',
      local_part_too_short:
        'Ce nom est trop court. Choisissez-en un plus long, ou demandez-le à un admin de ce serveur.',
      invalid_pubkey: 'Saisissez un npub ou une clé publique hexadécimale.',
      invalid_pubkeys: 'Saisissez un npub ou une clé publique hexadécimale.',
      too_many_pubkeys: "Une adresse a 50 clés au plus. Retirez-en une d'abord.",
      address_not_found: "Cette adresse n'existe plus. Rechargez la page.",
      address_taken: 'Cette adresse est prise. Choisissez un autre nom.',
      address_deleted:
        "Cette adresse a été supprimée. Un admin de ce serveur doit l'autoriser à nouveau avant que quiconque la crée.",
      deleted_address_not_found: "Cette adresse n'est plus supprimée. Rechargez la page.",
      domain_not_shared: 'Ce domaine ne laisse plus votre clé créer des adresses. Rechargez la page.',
      invalid_shared: "Le serveur n'a pas compris ce changement. Rechargez la page.",
      invalid_creating: "Le serveur n'a pas compris ce changement. Rechargez la page.",
      invalid_sending: "Le serveur n'a pas compris ce changement. Rechargez la page.",
      domain_shared: "Ce domaine est ouvert à d'autres clés. Réservez-le d'abord aux admins.",
      domain_catch_all: "Le catch-all est activé. Désactivez-le d'abord.",
      invalid_nsec: 'Saisissez une clé secrète commençant par nsec1.',
      admin_key: "Cette clé est celle d'un admin de ce serveur. Utilisez-en une autre.",
      key_in_use: 'Un autre domaine utilise déjà cette clé.',
      not_admin: "Cette clé n'est pas admin de ce serveur. Ajoutez son npub à ADMIN_PUBKEYS.",
      key_blocked: 'Les admins de ce serveur ont bloqué cette clé.',
      not_member: "Seuls les membres de ce serveur invitent d'autres personnes.",
      already_member: 'Cette clé est déjà membre.',
      invitation_too_early: "Vous êtes membre depuis trop peu de temps pour inviter quelqu'un. Réessayez plus tard.",
      invitation_limit: 'Il ne vous reste aucune invitation.',
      invalid_message: 'Écrivez un message de 500 caractères au plus.',
      no_address: "Créez d'abord une adresse, puis faites votre demande.",
      already_requested: 'Vous avez déjà fait une demande. Rechargez la page.',
      request_ip_quota: 'Trop de demandes sont venues de votre adresse IP sur la dernière heure. Réessayez plus tard.',
      request_not_found: 'Cette demande a déjà reçu une réponse. Rechargez la page.',
      blocked_key_not_found: "Cette clé n'est plus bloquée. Rechargez la page.",
      abuse_report_not_found: "Ce signalement n'existe plus. Rechargez la page.",
      invalid_max_received_message_bytes: 'Saisissez une taille entre 1 et 1024 Mo.',
      invalid_max_sent_message_bytes: 'Saisissez une taille entre 1 et 1024 Mo.',
      invalid_max_blob_storage_bytes: 'Saisissez une taille entre 1 Mo et 1 To.',
      invalid_quotas: 'Saisissez des nombres entiers, ou laissez un champ vide.',
      address_rate_quota:
        "Vous avez créé autant d'adresses en une heure que ce serveur le permet. Réessayez plus tard.",
      address_ip_quota:
        "Autant d'adresses ont été créées depuis votre adresse IP en une heure que ce serveur le permet. Réessayez plus tard.",
      invalid_sender: 'Saisissez une adresse, comme spam@example.com, ou un domaine, comme example.com.',
      blocked_senders_limit:
        "Cette adresse bloque autant d'expéditeurs qu'elle le peut. Débloquez-en un d'abord, ou bloquez leur domaine.",
      blocked_sender_not_found: "Cet expéditeur n'est plus bloqué. Rechargez la page.",
      invalid_blossom_servers: "Saisissez au moins une URL https:// d'un serveur public, une par ligne.",
      invalid_indexer_relays: "Saisissez au moins une URL wss:// d'un relais public, une par ligne.",
      invalid_dnsbl_zones: 'Saisissez au plus cinq noms de zone, comme zen.spamhaus.org, un par ligne.',
      invalid_request_watchers: 'Saisissez au plus dix npubs ou clés publiques hexadécimales, un par ligne.',
      invalid_allowlist_url: "Saisissez l'adresse https:// d'un fichier public.",
      unreadable_allowlist:
        'Aucune clé trouvée à cette adresse. Il faut un fichier texte avec une clé par ligne, npub ou hexadécimale.',
      no_extension: 'Aucune extension Nostr trouvée dans ce navigateur.',
      invalid_bunker: 'Saisissez un lien bunker://, le nom@domaine de votre bunker, un nsec ou un ncryptsec.',
      bunker_canceled: 'Vous avez annulé la demande avant la réponse de votre bunker.',
      bunker_unreachable: 'Votre bunker est injoignable par ses relais. Réessayez.',
      stale_event:
        "Cette signature date de plus de 10 minutes, ou l'horloge de cet appareil n'est pas à l'heure. Réessayez.",
      nostr_connect_closed: 'Les relais ont fermé la connexion. Affichez à nouveau le QR code.',
      invalid_secret_key: 'Saisissez une clé secrète commençant par nsec1 ou ncryptsec1.',
      wrong_password: "Ce mot de passe n'ouvre pas ce ncryptsec.",
      account_signed_out: 'Ce compte a été déconnecté dans un autre onglet. Reconnectez-vous avec.',
    },
    signatureRefused: (code: string) => `Le serveur a refusé la signature (${code}).`,
    status: (status: number, code: string) => `Le serveur a répondu ${status} (${code}).`,
    unreachable: 'Impossible de joindre le serveur.',
  },
}

export default fr
