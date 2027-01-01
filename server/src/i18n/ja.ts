import type { Messages } from './en.js'

const ja: Messages = {
  refusals: {
    unopenedWrap: 'ドメインの鍵では gift wrap を開けません',
    notAnEmail: 'gift wrap にメールが含まれていません',
    noMailFrom: 'メールに mail-from タグがありません',
    noRcptTo: 'メールに rcpt-to タグがありません',
    unsentDomain: (domain) => `${domain} は SPF と DKIM のレコードが見つかるまでメールを送信しません`,
    blockedKey: 'この鍵はこのサーバーでブロックされています',
    oneFrom: 'メールには、アドレスが 1 つだけの From フィールドが必要です',
    notMember: (address) =>
      `${address} は、このサーバーのメンバーがその鍵を招待するまで、メールを受信することしかできません`,
    receiveOnly: (address, domain) =>
      `${address} はメールを受信することしかできません。${domain} から送信できるのは管理者だけです`,
    noPublicAddress: (address, domain) =>
      `${address} は存在しません。${domain} は誰でも使えるドメインではなく、その鍵はそこに公開アドレスを持っていません`,
    notSenderAddress: (address) => `${address} は送信者のアドレスではありません`,
    notRelayable: (value) => `${value} はメールを中継できるアドレスではありません`,
    tooManyRecipients: (max) => `1 通のメールを中継できる受信者は ${max} 人までです`,
    empty: 'メールが空です',
    invalidBlobHash: 'メールが無効なハッシュで blob を指しています',
    noBlobKey: 'メールが指す blob を復号する手段が示されていません',
    undecryptableBlob: 'メールの blob を復号できません',
    domainGone: 'ドメインはもう接続されていません',
    keyQuota: (quota) => `1 つの鍵がメールを送れる受信者は 1 日 ${quota} 人までです`,
    ipQuota: (quota) => `1 つの IP アドレスがメールを送れる受信者は 1 時間 ${quota} 人までです`,
    tryLater: (refusal) => `${refusal}。しばらくしてからもう一度お試しください`,
    adminsAsked: (refusal) => `${refusal}。管理者にメンバー申請を送りました`,
    tellAdmins: (refusal, dashboard) => `${refusal}。${dashboard} で自己紹介してください`,
  },
  deliveryReport: {
    subject: 'メールを配信できませんでした',
    mailSystem: (domain) => `こちらは ${domain} のメールシステムです。`,
    notDelivered: 'あなたのメールを次の受信者に配信できませんでした:',
    others: (count) => `他に ${count} 人の受信者にも届きませんでした。`,
  },
  membershipRequest: {
    subject: (sender) => `${sender} からのメンバー申請`,
    asks: 'この鍵が、このサーバーのメンバーになることを申請しています:',
    decide: '管理者はここで申請を承認または拒否できます:',
    reply: (address) => `この鍵に連絡するには、このメールに返信してください。返信は ${address} に届きます。`,
    noMessage: 'メールを送信しようとしましたが、メッセージは書かれていません。',
    message: 'メッセージ:',
  },
  welcome: {
    subject: 'メールを送信できるようになりました',
    member: 'このサーバーのメンバーになりました。',
    sendFrom: 'このアドレスと、ここで作成する他のアドレスからメールを送信できます:',
    sendAgain: '以前に拒否されたメールがあれば、もう一度送信してください。',
  },
}

export default ja
