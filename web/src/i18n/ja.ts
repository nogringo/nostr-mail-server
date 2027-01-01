import type { Messages } from './en'

const ja: Messages = {
  language: '日本語',
  languageMenu: (language: string) => `言語：${language}`,
  exampleDomain: 'example.jp',

  pages: {
    index: {
      title: 'Nostr Mail、あなたの npub 用のメールアドレス',
      description: 'Nostr の鍵用のメールアドレスを作成し、そのメールを Nostr Mail で読んだり送信したりできます。',
    },
    dashboard: {
      title: 'Nostr Mail のあなたのアドレス',
      description: 'あなたの Nostr の鍵に配信されるメールアドレスです。',
    },
    connect: {
      title: 'Nostr Mail にドメインを接続',
      description: 'この Nostr Mail サーバーにドメインを接続します。',
    },
    domain: {
      title: 'Nostr Mail のドメイン',
      description: 'Nostr Mail に接続したドメインのアドレス、DNS レコード、設定です。',
    },
    admin: {
      title: 'Nostr Mail 管理画面',
      description: 'この Nostr Mail サーバーのドメイン、メンバー申請、メンバー、上限、不正利用の報告、設定です。',
    },
  },

  common: {
    signIn: 'ログイン',
    cancel: 'キャンセル',
    yourAddresses: 'あなたのアドレス',
    yourKey: 'あなたの鍵',
    yourNpub: 'あなたの npub',
    deliveredTo: (to: string) => `配信先: ${to}`,
    noReport: 'まだ報告はありません。',
    checked: (when: string) => `最終確認: ${when}`,
    justNow: 'たった今',
    loading: '読み込み中',
    saving: '保存中',
    save: '保存',
    remove: '削除',
    removing: '削除中',
    domain: 'ドメイン',
  },

  copy: {
    action: 'コピー',
    done: 'コピーしました',
    failed: 'コピーに失敗しました',
    label: (what: string) => `${what} をコピー`,
  },

  landing: {
    title: 'あなたの npub にメールアドレスを。',
    intro:
      'Nostr の鍵でログインして、アドレスを作成しましょう。人とのやり取りに 1 つ、アドレスを求めるサイトにはそれぞれ別のものを。届いたメールは Nostr Mail で受け取れます。メンバーに招待されると、これらのアドレスから送信もできます。',
    getAddress: 'アドレスを取得',
    getApp: 'Nostr Mail を入手',
    caption:
      'あなたの npub はそれ自体がアドレスで、ほかのアドレスも作成できます。どのアドレスも受信でき、サーバーのメンバーに招待されると送信もできます。公開アドレスはあなたの NIP-05 識別子にもなり、非公開アドレスはあなたの鍵を隠したままにします。',
    how: '仕組み',
    steps: [
      {
        title: 'Nostr の鍵でログイン',
        text: 'ブラウザ拡張機能、署名アプリ、または bunker を使います。アカウントを作る必要も、パスワードを決める必要もありません。',
      },
      {
        title: 'アドレスを作成',
        text: '名前を選ぶか、信用できないサイト用にランダムな名前にします。いつでも無効にしたり、削除したり、その送信者をブロックしたりできます。',
      },
      {
        title: 'Nostr Mail でメールを読み、送信',
        text: 'アドレス宛てのメールは Nostr を通じてあなたの鍵に届きます。メンバーに招待されると、そのアドレスから送るメールはドメインの署名付きで送信されるため、受信側に信頼されます。',
      },
    ],
    selfHost: 'ドメインをお持ちですか？このサーバーを自分で運用して、ドメインを接続しましょう。',
    source: 'ソースコード',
  },

  app: {
    subtitle: { addresses: 'あなたの npub 用', admin: '管理' },
    signIn: {
      addresses: {
        title: 'Nostr の鍵でログイン',
        intro: '作成したアドレスはこの鍵に配信されます。あとで管理するときも、同じ鍵でログインしてください。',
      },
      admin: {
        title: 'サーバー管理者',
        intro: 'ADMIN_PUBKEYS に登録された鍵でログインすると、このサーバーのドメインと設定を管理できます。',
      },
    },
    nav: 'サイト',
    admin: '管理',
    addAccount: 'アカウントを追加',
    addAccountIntro: '別の鍵でログインします。各ページ上部のメニューでアカウントを切り替えられます。',
  },

  account: {
    methods: { extension: 'ブラウザ拡張機能', bunker: 'リモート署名', key: '秘密鍵' },
    menu: 'アカウント',
    signedInAs: 'ログイン中のアカウント',
    switchTo: '切り替え先',
    switching: '切り替え中',
    signOut: 'ログアウト',
    signingOut: 'ログアウト中',
  },

  signIn: {
    connecting: '接続中',
    unlocking: 'ロック解除中',
    withExtension: '拡張機能でログイン',
    waitingForExtension: '拡張機能を待っています',
    noExtension: 'このブラウザに Nostr 拡張機能が見つかりません。',
    signerApp: 'または署名アプリを使う',
    qrTitle: '署名アプリを接続する QR コード',
    scan: 'Amber などの NIP-46 署名アプリでスキャンし、接続を承認してください。',
    openInApp: '署名アプリで開く',
    connectionLink: '接続リンク',
    hideQr: 'QR コードを隠す',
    showQr: 'QR コードを表示',
    credential: 'または bunker か秘密鍵を使う',
    credentialPlaceholder: 'bunker://..., name@domain, nsec1... または ncryptsec1...',
    passwordLabel: 'ncryptsec のパスワード',
    keyStays: '鍵はこのブラウザ内に残り、送信されることはありません。ログアウトすると削除されます。',
    waitingForBunker:
      'bunker からまだ応答がありません。bunker でリクエストを承認するか、オンラインかどうかを確認してください。',
    approve: 'bunker がこのサイトの承認を求めています。',
    openApproval: '承認ページを開く',
  },

  dashboard: {
    intro: 'あなたの鍵に配信されるアドレスを作成し、いつでも削除できます。このサーバーの管理者も削除できます。',
    blocked:
      'このサーバーの管理者がこの鍵をブロックしました。この鍵ではメールの送信もアドレスの作成もできません。あなたのアドレスは引き続き受信できます。',
    adminEmpty:
      'あなたの鍵に配信されるアドレスはまだありません。ドメインのページから追加するか、ドメインを誰でも使えるようにしてください。',
    quotas: {
      title: 'このサーバーの上限',
      addressesPerHour: (limit: number) => `新しいアドレス: 1 時間に ${limit} 件まで`,
      recipientsPerDay: (limit: number) => `送信するメールの受信者: 1 日 ${limit} 人まで`,
      addressesPerIpPerHour: (limit: number) =>
        `1 つの IP アドレスからの新しいアドレス: すべての鍵の合計で 1 時間に ${limit} 件まで`,
      recipientsPerIpPerHour: (limit: number) =>
        `1 つの IP アドレスから送信するメールの受信者: すべての鍵の合計で 1 時間に ${limit} 人まで`,
    },
  },

  privateServer: {
    title: 'このサーバーは非公開です',
    text: 'アドレスは管理者が発行します。アドレスを受け取るには、管理者にあなたの npub を送ってください。',
  },

  joinRequest: {
    title: '作成したアドレスは受信専用です',
    text: 'これらのアドレスと npub アドレスから送信するには、このサーバーのメンバーか管理者に招待を頼み、あなたの npub を伝えてください。',
    label:
      'または、アドレスを作成したあとで、ここから申請することもできます。あなたが誰で、誰にメールを送りたいのかを管理者に伝えてください。',
    submit: '申請を送信',
    submitting: '送信中',
    waiting: (when: string) => `${when}、管理者に申請しました。承認されるとメールが届きます。`,
    refused: '管理者が申請を拒否しました。メンバーからの招待は引き続き受けられます。',
    tried: (when: string) =>
      `${when}、メールを送信しようとしたため、管理者に参加の申請を送りました。承認されるとメールが届きます。`,
    triedRefused:
      'メールを送信しようとしましたが、管理者は参加を認めませんでした。管理者に一度だけメッセージを送ることができ、メンバーからの招待も引き続き受けられます。',
    triedLabel: 'あなたが誰で、誰にメールを送りたいのかを管理者に伝えてください。',
  },

  invitations: {
    title: '招待',
    note: 'あなたはメンバーです。npub アドレスと作成したアドレスからメールを送信でき、あなたが招待した人も同じように送信できます。信頼できる人だけを招待してください。そのうちの誰かがサーバーを悪用すると、管理者はあなたを、あなたが招き入れた全員とまとめてブロックできます。',
    invited: (when: string) => `招待: ${when}`,
    left: (n: number) => (n ? `あと ${n} 人招待できます` : '招待できる枠は残っていません'),
    waiting: (when: string) => `${when}から招待できるようになります。`,
    newKey: '招待する鍵',
    submit: '招待',
    submitting: '招待中',
  },

  connect: {
    title: 'ドメインを接続',
    intro:
      'あなたが所有するドメインを入力してください。DNS レコードを公開すると、このドメイン宛てのメールが Nostr Mail に届くようになります。',
    connecting: '接続中',
    submit: 'ドメインを接続',
  },

  domainStatus: {
    unchecked: 'DNS レコードを公開してから確認してください',
    noMx: 'MX レコードを待っています',
    waitingForA: 'メール受信中、A レコードを待っています',
    waitingForNip05: 'メール受信中、NIP-05 の _smtp を待っています',
    waitingForSending: 'メール受信中、送信用の SPF と DKIM を待っています',
    ok: 'メールを送受信中',
  },

  record: {
    name: (type: string) => `${type} の名前`,
    value: (type: string) => `${type} の値`,
    priority: (priority: number) => `優先度 ${priority}`,
    found: '検出値:',
    status: { ok: '検出', missing: '未検出', mismatch: '値が異なる', error: '照会に失敗' },
    unchecked: '未確認',
    optional: '任意',
  },

  domainPage: {
    documentTitle: (domain: string) => `Nostr Mail の ${domain}`,
    tabs: { addresses: 'アドレス', dns: 'DNS', settings: '設定' },
    sections: (domain: string) => `${domain} のセクション`,
    missing: 'このドメインはこのサーバーに接続されていません。',
    shared: {
      title: 'ドメインを利用できる人',
      audiences: {
        admins: '管理者のみ',
        allowlist: '管理者と許可リストの鍵',
        everyone: '全員',
      },
      note: 'ドメインの利用を許可した鍵は、このドメインの npub1...@ でメールを受信でき、あなたが許可すればほかのアドレスも作成できます。許可リストは管理ページの「設定」で指定します。「管理者のみ」に戻しても、作成済みのアドレスと、このドメインに公開アドレスを持つ鍵の npub アドレスは残ります。',
      blocked: '先にキャッチオールをオフにしてください。',
    },
    creating: {
      title: 'アドレスを作成できる人',
      creators: { users: 'ドメインの利用を許可したすべての鍵', admins: '管理者のみ' },
      note: '鍵が自分用に作成したアドレスは上の一覧に表示され、そこから削除できます。abuse、postmaster、support などの名前は管理者用に残されます。「管理者のみ」にすると、ほかの鍵が使えるのは、このドメインの npub1...@ と作成済みのアドレスだけになります。',
    },
    sending: {
      title: 'メールを送信できる人',
      senders: { members: 'メンバー、許可リストの鍵、管理者', admins: '管理者のみ' },
      note: '鍵が自分用に作成したアドレスと、このドメインの npub1...@ からの送信についての設定です。送信できない鍵も、そこでメールを受信できます。あなたが鍵に割り当てたアドレスと、キャッチオールのアドレスからは、いつでも送信できます。',
    },
    receive: {
      title: 'メールを受信するには',
      note: 'MX レコードにより、このドメイン宛てのメールはすべてここに届きます。DNS プロバイダーによっては、名前のうちドメインより前の部分（_dmarc など）だけを入力し、ドメイン自体には何も入力しない場合があります。',
    },
    send: {
      title: 'メールを送信するには',
      note: 'SPF と DKIM は、このドメインからのメールが本当にこのドメインから送られたことを証明します。ドメインにすでに SPF レコードがある場合は、2 つ目を公開せず、既存のレコードに include を追加してください。',
    },
    checking: '確認中',
    check: 'DNS を確認',
    remove: {
      title: 'ドメインを削除',
      effect: (domain: string) =>
        `${domain} はメールの送受信を停止し、そのアドレスは削除されます。abuse@${domain} 宛てのメールは引き続きこのサーバーの管理者に届きます。`,
      confirm: (domain: string) => `${domain} を削除しますか？`,
      button: 'ドメインを削除',
    },
  },

  catchAll: {
    title: 'キャッチオール',
    on: 'オン',
    off: 'オフ',
    note: 'shop@ や you+news@ のようにまだ存在しないアドレスは、最初のメールが届いたときに、選んだ鍵用の非公開アドレスとして作成され、上の一覧に表示されます。削除したアドレスが再び作成されることはありません。',
    blocked: '先にドメインの利用を「管理者のみ」に変更してください。',
    key: 'メールを受け取る鍵',
    change: '鍵を変更',
    turnOn: 'オンにする',
    turnOff: 'オフにする',
  },

  addresses: {
    intro:
      'アドレス宛てのメールは、そのアドレスが指す Nostr の鍵に届き、どの鍵もそのアドレスから送信できます。公開アドレスの鍵は誰でも調べられます（NIP-05）。非公開アドレスは鍵を隠し、複数の鍵を持つアドレスも同様です。無効にしたアドレスは、送信者に知らせずにメールを破棄しますが、送信は引き続きできます。',
    createdBy: (key: string) => `${key}（作成者）`,
    deleted: (n: number) => `削除済みのアドレス（${n}）`,
    deletedNote:
      'これらのアドレス宛てのメールは拒否されます。あなたが再び許可するまで、手動でもキャッチオールでも誰も作成できません。',
    allowing: '許可中',
    allowAll: 'すべて許可',
    allowAgain: '再び許可',
    private: '非公開',
    disabled: '無効',
    receiveOnly: '受信のみ',
    makePublic: '公開にする',
    makePrivate: '非公開にする',
    enable: '有効にする',
    disable: '無効にする',
    keys: '鍵',
    keysNote:
      'どの鍵も、アドレス宛てのメールを受け取り、そのアドレスから送信できます。鍵が複数あるアドレスは非公開になります。NIP-05 は鍵を 1 つしか示せないため、Nostr アプリからのメールをすべての鍵に届けるには、このサーバーを経由する必要があります。',
    newKey: '新しい鍵',
    addKey: '鍵を追加',
    removeKey: '削除',
    removingKey: '削除中',
    counts: (received: number, blocked: number, sent: number) =>
      `受信 ${received} 通、ブロック ${blocked} 通、送信 ${sent} 通`,
    senders: (n: number) => (n ? `ブロックした送信者（${n}）` : '送信者をブロック'),
    sendersNote:
      'これらの送信者からのメールは、いったん受け取ったうえで、相手に知らせずに破棄されます。無効にしたアドレスと同じ扱いです。ドメインをブロックすると、そのサブドメインもブロックされます。各メッセージは From フィールドとエンベロープの送信者で照合されます。',
    newSender: 'ブロックする送信者',
    senderPlaceholder: 'spam@example.com または example.com',
    block: 'ブロック',
    blocking: 'ブロック中',
    unblock: 'ブロック解除',
    unblocking: '解除中',
    newAddress: '新しいアドレス',
    namePlaceholder: '名前',
    nameLength: (n: number) => `${n} 文字以上。`,
    deliveredTo: '配信先',
    privateNote: 'メールは引き続き届きますが、届け先の鍵は誰にも調べられません。',
    adding: '追加中',
    add: 'アドレスを追加',
    addRandom: 'ランダムなアドレスを追加',
    randomNote: 'ribbon_forest042 のように、誰も使っていない名前をサーバーが選びます。',
  },

  yourAddresses: {
    withOthers: (others: number) => `あなたの鍵と、ほかの鍵 ${others} 件`,
    given: 'あなたの鍵（このサーバーの管理者が管理）',
  },

  abuseReport: {
    noSubject: '(件名なし)',
    from: (sender: string) => `送信者: ${sender}`,
    emptySender: '空の送信者',
    to: (domain: string) => `宛先: abuse@${domain}`,
    hide: 'メッセージを隠す',
    show: 'メッセージを表示',
    download: '.eml をダウンロード',
    confirm: 'この報告を削除しますか？',
    deleting: '削除中',
    delete: '削除',
    cutShort: 'ここで省略されています。続きを読むには .eml をダウンロードしてください。',
  },

  domainKey: {
    title: 'ドメインの鍵',
    intro: (domain: string) =>
      `アプリはこの鍵を _smtp@${domain} として見つけます。この鍵が、ドメインの受信するメールを Nostr に書き込み、ドメインから送信するメールを開封します。`,
    publicKey: '公開鍵',
    thePublicKey: '公開鍵',
    hidden: '非表示',
    secretKey: '秘密鍵。これを持つ人は誰でも、このドメインから送信されたメールを読めます。',
    theSecretKey: '秘密鍵',
    hide: '隠す',
    show: '表示',
    ownKey: '自分の鍵を使う',
    ownKeyNote: (domain: string) =>
      `このドメイン専用に作った鍵の nsec を貼り付けてください。サーバーはこの鍵宛てのすべてのメッセージを開封し、この鍵のリレーリストを置き換えます。あなたの鍵が ${domain} の現在の鍵に置き換わるため、必要なら先に現在の nsec を保存してください。`,
    placeholder: 'nsec1...',
    replacing: '置き換え中',
    submit: 'この鍵を使う',
  },

  nip05: {
    title: 'Nostr アプリ向け（NIP-05）',
    intro: (domain: string) =>
      `Nostr アプリは、${domain} のアドレスと、そのメールの送信に使う _smtp の鍵を https://${domain}/.well-known/nostr.json で調べます。`,
    hosts: { server: 'このサーバー（A レコード経由）', owner: '自分のウェブサイト' },
    hostLegend: (domain: string) => `${domain} の NIP-05 の提供元`,
    serverAnswers: (domain: string) =>
      `A レコードがここを指すと、${domain} のウェブサイトに代わって、このサーバーがそこで応答します。`,
    relay:
      'リダイレクトではなくプロキシで、このパスをこのアドレスへ中継してください。NIP-05 クライアントはリダイレクトを無視します。中継すると、このサーバーがドメインのすべてのアドレスに応答し、非公開のアドレスは隠したままにします。',
    relayAddress: '中継先のアドレス',
    nginx: 'nginx（ドメインの server ブロック内）',
    caddy: 'Caddy（ドメインのサイトブロック内）',
    withoutRelay: '中継しない場合',
    staticNote:
      'これらの名前を、Access-Control-Allow-Origin: * 付きで配信するファイルに追加し、アドレスが変わるたびに更新してください。非公開のアドレスと、複数の鍵を持つアドレスは含まれません。',
    names: 'nostr.json の names',
  },

  admin: {
    tabs: {
      domains: 'ドメイン',
      requests: '申請',
      members: 'メンバー',
      blocked: 'ブロックした鍵',
      quotas: '上限',
      abuse: '不正利用',
      server: 'サーバー',
      settings: '設定',
    },
    sections: '管理画面のセクション',
    noDomain: 'まだドメインが接続されていません。',
    summary: (connected: number, sending: number, addresses: number) =>
      `接続済みのドメイン ${connected} 件、うち送受信中 ${sending} 件。名前付きアドレス ${addresses} 件。`,
    abuseNote: '各ドメインの abuse@ に届いたメールです（新しい順）。報告を削除すると、すべての管理者から削除されます。',
    toFix: (n: number) => `修正が必要なレコード ${n} 件`,
    allFound: 'すべてのレコードを検出',
    serverHints: {
      host: '接続したドメインの MX です。AAAA は設定しません。',
      ptr: 'ホスティング事業者で設定します。',
      spf: '接続したドメインの SPF に含まれます。',
      nostr: 'リレーと Blossom サーバーです。サイトへの CNAME でも構いません。',
    },
    namedAddresses: (n: number) => `名前付きアドレス ${n} 件`,
    sharedWith: { allowlist: '許可リストの鍵が利用可能', everyone: '誰でも利用可能' },
  },

  requests: {
    note: 'メンバーになりたいと申請した鍵と、メンバーでないのにメールを送信しようとした鍵です。メンバーによくフォローされている鍵から順に表示します。拒否した鍵は再び申請できませんが、送信しようとしただけの鍵は、一度だけあなたにメッセージを送れます。どの鍵も「メンバー」から追加することはできます。',
    empty: '保留中の申請はありません。',
    followers: (n: number) => `メンバー ${n} 人がフォロー`,
    addressSince: (when: string) => `最初のアドレスの作成: ${when}`,
    noAddress: 'アドレス未作成',
    asked: (when: string) => `申請: ${when}`,
    tried: (address: string) => `${address} からメールを送信しようとしましたが、メッセージは書かれていません。`,
    triedWhen: (when: string) => `送信の試行: ${when}`,
    accept: '承認',
    refuse: '拒否',
    more: (n: number) =>
      `フォローの少ない申請があと ${n} 件あります。これらに対応してからページを再読み込みすると表示されます。`,
  },

  members: {
    note: 'メンバーは、npub アドレスと自分が作成したアドレスからメールを送信でき、上限の範囲でほかの人を招待できます。ほかの鍵は、設定で選んだリストにあるものを除き、あなたが与えたアドレスからしか送信できません。ブロックしたメンバーは、その鍵のブロックを解除すると元に戻ります。',
    empty: 'まだメンバーはいません。',
    invitedBy: (npub: string, when: string) => `招待者: ${npub}（${when}）`,
    broughtIn: (n: number) => `招き入れたメンバー: ${n} 人`,
    blocked: 'ブロック済み',
    blockBranch: '系統ごとブロック',
    confirmBranch: (n: number) => `この鍵と、この鍵が直接または間接に招き入れたメンバー ${n} 人をブロックしますか？`,
    newKey: '追加する鍵',
    submit: 'メンバーを追加',
    submitting: '追加中',
  },

  keySearch: {
    label: '鍵を検索',
    notFound: 'この検索に一致する鍵はありません。',
    more: (n: number) => `ほかの鍵 ${n} 件は検索で見つけてください。`,
  },

  blockedKeys: {
    note: 'ブロックした鍵は、メールの送信もアドレスの作成もできません。その鍵が持つアドレスは引き続き受信できます。',
    empty: 'ブロックした鍵はありません。',
    blocked: (when: string) => `ブロック: ${when}`,
    newKey: 'ブロックする鍵',
    submit: '鍵をブロック',
  },

  quotas: {
    names: {
      minNameLength: 'アドレス名の最小文字数',
      addressesPerHour: '1 時間あたりのアドレス作成数',
      recipientsPerDay: '鍵ごとの 1 日あたりの受信者数',
      addressesPerIpPerHour: '1 つの IP アドレスからの 1 時間あたりのアドレス作成数',
      recipientsPerIpPerHour: '1 つの IP アドレスからの 1 時間あたりの受信者数',
      invitations: 'メンバーごとの招待数',
      daysBeforeInviting: '招待できるまでの日数',
      requestsPerIpPerHour: '1 つの IP アドレスからの 1 時間あたりのメンバー申請数',
    },
    notes: {
      minNameLength:
        '鍵が選ぶ名前の文字数です。これより短い名前は管理者だけが作成できます。ランダムな名前、キャッチオール、既存のアドレスには適用されません。',
      addressesPerHour:
        '1 つの鍵、および 1 つのドメインのキャッチオールが、直近 1 時間に作成した数です。削除したアドレスも含みます。キャッチオールが上限に達すると、そのドメインの存在しないアドレス宛てのメールは拒否されます。',
      recipientsPerDay:
        '直近 24 時間に、その鍵のすべてのアドレスから送った受信者の数です。上限を超えるメールは送信されません。',
      addressesPerIpPerHour:
        '直近 1 時間に、すべての鍵が合計で作成した数です。削除したアドレスも含みます。IPv6 アドレスは /64 単位で数えます。カウントはメモリ上にのみ保持され、IP アドレスは保存されません。再起動するとリセットされます。',
      recipientsPerIpPerHour:
        '直近 1 時間に、このサーバーのリレー経由で送信されたメールの受信者の数で、すべての鍵の合計です。上限を超えるメールは待機し、クライアントがあとで再送します。IPv6 アドレスは /64 単位で数え、カウントはメモリ上にのみ保持されます。',
      invitations: 'ブロックしたメンバーも含めた合計です。0 にすると、管理者だけがメンバーを招き入れます。',
      daysBeforeInviting:
        '新しいメンバーが最初の招待をできるようになるまでの待ち時間です。1 日で偽アカウントの連鎖を作られないようにします。',
      requestsPerIpPerHour:
        'すべての鍵の合計です。メンバーでない鍵が送信しようとした場合も申請として数えます。0 にすると、誰も申請できません。IPv6 アドレスは /64 単位で数え、カウントはメモリ上にのみ保持されます。',
    },
    serverTitle: 'サーバーの上限',
    serverNote:
      '管理者の鍵を除くすべての鍵と、すべてのドメインのキャッチオールに適用されます。空欄は上限なしを意味します。',
    noLimit: '上限なし',
  },

  settings: {
    receivedSize: {
      title: '受信メッセージの最大サイズ',
      note: 'ほかのサーバーから届く、このサイズを超えるメールは受信時に拒否されます。添付ファイルはエンコードすると 3 分の 1 ほど大きくなります。Gmail と Outlook は約 35 MB のメッセージを送信します。',
      label: '受信メッセージの最大サイズ（MB）',
      unit: 'MB',
    },
    sentSize: {
      title: '送信メッセージの最大サイズ',
      note: 'このサイズを超えるメールは、クライアントから渡されても送信されません。Gmail では 25 MB まで添付でき、エンコード後は約 34 MB になります。受信者のサーバーにも独自の上限があります。',
      label: '送信メッセージの最大サイズ（MB）',
      unit: 'MB',
    },
    blobStorage: {
      title: 'Blob ストレージ',
      note: 'サーバー内蔵の Blossom サーバーへのアップロードは、保持している blob の合計がこのサイズに達すると拒否されます。blob は、そのメールが送信されて間もなく、またはアップロードから 1 日後に削除されます。送信メッセージの最大サイズより十分大きくしてください。',
      label: 'Blob ストレージ（MB）',
      unit: 'MB',
    },
    blossom: {
      title: 'Blossom サーバー',
      note: '新しいドメインに、gift wrap に収まらない大きな受信メール用として設定され、サーバー自身の鍵も使います。接続済みのドメインは自分の設定を保ちます。ドメインが送信するメールは、サーバー内蔵の Blossom サーバーを経由します。',
    },
    indexerRelays: {
      title: 'インデクサーリレー',
      note: 'サーバーがほかの鍵のリレーと Blossom サーバーを調べる場所で、ドメインの鍵がリストを公開する場所でもあります。保存すると、すべてのドメインの鍵のリストを公開し直します。',
    },
    dnsbl: {
      title: 'DNS ブロックリスト',
      note: 'これらのゾーンに載っているサーバーからのメールは、受信時に拒否されます（abuse@ への苦情を除く）。Spamhaus は公開リゾルバー経由の問い合わせを拒否します。DNS_SERVERS に自前のリゾルバーを指定するか、yourkey.zen.dq.spamhaus.net のように Spamhaus DQS キーのゾーンを使ってください。空欄にすると何も確認しません。',
    },
    requestWatchers: {
      title: 'メンバー申請を通知する鍵',
      note: '管理者には、メンバーになりたいという申請ごとに、メールと Nmail の通知が届きます。ほかの鍵にも知らせるには、その npub を 10 件まで追加してください。追加した鍵には、申請した鍵の npub、アドレス 1 件、メッセージが表示されますが、管理者にはなりません。空欄にすると、管理者だけに通知します。',
    },
    allowlist: {
      title: '許可リスト',
      note: 'このリストにある鍵は、招待がなくてもメンバーと同じようにメールを送信できますが、ほかの人を招待することはできません。npub または 16 進数の公開鍵を 1 行に 1 つ書いたテキストファイルの https:// アドレスを入力してください。サーバーは保存時に読み込み、その後は 1 時間ごとに読み込みます。読み込めないときは、最後のコピーを使い続けます。ブロックした鍵や、申請を拒否した鍵は送信できません。空欄にすると、リストを使いません。',
    },
    onePerLine: (title: string) => `${title}（1 行に 1 つ）`,
  },

  errors: {
    codes: {
      invalid_domain: 'example.com のようなドメイン名を入力してください。',
      domain_not_found: 'このドメインはもうこのサーバーに接続されていません。ページを再読み込みしてください。',
      invalid_local_part: '英字、数字、ドット、ハイフン、アンダースコアを使い、64 文字以内にしてください。',
      reserved_local_part: 'この名前は予約されています。',
      local_part_too_short: 'この名前は短すぎます。もっと長い名前を選ぶか、このサーバーの管理者に依頼してください。',
      invalid_pubkey: 'npub または 16 進数の公開鍵を入力してください。',
      invalid_pubkeys: 'npub または 16 進数の公開鍵を入力してください。',
      too_many_pubkeys: '1 つのアドレスに設定できる鍵は 50 件までです。先にどれかを削除してください。',
      address_not_found: 'このアドレスはもう存在しません。ページを再読み込みしてください。',
      address_taken: 'このアドレスはすでに使われています。別の名前を選んでください。',
      address_deleted:
        'このアドレスは削除されています。誰かが作成できるようにするには、このサーバーの管理者が再び許可する必要があります。',
      deleted_address_not_found: 'このアドレスはもう削除済みではありません。ページを再読み込みしてください。',
      domain_not_shared:
        'このドメインでは、あなたの鍵でアドレスを作成できなくなりました。ページを再読み込みしてください。',
      invalid_shared: 'サーバーがこの変更を理解できませんでした。ページを再読み込みしてください。',
      invalid_creating: 'サーバーがこの変更を理解できませんでした。ページを再読み込みしてください。',
      invalid_sending: 'サーバーがこの変更を理解できませんでした。ページを再読み込みしてください。',
      domain_shared: 'このドメインはほかの鍵も利用できます。先に「管理者のみ」に変更してください。',
      domain_catch_all: 'キャッチオールがオンです。先にオフにしてください。',
      invalid_nsec: 'nsec1 で始まる秘密鍵を入力してください。',
      admin_key: 'この鍵はこのサーバーの管理者のものです。別の鍵を使ってください。',
      key_in_use: 'この鍵はすでに別のドメインで使われています。',
      not_admin: 'この鍵はこのサーバーの管理者ではありません。その npub を ADMIN_PUBKEYS に追加してください。',
      key_blocked: 'このサーバーの管理者がこの鍵をブロックしました。',
      not_member: 'ほかの人を招待できるのは、このサーバーのメンバーだけです。',
      already_member: 'この鍵はすでにメンバーです。',
      invitation_too_early:
        'メンバーになって間もないため、まだ招待できません。しばらくしてからもう一度お試しください。',
      invitation_limit: '招待できる枠が残っていません。',
      invalid_message: 'メッセージは 500 文字以内で書いてください。',
      no_address: '先にアドレスを作成してから申請してください。',
      already_requested: 'すでに申請済みです。ページを再読み込みしてください。',
      request_ip_quota:
        '直近 1 時間に、あなたの IP アドレスからの申請が多すぎます。しばらくしてからもう一度お試しください。',
      request_not_found: 'この申請にはすでに対応済みです。ページを再読み込みしてください。',
      blocked_key_not_found: 'この鍵はもうブロックされていません。ページを再読み込みしてください。',
      abuse_report_not_found: 'この報告はもう存在しません。ページを再読み込みしてください。',
      invalid_max_received_message_bytes: '1 から 1024 MB までのサイズを入力してください。',
      invalid_max_sent_message_bytes: '1 から 1024 MB までのサイズを入力してください。',
      invalid_max_blob_storage_bytes: '1 MB から 1 TB までのサイズを入力してください。',
      invalid_blossom_servers: '公開サーバーの https:// URL を、1 行に 1 つ、少なくとも 1 つ入力してください。',
      invalid_indexer_relays: '公開リレーの wss:// URL を、1 行に 1 つ、少なくとも 1 つ入力してください。',
      invalid_dnsbl_zones: 'zen.spamhaus.org のようなゾーン名を、1 行に 1 つ、5 つまで入力してください。',
      invalid_request_watchers: 'npub または 16 進数の公開鍵を、1 行に 1 つ、10 件まで入力してください。',
      invalid_allowlist_url: '公開されているファイルの https:// アドレスを入力してください。',
      unreadable_allowlist:
        'このアドレスには鍵が見つかりませんでした。npub または 16 進数の公開鍵を 1 行に 1 つ書いたテキストファイルにしてください。',
      invalid_quotas: '整数を入力するか、空欄のままにしてください。',
      address_rate_quota: '1 時間に作成できるアドレスの上限に達しました。しばらくしてからもう一度お試しください。',
      address_ip_quota:
        '直近 1 時間に、あなたの IP アドレスから作成できるアドレスの上限に達しました。しばらくしてからもう一度お試しください。',
      invalid_sender: 'spam@example.com のようなアドレスか、example.com のようなドメインを入力してください。',
      blocked_senders_limit:
        'このアドレスでブロックできる送信者の数が上限に達しています。先にどれかのブロックを解除するか、送信者のドメインをブロックしてください。',
      blocked_sender_not_found: 'この送信者はもうブロックされていません。ページを再読み込みしてください。',
      no_extension: 'このブラウザに Nostr 拡張機能が見つかりません。',
      invalid_bunker: 'bunker:// リンク、bunker の name@domain、nsec または ncryptsec を入力してください。',
      bunker_canceled: 'bunker が応答する前にリクエストをキャンセルしました。',
      bunker_unreachable: 'リレー経由で bunker に接続できませんでした。もう一度お試しください。',
      stale_event: 'この署名は 10 分以上前のものか、この端末の時計がずれています。もう一度お試しください。',
      nostr_connect_closed: 'リレーが接続を閉じました。QR コードをもう一度表示してください。',
      invalid_secret_key: 'nsec1 または ncryptsec1 で始まる秘密鍵を入力してください。',
      wrong_password: 'このパスワードではこの ncryptsec を開けません。',
      account_signed_out: 'このアカウントは別のタブでログアウトされました。もう一度ログインしてください。',
    },
    signatureRefused: (code: string) => `サーバーが署名を拒否しました（${code}）。`,
    status: (status: number, code: string) => `サーバーが ${status} を返しました（${code}）。`,
    unreachable: 'サーバーに接続できませんでした。',
  },
}

export default ja
