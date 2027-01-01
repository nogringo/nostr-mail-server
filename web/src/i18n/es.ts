import type { Messages } from './en'

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

const es: Messages = {
  language: 'Español',
  languageMenu: (language: string) => `Idioma: ${language}`,
  exampleDomain: 'tudominio.com',

  pages: {
    index: {
      title: 'Nostr Mail, una dirección de correo para tu npub',
      description: 'Crea direcciones de correo para tu clave Nostr, y lee y envía su correo en Nostr Mail.',
    },
    dashboard: {
      title: 'Tus direcciones en Nostr Mail',
      description: 'Las direcciones de correo cuyo correo llega a tu clave Nostr.',
    },
    connect: {
      title: 'Conectar un dominio a Nostr Mail',
      description: 'Conecta un dominio a este servidor Nostr Mail.',
    },
    domain: {
      title: 'Dominio en Nostr Mail',
      description: 'Las direcciones, los registros DNS y los ajustes de un dominio conectado a Nostr Mail.',
    },
    admin: {
      title: 'Administración de Nostr Mail',
      description:
        'Los dominios, las solicitudes de membresía, los miembros, las cuotas, las denuncias de abuso y los ajustes de este servidor Nostr Mail.',
    },
  },

  common: {
    signIn: 'Iniciar sesión',
    cancel: 'Cancelar',
    yourAddresses: 'Tus direcciones',
    yourKey: 'tu clave',
    yourNpub: 'tu npub',
    deliveredTo: (to: string) => `Se entrega a ${to}`,
    noReport: 'Todavía no hay ninguna denuncia.',
    checked: (when: string) => `comprobado ${when}`,
    justNow: 'ahora mismo',
    loading: 'Cargando',
    saving: 'Guardando',
    save: 'Guardar',
    remove: 'Eliminar',
    removing: 'Eliminando',
    domain: 'Dominio',
  },

  copy: {
    action: 'Copiar',
    done: 'Copiado',
    failed: 'No se pudo copiar',
    label: (what: string) => `Copiar ${what}`,
  },

  landing: {
    title: 'Una dirección de correo para tu npub.',
    intro:
      'Inicia sesión con tu clave Nostr y crea direcciones: una para la gente, otras para los sitios que te piden una. Su correo te llega en Nostr Mail, y también envías desde ellas en cuanto un miembro te invita.',
    getAddress: 'Obtener una dirección',
    getApp: 'Obtener Nostr Mail',
    caption:
      'Tu npub es una dirección, y puedes crear otras. Todas reciben, y envían en cuanto un miembro del servidor te invita. Una dirección pública es también tu identificador NIP-05, mientras que una privada mantiene oculta tu clave.',
    how: 'Cómo funciona',
    steps: [
      {
        title: 'Inicia sesión con tu clave Nostr',
        text: 'Usa una extensión del navegador, una app de firma o un bunker. No hay ninguna cuenta que abrir ni contraseña que elegir.',
      },
      {
        title: 'Crea una dirección',
        text: 'Elige un nombre, o toma uno aleatorio para un sitio del que no te fías. Desactívala, elimínala o bloquea a sus remitentes cuando quieras.',
      },
      {
        title: 'Lee y envía su correo en Nostr Mail',
        text: 'El correo enviado a la dirección llega a tu clave por Nostr. En cuanto un miembro te invita, el correo que envías desde ella sale firmado para su dominio, así que los destinatarios confían en él.',
      },
    ],
    selfHost: '¿Tienes un dominio? Instala este servidor tú mismo y conéctalo.',
    source: 'Código fuente',
  },

  app: {
    subtitle: { addresses: 'para tu npub', admin: 'administración' },
    signIn: {
      addresses: {
        title: 'Inicia sesión con tu clave Nostr',
        intro:
          'El correo de las direcciones que creas llega a esta clave: inicia sesión con la misma para gestionarlas más adelante.',
      },
      admin: {
        title: 'Administración del servidor',
        intro:
          'Inicia sesión con una clave incluida en ADMIN_PUBKEYS para gestionar los dominios y los ajustes de este servidor.',
      },
    },
    nav: 'Sitio',
    admin: 'Administración',
    addAccount: 'Añadir una cuenta',
    addAccountIntro:
      'Inicia sesión con otra clave. El menú de la parte superior de cada página cambia de una cuenta a otra.',
  },

  account: {
    methods: { extension: 'Extensión', bunker: 'Firmante remoto', key: 'Clave secreta' },
    menu: 'Cuenta',
    signedInAs: 'Sesión iniciada como',
    switchTo: 'Cambiar a',
    switching: 'Cambiando',
    signOut: 'Cerrar sesión',
    signingOut: 'Cerrando sesión',
  },

  signIn: {
    connecting: 'Conectando',
    unlocking: 'Desbloqueando',
    withExtension: 'Iniciar sesión con la extensión',
    waitingForExtension: 'Esperando a la extensión',
    noExtension: 'No se encontró ninguna extensión Nostr en este navegador.',
    signerApp: 'O usa una app de firma',
    qrTitle: 'Código QR para conectar una app de firma',
    scan: 'Escanéalo con Amber u otro firmante NIP-46 y luego aprueba la conexión.',
    openInApp: 'Abrir en una app de firma',
    connectionLink: 'el enlace de conexión',
    hideQr: 'Ocultar el código QR',
    showQr: 'Mostrar el código QR',
    credential: 'O usa un bunker o tu clave secreta',
    credentialPlaceholder: 'bunker://..., name@domain, nsec1... o ncryptsec1...',
    passwordLabel: 'Contraseña del ncryptsec',
    keyStays: 'La clave se queda en este navegador y nunca se envía. Cierra sesión para borrarla.',
    waitingForBunker: 'Tu bunker aún no ha respondido. Aprueba la solicitud allí o comprueba que esté en línea.',
    approve: 'Tu bunker te pide que apruebes este sitio.',
    openApproval: 'Abrir la página de aprobación',
  },

  dashboard: {
    intro:
      'Crea direcciones cuyo correo llega a tu clave, y elimínalas cuando quieras. Los administradores de este servidor también pueden eliminarlas.',
    blocked:
      'Los administradores de este servidor han bloqueado esta clave: no envía correos ni crea direcciones. Tus direcciones siguen recibiendo.',
    adminEmpty:
      'Todavía no hay ninguna dirección cuyo correo llegue a tu clave. Añade una desde la página de un dominio, o abre un dominio a todos.',
    quotas: {
      title: 'Límites de este servidor',
      addressesPerHour: (limit: number) => `${count(limit, 'dirección nueva', 'direcciones nuevas')} por hora`,
      recipientsPerDay: (limit: number) =>
        `${count(limit, 'destinatario', 'destinatarios')} al día para los correos que envías`,
      addressesPerIpPerHour: (limit: number) =>
        `${count(limit, 'dirección nueva', 'direcciones nuevas')} por hora desde una misma dirección IP, entre todas las claves`,
      recipientsPerIpPerHour: (limit: number) =>
        `${count(limit, 'destinatario', 'destinatarios')} por hora para los correos enviados desde una misma dirección IP, entre todas las claves`,
    },
  },

  privateServer: {
    title: 'Este servidor es privado',
    text: 'Su administrador asigna las direcciones. Envíale tu npub para conseguir una.',
  },

  joinRequest: {
    title: 'Las direcciones que creas solo reciben',
    text: 'Para enviar desde ellas y desde tu dirección npub, pide a un miembro o a un administrador de este servidor que te invite, y dale tu npub.',
    label:
      'O pídelo aquí, una vez que hayas creado una dirección: cuenta a los administradores quién eres y a quién quieres escribir.',
    submit: 'Enviar solicitud',
    submitting: 'Enviando',
    waiting: (when: string) =>
      `Enviaste tu solicitud a los administradores ${when}. Recibirás un correo si la aceptan.`,
    refused: 'Los administradores rechazaron tu solicitud. Un miembro todavía puede invitarte.',
    tried: (when: string) =>
      `Intentaste enviar un correo ${when}, así que se envió una solicitud a los administradores. Recibirás un correo si la aceptan.`,
    triedRefused:
      'Intentaste enviar un correo, y los administradores no te aceptaron. Todavía puedes escribirles, una sola vez, y un miembro todavía puede invitarte.',
    triedLabel: 'Cuenta a los administradores quién eres y a quién quieres escribir.',
  },

  invitations: {
    title: 'Invitaciones',
    note: 'Eres miembro: envías correos desde tu dirección npub y desde las direcciones que creas, y las personas que invitas también. Invita a personas de confianza: si una de ellas abusa del servidor, sus administradores pueden bloquearte junto con todas las personas que hayas traído.',
    invited: (when: string) => `Invitado ${when}`,
    left: (n: number) =>
      n ? count(n, 'invitación restante', 'invitaciones restantes') : 'No te queda ninguna invitación',
    waiting: (when: string) => `Podrás empezar a invitar ${when}.`,
    newKey: 'Clave que quieres invitar',
    submit: 'Invitar',
    submitting: 'Invitando',
  },

  connect: {
    title: 'Conectar un dominio',
    intro:
      'Escribe un dominio que sea tuyo. El correo enviado a esta dirección te llegará en Nostr Mail en cuanto se publiquen sus registros DNS.',
    connecting: 'Conectando',
    submit: 'Conectar dominio',
  },

  domainStatus: {
    unchecked: 'Publica los registros DNS y luego compruébalos',
    noMx: 'Esperando el registro MX',
    waitingForA: 'Recibe correo, esperando el registro A',
    waitingForNip05: 'Recibe correo, esperando _smtp en tu NIP-05',
    waitingForSending: 'Recibe correo, esperando SPF y DKIM para enviar',
    ok: 'Envía y recibe correo',
  },

  record: {
    name: (type: string) => `el nombre ${type}`,
    value: (type: string) => `el valor ${type}`,
    priority: (priority: number) => `Prioridad ${priority}`,
    found: 'Encontrado:',
    status: { ok: 'Encontrado', missing: 'Falta', mismatch: 'Valor distinto', error: 'Consulta fallida' },
    unchecked: 'Sin comprobar',
    optional: 'Opcional',
  },

  domainPage: {
    documentTitle: (domain: string) => `${domain} en Nostr Mail`,
    tabs: { addresses: 'Direcciones', dns: 'DNS', settings: 'Ajustes' },
    sections: (domain: string) => `Secciones de ${domain}`,
    missing: 'Este dominio no está conectado a este servidor.',
    shared: {
      title: 'A quién está abierto el dominio',
      audiences: {
        admins: 'Solo los administradores',
        allowlist: 'Los administradores y la lista de claves autorizadas',
        everyone: 'Todos',
      },
      note: 'Las claves a las que abres el dominio reciben correo en npub1...@ del dominio, y crean ahí otras direcciones si lo permites. La lista de claves autorizadas se elige en los Ajustes de la página de Administración. Si vuelves a cerrar el dominio, se conservan las direcciones ya creadas, y las direcciones npub de las claves que tienen ahí una dirección pública.',
      blocked: 'Primero desactiva el catch-all.',
    },
    creating: {
      title: 'Quién puede crear direcciones',
      creators: { users: 'Todas las claves a las que está abierto el dominio', admins: 'Solo los administradores' },
      note: 'Las direcciones que las claves crean para sí mismas aparecen en la lista de arriba, donde puedes eliminarlas. Los nombres como abuse, postmaster y support quedan para los administradores. Si solo los administradores crean direcciones, las demás claves tienen npub1...@ del dominio y las que ya crearon, nada más.',
    },
    sending: {
      title: 'Quién puede enviar correos',
      senders: {
        members: 'Los miembros, la lista de claves autorizadas y los administradores',
        admins: 'Solo los administradores',
      },
      note: 'Desde las direcciones que las claves crean para sí mismas, y desde npub1...@ del dominio. Las claves que no pueden enviar siguen recibiendo ahí. Una dirección que tú das a una clave siempre envía, igual que las del catch-all.',
    },
    receive: {
      title: 'Para recibir correo',
      note: 'El registro MX envía aquí todo el correo del dominio. Algunos proveedores DNS solo quieren la parte del nombre que va antes de tu dominio, como _dmarc, y nada para el propio dominio.',
    },
    send: {
      title: 'Para enviar correo',
      note: 'SPF y DKIM demuestran que el correo del dominio viene realmente de él. Si el dominio ya tiene un registro SPF, añádele el include en lugar de publicar un segundo registro.',
    },
    checking: 'Comprobando',
    check: 'Comprobar DNS',
    remove: {
      title: 'Eliminar el dominio',
      effect: (domain: string) =>
        `${domain} deja de recibir y enviar correo, y sus direcciones se eliminan. El correo a abuse@${domain} sigue llegando a los administradores de este servidor.`,
      confirm: (domain: string) => `¿Eliminar ${domain}?`,
      button: 'Eliminar dominio',
    },
  },

  catchAll: {
    title: 'Catch-all',
    on: 'activado',
    off: 'desactivado',
    note: 'Una dirección que aún no existe, como shop@ o you+news@, se crea con su primer correo para la clave que elijas, como privada, y aparece en la lista de arriba. Una vez eliminada, no se vuelve a crear.',
    blocked: 'Primero reserva el dominio a los administradores.',
    key: 'Clave que recibe el correo',
    change: 'Cambiar clave',
    turnOn: 'Activar',
    turnOff: 'Desactivar',
  },

  addresses: {
    intro:
      'El correo enviado a una dirección llega a las claves Nostr a las que apunta, y cada una puede enviar desde ella. Cualquiera puede consultar la clave de una dirección pública (NIP-05), mientras que una privada la mantiene oculta, igual que una con varias claves. Una dirección desactivada descarta su correo sin que el remitente lo sepa, y puede seguir enviando.',
    createdBy: (key: string) => `${key}, que la creó`,
    deleted: (n: number) => `Direcciones eliminadas (${n})`,
    deletedNote:
      'El correo dirigido a ellas se rechaza, y nadie las vuelve a crear, ni a mano ni mediante el catch-all, hasta que las permitas.',
    allowing: 'Permitiendo',
    allowAll: 'Permitirlas todas',
    allowAgain: 'Volver a permitir',
    private: 'Privada',
    disabled: 'Desactivada',
    receiveOnly: 'Solo recibe',
    makePublic: 'Hacer pública',
    makePrivate: 'Hacer privada',
    enable: 'Activar',
    disable: 'Desactivar',
    keys: 'Claves',
    keysNote:
      'Cada clave recibe el correo enviado a la dirección y puede enviar desde ella. Con más de una, la dirección es privada: NIP-05 muestra una sola clave, así que el correo de las apps Nostr tiene que pasar por este servidor para llegar a todas.',
    newKey: 'Nueva clave',
    addKey: 'Añadir clave',
    removeKey: 'Quitar',
    removingKey: 'Quitando',
    counts: (received: number, blocked: number, sent: number) =>
      `${count(received, 'recibido', 'recibidos')}, ${count(blocked, 'bloqueado', 'bloqueados')}, ${count(sent, 'enviado', 'enviados')}`,
    senders: (n: number) => (n ? `Remitentes bloqueados (${n})` : 'Bloquear remitentes'),
    sendersNote:
      'El correo de estos remitentes se acepta y se descarta sin avisarles, como hace una dirección desactivada. Un dominio bloquea también sus subdominios. Cada mensaje se compara con su campo From y con el remitente de su sobre.',
    newSender: 'Remitente que quieres bloquear',
    senderPlaceholder: 'spam@example.com o example.com',
    block: 'Bloquear',
    blocking: 'Bloqueando',
    unblock: 'Desbloquear',
    unblocking: 'Desbloqueando',
    newAddress: 'Nueva dirección',
    namePlaceholder: 'nombre',
    nameLength: (n: number) => `${count(n, 'carácter', 'caracteres')} como mínimo.`,
    deliveredTo: 'Entregar a',
    privateNote: 'El correo sigue llegando, pero nadie puede consultar la clave que lo recibe.',
    adding: 'Añadiendo',
    add: 'Añadir dirección',
    addRandom: 'Añadir una dirección aleatoria',
    randomNote: 'El servidor elige un nombre que nadie tiene, como ribbon_forest042.',
  },

  yourAddresses: {
    withOthers: (others: number) => `tu clave y ${others === 1 ? 'otra más' : `otras ${others}`}`,
    given: 'tu clave, gestionada por los administradores de este servidor',
  },

  abuseReport: {
    noSubject: '(sin asunto)',
    from: (sender: string) => `De ${sender}`,
    emptySender: 'un remitente vacío',
    to: (domain: string) => `a abuse@${domain}`,
    hide: 'Ocultar mensaje',
    show: 'Mostrar mensaje',
    download: 'Descargar .eml',
    confirm: '¿Eliminar esta denuncia?',
    deleting: 'Eliminando',
    delete: 'Eliminar',
    cutShort: 'Cortado aquí: descarga el .eml para leer el resto.',
  },

  domainKey: {
    title: 'Clave del dominio',
    intro: (domain: string) =>
      `Las apps encuentran esta clave como _smtp@${domain}. Escribe el correo que recibe el dominio y abre el que envía.`,
    publicKey: 'Clave pública',
    thePublicKey: 'la clave pública',
    hidden: 'Oculta',
    secretKey: 'Clave secreta. Quien la tenga puede leer el correo enviado desde el dominio.',
    theSecretKey: 'la clave secreta',
    hide: 'Ocultar',
    show: 'Mostrar',
    ownKey: 'Usar tu propia clave',
    ownKeyNote: (domain: string) =>
      `Pega el nsec de una clave creada solo para este dominio. El servidor abre cada mensaje enviado a la clave y sustituye sus listas de relays. Tu clave sustituye a la actual de ${domain}, así que guarda antes el nsec actual si lo necesitas.`,
    placeholder: 'nsec1...',
    replacing: 'Sustituyendo',
    submit: 'Usar esta clave',
  },

  nip05: {
    title: 'Para las apps Nostr (NIP-05)',
    intro: (domain: string) =>
      `Las apps Nostr consultan las direcciones de ${domain}, y la clave _smtp por la que envían su correo, en https://${domain}/.well-known/nostr.json.`,
    hosts: { server: 'Este servidor, mediante un registro A', owner: 'Mi propio sitio web' },
    hostLegend: (domain: string) => `Quién sirve NIP-05 para ${domain}`,
    serverAnswers: (domain: string) =>
      `Este servidor responde ahí en cuanto el registro A apunta aquí, en lugar de cualquier sitio web en ${domain}.`,
    relay:
      'Reenvía esa ruta a esta dirección con un proxy, no con una redirección, que los clientes NIP-05 ignoran. Así este servidor responde por cada dirección del dominio y mantiene ocultas las privadas.',
    relayAddress: 'la dirección de reenvío',
    nginx: 'nginx, en el bloque server del dominio',
    caddy: 'Caddy, en el bloque del sitio del dominio',
    withoutRelay: 'Sin reenvío',
    staticNote:
      'Añade estos nombres al archivo, servido con Access-Control-Allow-Origin: *, y actualízalo cada vez que cambie una dirección. Las direcciones privadas, y las que tienen varias claves, no van en él.',
    names: 'los nombres de nostr.json',
  },

  admin: {
    tabs: {
      domains: 'Dominios',
      requests: 'Solicitudes',
      members: 'Miembros',
      blocked: 'Claves bloqueadas',
      quotas: 'Cuotas',
      abuse: 'Abusos',
      server: 'Servidor',
      settings: 'Ajustes',
    },
    sections: 'Secciones de la administración',
    noDomain: 'Todavía no hay ningún dominio conectado.',
    summary: (connected: number, sending: number, addresses: number) =>
      `${count(connected, 'dominio conectado', 'dominios conectados')}, ${sending} con envío y recepción. ${count(addresses, 'dirección con nombre', 'direcciones con nombre')}.`,
    abuseNote:
      'El correo enviado a abuse@ de los dominios, del más reciente al más antiguo. Una denuncia que eliminas se elimina para todos los administradores.',
    toFix: (n: number) => count(n, 'registro por corregir', 'registros por corregir'),
    allFound: 'Todos los registros encontrados',
    serverHints: {
      host: 'El MX de los dominios conectados. Sin AAAA.',
      ptr: 'Se configura en el proveedor de alojamiento.',
      spf: 'Incluido en el SPF de los dominios conectados.',
      nostr: 'El relay y el servidor Blossom. Un CNAME al sitio también sirve.',
    },
    namedAddresses: (n: number) => count(n, 'dirección con nombre', 'direcciones con nombre'),
    sharedWith: { allowlist: 'abierto a la lista de claves autorizadas', everyone: 'abierto a todos' },
  },

  requests: {
    note: 'Las claves que piden ser miembros, o que intentaron enviar un correo sin serlo, empezando por las que más siguen tus miembros. Una clave rechazada no puede volver a pedirlo, pero una que solo intentó enviar todavía puede escribirte una vez. Igualmente puedes añadir cualquiera de ellas desde los miembros.',
    empty: 'No hay ninguna solicitud pendiente.',
    followers: (n: number) => `Seguida por ${count(n, 'miembro', 'miembros')}`,
    addressSince: (when: string) => `Primera dirección creada ${when}`,
    noAddress: 'Ninguna dirección creada',
    asked: (when: string) => `Solicitud enviada ${when}`,
    tried: (address: string) => `Intentó enviar un correo desde ${address} y no escribió ningún mensaje.`,
    triedWhen: (when: string) => `Lo intentó ${when}`,
    accept: 'Aceptar',
    refuse: 'Rechazar',
    more: (n: number) =>
      n === 1
        ? '1 solicitud más, menos seguida. Responde a estas y recarga la página para verla.'
        : `${n} solicitudes más, menos seguidas. Responde a estas y recarga la página para verlas.`,
  },

  members: {
    note: 'Un miembro envía correo desde su dirección npub y desde las direcciones que crea, e invita a otros dentro de las cuotas. Las demás claves solo envían desde las direcciones que les das, salvo las de la lista elegida en los ajustes. Un miembro bloqueado vuelve en cuanto desbloqueas su clave.',
    empty: 'Todavía no hay ningún miembro.',
    invitedBy: (npub: string, when: string) => `Invitado por ${npub} ${when}`,
    broughtIn: (n: number) => `Ha traído a ${count(n, 'miembro', 'miembros')}`,
    blocked: 'Bloqueado',
    blockBranch: 'Bloquear la rama',
    confirmBranch: (n: number) =>
      n === 1
        ? '¿Bloquear esta clave y al miembro que trajo?'
        : `¿Bloquear esta clave y a los ${n} miembros que trajo, directa o indirectamente?`,
    newKey: 'Clave que quieres añadir',
    submit: 'Añadir miembro',
    submitting: 'Añadiendo',
  },

  keySearch: {
    label: 'Buscar una clave',
    notFound: 'Ninguna clave coincide con esta búsqueda.',
    more: (n: number) => `${count(n, 'clave más', 'claves más')}, que puedes encontrar con la búsqueda.`,
  },

  blockedKeys: {
    note: 'Una clave bloqueada no envía correos ni crea direcciones. Las direcciones que tiene siguen recibiendo.',
    empty: 'No hay ninguna clave bloqueada.',
    blocked: (when: string) => `Bloqueada ${when}`,
    newKey: 'Clave que quieres bloquear',
    submit: 'Bloquear clave',
  },

  quotas: {
    names: {
      minNameLength: 'Longitud mínima del nombre de una dirección',
      addressesPerHour: 'Direcciones creadas por hora',
      recipientsPerDay: 'Destinatarios por clave y por día',
      addressesPerIpPerHour: 'Direcciones creadas por hora desde una misma dirección IP',
      recipientsPerIpPerHour: 'Destinatarios por hora desde una misma dirección IP',
      invitations: 'Invitaciones por miembro',
      daysBeforeInviting: 'Días antes de poder invitar',
      requestsPerIpPerHour: 'Solicitudes de membresía por hora desde una misma dirección IP',
    },
    notes: {
      minNameLength:
        'En caracteres, para los nombres que eligen las claves. Los más cortos solo los dan los administradores. Los nombres aleatorios, el catch-all y las direcciones existentes no están sujetos a este límite.',
      addressesPerHour:
        'Por una misma clave, y por el catch-all de un mismo dominio, en la última hora, incluidas las direcciones eliminadas. Cuando un catch-all lo alcanza, se rechaza el correo a las direcciones desconocidas de su dominio.',
      recipientsPerDay:
        'En las últimas 24 horas, desde todas las direcciones de la clave. Un correo que lo superaría no se envía.',
      addressesPerIpPerHour:
        'En la última hora, entre todas las claves, incluidas las direcciones eliminadas. Las direcciones IPv6 cuentan por /64. El recuento se queda en memoria: no se guarda ninguna dirección IP, y un reinicio lo pone a cero.',
      recipientsPerIpPerHour:
        'Los destinatarios del correo enviado a través del relay de este servidor en la última hora, entre todas las claves. Un correo que lo superaría espera, y el cliente lo vuelve a enviar más tarde. Las direcciones IPv6 cuentan por /64, y el recuento solo se queda en memoria.',
      invitations: 'En total, incluidos los miembros bloqueados. Con 0, solo los administradores traen miembros.',
      daysBeforeInviting:
        'Cuánto espera un nuevo miembro antes de su primera invitación, para que nadie cree una cadena de cuentas falsas en un día.',
      requestsPerIpPerHour:
        'Entre todas las claves. Una clave que intenta enviar sin ser miembro también hace una solicitud. Con 0, nadie puede hacer solicitudes. Las direcciones IPv6 cuentan por /64, y el recuento solo se queda en memoria.',
    },
    serverTitle: 'Cuotas del servidor',
    serverNote:
      'Se aplican a todas las claves salvo las de los administradores, y al catch-all de cada dominio. Un campo vacío significa sin límite.',
    noLimit: 'Sin límite',
  },

  settings: {
    receivedSize: {
      title: 'Tamaño máximo de los mensajes recibidos',
      note: 'El correo de otros servidores que supera este tamaño se rechaza al llegar. Los adjuntos crecen un tercio al codificarse: Gmail y Outlook envían mensajes de unos 35 MB.',
      label: 'Tamaño máximo de los mensajes recibidos, en MB',
      unit: 'MB',
    },
    sentSize: {
      title: 'Tamaño máximo de los mensajes enviados',
      note: 'El correo que supera este tamaño no se envía cuando un cliente lo entrega. Gmail deja adjuntar 25 MB a sus usuarios, unos 34 MB una vez codificados. Los servidores de los destinatarios tienen su propio límite.',
      label: 'Tamaño máximo de los mensajes enviados, en MB',
      unit: 'MB',
    },
    blobStorage: {
      title: 'Almacenamiento de blobs',
      note: 'Las subidas al servidor Blossom integrado se rechazan cuando los blobs que guarda alcanzan juntos este tamaño. Un blob se elimina poco después de enviarse su correo, o un día después de su subida. Mantén este valor muy por encima del tamaño máximo de los mensajes enviados.',
      label: 'Almacenamiento de blobs, en MB',
      unit: 'MB',
    },
    blossom: {
      title: 'Servidores Blossom',
      note: 'Se asignan a los nuevos dominios para el correo recibido que no cabe en un gift wrap, y los usa la propia clave del servidor. Los dominios conectados conservan los suyos. El correo que envían los dominios pasa por el servidor Blossom integrado.',
    },
    indexerRelays: {
      title: 'Relays indexadores',
      note: 'Donde el servidor busca los relays y los servidores Blossom de otras claves, y donde las claves de dominio publican sus listas. Al guardar, se vuelven a publicar las listas de todas las claves de dominio.',
    },
    dnsbl: {
      title: 'Listas de bloqueo DNS',
      note: 'El correo de un servidor que aparece en estas zonas se rechaza al llegar, salvo las quejas a abuse@. Spamhaus rechaza las consultas que pasan por servidores DNS públicos: indica uno propio en DNS_SERVERS, o usa la zona de una clave Spamhaus DQS, como tuclave.zen.dq.spamhaus.net. Déjalo vacío para no consultar ninguna.',
    },
    requestWatchers: {
      title: 'Claves avisadas de las solicitudes de membresía',
      note: 'Los administradores reciben un correo, y una notificación en Nmail, por cada solicitud para ser miembro. Añade los npubs de otras claves para avisarlas también, diez como máximo: ven el npub, una dirección y el mensaje de la clave que lo pide, y no se convierten en administradores. Déjalo vacío para avisar solo a los administradores.',
    },
    allowlist: {
      title: 'Lista de claves autorizadas',
      note: 'Las claves de esta lista envían correo como los miembros, sin invitación, pero no invitan a nadie. Introduce la dirección https:// de un archivo de texto con un npub o una clave pública hex por línea. El servidor lo lee al guardar y luego cada hora, y conserva su última copia cuando no puede leerlo. Una clave que bloqueas, o cuya solicitud rechazaste, no envía. Déjalo vacío para no usar ninguna lista.',
    },
    onePerLine: (title: string) => `${title}, una entrada por línea`,
  },

  errors: {
    codes: {
      invalid_domain: 'Introduce un nombre de dominio, como example.com.',
      domain_not_found: 'Este dominio ya no está conectado a este servidor. Recarga la página.',
      invalid_local_part: 'Usa letras, cifras, puntos, guiones y guiones bajos, 64 caracteres como máximo.',
      reserved_local_part: 'Este nombre está reservado.',
      local_part_too_short:
        'Este nombre es demasiado corto. Elige uno más largo, o pídeselo a un administrador de este servidor.',
      invalid_pubkey: 'Introduce un npub o una clave pública hex.',
      invalid_pubkeys: 'Introduce un npub o una clave pública hex.',
      too_many_pubkeys: 'Una dirección tiene 50 claves como máximo. Quita una primero.',
      address_not_found: 'Esta dirección ya no existe. Recarga la página.',
      address_taken: 'Esta dirección ya está en uso. Elige otro nombre.',
      address_deleted:
        'Esta dirección se eliminó. Un administrador de este servidor tiene que volver a permitirla antes de que alguien la cree.',
      deleted_address_not_found: 'Esta dirección ya no está eliminada. Recarga la página.',
      domain_not_shared: 'Este dominio ya no deja que tu clave cree direcciones. Recarga la página.',
      invalid_shared: 'El servidor no entendió este cambio. Recarga la página.',
      invalid_creating: 'El servidor no entendió este cambio. Recarga la página.',
      invalid_sending: 'El servidor no entendió este cambio. Recarga la página.',
      domain_shared: 'Este dominio está abierto a otras claves. Primero resérvalo a los administradores.',
      domain_catch_all: 'El catch-all está activado. Desactívalo primero.',
      invalid_nsec: 'Introduce una clave secreta que empiece por nsec1.',
      admin_key: 'Esta clave es de un administrador de este servidor. Usa otra.',
      key_in_use: 'Otro dominio ya usa esta clave.',
      not_admin: 'Esta clave no es de ningún administrador de este servidor. Añade su npub a ADMIN_PUBKEYS.',
      key_blocked: 'Los administradores de este servidor han bloqueado esta clave.',
      not_member: 'Solo los miembros de este servidor invitan a otras personas.',
      already_member: 'Esta clave ya es miembro.',
      invitation_too_early:
        'Eres miembro desde hace demasiado poco para invitar a nadie. Vuelve a intentarlo más tarde.',
      invitation_limit: 'No te queda ninguna invitación.',
      invalid_message: 'Escribe un mensaje de 500 caracteres como máximo.',
      no_address: 'Crea primero una dirección y luego haz tu solicitud.',
      already_requested: 'Ya enviaste una solicitud. Recarga la página.',
      request_ip_quota:
        'Llegaron demasiadas solicitudes desde tu dirección IP en la última hora. Vuelve a intentarlo más tarde.',
      request_not_found: 'Esta solicitud ya tiene respuesta. Recarga la página.',
      blocked_key_not_found: 'Esta clave ya no está bloqueada. Recarga la página.',
      abuse_report_not_found: 'Esta denuncia ya no existe. Recarga la página.',
      invalid_max_received_message_bytes: 'Introduce un tamaño entre 1 y 1024 MB.',
      invalid_max_sent_message_bytes: 'Introduce un tamaño entre 1 y 1024 MB.',
      invalid_max_blob_storage_bytes: 'Introduce un tamaño entre 1 MB y 1 TB.',
      invalid_blossom_servers: 'Introduce al menos una URL https:// de un servidor público, una por línea.',
      invalid_indexer_relays: 'Introduce al menos una URL wss:// de un relay público, una por línea.',
      invalid_dnsbl_zones: 'Introduce cinco nombres de zona como máximo, como zen.spamhaus.org, uno por línea.',
      invalid_request_watchers: 'Introduce diez npubs o claves públicas hex como máximo, uno por línea.',
      invalid_allowlist_url: 'Introduce la dirección https:// de un archivo público.',
      unreadable_allowlist:
        'No se encontró ninguna clave en esta dirección. Debe ser un archivo de texto con un npub o una clave pública hex por línea.',
      invalid_quotas: 'Introduce números enteros, o deja un campo vacío.',
      address_rate_quota:
        'Has creado tantas direcciones como permite este servidor en una hora. Vuelve a intentarlo más tarde.',
      address_ip_quota:
        'Desde tu dirección IP se han creado en la última hora tantas direcciones como permite este servidor. Vuelve a intentarlo más tarde.',
      invalid_sender: 'Introduce una dirección, como spam@example.com, o un dominio, como example.com.',
      blocked_senders_limit:
        'Esta dirección ya bloquea todos los remitentes que puede. Desbloquea uno primero, o bloquea su dominio.',
      blocked_sender_not_found: 'Este remitente ya no está bloqueado. Recarga la página.',
      no_extension: 'No se encontró ninguna extensión Nostr en este navegador.',
      invalid_bunker: 'Introduce un enlace bunker://, el name@domain de tu bunker, un nsec o un ncryptsec.',
      bunker_canceled: 'Cancelaste la solicitud antes de que tu bunker respondiera.',
      bunker_unreachable: 'No se pudo contactar con tu bunker a través de sus relays. Inténtalo de nuevo.',
      stale_event:
        'Esta firma tiene más de 10 minutos, o el reloj de este dispositivo no está en hora. Inténtalo de nuevo.',
      nostr_connect_closed: 'Los relays cerraron la conexión. Vuelve a mostrar el código QR.',
      invalid_secret_key: 'Introduce una clave secreta que empiece por nsec1 o ncryptsec1.',
      wrong_password: 'Esta contraseña no abre este ncryptsec.',
      account_signed_out: 'Se cerró la sesión de esta cuenta en otra pestaña. Vuelve a iniciar sesión con ella.',
    },
    signatureRefused: (code: string) => `El servidor rechazó la firma (${code}).`,
    status: (status: number, code: string) => `El servidor respondió ${status} (${code}).`,
    unreachable: 'No se pudo contactar con el servidor.',
  },
}

export default es
