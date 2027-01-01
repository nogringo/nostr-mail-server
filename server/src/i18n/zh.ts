import type { Messages } from './en.js'

// Simplified Chinese, as Nmail's zh.
const zh: Messages = {
  refusals: {
    unopenedWrap: '无法用域名的密钥打开 gift wrap',
    notAnEmail: 'gift wrap 中没有邮件',
    noMailFrom: '邮件没有 mail-from 标签',
    noRcptTo: '邮件没有 rcpt-to 标签',
    unsentDomain: (domain) => `在找到 ${domain} 的 SPF 和 DKIM 记录之前，它不会发送邮件`,
    blockedKey: '此密钥已在本服务器上被屏蔽',
    oneFrom: '邮件需要一个只含一个地址的 From 字段',
    notMember: (address) => `在本服务器的成员邀请其密钥之前，${address} 只能接收邮件`,
    receiveOnly: (address, domain) => `${address} 只能接收邮件：只有管理员能从 ${domain} 发送邮件`,
    noPublicAddress: (address, domain) => `${address} 不存在：${domain} 并不向所有人开放，且其密钥在那里没有公开地址`,
    notSenderAddress: (address) => `${address} 不是发件人的地址`,
    notRelayable: (value) => `${value} 不是可以中继邮件的地址`,
    tooManyRecipients: (max) => `一封邮件最多中继给 ${max} 位收件人`,
    empty: '邮件为空',
    invalidBlobHash: '邮件以无效的哈希指向一个 blob',
    noBlobKey: '邮件指向一个 blob，但没有提供解密方式',
    undecryptableBlob: '无法解密邮件的 blob',
    domainGone: '该域名已不再连接',
    keyQuota: (quota) => `一个密钥每天最多向 ${quota} 位收件人发送邮件`,
    ipQuota: (quota) => `一个 IP 地址每小时最多向 ${quota} 位收件人发送邮件`,
    tryLater: (refusal) => `${refusal}，请稍后重试`,
    adminsAsked: (refusal) => `${refusal}。已向管理员发送申请`,
    tellAdmins: (refusal, dashboard) => `${refusal}：请在 ${dashboard} 告诉他们您是谁`,
  },
  deliveryReport: {
    subject: '邮件未送达',
    mailSystem: (domain) => `这里是 ${domain} 的邮件系统。`,
    notDelivered: '您的邮件无法送达以下收件人：',
    others: (count) => `另外 ${count} 位收件人也未收到。`,
  },
  membershipRequest: {
    subject: (sender) => `${sender} 申请成为成员`,
    asks: '此密钥申请成为本服务器的成员：',
    decide: '管理员可在此处接受或拒绝该申请：',
    reply: (address) => `如需联系它，请直接回复此邮件：回复将发送至 ${address}。`,
    noMessage: '它尝试发送邮件，但没有留言。',
    message: '它的留言：',
  },
  welcome: {
    subject: '您现在可以发送邮件了',
    member: '您现在是本服务器的成员了。',
    sendFrom: '您可以从此地址以及您在此创建的其他地址发送邮件：',
    sendAgain: '如果之前有邮件被拒绝，请重新发送。',
  },
}

export default zh
