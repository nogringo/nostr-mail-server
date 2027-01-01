import type { Messages } from './en'

// European Portuguese, as Nmail's pt.
const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

const pt: Messages = {
  language: 'Português (Portugal)',
  languageMenu: (language: string) => `Idioma: ${language}`,
  exampleDomain: 'seudominio.com',

  pages: {
    index: {
      title: 'Nostr Mail, um endereço de email para o seu npub',
      description: 'Crie endereços de email para a sua chave Nostr e use-os para ler e enviar emails no Nostr Mail.',
    },
    dashboard: {
      title: 'Os seus endereços no Nostr Mail',
      description: 'Os endereços de email cujos emails chegam à sua chave Nostr.',
    },
    connect: {
      title: 'Ligar um domínio ao Nostr Mail',
      description: 'Ligue um domínio a este servidor Nostr Mail.',
    },
    domain: {
      title: 'Domínio no Nostr Mail',
      description: 'Os endereços, os registos DNS e as definições de um domínio ligado ao Nostr Mail.',
    },
    admin: {
      title: 'Administração do Nostr Mail',
      description:
        'Os domínios, os pedidos de adesão, os membros, as quotas, as denúncias de abuso e as definições deste servidor Nostr Mail.',
    },
  },

  common: {
    signIn: 'Iniciar sessão',
    cancel: 'Cancelar',
    yourAddresses: 'Os seus endereços',
    yourKey: 'a sua chave',
    yourNpub: 'o seu npub',
    deliveredTo: (to: string) => `Segue para ${to}`,
    noReport: 'Ainda não há denúncias.',
    checked: (when: string) => `verificado ${when}`,
    justNow: 'agora mesmo',
    loading: 'A carregar',
    saving: 'A guardar',
    save: 'Guardar',
    remove: 'Remover',
    removing: 'A remover',
    domain: 'Domínio',
  },

  copy: {
    action: 'Copiar',
    done: 'Copiado',
    failed: 'Falha ao copiar',
    label: (what: string) => `Copiar ${what}`,
  },

  landing: {
    title: 'Um endereço de email para o seu npub.',
    intro:
      'Inicie sessão com a sua chave Nostr e crie endereços: um para os seus contactos, outros para os sites que pedem um. Os emails chegam-lhe no Nostr Mail, e também pode enviar a partir deles assim que um membro o convidar.',
    getAddress: 'Obter um endereço',
    getApp: 'Obter o Nostr Mail',
    caption:
      'O seu npub é um endereço, e pode criar outros. Todos recebem emails, e passam também a enviar assim que um membro do servidor o convidar. Um endereço público é também o seu identificador NIP-05, enquanto um endereço privado mantém a sua chave oculta.',
    how: 'Como funciona',
    steps: [
      {
        title: 'Inicie sessão com a sua chave Nostr',
        text: 'Use uma extensão do navegador, uma aplicação de assinatura ou um bunker. Não há nenhuma conta a abrir nem palavra-passe a escolher.',
      },
      {
        title: 'Crie um endereço',
        text: 'Escolha um nome, ou use um aleatório para um site em que não confia. Desative-o, remova-o ou bloqueie os seus remetentes quando quiser.',
      },
      {
        title: 'Leia e envie os seus emails no Nostr Mail',
        text: 'Os emails enviados para o endereço chegam à sua chave através do Nostr. Assim que um membro o convidar, os emails que enviar a partir dele saem assinados em nome do domínio, por isso quem os recebe confia neles.',
      },
    ],
    selfHost: 'Tem um domínio? Instale este servidor por conta própria e ligue o domínio.',
    source: 'Código-fonte',
  },

  app: {
    subtitle: { addresses: 'para o seu npub', admin: 'administração' },
    signIn: {
      addresses: {
        title: 'Inicie sessão com a sua chave Nostr',
        intro:
          'Os endereços que criar entregam os emails a esta chave: inicie sessão com a mesma chave para os gerir mais tarde.',
      },
      admin: {
        title: 'Administração do servidor',
        intro:
          'Inicie sessão com uma chave indicada em ADMIN_PUBKEYS para gerir os domínios e as definições deste servidor.',
      },
    },
    nav: 'Site',
    admin: 'Administração',
    addAccount: 'Adicionar uma conta',
    addAccountIntro: 'Inicie sessão com outra chave. O menu no topo de cada página permite mudar de conta.',
  },

  account: {
    methods: { extension: 'Extensão', bunker: 'Assinante remoto', key: 'Chave secreta' },
    menu: 'Conta',
    signedInAs: 'Sessão iniciada como',
    switchTo: 'Mudar para',
    switching: 'A mudar',
    signOut: 'Terminar sessão',
    signingOut: 'A terminar sessão',
  },

  signIn: {
    connecting: 'A ligar',
    unlocking: 'A desbloquear',
    withExtension: 'Iniciar sessão com a extensão',
    waitingForExtension: 'A aguardar a extensão',
    noExtension: 'Nenhuma extensão Nostr encontrada neste navegador.',
    signerApp: 'Ou use uma aplicação de assinatura',
    qrTitle: 'Código QR para ligar uma aplicação de assinatura',
    scan: 'Leia-o com o Amber ou com outro assinante NIP-46 e depois aprove a ligação.',
    openInApp: 'Abrir numa aplicação de assinatura',
    connectionLink: 'o link de ligação',
    hideQr: 'Ocultar o código QR',
    showQr: 'Mostrar o código QR',
    credential: 'Ou use um bunker ou a sua chave secreta',
    credentialPlaceholder: 'bunker://..., name@domain, nsec1... ou ncryptsec1...',
    passwordLabel: 'Palavra-passe do ncryptsec',
    keyStays: 'A chave fica neste navegador e nunca é enviada. Termine sessão para a remover.',
    waitingForBunker: 'O seu bunker ainda não respondeu. Aprove o pedido nele ou verifique se está online.',
    approve: 'O seu bunker pede-lhe que aprove este site.',
    openApproval: 'Abrir a página de aprovação',
  },

  dashboard: {
    intro:
      'Crie endereços que entregam os emails à sua chave e remova-os quando quiser. Os administradores deste servidor também os podem remover.',
    blocked:
      'Os administradores deste servidor bloquearam esta chave: não envia emails nem cria endereços. Os seus endereços continuam a receber.',
    adminEmpty:
      'Ainda nenhum endereço entrega emails à sua chave. Adicione um na página de um domínio, ou abra um domínio a todos.',
    quotas: {
      title: 'Limites neste servidor',
      addressesPerHour: (limit: number) => `${count(limit, 'novo endereço', 'novos endereços')} por hora`,
      recipientsPerDay: (limit: number) =>
        `${count(limit, 'destinatário', 'destinatários')} por dia para os emails que envia`,
      addressesPerIpPerHour: (limit: number) =>
        `${count(limit, 'novo endereço', 'novos endereços')} por hora a partir do mesmo endereço IP, somando todas as chaves`,
      recipientsPerIpPerHour: (limit: number) =>
        `${count(limit, 'destinatário', 'destinatários')} por hora para os emails enviados a partir do mesmo endereço IP, somando todas as chaves`,
    },
  },

  privateServer: {
    title: 'Este servidor é privado',
    text: 'Os endereços são atribuídos pelo administrador. Envie-lhe o seu npub para obter um.',
  },

  joinRequest: {
    title: 'Os endereços que criar apenas recebem',
    text: 'Para enviar a partir deles e do seu endereço npub, peça a um membro ou a um administrador deste servidor que o convide, e dê-lhe o seu npub.',
    label: 'Ou, depois de criar um endereço, peça aqui: diga aos administradores quem é e a quem quer escrever.',
    submit: 'Enviar pedido',
    submitting: 'A enviar',
    waiting: (when: string) => `Enviou o pedido aos administradores ${when}. Receberá um email se o aceitarem.`,
    refused: 'Os administradores recusaram o seu pedido. Um membro ainda o pode convidar.',
    tried: (when: string) =>
      `Tentou enviar um email ${when}, por isso foi enviado aos administradores um pedido de adesão. Receberá um email se o aceitarem.`,
    triedRefused:
      'Tentou enviar um email, e os administradores não o deixaram entrar. Ainda lhes pode escrever, uma única vez, e um membro ainda o pode convidar.',
    triedLabel: 'Diga aos administradores quem é e a quem quer escrever.',
  },

  invitations: {
    title: 'Convites',
    note: 'É membro: envia emails a partir do seu endereço npub e dos endereços que cria, e as pessoas que convidar também. Convide pessoas em quem confia: se uma delas abusar do servidor, os administradores podem bloqueá-lo juntamente com todas as pessoas que trouxe.',
    invited: (when: string) => `Convidado ${when}`,
    left: (n: number) => (n ? count(n, 'convite restante', 'convites restantes') : 'Não lhe resta nenhum convite'),
    waiting: (when: string) => `Pode começar a convidar ${when}.`,
    newKey: 'Chave a convidar',
    submit: 'Convidar',
    submitting: 'A convidar',
  },

  connect: {
    title: 'Ligar um domínio',
    intro:
      'Introduza um domínio que lhe pertença. Os emails enviados para os endereços deste domínio chegam-lhe no Nostr Mail assim que os respetivos registos DNS estiverem publicados.',
    connecting: 'A ligar',
    submit: 'Ligar domínio',
  },

  domainStatus: {
    unchecked: 'Publique os registos DNS e depois verifique-os',
    noMx: 'A aguardar o registo MX',
    waitingForA: 'Recebe emails, a aguardar o registo A',
    waitingForNip05: 'Recebe emails, a aguardar _smtp no seu NIP-05',
    waitingForSending: 'Recebe emails, a aguardar SPF e DKIM para enviar',
    ok: 'Envia e recebe emails',
  },

  record: {
    name: (type: string) => `o nome ${type}`,
    value: (type: string) => `o valor ${type}`,
    priority: (priority: number) => `Prioridade ${priority}`,
    found: 'Encontrado:',
    status: { ok: 'Encontrado', missing: 'Em falta', mismatch: 'Valor diferente', error: 'Falha na consulta' },
    unchecked: 'Não verificado',
    optional: 'Opcional',
  },

  domainPage: {
    documentTitle: (domain: string) => `${domain} no Nostr Mail`,
    tabs: { addresses: 'Endereços', dns: 'DNS', settings: 'Definições' },
    sections: (domain: string) => `Secções de ${domain}`,
    missing: 'Este domínio não está ligado a este servidor.',
    shared: {
      title: 'A quem o domínio está aberto',
      audiences: {
        admins: 'Só os administradores',
        allowlist: 'Os administradores e a lista de chaves autorizadas',
        everyone: 'Todos',
      },
      note: 'As chaves a que abre o domínio recebem emails em npub1...@ no domínio e criam lá outros endereços, se o permitir. A lista de chaves autorizadas escolhe-se nas Definições da página de Administração. Se voltar a fechar o domínio, mantêm-se os endereços já criados e os endereços npub das chaves que têm lá um endereço público.',
      blocked: 'Desative primeiro o catch-all.',
    },
    creating: {
      title: 'Quem pode criar endereços',
      creators: { users: 'Todas as chaves a que o domínio está aberto', admins: 'Só os administradores' },
      note: 'Os endereços que as chaves criam para si próprias aparecem na lista acima, onde os pode remover. Nomes como abuse, postmaster e support ficam reservados aos administradores. Se só os administradores criarem endereços, as outras chaves têm npub1...@ no domínio e os que já criaram, mais nada.',
    },
    sending: {
      title: 'Quem pode enviar emails',
      senders: {
        members: 'Os membros, a lista de chaves autorizadas e os administradores',
        admins: 'Só os administradores',
      },
      note: 'A partir dos endereços que as chaves criam para si próprias e de npub1...@ no domínio. As chaves que não podem enviar continuam a receber aí. Um endereço que dá a uma chave envia sempre, tal como os do catch-all.',
    },
    receive: {
      title: 'Para receber emails',
      note: 'O registo MX envia para aqui todos os emails do domínio. Alguns fornecedores de DNS querem apenas a parte do nome antes do seu domínio, como _dmarc, e nada para o próprio domínio.',
    },
    send: {
      title: 'Para enviar emails',
      note: 'O SPF e o DKIM provam que os emails do domínio vêm mesmo dele. Se o domínio já tiver um registo SPF, acrescente-lhe o include em vez de publicar um segundo.',
    },
    checking: 'A verificar',
    check: 'Verificar DNS',
    remove: {
      title: 'Remover o domínio',
      effect: (domain: string) =>
        `${domain} deixa de receber e enviar emails, e os seus endereços são eliminados. Os emails para abuse@${domain} continuam a chegar aos administradores deste servidor.`,
      confirm: (domain: string) => `Remover ${domain}?`,
      button: 'Remover domínio',
    },
  },

  catchAll: {
    title: 'Catch-all',
    on: 'ativado',
    off: 'desativado',
    note: 'Um endereço que ainda não existe, como shop@ ou you+news@, é criado com o primeiro email que recebe, como privado, para a chave que escolher, e aparece na lista acima. Depois de removido, não volta a ser criado.',
    blocked: 'Reserve primeiro o domínio aos administradores.',
    key: 'Chave que recebe os emails',
    change: 'Mudar a chave',
    turnOn: 'Ativar',
    turnOff: 'Desativar',
  },

  addresses: {
    intro:
      'Os emails enviados para um endereço chegam às chaves Nostr para as quais ele aponta, e cada uma delas pode enviar a partir dele. Qualquer pessoa pode consultar a chave de um endereço público (NIP-05), enquanto um endereço privado a mantém oculta, tal como um endereço com várias chaves. Um endereço desativado descarta os seus emails sem que o remetente saiba, e continua a poder enviar.',
    createdBy: (key: string) => `${key} (que o criou)`,
    deleted: (n: number) => `Endereços eliminados (${n})`,
    deletedNote:
      'Os emails enviados para eles são recusados, e ninguém os volta a criar, nem à mão nem através do catch-all, enquanto não os permitir.',
    allowing: 'A permitir',
    allowAll: 'Permitir todos',
    allowAgain: 'Permitir de novo',
    private: 'Privado',
    disabled: 'Desativado',
    receiveOnly: 'Só receção',
    makePublic: 'Tornar público',
    makePrivate: 'Tornar privado',
    enable: 'Ativar',
    disable: 'Desativar',
    keys: 'Chaves',
    keysNote:
      'Cada chave recebe os emails enviados para o endereço e pode enviar a partir dele. Com mais do que uma, o endereço é privado: o NIP-05 mostra uma única chave, por isso os emails das aplicações Nostr têm de passar por este servidor para chegarem a todas.',
    newKey: 'Nova chave',
    addKey: 'Adicionar chave',
    removeKey: 'Remover',
    removingKey: 'A remover',
    counts: (received: number, blocked: number, sent: number) =>
      `${count(received, 'recebido', 'recebidos')}, ${count(blocked, 'bloqueado', 'bloqueados')}, ${count(sent, 'enviado', 'enviados')}`,
    senders: (n: number) => (n ? `Remetentes bloqueados (${n})` : 'Bloquear remetentes'),
    sendersNote:
      'Os emails destes remetentes são aceites e descartados sem os avisar, como faz um endereço desativado. Um domínio bloqueia também os seus subdomínios. Cada mensagem é verificada pelo seu campo From e pelo remetente do envelope.',
    newSender: 'Remetente a bloquear',
    senderPlaceholder: 'spam@example.com ou example.com',
    block: 'Bloquear',
    blocking: 'A bloquear',
    unblock: 'Desbloquear',
    unblocking: 'A desbloquear',
    newAddress: 'Novo endereço',
    namePlaceholder: 'nome',
    nameLength: (n: number) => `No mínimo ${count(n, 'carácter', 'caracteres')}.`,
    deliveredTo: 'Chave de destino',
    privateNote: 'Os emails continuam a chegar, mas ninguém pode consultar a chave que os recebe.',
    adding: 'A adicionar',
    add: 'Adicionar endereço',
    addRandom: 'Adicionar um endereço aleatório',
    randomNote: 'O servidor escolhe um nome que ninguém tem, como ribbon_forest042.',
  },

  yourAddresses: {
    withOthers: (others: number) => `a sua chave e mais ${count(others, 'chave', 'chaves')}`,
    given: 'a sua chave, mas são os administradores deste servidor que o gerem',
  },

  abuseReport: {
    noSubject: '(sem assunto)',
    from: (sender: string) => `De ${sender}`,
    emptySender: 'um remetente vazio',
    to: (domain: string) => `para abuse@${domain}`,
    hide: 'Ocultar a mensagem',
    show: 'Mostrar a mensagem',
    download: 'Transferir o .eml',
    confirm: 'Eliminar esta denúncia?',
    deleting: 'A eliminar',
    delete: 'Eliminar',
    cutShort: 'Cortado aqui: transfira o .eml para ler o resto.',
  },

  domainKey: {
    title: 'Chave do domínio',
    intro: (domain: string) =>
      `As aplicações encontram esta chave como _smtp@${domain}. Assina os emails que o domínio recebe e abre os que ele envia.`,
    publicKey: 'Chave pública',
    thePublicKey: 'a chave pública',
    hidden: 'Oculta',
    secretKey: 'Chave secreta. Quem a tiver pode ler os emails enviados a partir do domínio.',
    theSecretKey: 'a chave secreta',
    hide: 'Ocultar',
    show: 'Mostrar',
    ownKey: 'Usar a sua própria chave',
    ownKeyNote: (domain: string) =>
      `Cole o nsec de uma chave criada só para este domínio. O servidor abre todas as mensagens enviadas para essa chave e substitui as listas de relays dela. A sua chave substitui a chave atual de ${domain}, por isso guarde primeiro o nsec atual se precisar dele.`,
    placeholder: 'nsec1...',
    replacing: 'A substituir',
    submit: 'Usar esta chave',
  },

  nip05: {
    title: 'Para as aplicações Nostr (NIP-05)',
    intro: (domain: string) =>
      `As aplicações Nostr procuram os endereços de ${domain}, e a chave _smtp pela qual enviam os emails do domínio, em https://${domain}/.well-known/nostr.json.`,
    hosts: { server: 'Este servidor, através de um registo A', owner: 'O meu próprio site' },
    hostLegend: (domain: string) => `Quem serve o NIP-05 de ${domain}`,
    serverAnswers: (domain: string) =>
      `Este servidor responde aí assim que o registo A apontar para aqui, no lugar de qualquer site em ${domain}.`,
    relay:
      'Encaminhe esse caminho para este endereço com um proxy, e não com um redirecionamento, que os clientes NIP-05 ignoram. Este servidor passa então a responder por todos os endereços do domínio e mantém os privados ocultos.',
    relayAddress: 'o endereço de encaminhamento',
    nginx: 'nginx, no bloco server do domínio',
    caddy: 'Caddy, no bloco do site do domínio',
    withoutRelay: 'Sem encaminhamento',
    staticNote:
      'Acrescente estes nomes ao ficheiro, servido com Access-Control-Allow-Origin: *, e atualize-o sempre que um endereço mudar. Os endereços privados, e os que têm várias chaves, ficam de fora.',
    names: 'os nomes do nostr.json',
  },

  admin: {
    tabs: {
      domains: 'Domínios',
      requests: 'Pedidos',
      members: 'Membros',
      blocked: 'Chaves bloqueadas',
      quotas: 'Quotas',
      abuse: 'Abuso',
      server: 'Servidor',
      settings: 'Definições',
    },
    sections: 'Secções da administração',
    noDomain: 'Ainda não há nenhum domínio ligado.',
    summary: (connected: number, sending: number, addresses: number) =>
      `${count(connected, 'domínio ligado', 'domínios ligados')}, ${sending} a enviar e receber. ${count(addresses, 'endereço com nome', 'endereços com nome')}.`,
    abuseNote:
      'Emails enviados para abuse@ dos domínios, do mais recente para o mais antigo. Uma denúncia que eliminar é eliminada para todos os administradores.',
    toFix: (n: number) => `${count(n, 'registo', 'registos')} por corrigir`,
    allFound: 'Todos os registos encontrados',
    serverHints: {
      host: 'O MX dos domínios ligados. Sem AAAA.',
      ptr: 'Definido no fornecedor de alojamento.',
      spf: 'Incluído no SPF dos domínios ligados.',
      nostr: 'O relay e o servidor Blossom. Um CNAME para o site também serve.',
    },
    namedAddresses: (n: number) => count(n, 'endereço com nome', 'endereços com nome'),
    sharedWith: { allowlist: 'aberto à lista de chaves autorizadas', everyone: 'aberto a todos' },
  },

  requests: {
    note: 'As chaves que pedem para se tornar membros, ou que tentaram enviar um email sem o serem, começando pelas mais seguidas pelos seus membros. Uma chave recusada não pode voltar a pedir, mas uma que apenas tentou enviar ainda lhe pode escrever uma vez. Pode sempre adicionar qualquer uma delas no separador Membros.',
    empty: 'Nenhum pedido em espera.',
    followers: (n: number) => `Seguida por ${count(n, 'membro', 'membros')}`,
    addressSince: (when: string) => `Primeiro endereço criado ${when}`,
    noAddress: 'Nenhum endereço criado',
    asked: (when: string) => `Pedido enviado ${when}`,
    tried: (address: string) => `Tentou enviar um email a partir de ${address}, sem escrever nenhuma mensagem.`,
    triedWhen: (when: string) => `Tentou enviar ${when}`,
    accept: 'Aceitar',
    refuse: 'Recusar',
    more: (n: number) =>
      `${count(n, 'outro pedido menos seguido', 'outros pedidos menos seguidos')}. Responda a estes e recarregue a página para os ver.`,
  },

  members: {
    note: 'Um membro envia emails a partir do seu endereço npub e dos endereços que cria, e convida outras pessoas dentro das quotas. As outras chaves só enviam a partir dos endereços que lhes atribuir, exceto as da lista escolhida nas definições. Um membro bloqueado recupera o seu lugar assim que a sua chave for desbloqueada.',
    empty: 'Ainda não há membros.',
    invitedBy: (npub: string, when: string) => `Convidado por ${npub} ${when}`,
    broughtIn: (n: number) => `Trouxe ${count(n, 'membro', 'membros')}`,
    blocked: 'Bloqueado',
    blockBranch: 'Bloquear o ramo',
    confirmBranch: (n: number) =>
      n === 1
        ? 'Bloquear esta chave e o membro que ela trouxe?'
        : `Bloquear esta chave e os ${n} membros que ela trouxe, direta ou indiretamente?`,
    newKey: 'Chave a adicionar',
    submit: 'Adicionar membro',
    submitting: 'A adicionar',
  },

  keySearch: {
    label: 'Pesquisar uma chave',
    notFound: 'Nenhuma chave corresponde a esta pesquisa.',
    more: (n: number) => `Mais ${count(n, 'chave', 'chaves')} por encontrar através da pesquisa.`,
  },

  blockedKeys: {
    note: 'Uma chave bloqueada não envia emails nem cria endereços. Os endereços que tem continuam a receber.',
    empty: 'Nenhuma chave bloqueada.',
    blocked: (when: string) => `Bloqueada ${when}`,
    newKey: 'Chave a bloquear',
    submit: 'Bloquear chave',
  },

  quotas: {
    names: {
      minNameLength: 'Tamanho mínimo do nome de um endereço',
      addressesPerHour: 'Endereços criados por hora',
      recipientsPerDay: 'Destinatários por chave por dia',
      addressesPerIpPerHour: 'Endereços criados por hora a partir do mesmo endereço IP',
      recipientsPerIpPerHour: 'Destinatários por hora a partir do mesmo endereço IP',
      invitations: 'Convites por membro',
      daysBeforeInviting: 'Dias antes de poder convidar',
      requestsPerIpPerHour: 'Pedidos de adesão por hora a partir do mesmo endereço IP',
    },
    notes: {
      minNameLength:
        'Em caracteres, para os nomes que as chaves escolhem. Nomes mais curtos só podem vir dos administradores. Os nomes aleatórios, o catch-all e os endereços existentes não estão sujeitos a este limite.',
      addressesPerHour:
        'Por uma chave, e pelo catch-all de um domínio, na última hora, incluindo os endereços eliminados. Quando um catch-all atinge o limite, os emails para endereços desconhecidos do seu domínio são recusados.',
      recipientsPerDay:
        'Nas últimas 24 horas, a partir de todos os endereços da chave. Um email que ultrapasse o limite não é enviado.',
      addressesPerIpPerHour:
        'Na última hora, por todas as chaves em conjunto, incluindo os endereços eliminados. Os endereços IPv6 contam por /64. A contagem fica em memória: nenhum endereço IP é guardado, e um reinício repõe-na a zero.',
      recipientsPerIpPerHour:
        'Os destinatários dos emails enviados através do relay deste servidor na última hora, por todas as chaves em conjunto. Um email que ultrapasse o limite fica à espera, e o cliente volta a enviá-lo mais tarde. Os endereços IPv6 contam por /64, e a contagem fica apenas em memória.',
      invitations: 'No total, incluindo membros bloqueados. Com 0, só os administradores trazem membros.',
      daysBeforeInviting:
        'Quanto tempo um novo membro espera antes do primeiro convite, para que ninguém crie uma cadeia de contas falsas num só dia.',
      requestsPerIpPerHour:
        'Por todas as chaves em conjunto. Uma chave que tenta enviar sem ser membro também faz um pedido. Com 0, ninguém pode pedir. Os endereços IPv6 contam por /64, e a contagem fica apenas em memória.',
    },
    serverTitle: 'Quotas do servidor',
    serverNote:
      'Aplicam-se a todas as chaves, exceto às dos administradores, e ao catch-all de cada domínio. Um campo vazio significa sem limite.',
    noLimit: 'Sem limite',
  },

  settings: {
    receivedSize: {
      title: 'Tamanho máximo das mensagens recebidas',
      note: 'Os emails de outros servidores acima deste tamanho são recusados à chegada. Os anexos crescem um terço depois de codificados: o Gmail e o Outlook enviam mensagens de cerca de 35 MB.',
      label: 'Tamanho máximo das mensagens recebidas, em MB',
      unit: 'MB',
    },
    sentSize: {
      title: 'Tamanho máximo das mensagens enviadas',
      note: 'Os emails acima deste tamanho não são enviados quando um cliente os entrega. O Gmail permite anexar 25 MB, cerca de 34 MB depois de codificados. Os servidores dos destinatários têm o seu próprio limite.',
      label: 'Tamanho máximo das mensagens enviadas, em MB',
      unit: 'MB',
    },
    blobStorage: {
      title: 'Armazenamento de blobs',
      note: 'Os carregamentos para o servidor Blossom integrado são recusados quando os blobs que ele guarda atingem, no total, este tamanho. Um blob é apagado pouco depois de o seu email ser enviado, ou um dia após o carregamento. Mantenha este valor bem acima do tamanho máximo das mensagens enviadas.',
      label: 'Armazenamento de blobs, em MB',
      unit: 'MB',
    },
    blossom: {
      title: 'Servidores Blossom',
      note: 'Atribuídos aos novos domínios para os emails recebidos demasiado grandes para um gift wrap, e usados pela própria chave do servidor. Os domínios ligados mantêm os seus. Os emails que os domínios enviam passam pelo servidor Blossom integrado.',
    },
    indexerRelays: {
      title: 'Relays de indexação',
      note: 'Onde o servidor procura os relays e os servidores Blossom das outras chaves, e onde as chaves dos domínios publicam as suas listas. Guardar volta a publicar as listas de todas as chaves de domínio.',
    },
    dnsbl: {
      title: 'Listas de bloqueio DNS',
      note: 'Os emails de um servidor listado nestas zonas são recusados à chegada, exceto as queixas enviadas para abuse@. O Spamhaus recusa as consultas que passam por resolvedores públicos: indique um resolvedor seu em DNS_SERVERS, ou use a zona de uma chave Spamhaus DQS, como suachave.zen.dq.spamhaus.net. Deixe vazio para não consultar nenhuma.',
    },
    requestWatchers: {
      title: 'Chaves avisadas dos pedidos de adesão',
      note: 'Os administradores recebem um email, e uma notificação no Nmail, por cada pedido para se tornar membro. Adicione os npubs de outras chaves para as avisar também, dez no máximo: veem o npub, um endereço e a mensagem da chave que faz o pedido, e não se tornam administradores. Deixe vazio para avisar só os administradores.',
    },
    allowlist: {
      title: 'Lista de chaves autorizadas',
      note: 'As chaves desta lista enviam emails como os membros, sem convite, mas não convidam ninguém. Introduza o endereço https:// de um ficheiro de texto com um npub ou uma chave pública hex por linha. O servidor lê-o ao guardar e depois de hora a hora, e mantém a última cópia quando não o consegue ler. Uma chave que bloqueie, ou cujo pedido tenha recusado, não envia. Deixe vazio para não usar nenhuma lista.',
    },
    onePerLine: (title: string) => `${title}, um valor por linha`,
  },

  errors: {
    codes: {
      invalid_domain: 'Introduza um nome de domínio, como example.com.',
      domain_not_found: 'Este domínio já não está ligado a este servidor. Recarregue a página.',
      invalid_local_part: 'Use letras, algarismos, pontos, hífenes e sublinhados, 64 caracteres no máximo.',
      reserved_local_part: 'Este nome está reservado.',
      local_part_too_short:
        'Este nome é demasiado curto. Escolha um mais longo, ou peça-o a um administrador deste servidor.',
      invalid_pubkey: 'Introduza um npub ou uma chave pública hex.',
      invalid_pubkeys: 'Introduza um npub ou uma chave pública hex.',
      too_many_pubkeys: 'Um endereço tem 50 chaves no máximo. Remova uma primeiro.',
      address_not_found: 'Este endereço já não existe. Recarregue a página.',
      address_taken: 'Este endereço já está ocupado. Escolha outro nome.',
      address_deleted:
        'Este endereço foi eliminado. Um administrador deste servidor tem de o permitir de novo antes que alguém o possa criar.',
      deleted_address_not_found: 'Este endereço já não está eliminado. Recarregue a página.',
      domain_not_shared: 'Este domínio já não permite que a sua chave crie endereços. Recarregue a página.',
      invalid_shared: 'O servidor não percebeu esta alteração. Recarregue a página.',
      invalid_creating: 'O servidor não percebeu esta alteração. Recarregue a página.',
      invalid_sending: 'O servidor não percebeu esta alteração. Recarregue a página.',
      domain_shared: 'Este domínio está aberto a outras chaves. Reserve-o primeiro aos administradores.',
      domain_catch_all: 'O catch-all está ativado. Desative-o primeiro.',
      invalid_nsec: 'Introduza uma chave secreta que comece por nsec1.',
      admin_key: 'Esta chave pertence a um administrador deste servidor. Use outra.',
      key_in_use: 'Outro domínio já usa esta chave.',
      not_admin: 'Esta chave não é de um administrador deste servidor. Adicione o seu npub a ADMIN_PUBKEYS.',
      key_blocked: 'Os administradores deste servidor bloquearam esta chave.',
      not_member: 'Só os membros deste servidor convidam outras pessoas.',
      already_member: 'Esta chave já é membro.',
      invitation_too_early: 'Entrou há demasiado pouco tempo para convidar alguém. Tente novamente mais tarde.',
      invitation_limit: 'Não lhe resta nenhum convite.',
      invalid_message: 'Escreva uma mensagem com 500 caracteres no máximo.',
      no_address: 'Crie primeiro um endereço e depois faça o pedido.',
      already_requested: 'Já fez o pedido. Recarregue a página.',
      request_ip_quota: 'Chegaram demasiados pedidos do seu endereço IP na última hora. Tente novamente mais tarde.',
      request_not_found: 'Este pedido já teve resposta. Recarregue a página.',
      blocked_key_not_found: 'Esta chave já não está bloqueada. Recarregue a página.',
      abuse_report_not_found: 'Esta denúncia já não existe. Recarregue a página.',
      invalid_max_received_message_bytes: 'Introduza um tamanho entre 1 e 1024 MB.',
      invalid_max_sent_message_bytes: 'Introduza um tamanho entre 1 e 1024 MB.',
      invalid_max_blob_storage_bytes: 'Introduza um tamanho entre 1 MB e 1 TB.',
      invalid_blossom_servers: 'Introduza pelo menos um URL https:// de um servidor público, um por linha.',
      invalid_indexer_relays: 'Introduza pelo menos um URL wss:// de um relay público, um por linha.',
      invalid_dnsbl_zones: 'Introduza no máximo cinco nomes de zona, como zen.spamhaus.org, um por linha.',
      invalid_request_watchers: 'Introduza no máximo dez npubs ou chaves públicas hex, um valor por linha.',
      invalid_allowlist_url: 'Introduza o endereço https:// de um ficheiro público.',
      unreadable_allowlist:
        'Nenhuma chave encontrada neste endereço. Tem de ser um ficheiro de texto com um npub ou uma chave pública hex por linha.',
      invalid_quotas: 'Introduza números inteiros, ou deixe um campo vazio.',
      address_rate_quota:
        'Já criou numa hora tantos endereços quantos este servidor permite. Tente novamente mais tarde.',
      address_ip_quota:
        'Na última hora, já foram criados a partir do seu endereço IP tantos endereços quantos este servidor permite. Tente novamente mais tarde.',
      invalid_sender: 'Introduza um endereço, como spam@example.com, ou um domínio, como example.com.',
      blocked_senders_limit:
        'Este endereço já bloqueia o máximo de remetentes possível. Desbloqueie um primeiro, ou bloqueie o domínio deles.',
      blocked_sender_not_found: 'Este remetente já não está bloqueado. Recarregue a página.',
      no_extension: 'Nenhuma extensão Nostr encontrada neste navegador.',
      invalid_bunker: 'Introduza um link bunker://, o name@domain do seu bunker, um nsec ou um ncryptsec.',
      bunker_canceled: 'Cancelou o pedido antes de o seu bunker responder.',
      bunker_unreachable: 'Não foi possível contactar o seu bunker através dos relays dele. Tente novamente.',
      stale_event:
        'Esta assinatura tem mais de 10 minutos, ou o relógio deste dispositivo está errado. Tente novamente.',
      nostr_connect_closed: 'Os relays fecharam a ligação. Mostre de novo o código QR.',
      invalid_secret_key: 'Introduza uma chave secreta que comece por nsec1 ou ncryptsec1.',
      wrong_password: 'Esta palavra-passe não abre este ncryptsec.',
      account_signed_out: 'A sessão desta conta foi terminada noutro separador. Inicie sessão com ela novamente.',
    },
    signatureRefused: (code: string) => `O servidor recusou a assinatura (${code}).`,
    status: (status: number, code: string) => `O servidor respondeu ${status} (${code}).`,
    unreachable: 'Não foi possível contactar o servidor.',
  },
}

export default pt
