import type { Messages } from './en'

// Brazilian Portuguese puts 0 in the singular too.
const count = (n: number, one: string, many: string) => `${n} ${n < 2 ? one : many}`

const ptBR: Messages = {
  language: 'Português (Brasil)',
  languageMenu: (language: string) => `Idioma: ${language}`,
  exampleDomain: 'seudominio.com',

  pages: {
    index: {
      title: 'Nostr Mail, um endereço de e-mail para seu npub',
      description:
        'Crie endereços de e-mail para sua chave Nostr e use o Nostr Mail para ler e enviar os e-mails deles.',
    },
    dashboard: {
      title: 'Seus endereços no Nostr Mail',
      description: 'Os endereços de e-mail cujas mensagens chegam à sua chave Nostr.',
    },
    connect: {
      title: 'Conectar um domínio ao Nostr Mail',
      description: 'Conecte um domínio a este servidor Nostr Mail.',
    },
    domain: {
      title: 'Domínio no Nostr Mail',
      description: 'Os endereços, os registros DNS e as configurações de um domínio conectado ao Nostr Mail.',
    },
    admin: {
      title: 'Administração do Nostr Mail',
      description:
        'Os domínios, as solicitações de adesão, os membros, as cotas, as denúncias de abuso e as configurações deste servidor Nostr Mail.',
    },
  },

  common: {
    signIn: 'Entrar',
    cancel: 'Cancelar',
    yourAddresses: 'Seus endereços',
    yourKey: 'sua chave',
    yourNpub: 'seu npub',
    deliveredTo: (to: string) => `Entregue para ${to}`,
    noReport: 'Nenhuma denúncia ainda.',
    checked: (when: string) => `verificado ${when}`,
    justNow: 'agora mesmo',
    loading: 'Carregando',
    saving: 'Salvando',
    save: 'Salvar',
    remove: 'Remover',
    removing: 'Removendo',
    domain: 'Domínio',
  },

  copy: {
    action: 'Copiar',
    done: 'Copiado',
    failed: 'Falha ao copiar',
    label: (what: string) => `Copiar ${what}`,
  },

  landing: {
    title: 'Um endereço de e-mail para seu npub.',
    intro:
      'Entre com sua chave Nostr e crie endereços: um para as pessoas, outros para os sites que pedem um. Os e-mails deles chegam a você no Nostr Mail, e você também pode enviar a partir deles assim que um membro convidar você.',
    getAddress: 'Obter um endereço',
    getApp: 'Baixar o Nostr Mail',
    caption:
      'Seu npub é um endereço, e você cria outros. Todos recebem, e enviam assim que um membro do servidor convidar você. Um endereço público também é seu identificador NIP-05, enquanto um endereço privado mantém sua chave oculta.',
    how: 'Como funciona',
    steps: [
      {
        title: 'Entre com sua chave Nostr',
        text: 'Use uma extensão do navegador, um app de assinatura ou um bunker. Não há conta para abrir nem senha para escolher.',
      },
      {
        title: 'Crie um endereço',
        text: 'Escolha um nome, ou use um aleatório para um site em que você não confia. Você pode desativá-lo, removê-lo ou bloquear os remetentes dele quando quiser.',
      },
      {
        title: 'Leia e envie os e-mails dele no Nostr Mail',
        text: 'Os e-mails enviados para o endereço chegam à sua chave pelo Nostr. Assim que um membro convidar você, os e-mails que você envia a partir dele saem assinados pelo domínio dele, e por isso quem os recebe confia neles.',
      },
    ],
    selfHost: 'Tem um domínio? Hospede este servidor você mesmo e conecte o domínio.',
    source: 'Código-fonte',
  },

  app: {
    subtitle: { addresses: 'para seu npub', admin: 'admin' },
    signIn: {
      addresses: {
        title: 'Entre com sua chave Nostr',
        intro:
          'Os e-mails dos endereços que você cria chegam a esta chave: entre com a mesma chave para gerenciá-los depois.',
      },
      admin: {
        title: 'Administração do servidor',
        intro:
          'Entre com uma chave listada em ADMIN_PUBKEYS para gerenciar os domínios e as configurações deste servidor.',
      },
    },
    nav: 'Site',
    admin: 'Administração',
    addAccount: 'Adicionar conta',
    addAccountIntro: 'Entre com outra chave. O menu no topo de cada página alterna entre suas contas.',
  },

  account: {
    methods: { extension: 'Extensão', bunker: 'Assinante remoto', key: 'Chave secreta' },
    menu: 'Conta',
    signedInAs: 'Conectado como',
    switchTo: 'Trocar para',
    switching: 'Trocando',
    signOut: 'Sair',
    signingOut: 'Saindo',
  },

  signIn: {
    connecting: 'Conectando',
    unlocking: 'Desbloqueando',
    withExtension: 'Entrar com a extensão',
    waitingForExtension: 'Aguardando a extensão',
    noExtension: 'Nenhuma extensão Nostr encontrada neste navegador.',
    signerApp: 'Ou use um app de assinatura',
    qrTitle: 'QR code para conectar um app de assinatura',
    scan: 'Escaneie com o Amber ou outro assinante NIP-46 e depois aprove a conexão.',
    openInApp: 'Abrir em um app de assinatura',
    connectionLink: 'o link de conexão',
    hideQr: 'Ocultar QR code',
    showQr: 'Mostrar QR code',
    credential: 'Ou use um bunker ou sua chave secreta',
    credentialPlaceholder: 'bunker://..., name@domain, nsec1... ou ncryptsec1...',
    passwordLabel: 'Senha do ncryptsec',
    keyStays: 'A chave fica neste navegador e nunca é enviada. Saia para removê-la.',
    waitingForBunker: 'Seu bunker ainda não respondeu. Aprove a solicitação nele ou verifique se ele está online.',
    approve: 'Seu bunker pede que você aprove este site.',
    openApproval: 'Abrir a página de aprovação',
  },

  dashboard: {
    intro:
      'Crie endereços cujos e-mails chegam à sua chave, e remova-os quando quiser. Os administradores deste servidor também podem removê-los.',
    blocked:
      'Os administradores deste servidor bloquearam esta chave: ela não envia e-mails nem cria endereços. Seus endereços continuam recebendo.',
    adminEmpty:
      'Nenhum endereço entrega e-mails à sua chave ainda. Adicione um na página de um domínio, ou abra um domínio a todos.',
    quotas: {
      title: 'Limites neste servidor',
      addressesPerHour: (limit: number) => `${count(limit, 'novo endereço', 'novos endereços')} por hora`,
      recipientsPerDay: (limit: number) =>
        `${count(limit, 'destinatário', 'destinatários')} por dia para os e-mails que você envia`,
      addressesPerIpPerHour: (limit: number) =>
        `${count(limit, 'novo endereço', 'novos endereços')} por hora a partir de um mesmo endereço IP, somando todas as chaves`,
      recipientsPerIpPerHour: (limit: number) =>
        `${count(limit, 'destinatário', 'destinatários')} por hora para os e-mails enviados de um mesmo endereço IP, somando todas as chaves`,
    },
  },

  privateServer: {
    title: 'Este servidor é privado',
    text: 'Quem distribui os endereços é o administrador. Envie seu npub para ele para receber um.',
  },

  joinRequest: {
    title: 'Os endereços que você cria só recebem',
    text: 'Para enviar a partir deles e do seu endereço npub, peça a um membro ou a um administrador deste servidor que convide você, e passe seu npub para ele.',
    label:
      'Ou faça a solicitação aqui, depois de criar um endereço: conte aos administradores quem você é e para quem quer escrever.',
    submit: 'Enviar solicitação',
    submitting: 'Enviando',
    waiting: (when: string) =>
      `Você enviou sua solicitação aos administradores ${when}. Você receberá um e-mail se eles aceitarem.`,
    refused: 'Os administradores recusaram sua solicitação. Um membro ainda pode convidar você.',
    tried: (when: string) =>
      `Você tentou enviar um e-mail ${when}, então uma solicitação foi enviada aos administradores. Você receberá um e-mail se eles aceitarem.`,
    triedRefused:
      'Você tentou enviar um e-mail, e os administradores não aceitaram você. Você ainda pode escrever para eles, uma única vez, e um membro ainda pode convidar você.',
    triedLabel: 'Conte aos administradores quem você é e para quem quer escrever.',
  },

  invitations: {
    title: 'Convites',
    note: 'Você é membro: envia e-mails do seu endereço npub e dos endereços que cria, e as pessoas que você convida também. Convide pessoas de confiança: se uma delas abusar do servidor, os administradores podem bloquear você junto com todas as pessoas que você trouxe.',
    invited: (when: string) => `Convidado ${when}`,
    left: (n: number) => (n ? count(n, 'convite restante', 'convites restantes') : 'Nenhum convite restante'),
    waiting: (when: string) => `Você poderá começar a convidar ${when}.`,
    newKey: 'Chave para convidar',
    submit: 'Convidar',
    submitting: 'Convidando',
  },

  connect: {
    title: 'Conectar um domínio',
    intro:
      'Digite um domínio que seja seu. Os e-mails enviados para ele chegarão a você no Nostr Mail assim que os registros DNS dele forem publicados.',
    connecting: 'Conectando',
    submit: 'Conectar domínio',
  },

  domainStatus: {
    unchecked: 'Publique os registros DNS e depois verifique-os',
    noMx: 'Aguardando o registro MX',
    waitingForA: 'Recebendo e-mails, aguardando o registro A',
    waitingForNip05: 'Recebendo e-mails, aguardando _smtp no seu NIP-05',
    waitingForSending: 'Recebendo e-mails, aguardando SPF e DKIM para enviar',
    ok: 'Enviando e recebendo e-mails',
  },

  record: {
    name: (type: string) => `o nome ${type}`,
    value: (type: string) => `o valor ${type}`,
    priority: (priority: number) => `Prioridade ${priority}`,
    found: 'Encontrado:',
    status: { ok: 'Encontrado', missing: 'Ausente', mismatch: 'Valor diferente', error: 'Falha na consulta' },
    unchecked: 'Não verificado',
    optional: 'Opcional',
  },

  domainPage: {
    documentTitle: (domain: string) => `${domain} no Nostr Mail`,
    tabs: { addresses: 'Endereços', dns: 'DNS', settings: 'Configurações' },
    sections: (domain: string) => `Seções de ${domain}`,
    missing: 'Este domínio não está conectado a este servidor.',
    shared: {
      title: 'Para quem o domínio está aberto',
      audiences: {
        admins: 'Só os administradores',
        allowlist: 'Os administradores e a lista de chaves autorizadas',
        everyone: 'Todos',
      },
      note: 'As chaves para as quais você abre o domínio recebem e-mails em npub1...@ no domínio, e criam outros endereços nele se você permitir. A lista de chaves autorizadas é definida nas Configurações da página de Administração. Fechar o domínio de novo mantém os endereços já criados, e os endereços npub das chaves que têm um endereço público.',
      blocked: 'Desative o catch-all primeiro.',
    },
    creating: {
      title: 'Quem pode criar endereços',
      creators: { users: 'Todas as chaves para as quais o domínio está aberto', admins: 'Só os administradores' },
      note: 'Os endereços que as chaves criam para si mesmas aparecem na lista acima, onde você pode removê-los. Nomes como abuse, postmaster e support ficam com os administradores. Se só os administradores criam endereços, as outras chaves têm npub1...@ no domínio e os que já criaram, nada mais.',
    },
    sending: {
      title: 'Quem pode enviar e-mails',
      senders: {
        members: 'Os membros, a lista de chaves autorizadas e os administradores',
        admins: 'Só os administradores',
      },
      note: 'A partir dos endereços que as chaves criam para si mesmas e de npub1...@ no domínio. As chaves que não podem enviar continuam recebendo ali. Um endereço que você dá a uma chave sempre envia, assim como os do catch-all.',
    },
    receive: {
      title: 'Para receber e-mails',
      note: 'O registro MX envia para cá todos os e-mails do domínio. Alguns provedores de DNS querem só a parte do nome antes do seu domínio, como _dmarc, e nada para o próprio domínio.',
    },
    send: {
      title: 'Para enviar e-mails',
      note: 'SPF e DKIM provam que os e-mails do domínio vêm mesmo dele. Se o domínio já tem um registro SPF, adicione o include a ele em vez de publicar um segundo.',
    },
    checking: 'Verificando',
    check: 'Verificar DNS',
    remove: {
      title: 'Remover o domínio',
      effect: (domain: string) =>
        `${domain} deixa de receber e enviar e-mails, e os endereços dele são excluídos. Os e-mails para abuse@${domain} continuam chegando aos administradores deste servidor.`,
      confirm: (domain: string) => `Remover ${domain}?`,
      button: 'Remover domínio',
    },
  },

  catchAll: {
    title: 'Catch-all',
    on: 'ativado',
    off: 'desativado',
    note: 'Um endereço que ainda não existe, como shop@ ou you+news@, é criado como privado no primeiro e-mail que recebe, para a chave que você escolher, e aparece na lista acima. Depois de removido, ele não é criado de novo.',
    blocked: 'Reserve primeiro o domínio aos administradores.',
    key: 'Chave que recebe os e-mails',
    change: 'Trocar a chave',
    turnOn: 'Ativar',
    turnOff: 'Desativar',
  },

  addresses: {
    intro:
      'Os e-mails enviados a um endereço chegam às chaves Nostr para as quais ele aponta, e cada uma delas pode enviar a partir dele. Qualquer pessoa pode descobrir a chave de um endereço público (NIP-05), enquanto um endereço privado a mantém oculta, assim como um endereço com várias chaves. Um endereço desativado descarta os e-mails que recebe sem que o remetente saiba, e ainda pode enviar.',
    createdBy: (key: string) => `${key}, que o criou`,
    deleted: (n: number) => `Endereços excluídos (${n})`,
    deletedNote:
      'Os e-mails para eles são recusados, e ninguém os cria de novo, nem manualmente nem pelo catch-all, até que você os libere.',
    allowing: 'Liberando',
    allowAll: 'Liberar todos',
    allowAgain: 'Liberar de novo',
    private: 'Privado',
    disabled: 'Desativado',
    receiveOnly: 'Só recebimento',
    makePublic: 'Tornar público',
    makePrivate: 'Tornar privado',
    enable: 'Ativar',
    disable: 'Desativar',
    keys: 'Chaves',
    keysNote:
      'Cada chave recebe os e-mails enviados ao endereço e pode enviar a partir dele. Com mais de uma, o endereço é privado: o NIP-05 mostra uma única chave, então os e-mails vindos de apps Nostr precisam passar por este servidor para chegar a todas.',
    newKey: 'Nova chave',
    addKey: 'Adicionar chave',
    removeKey: 'Remover',
    removingKey: 'Removendo',
    counts: (received: number, blocked: number, sent: number) =>
      `${count(received, 'recebido', 'recebidos')}, ${count(blocked, 'bloqueado', 'bloqueados')}, ${count(sent, 'enviado', 'enviados')}`,
    senders: (n: number) => (n ? `Remetentes bloqueados (${n})` : 'Bloquear remetentes'),
    sendersNote:
      'Os e-mails desses remetentes são aceitos e descartados sem que eles sejam avisados, como faz um endereço desativado. Um domínio bloqueia também os subdomínios dele. Cada mensagem é comparada com o campo From e com o remetente do envelope.',
    newSender: 'Remetente para bloquear',
    senderPlaceholder: 'spam@example.com ou example.com',
    block: 'Bloquear',
    blocking: 'Bloqueando',
    unblock: 'Desbloquear',
    unblocking: 'Desbloqueando',
    newAddress: 'Novo endereço',
    namePlaceholder: 'nome',
    nameLength: (n: number) => `No mínimo ${count(n, 'caractere', 'caracteres')}.`,
    deliveredTo: 'Entregue para',
    privateNote: 'Os e-mails continuam chegando, mas ninguém consegue descobrir a chave que os recebe.',
    adding: 'Adicionando',
    add: 'Adicionar endereço',
    addRandom: 'Adicionar um endereço aleatório',
    randomNote: 'O servidor escolhe um nome que ninguém tem, como ribbon_forest042.',
  },

  yourAddresses: {
    withOthers: (others: number) => `sua chave e mais ${others}`,
    given: 'sua chave (endereço gerenciado pelos administradores deste servidor)',
  },

  abuseReport: {
    noSubject: '(sem assunto)',
    from: (sender: string) => `De ${sender}`,
    emptySender: 'um remetente vazio',
    to: (domain: string) => `para abuse@${domain}`,
    hide: 'Ocultar mensagem',
    show: 'Mostrar mensagem',
    download: 'Baixar o .eml',
    confirm: 'Excluir esta denúncia?',
    deleting: 'Excluindo',
    delete: 'Excluir',
    cutShort: 'Cortado aqui: baixe o .eml para ler o resto.',
  },

  domainKey: {
    title: 'Chave do domínio',
    intro: (domain: string) =>
      `Os apps encontram esta chave como _smtp@${domain}. Ela escreve os e-mails que o domínio recebe e abre os que ele envia.`,
    publicKey: 'Chave pública',
    thePublicKey: 'a chave pública',
    hidden: 'Oculta',
    secretKey: 'Chave secreta. Quem a tiver pode ler os e-mails enviados a partir do domínio.',
    theSecretKey: 'a chave secreta',
    hide: 'Ocultar',
    show: 'Mostrar',
    ownKey: 'Usar sua própria chave',
    ownKeyNote: (domain: string) =>
      `Cole o nsec de uma chave criada só para este domínio. O servidor abre todas as mensagens enviadas para a chave e substitui as listas de relays dela. Sua chave substitui a chave atual de ${domain}, então salve antes o nsec atual se precisar dele.`,
    placeholder: 'nsec1...',
    replacing: 'Substituindo',
    submit: 'Usar esta chave',
  },

  nip05: {
    title: 'Para apps Nostr (NIP-05)',
    intro: (domain: string) =>
      `Os apps Nostr buscam os endereços de ${domain}, e a chave _smtp pela qual enviam os e-mails dele, em https://${domain}/.well-known/nostr.json.`,
    hosts: { server: 'Este servidor, por meio de um registro A', owner: 'Meu próprio site' },
    hostLegend: (domain: string) => `Quem serve o NIP-05 de ${domain}`,
    serverAnswers: (domain: string) =>
      `Este servidor responde nesse endereço assim que o registro A apontar para cá, no lugar de qualquer site em ${domain}.`,
    relay:
      'Encaminhe esse caminho para este endereço com um proxy, e não com um redirecionamento, que os clientes NIP-05 ignoram. Assim este servidor responde por todos os endereços do domínio e mantém os privados ocultos.',
    relayAddress: 'o endereço de encaminhamento',
    nginx: 'nginx, no bloco server do domínio',
    caddy: 'Caddy, no bloco do site do domínio',
    withoutRelay: 'Sem encaminhamento',
    staticNote:
      'Adicione estes nomes ao arquivo, servido com Access-Control-Allow-Origin: *, e atualize-o sempre que um endereço mudar. Os endereços privados, e os que têm várias chaves, ficam de fora.',
    names: 'os nomes do nostr.json',
  },

  admin: {
    tabs: {
      domains: 'Domínios',
      requests: 'Solicitações',
      members: 'Membros',
      blocked: 'Chaves bloqueadas',
      quotas: 'Cotas',
      abuse: 'Abuso',
      server: 'Servidor',
      settings: 'Configurações',
    },
    sections: 'Seções da administração',
    noDomain: 'Nenhum domínio conectado ainda.',
    summary: (connected: number, sending: number, addresses: number) =>
      `${count(connected, 'domínio conectado', 'domínios conectados')}, ${sending} enviando e recebendo. ${count(addresses, 'endereço com nome', 'endereços com nome')}.`,
    abuseNote:
      'Os e-mails enviados para abuse@ dos domínios, dos mais recentes aos mais antigos. Uma denúncia que você exclui é excluída para todos os administradores.',
    toFix: (n: number) => count(n, 'registro a corrigir', 'registros a corrigir'),
    allFound: 'Todos os registros encontrados',
    serverHints: {
      host: 'O MX dos domínios conectados. Sem AAAA.',
      ptr: 'Configurado no provedor de hospedagem.',
      spf: 'Incluído no SPF dos domínios conectados.',
      nostr: 'O relay e o servidor Blossom. Um CNAME para o site também funciona.',
    },
    namedAddresses: (n: number) => count(n, 'endereço com nome', 'endereços com nome'),
    sharedWith: { allowlist: 'aberto à lista de chaves autorizadas', everyone: 'aberto a todos' },
  },

  requests: {
    note: 'As chaves que pedem para se tornar membros, ou que tentaram enviar um e-mail sem ser membros, começando pelas que seus membros mais seguem. Uma chave recusada não pode pedir de novo, mas uma que só tentou enviar ainda pode escrever para você uma vez. Você ainda pode adicionar qualquer uma delas em Membros.',
    empty: 'Nenhuma solicitação pendente.',
    followers: (n: number) => `Seguida por ${count(n, 'membro', 'membros')}`,
    addressSince: (when: string) => `Primeiro endereço criado ${when}`,
    noAddress: 'Nenhum endereço criado',
    asked: (when: string) => `Solicitação enviada ${when}`,
    tried: (address: string) => `Tentou enviar um e-mail a partir de ${address} e não escreveu nenhuma mensagem.`,
    triedWhen: (when: string) => `Tentou enviar ${when}`,
    accept: 'Aceitar',
    refuse: 'Recusar',
    more: (n: number) =>
      `Mais ${count(n, 'solicitação', 'solicitações')} de chaves menos seguidas. Responda a estas e recarregue a página para vê-las.`,
  },

  members: {
    note: 'Um membro envia e-mails do seu endereço npub e dos endereços que cria, e convida outras pessoas dentro das cotas. As outras chaves só enviam a partir dos endereços que você der a elas, exceto as da lista escolhida nas configurações. Um membro bloqueado volta assim que você desbloquear a chave dele.',
    empty: 'Nenhum membro ainda.',
    invitedBy: (npub: string, when: string) => `Convidado por ${npub} ${when}`,
    broughtIn: (n: number) => `Trouxe ${count(n, 'membro', 'membros')}`,
    blocked: 'Bloqueado',
    blockBranch: 'Bloquear o ramo',
    confirmBranch: (n: number) =>
      n < 2
        ? 'Bloquear esta chave e o membro que ela trouxe?'
        : `Bloquear esta chave e os ${n} membros que ela trouxe, direta ou indiretamente?`,
    newKey: 'Chave para adicionar',
    submit: 'Adicionar membro',
    submitting: 'Adicionando',
  },

  keySearch: {
    label: 'Buscar uma chave',
    notFound: 'Nenhuma chave corresponde a esta busca.',
    more: (n: number) => `Use a busca para encontrar ${count(n, 'outra chave', 'outras chaves')}.`,
  },

  blockedKeys: {
    note: 'Uma chave bloqueada não envia e-mails nem cria endereços. Os endereços que ela tem continuam recebendo.',
    empty: 'Nenhuma chave bloqueada.',
    blocked: (when: string) => `Bloqueada ${when}`,
    newKey: 'Chave para bloquear',
    submit: 'Bloquear chave',
  },

  quotas: {
    names: {
      minNameLength: 'Tamanho mínimo do nome de um endereço',
      addressesPerHour: 'Endereços criados por hora',
      recipientsPerDay: 'Destinatários por chave por dia',
      addressesPerIpPerHour: 'Endereços criados por hora a partir de um mesmo endereço IP',
      recipientsPerIpPerHour: 'Destinatários por hora a partir de um mesmo endereço IP',
      invitations: 'Convites por membro',
      daysBeforeInviting: 'Dias antes de poder convidar',
      requestsPerIpPerHour: 'Solicitações de adesão por hora a partir de um mesmo endereço IP',
    },
    notes: {
      minNameLength:
        'Em caracteres, para os nomes que as chaves escolhem. Nomes mais curtos só vêm dos administradores. Os nomes aleatórios, o catch-all e os endereços existentes não estão sujeitos a esse limite.',
      addressesPerHour:
        'Por chave, e pelo catch-all de cada domínio, na última hora, incluindo os endereços excluídos. Quando um catch-all atinge o limite, os e-mails para endereços desconhecidos do domínio dele são recusados.',
      recipientsPerDay:
        'Nas últimas 24 horas, somando todos os endereços da chave. Um e-mail que ultrapassaria o limite não é enviado.',
      addressesPerIpPerHour:
        'Na última hora, somando todas as chaves, incluindo os endereços excluídos. Endereços IPv6 contam por /64. A contagem fica na memória: nenhum endereço IP é armazenado, e reiniciar o servidor a zera.',
      recipientsPerIpPerHour:
        'Os destinatários dos e-mails enviados pelo relay deste servidor na última hora, somando todas as chaves. Um e-mail que ultrapassaria o limite espera, e o cliente o envia de novo mais tarde. Endereços IPv6 contam por /64, e a contagem fica só na memória.',
      invitations: 'No total, incluindo os membros bloqueados. Com 0, só os administradores trazem membros.',
      daysBeforeInviting:
        'Quanto tempo um novo membro espera antes do primeiro convite, para que ninguém monte uma cadeia de contas falsas em um dia.',
      requestsPerIpPerHour:
        'Somando todas as chaves. Uma chave que tenta enviar sem ser membro também faz uma solicitação. Com 0, ninguém pode fazer solicitações. Endereços IPv6 contam por /64, e a contagem fica só na memória.',
    },
    serverTitle: 'Cotas do servidor',
    serverNote:
      'Valem para todas as chaves, exceto as dos administradores, e para o catch-all de cada domínio. Um campo vazio significa sem limite.',
    noLimit: 'Sem limite',
  },

  settings: {
    receivedSize: {
      title: 'Tamanho máximo das mensagens recebidas',
      note: 'Os e-mails de outros servidores acima deste tamanho são recusados na chegada. Os anexos crescem um terço ao serem codificados: o Gmail e o Outlook enviam mensagens de cerca de 35 MB.',
      label: 'Tamanho máximo das mensagens recebidas, em MB',
      unit: 'MB',
    },
    sentSize: {
      title: 'Tamanho máximo das mensagens enviadas',
      note: 'Os e-mails acima deste tamanho não são enviados quando um cliente os entrega. O Gmail permite que seus usuários anexem 25 MB, cerca de 34 MB depois de codificados. Os servidores dos destinatários têm o próprio limite.',
      label: 'Tamanho máximo das mensagens enviadas, em MB',
      unit: 'MB',
    },
    blobStorage: {
      title: 'Armazenamento de blobs',
      note: 'Os uploads para o servidor Blossom integrado são recusados quando os blobs que ele guarda chegam juntos a este tamanho. Um blob é apagado logo depois do envio do e-mail dele, ou um dia depois do upload. Mantenha este valor bem acima do tamanho máximo das mensagens enviadas.',
      label: 'Armazenamento de blobs, em MB',
      unit: 'MB',
    },
    blossom: {
      title: 'Servidores Blossom',
      note: 'Atribuídos aos novos domínios para os e-mails recebidos grandes demais para um gift wrap, e usados pela própria chave do servidor. Os domínios conectados mantêm os deles. Os e-mails que os domínios enviam passam pelo servidor Blossom integrado.',
    },
    indexerRelays: {
      title: 'Relays indexadores',
      note: 'Onde o servidor busca os relays e os servidores Blossom de outras chaves, e onde as chaves de domínio publicam as listas delas. Salvar publica de novo as listas de todas as chaves de domínio.',
    },
    dnsbl: {
      title: 'Listas de bloqueio DNS',
      note: 'Os e-mails de um servidor listado nessas zonas são recusados na chegada, exceto as reclamações para abuse@. O Spamhaus recusa consultas que passam por resolvedores públicos: indique um resolvedor seu em DNS_SERVERS, ou use a zona de uma chave Spamhaus DQS, como suachave.zen.dq.spamhaus.net. Deixe vazio para não consultar nenhuma.',
    },
    requestWatchers: {
      title: 'Chaves avisadas das solicitações de adesão',
      note: 'Os administradores recebem um e-mail, e uma notificação no Nmail, a cada solicitação para se tornar membro. Adicione os npubs de outras chaves para avisá-las também, dez no máximo: elas veem o npub, um endereço e a mensagem da chave que faz a solicitação, mas não ganham acesso de administrador. Deixe vazio para avisar só os administradores.',
    },
    allowlist: {
      title: 'Lista de chaves autorizadas',
      note: 'As chaves desta lista enviam e-mails como os membros, sem convite, mas não convidam ninguém. Digite o endereço https:// de um arquivo de texto com um npub ou uma chave pública hex por linha. O servidor lê o arquivo ao salvar e depois a cada hora, e mantém a última cópia quando não consegue. Uma chave que você bloqueia, ou cuja solicitação você recusou, não envia. Deixe vazio para não usar nenhuma lista.',
    },
    onePerLine: (title: string) => `${title}, um por linha`,
  },

  errors: {
    codes: {
      invalid_domain: 'Digite um nome de domínio, como example.com.',
      domain_not_found: 'Este domínio não está mais conectado a este servidor. Recarregue a página.',
      invalid_local_part: 'Use letras, números, pontos, hifens e sublinhados, com no máximo 64 caracteres.',
      reserved_local_part: 'Este nome é reservado.',
      local_part_too_short:
        'Este nome é curto demais. Escolha um mais longo, ou peça este a um administrador deste servidor.',
      invalid_pubkey: 'Digite um npub ou uma chave pública hex.',
      invalid_pubkeys: 'Digite um npub ou uma chave pública hex.',
      too_many_pubkeys: 'Um endereço tem no máximo 50 chaves. Remova uma primeiro.',
      address_not_found: 'Este endereço não existe mais. Recarregue a página.',
      address_taken: 'Este endereço já está em uso. Escolha outro nome.',
      address_deleted:
        'Este endereço foi excluído. Um administrador deste servidor precisa liberá-lo de novo antes que alguém possa criá-lo.',
      deleted_address_not_found: 'Este endereço não está mais excluído. Recarregue a página.',
      domain_not_shared: 'Este domínio não permite mais que sua chave crie endereços. Recarregue a página.',
      invalid_shared: 'O servidor não entendeu esta alteração. Recarregue a página.',
      invalid_creating: 'O servidor não entendeu esta alteração. Recarregue a página.',
      invalid_sending: 'O servidor não entendeu esta alteração. Recarregue a página.',
      domain_shared: 'Este domínio está aberto a outras chaves. Reserve-o primeiro aos administradores.',
      domain_catch_all: 'O catch-all está ativado. Desative-o primeiro.',
      invalid_nsec: 'Digite uma chave secreta que comece com nsec1.',
      admin_key: 'Esta chave é de um administrador deste servidor. Use outra.',
      key_in_use: 'Outro domínio já usa esta chave.',
      not_admin: 'Esta chave não é de um administrador deste servidor. Adicione o npub dela a ADMIN_PUBKEYS.',
      key_blocked: 'Os administradores deste servidor bloquearam esta chave.',
      not_member: 'Só os membros deste servidor convidam outras pessoas.',
      already_member: 'Esta chave já é membro.',
      invitation_too_early:
        'Você se tornou membro há muito pouco tempo para convidar alguém. Tente novamente mais tarde.',
      invitation_limit: 'Você não tem mais convites.',
      invalid_message: 'Escreva uma mensagem de no máximo 500 caracteres.',
      no_address: 'Crie um endereço primeiro e depois faça a solicitação.',
      already_requested: 'Você já fez uma solicitação. Recarregue a página.',
      request_ip_quota: 'Muitas solicitações vieram do seu endereço IP na última hora. Tente novamente mais tarde.',
      request_not_found: 'Esta solicitação já foi respondida. Recarregue a página.',
      blocked_key_not_found: 'Esta chave não está mais bloqueada. Recarregue a página.',
      abuse_report_not_found: 'Esta denúncia não existe mais. Recarregue a página.',
      invalid_max_received_message_bytes: 'Digite um tamanho entre 1 e 1024 MB.',
      invalid_max_sent_message_bytes: 'Digite um tamanho entre 1 e 1024 MB.',
      invalid_max_blob_storage_bytes: 'Digite um tamanho entre 1 MB e 1 TB.',
      invalid_blossom_servers: 'Digite pelo menos uma URL https:// de um servidor público, uma por linha.',
      invalid_indexer_relays: 'Digite pelo menos uma URL wss:// de um relay público, uma por linha.',
      invalid_dnsbl_zones: 'Digite no máximo cinco nomes de zona, como zen.spamhaus.org, um por linha.',
      invalid_request_watchers: 'Digite no máximo dez npubs ou chaves públicas hex, um por linha.',
      invalid_allowlist_url: 'Digite o endereço https:// de um arquivo público.',
      unreadable_allowlist:
        'Nenhuma chave encontrada neste endereço. Precisa ser um arquivo de texto com um npub ou uma chave pública hex por linha.',
      invalid_quotas: 'Digite números inteiros, ou deixe um campo vazio.',
      address_rate_quota:
        'Você já criou o máximo de endereços que este servidor permite em uma hora. Tente novamente mais tarde.',
      address_ip_quota:
        'O máximo de endereços que este servidor permite em uma hora já foi criado a partir do seu endereço IP. Tente novamente mais tarde.',
      invalid_sender: 'Digite um endereço, como spam@example.com, ou um domínio, como example.com.',
      blocked_senders_limit:
        'Este endereço já bloqueia o máximo de remetentes possível. Desbloqueie um primeiro, ou bloqueie o domínio deles.',
      blocked_sender_not_found: 'Este remetente não está mais bloqueado. Recarregue a página.',
      no_extension: 'Nenhuma extensão Nostr encontrada neste navegador.',
      invalid_bunker: 'Digite um link bunker://, o endereço name@domain do seu bunker, um nsec ou um ncryptsec.',
      bunker_canceled: 'Você cancelou a solicitação antes de seu bunker responder.',
      bunker_unreachable: 'Não foi possível acessar seu bunker pelos relays dele. Tente novamente.',
      stale_event:
        'Esta assinatura tem mais de 10 minutos, ou o relógio deste dispositivo está errado. Tente novamente.',
      nostr_connect_closed: 'Os relays fecharam a conexão. Mostre o QR code de novo.',
      invalid_secret_key: 'Digite uma chave secreta que comece com nsec1 ou ncryptsec1.',
      wrong_password: 'Esta senha não abre este ncryptsec.',
      account_signed_out: 'Esta conta foi desconectada em outra aba. Entre com ela de novo.',
    },
    signatureRefused: (code: string) => `O servidor recusou a assinatura (${code}).`,
    status: (status: number, code: string) => `O servidor respondeu ${status} (${code}).`,
    unreachable: 'Não foi possível acessar o servidor.',
  },
}

export default ptBR
