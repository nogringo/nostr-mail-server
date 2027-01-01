import type { Messages } from './en'

const gap = (text: string) => (/^\w/.test(text) ? ' ' : '')

const zh: Messages = {
  language: '中文',
  languageMenu: (language: string) => `语言：${language}`,
  exampleDomain: 'yourdomain.com',

  pages: {
    index: {
      title: 'Nostr Mail，为您的 npub 配一个邮箱地址',
      description: '为您的 Nostr 密钥创建邮箱地址，并在 Nostr Mail 中阅读和发送它们的邮件。',
    },
    dashboard: {
      title: '您在 Nostr Mail 上的地址',
      description: '送达您 Nostr 密钥的邮箱地址。',
    },
    connect: {
      title: '将域名连接到 Nostr Mail',
      description: '将域名连接到此 Nostr Mail 服务器。',
    },
    domain: {
      title: 'Nostr Mail 上的域名',
      description: '连接到 Nostr Mail 的域名的地址、DNS 记录和设置。',
    },
    admin: {
      title: 'Nostr Mail 管理',
      description: '此 Nostr Mail 服务器的域名、成员申请、成员、配额、滥用举报和设置。',
    },
  },

  common: {
    signIn: '登录',
    cancel: '取消',
    yourAddresses: '您的地址',
    yourKey: '您的密钥',
    yourNpub: '您的 npub',
    deliveredTo: (to: string) => `送达至${gap(to)}${to}`,
    noReport: '暂无举报。',
    checked: (when: string) => `${when}已检查`,
    justNow: '刚刚',
    loading: '加载中',
    saving: '保存中',
    save: '保存',
    remove: '移除',
    removing: '移除中',
    domain: '域名',
  },

  copy: {
    action: '复制',
    done: '已复制',
    failed: '复制失败',
    label: (what: string) => `复制${gap(what)}${what}`,
  },

  landing: {
    title: '为您的 npub 配一个邮箱地址。',
    intro:
      '用您的 Nostr 密钥登录并创建地址：一个给联系人，其他的给要求填写邮箱的网站。这些地址的邮件会送到您的 Nostr Mail，有成员邀请您之后，您也可以用它们发送邮件。',
    getAddress: '获取地址',
    getApp: '获取 Nostr Mail',
    caption:
      '您的 npub 本身就是一个地址，您还可以创建其他地址。它们都能接收邮件，在本服务器的成员邀请您之后也都能发送邮件。公开地址同时是您的 NIP-05 标识符，私密地址则会隐藏您的密钥。',
    how: '使用方法',
    steps: [
      {
        title: '用您的 Nostr 密钥登录',
        text: '使用浏览器扩展、签名应用或 bunker。无需注册账户，也无需设置密码。',
      },
      {
        title: '创建地址',
        text: '自己选一个名称，或为不信任的网站使用随机名称。您可以随时停用或移除地址，或屏蔽它的发件人。',
      },
      {
        title: '在 Nostr Mail 中阅读和发送邮件',
        text: '发往该地址的邮件通过 Nostr 送达您的密钥。有成员邀请您之后，您从该地址发出的邮件会以其域名签名，因此收件方会信任它们。',
      },
    ],
    selfHost: '拥有域名？自己运行这个服务器，然后连接您的域名。',
    source: '源代码',
  },

  app: {
    subtitle: { addresses: '您的 npub 邮箱', admin: '管理' },
    signIn: {
      addresses: {
        title: '用您的 Nostr 密钥登录',
        intro: '您创建的地址会送达此密钥：以后请用同一个密钥登录来管理它们。',
      },
      admin: {
        title: '服务器管理员',
        intro: '使用 ADMIN_PUBKEYS 中列出的密钥登录，以管理本服务器的域名和设置。',
      },
    },
    nav: '站点',
    admin: '管理',
    addAccount: '添加账户',
    addAccountIntro: '用另一个密钥登录。每个页面顶部的菜单可以在您的账户之间切换。',
  },

  account: {
    methods: { extension: '浏览器扩展', bunker: '远程签名器', key: '私钥' },
    menu: '账户',
    signedInAs: '当前账户',
    switchTo: '切换到',
    switching: '切换中',
    signOut: '退出登录',
    signingOut: '正在退出',
  },

  signIn: {
    connecting: '连接中',
    unlocking: '解锁中',
    withExtension: '使用浏览器扩展登录',
    waitingForExtension: '正在等待扩展',
    noExtension: '此浏览器中没有找到 Nostr 扩展。',
    signerApp: '或使用签名应用',
    qrTitle: '用于连接签名应用的二维码',
    scan: '用 Amber 或其他 NIP-46 签名器扫描，然后批准连接。',
    openInApp: '在签名应用中打开',
    connectionLink: '连接链接',
    hideQr: '隐藏二维码',
    showQr: '显示二维码',
    credential: '或使用 bunker 或您的私钥',
    credentialPlaceholder: 'bunker://..., name@domain, nsec1... 或 ncryptsec1...',
    passwordLabel: 'ncryptsec 的密码',
    keyStays: '密钥保存在此浏览器中，绝不会被发送出去。退出登录即可将其清除。',
    waitingForBunker: '您的 bunker 尚未响应。请在其中批准请求，或检查它是否在线。',
    approve: '您的 bunker 请求您批准此网站。',
    openApproval: '打开批准页面',
  },

  dashboard: {
    intro: '创建送达您密钥的地址，并随时移除它们。本服务器的管理员也可以移除它们。',
    blocked: '本服务器的管理员已屏蔽此密钥：它不能发送邮件，也不能创建地址。您的地址仍会接收邮件。',
    adminEmpty: '还没有送达您密钥的地址。请在某个域名的页面上添加，或将某个域名向所有人开放。',
    quotas: {
      title: '本服务器的限制',
      addressesPerHour: (limit: number) => `每小时 ${limit} 个新地址`,
      recipientsPerDay: (limit: number) => `您发送的邮件每天 ${limit} 位收件人`,
      addressesPerIpPerHour: (limit: number) => `同一 IP 地址每小时 ${limit} 个新地址，所有密钥合计`,
      recipientsPerIpPerHour: (limit: number) => `同一 IP 地址发出的邮件每小时 ${limit} 位收件人，所有密钥合计`,
    },
  },

  privateServer: {
    title: '本服务器是私有的',
    text: '地址由其管理员分配。把您的 npub 发给管理员即可获得一个。',
  },

  joinRequest: {
    title: '您创建的地址只能接收邮件',
    text: '要从这些地址以及您的 npub 地址发送邮件，请让本服务器的成员或管理员邀请您，并把您的 npub 告诉他们。',
    label: '也可以在创建地址后在此申请：告诉管理员您是谁，以及您想给谁写信。',
    submit: '发送申请',
    submitting: '发送中',
    waiting: (when: string) => `${when}您向管理员提出了申请。如果他们接受，您会收到一封邮件。`,
    refused: '管理员拒绝了您的申请。成员仍然可以邀请您。',
    tried: (when: string) => `${when}您尝试发送邮件，系统因此已请管理员让您加入。如果他们接受，您会收到一封邮件。`,
    triedRefused: '您尝试发送过邮件，但管理员没有让您加入。您仍然可以给他们写一次信，成员也仍然可以邀请您。',
    triedLabel: '告诉管理员您是谁，以及您想给谁写信。',
  },

  invitations: {
    title: '邀请',
    note: '您是成员：您可以从您的 npub 地址和您创建的地址发送邮件，您邀请的人也可以。请只邀请您信任的人：如果其中有人滥用本服务器，管理员可以把您连同您带入的所有人一起屏蔽。',
    invited: (when: string) => `${when}受邀`,
    left: (n: number) => (n ? `还剩 ${n} 个邀请名额` : '没有剩余的邀请名额'),
    waiting: (when: string) => `${when}您即可开始邀请。`,
    newKey: '要邀请的密钥',
    submit: '邀请',
    submitting: '邀请中',
  },

  connect: {
    title: '连接域名',
    intro: '输入您拥有的域名。发布其 DNS 记录后，发往该域名的邮件会送到您的 Nostr Mail。',
    connecting: '连接中',
    submit: '连接域名',
  },

  domainStatus: {
    unchecked: '请发布 DNS 记录，然后检查',
    noMx: '等待 MX 记录',
    waitingForA: '可接收邮件，等待 A 记录',
    waitingForNip05: '可接收邮件，等待您的 NIP-05 中的 _smtp',
    waitingForSending: '可接收邮件，等待 SPF 和 DKIM 以发送邮件',
    ok: '可收发邮件',
  },

  record: {
    name: (type: string) => `${type} 名称`,
    value: (type: string) => `${type} 值`,
    priority: (priority: number) => `优先级 ${priority}`,
    found: '当前值：',
    status: { ok: '已找到', missing: '缺失', mismatch: '值不同', error: '查询失败' },
    unchecked: '未检查',
    optional: '可选',
  },

  domainPage: {
    documentTitle: (domain: string) => `Nostr Mail 上的 ${domain}`,
    tabs: { addresses: '地址', dns: 'DNS', settings: '设置' },
    sections: (domain: string) => `${domain} 的各个部分`,
    missing: '此域名未连接到本服务器。',
    shared: {
      title: '域名向谁开放',
      audiences: {
        admins: '仅管理员',
        allowlist: '管理员和允许名单中的密钥',
        everyone: '所有人',
      },
      note: '您向其开放该域名的密钥可以在该域名的 npub1...@ 收到邮件，并在您允许时创建其他地址。允许名单在管理页面的“设置”中指定。改回仅管理员后，已创建的地址会保留，拥有公开地址的密钥的 npub 地址也会保留。',
      blocked: '请先关闭 Catch-all。',
    },
    creating: {
      title: '谁可以创建地址',
      creators: { users: '域名向其开放的所有密钥', admins: '仅管理员' },
      note: '密钥为自己创建的地址会显示在上方列表中，您可以在那里移除它们。abuse、postmaster、support 等名称保留给管理员。如果仅管理员可以创建地址，其他密钥只有该域名的 npub1...@ 和已创建的地址。',
    },
    sending: {
      title: '谁可以发送邮件',
      senders: { members: '成员、允许名单中的密钥和管理员', admins: '仅管理员' },
      note: '适用于密钥为自己创建的地址，以及该域名的 npub1...@。不能发送的密钥仍可在那里接收邮件。您分配给密钥的地址始终可以发送，Catch-all 的地址也一样。',
    },
    receive: {
      title: '接收邮件',
      note: 'MX 记录会把该域名的所有邮件发送到这里。有些 DNS 服务商只要求填写名称中您的域名之前的部分（例如 _dmarc），域名本身则留空。',
    },
    send: {
      title: '发送邮件',
      note: 'SPF 和 DKIM 证明来自该域名的邮件确实由它发出。如果该域名已有 SPF 记录，请把 include 加进去，不要再发布第二条。',
    },
    checking: '检查中',
    check: '检查 DNS',
    remove: {
      title: '移除域名',
      effect: (domain: string) =>
        `${domain} 将停止收发邮件，其地址会被删除。发往 abuse@${domain} 的邮件仍会送达本服务器的管理员。`,
      confirm: (domain: string) => `移除 ${domain}？`,
      button: '移除域名',
    },
  },

  catchAll: {
    title: 'Catch-all',
    on: '已开启',
    off: '已关闭',
    note: '尚不存在的地址（例如 shop@ 或 you+news@）会在收到第一封邮件时为您选择的密钥创建，设为私密，并显示在上方列表中。移除后不会再次创建。',
    blocked: '请先将域名改为仅向管理员开放。',
    key: '接收邮件的密钥',
    change: '更换密钥',
    turnOn: '开启',
    turnOff: '关闭',
  },

  addresses: {
    intro:
      '发往某个地址的邮件会送达它指向的 Nostr 密钥，每个密钥都可以从该地址发送邮件。任何人都能查到公开地址的密钥（NIP-05），私密地址则会将其隐藏，有多个密钥的地址也是如此。已停用的地址会丢弃收到的邮件，发件人不会察觉，但它仍可发送邮件。',
    createdBy: (key: string) => `${key}（创建者）`,
    deleted: (n: number) => `已删除的地址（${n}）`,
    deletedNote: '发往这些地址的邮件会被拒收。在您允许之前，任何人都无法再次创建它们，无论是手动还是通过 Catch-all。',
    allowing: '允许中',
    allowAll: '全部允许',
    allowAgain: '重新允许',
    private: '私密',
    disabled: '已停用',
    receiveOnly: '仅接收',
    makePublic: '设为公开',
    makePrivate: '设为私密',
    enable: '启用',
    disable: '停用',
    keys: '密钥',
    keysNote:
      '每个密钥都会收到发往该地址的邮件，并可以从该地址发送邮件。有多个密钥时，该地址为私密地址：NIP-05 只显示一个密钥，因此来自 Nostr 应用的邮件必须经过本服务器才能送达所有密钥。',
    newKey: '新密钥',
    addKey: '添加密钥',
    removeKey: '移除',
    removingKey: '移除中',
    counts: (received: number, blocked: number, sent: number) =>
      `收到 ${received} 封，屏蔽 ${blocked} 封，发出 ${sent} 封`,
    senders: (n: number) => (n ? `已屏蔽的发件人（${n}）` : '屏蔽发件人'),
    sendersNote:
      '来自这些发件人的邮件会被接收后丢弃，不会通知对方，与已停用的地址相同。屏蔽一个域名也会屏蔽其子域名。每封邮件都会按其 From 字段和信封发件人进行比对。',
    newSender: '要屏蔽的发件人',
    senderPlaceholder: 'spam@example.com 或 example.com',
    block: '屏蔽',
    blocking: '屏蔽中',
    unblock: '取消屏蔽',
    unblocking: '正在取消屏蔽',
    newAddress: '新地址',
    namePlaceholder: '名称',
    nameLength: (n: number) => `至少 ${n} 个字符。`,
    deliveredTo: '送达至',
    privateNote: '邮件照常送达，但没有人能查到接收它的密钥。',
    adding: '添加中',
    add: '添加地址',
    addRandom: '添加随机地址',
    randomNote: '服务器会挑选一个无人使用的名称，例如 ribbon_forest042。',
  },

  yourAddresses: {
    withOthers: (others: number) => `您的密钥和另外 ${others} 个密钥`,
    given: '您的密钥，由本服务器的管理员管理',
  },

  abuseReport: {
    noSubject: '（无主题）',
    from: (sender: string) => `发件人：${sender}`,
    emptySender: '空发件人',
    to: (domain: string) => `收件人：abuse@${domain}`,
    hide: '隐藏邮件',
    show: '显示邮件',
    download: '下载 .eml',
    confirm: '删除此举报？',
    deleting: '删除中',
    delete: '删除',
    cutShort: '内容在此截断：请下载 .eml 查看其余部分。',
  },

  domainKey: {
    title: '域名密钥',
    intro: (domain: string) => `应用通过 _smtp@${domain} 找到此密钥。该域名收到的邮件由它写入，发出的邮件由它打开。`,
    publicKey: '公钥',
    thePublicKey: '公钥',
    hidden: '已隐藏',
    secretKey: '私钥。持有它的人可以读取从该域名发出的邮件。',
    theSecretKey: '私钥',
    hide: '隐藏',
    show: '显示',
    ownKey: '使用您自己的密钥',
    ownKeyNote: (domain: string) =>
      `粘贴一个专为此域名创建的密钥的 nsec。服务器会打开发给该密钥的每一条消息，并替换它的中继列表。您的密钥将替换 ${domain} 当前的密钥，如有需要，请先保存当前的 nsec。`,
    placeholder: 'nsec1...',
    replacing: '替换中',
    submit: '使用此密钥',
  },

  nip05: {
    title: '供 Nostr 应用使用（NIP-05）',
    intro: (domain: string) =>
      `Nostr 应用会在 https://${domain}/.well-known/nostr.json 查询 ${domain} 的地址，以及用来发送其邮件的 _smtp 密钥。`,
    hosts: { server: '本服务器，通过 A 记录', owner: '我自己的网站' },
    hostLegend: (domain: string) => `谁为 ${domain} 提供 NIP-05`,
    serverAnswers: (domain: string) => `A 记录指向这里后，由本服务器响应该路径，取代 ${domain} 上的任何网站。`,
    relay:
      '请用反向代理把该路径转发到这个地址，不要用重定向，NIP-05 客户端会忽略重定向。这样本服务器会为该域名的每个地址作出响应，并隐藏私密地址。',
    relayAddress: '转发地址',
    nginx: 'nginx，写在该域名的 server 块中',
    caddy: 'Caddy，写在该域名的站点块中',
    withoutRelay: '不使用转发',
    staticNote:
      '把这些名称加入该文件，以 Access-Control-Allow-Origin: * 提供，并在地址变化时更新它。私密地址以及有多个密钥的地址不会列入其中。',
    names: 'nostr.json 名称',
  },

  admin: {
    tabs: {
      domains: '域名',
      requests: '申请',
      members: '成员',
      blocked: '已屏蔽密钥',
      quotas: '配额',
      abuse: '滥用举报',
      server: '服务器',
      settings: '设置',
    },
    sections: '管理页面的各个部分',
    noDomain: '尚未连接任何域名。',
    summary: (connected: number, sending: number, addresses: number) =>
      `已连接 ${connected} 个域名，其中 ${sending} 个可收发邮件。${addresses} 个命名地址。`,
    abuseNote: '发往各域名 abuse@ 的邮件，最新的在前。您删除的举报，所有管理员那里都会一并删除。',
    toFix: (n: number) => `${n} 条记录待修复`,
    allFound: '所有记录均已找到',
    serverHints: {
      host: '已连接域名的 MX。不设 AAAA。',
      ptr: '在主机服务商处设置。',
      spf: '已包含在已连接域名的 SPF 中。',
      nostr: '中继和 Blossom 服务器。指向本网站的 CNAME 也可以。',
    },
    namedAddresses: (n: number) => `${n} 个命名地址`,
    sharedWith: { allowlist: '向允许名单开放', everyone: '向所有人开放' },
  },

  requests: {
    note: '申请成为成员的密钥，以及不是成员却尝试发送邮件的密钥，按您的成员关注人数从多到少排列。被拒绝的密钥不能再次申请，但只尝试过发送的密钥仍可给您写一次信。您仍然可以在「成员」中添加其中任何一个。',
    empty: '没有待处理的申请。',
    followers: (n: number) => `被 ${n} 位成员关注`,
    addressSince: (when: string) => `${when}创建了第一个地址`,
    noAddress: '尚未创建地址',
    asked: (when: string) => `${when}提出申请`,
    tried: (address: string) => `曾尝试从 ${address} 发送邮件，未留言。`,
    triedWhen: (when: string) => `${when}尝试发送`,
    accept: '接受',
    refuse: '拒绝',
    more: (n: number) => `还有 ${n} 条关注较少的申请。处理完这些申请后刷新页面即可看到。`,
  },

  members: {
    note: '成员可以从其 npub 地址和自己创建的地址发送邮件，并可在配额内邀请他人。其他密钥只能从您分配给它们的地址发送邮件，设置中所选名单里的密钥除外。取消屏蔽其密钥后，被屏蔽的成员会恢复成员身份。',
    empty: '还没有成员。',
    invitedBy: (npub: string, when: string) => `${when}由 ${npub} 邀请`,
    broughtIn: (n: number) => `带入了 ${n} 位成员`,
    blocked: '已屏蔽',
    blockBranch: '屏蔽整个分支',
    confirmBranch: (n: number) => `屏蔽此密钥以及它直接或间接带入的 ${n} 位成员？`,
    newKey: '要添加的密钥',
    submit: '添加成员',
    submitting: '添加中',
  },

  keySearch: {
    label: '搜索密钥',
    notFound: '没有与此搜索匹配的密钥。',
    more: (n: number) => `还有 ${n} 个密钥可通过搜索找到。`,
  },

  blockedKeys: {
    note: '被屏蔽的密钥不能发送邮件，也不能创建地址。它已有的地址仍会接收邮件。',
    empty: '没有被屏蔽的密钥。',
    blocked: (when: string) => `${when}被屏蔽`,
    newKey: '要屏蔽的密钥',
    submit: '屏蔽密钥',
  },

  quotas: {
    names: {
      minNameLength: '地址名称的最短长度',
      addressesPerHour: '每小时创建的地址数',
      recipientsPerDay: '每个密钥每天的收件人数',
      addressesPerIpPerHour: '同一 IP 地址每小时创建的地址数',
      recipientsPerIpPerHour: '同一 IP 地址每小时的收件人数',
      invitations: '每位成员的邀请数',
      daysBeforeInviting: '开始邀请前的天数',
      requestsPerIpPerHour: '同一 IP 地址每小时的成员申请数',
    },
    notes: {
      minNameLength:
        '以字符计，适用于密钥自选的名称。更短的名称只能由管理员分配。随机名称、Catch-all 和已有地址不受此限制。',
      addressesPerHour:
        '按单个密钥以及单个域名的 Catch-all 分别统计最近一小时，包括已删除的地址。Catch-all 达到上限后，发往其域名下未知地址的邮件会被拒收。',
      recipientsPerDay: '统计最近 24 小时内该密钥所有地址发出的邮件。会超出上限的邮件不会被发送。',
      addressesPerIpPerHour:
        '统计最近一小时内所有密钥的合计，包括已删除的地址。IPv6 地址按 /64 计算。计数只保存在内存中：不存储任何 IP 地址，重启后清零。',
      recipientsPerIpPerHour:
        '最近一小时内通过本服务器中继发送的邮件的收件人，所有密钥合计。会超出上限的邮件将等待，由客户端稍后重新发送。IPv6 地址按 /64 计算，计数只保存在内存中。',
      invitations: '累计数量，包括已被屏蔽的成员。设为 0 时，只有管理员可以带入成员。',
      daysBeforeInviting: '新成员发出第一个邀请前需要等待的时间，以免有人在一天之内建起一串假账户。',
      requestsPerIpPerHour:
        '所有密钥合计。非成员的密钥尝试发送邮件时也会提出申请。设为 0 时，任何人都无法申请。IPv6 地址按 /64 计算，计数只保存在内存中。',
    },
    serverTitle: '服务器配额',
    serverNote: '配额适用于除管理员以外的所有密钥，以及每个域名的 Catch-all。字段留空表示不限制。',
    noLimit: '不限',
  },

  settings: {
    receivedSize: {
      title: '接收邮件大小上限',
      note: '来自其他服务器、超过此大小的邮件会在到达时被拒收。附件编码后会增大约三分之一：Gmail 和 Outlook 发出的邮件可达约 35 MB。',
      label: '接收邮件大小上限，单位 MB',
      unit: 'MB',
    },
    sentSize: {
      title: '发送邮件大小上限',
      note: '客户端提交超过此大小的邮件时，邮件不会被发送。Gmail 允许用户附加 25 MB 的附件，编码后约 34 MB。收件人的服务器也有各自的限制。',
      label: '发送邮件大小上限，单位 MB',
      unit: 'MB',
    },
    blobStorage: {
      title: 'Blob 存储',
      note: '服务器内置的 Blossom 服务器所存 blob 的总大小达到此值后，新的上传会被拒绝。blob 会在其邮件发出后不久删除，或在上传一天后删除。请将此值设得远高于发送邮件大小上限。',
      label: 'Blob 存储，单位 MB',
      unit: 'MB',
    },
    blossom: {
      title: 'Blossom 服务器',
      note: '分配给新域名，用于存放它们收到的、太大而无法放入 gift wrap 的邮件，服务器自身的密钥也会使用。已连接的域名保留各自的设置。各域名发出的邮件经由服务器内置的 Blossom 服务器。',
    },
    indexerRelays: {
      title: '索引中继',
      note: '服务器在这里查询其他密钥的中继和 Blossom 服务器，域名密钥也在这里发布它们的列表。保存后会重新发布每个域名密钥的列表。',
    },
    dnsbl: {
      title: 'DNS 黑名单',
      note: '来自这些区域所列服务器的邮件会在到达时被拒收，发往 abuse@ 的投诉除外。Spamhaus 会拒绝经由公共解析器的查询：请在 DNS_SERVERS 中指定您自己的解析器，或使用 Spamhaus DQS 密钥的区域，例如 yourkey.zen.dq.spamhaus.net。留空则不检查任何黑名单。',
    },
    requestWatchers: {
      title: '接收成员申请通知的密钥',
      note: '每当有人申请成为成员，管理员都会收到一封邮件和一条 Nmail 通知。添加其他密钥的 npub 也可以通知它们，最多十个：它们会看到申请者密钥的 npub、一个地址和留言，但不会成为管理员。留空则只通知管理员。',
    },
    allowlist: {
      title: '允许名单',
      note: '此名单中的密钥无需邀请即可像成员一样发送邮件，但不能邀请他人。请输入一个文本文件的 https:// 地址，文件中每行一个 npub 或 hex 公钥。服务器会在保存时读取该文件，之后每小时读取一次；无法读取时，保留最后一次的副本。被您屏蔽或申请被您拒绝的密钥不能发送。留空则不使用名单。',
    },
    onePerLine: (title: string) => `${title}，每行一个`,
  },

  errors: {
    codes: {
      invalid_domain: '请输入域名，例如 example.com。',
      domain_not_found: '此域名已不再连接到本服务器。请刷新页面。',
      invalid_local_part: '请使用字母、数字、点、连字符和下划线，最多 64 个字符。',
      reserved_local_part: '此名称已被保留。',
      local_part_too_short: '此名称太短。请选一个更长的名称，或向本服务器的管理员申请。',
      invalid_pubkey: '请输入 npub 或 hex 公钥。',
      invalid_pubkeys: '请输入 npub 或 hex 公钥。',
      too_many_pubkeys: '一个地址最多有 50 个密钥。请先移除一个。',
      address_not_found: '此地址已不存在。请刷新页面。',
      address_taken: '此地址已被占用。请换一个名称。',
      address_deleted: '此地址已被删除。需要本服务器的管理员重新允许后，才能有人再创建它。',
      deleted_address_not_found: '此地址已不再处于删除状态。请刷新页面。',
      domain_not_shared: '此域名已不再允许您的密钥创建地址。请刷新页面。',
      invalid_shared: '服务器无法理解此更改。请刷新页面。',
      invalid_creating: '服务器无法理解此更改。请刷新页面。',
      invalid_sending: '服务器无法理解此更改。请刷新页面。',
      domain_shared: '此域名已向其他密钥开放。请先改为仅向管理员开放。',
      domain_catch_all: 'Catch-all 已开启。请先关闭它。',
      invalid_nsec: '请输入以 nsec1 开头的私钥。',
      admin_key: '此密钥属于本服务器的一位管理员。请使用其他密钥。',
      key_in_use: '另一个域名已在使用此密钥。',
      not_admin: '此密钥不是本服务器的管理员。请将其 npub 添加到 ADMIN_PUBKEYS。',
      key_blocked: '本服务器的管理员已屏蔽此密钥。',
      not_member: '只有本服务器的成员才能邀请他人。',
      already_member: '此密钥已经是成员。',
      invitation_too_early: '您加入的时间太短，还不能邀请他人。请稍后重试。',
      invitation_limit: '您没有剩余的邀请名额了。',
      invalid_message: '请写一条不超过 500 个字符的留言。',
      no_address: '请先创建一个地址，再提出申请。',
      already_requested: '您已经提出过申请。请刷新页面。',
      request_ip_quota: '最近一小时内来自您 IP 地址的申请过多。请稍后重试。',
      request_not_found: '此申请已被处理。请刷新页面。',
      blocked_key_not_found: '此密钥已不再被屏蔽。请刷新页面。',
      abuse_report_not_found: '此举报已不存在。请刷新页面。',
      invalid_max_received_message_bytes: '请输入 1 到 1024 MB 之间的大小。',
      invalid_max_sent_message_bytes: '请输入 1 到 1024 MB 之间的大小。',
      invalid_max_blob_storage_bytes: '请输入 1 MB 到 1 TB 之间的大小。',
      invalid_blossom_servers: '请至少输入一个公共服务器的 https:// URL，每行一个。',
      invalid_indexer_relays: '请至少输入一个公共中继的 wss:// URL，每行一个。',
      invalid_dnsbl_zones: '请最多输入五个区域名称，例如 zen.spamhaus.org，每行一个。',
      invalid_request_watchers: '请最多输入十个 npub 或 hex 公钥，每行一个。',
      invalid_allowlist_url: '请输入一个公开文件的 https:// 地址。',
      unreadable_allowlist: '在此地址没有找到任何密钥。它必须是一个文本文件，每行一个 npub 或 hex 公钥。',
      invalid_quotas: '请输入整数，或将字段留空。',
      address_rate_quota: '您在一小时内创建的地址已达到本服务器的上限。请稍后重试。',
      address_ip_quota: '最近一小时内从您的 IP 地址创建的地址已达到本服务器的上限。请稍后重试。',
      invalid_sender: '请输入一个地址（例如 spam@example.com）或一个域名（例如 example.com）。',
      blocked_senders_limit: '此地址屏蔽的发件人已达上限。请先取消屏蔽一个，或者屏蔽他们的域名。',
      blocked_sender_not_found: '此发件人已不再被屏蔽。请刷新页面。',
      no_extension: '此浏览器中没有找到 Nostr 扩展。',
      invalid_bunker: '请输入 bunker:// 链接、您 bunker 的 name@domain、nsec 或 ncryptsec。',
      bunker_canceled: '您在 bunker 响应之前取消了请求。',
      bunker_unreachable: '无法通过中继连接到您的 bunker。请重试。',
      stale_event: '此签名已超过 10 分钟，或此设备的时钟不准确。请重试。',
      nostr_connect_closed: '中继关闭了连接。请重新显示二维码。',
      invalid_secret_key: '请输入以 nsec1 或 ncryptsec1 开头的私钥。',
      wrong_password: '此密码无法打开此 ncryptsec。',
      account_signed_out: '此账户已在另一个标签页中退出登录。请重新登录此账户。',
    },
    signatureRefused: (code: string) => `服务器拒绝了签名（${code}）。`,
    status: (status: number, code: string) => `服务器返回 ${status}（${code}）。`,
    unreachable: '无法连接到服务器。',
  },
}

export default zh
