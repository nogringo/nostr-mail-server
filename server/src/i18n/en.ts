// A refusal is one sentence without a final period, which the outbox may extend.
const en = {
  refusals: {
    unopenedWrap: 'The gift wrap cannot be opened with the domain key',
    notAnEmail: 'The gift wrap does not hold an email',
    noMailFrom: 'The email has no mail-from tag',
    noRcptTo: 'The email has no rcpt-to tag',
    unsentDomain: (domain: string) => `${domain} does not send mail until its SPF and DKIM records are found`,
    blockedKey: 'This key is blocked on this server',
    oneFrom: 'The email needs a From field with one address',
    notMember: (address: string) => `${address} only receives mail until a member of this server invites its key`,
    receiveOnly: (address: string, domain: string) =>
      `${address} only receives mail: only the admins send from ${domain}`,
    noPublicAddress: (address: string, domain: string) =>
      `${address} does not exist: ${domain} is not open to everyone, and its key has no public address there`,
    notSenderAddress: (address: string) => `${address} is not an address of the sender`,
    notRelayable: (value: string) => `${value} is not an address mail can be relayed to`,
    tooManyRecipients: (max: number) => `An email is relayed to at most ${max} recipients`,
    empty: 'The email is empty',
    invalidBlobHash: 'The email points to a blob by an invalid hash',
    noBlobKey: 'The email points to a blob it gives no way to decrypt',
    undecryptableBlob: 'The email blob cannot be decrypted',
    domainGone: 'The domain is no longer connected',
    keyQuota: (quota: number) => `One key sends mail to ${quota} recipients a day at most`,
    ipQuota: (quota: number) => `One IP address sends mail to ${quota} recipients an hour at most`,
    tryLater: (refusal: string) => `${refusal}, try again later`,
    adminsAsked: (refusal: string) => `${refusal}. The admins were asked to let it in`,
    tellAdmins: (refusal: string, dashboard: string) => `${refusal}: tell them who you are on ${dashboard}`,
  },
  deliveryReport: {
    subject: 'Undelivered Mail Returned to Sender',
    mailSystem: (domain: string) => `This is the mail system of ${domain}.`,
    notDelivered: 'Your email could not be delivered to these recipients:',
    others: (count: number) =>
      count === 1 ? '1 other recipient did not get it either.' : `${count} other recipients did not get it either.`,
  },
  membershipRequest: {
    subject: (sender: string) => `Membership request from ${sender}`,
    asks: 'This key asks to become a member of this server:',
    decide: 'An admin accepts or refuses it here:',
    reply: (address: string) => `To write to it, answer this email: it goes to ${address}.`,
    noMessage: 'It tried to send an email, and wrote no message.',
    message: 'Its message:',
  },
  welcome: {
    subject: 'You can now send email',
    member: 'You are now a member of this server.',
    sendFrom: 'You can send email from this address, and from the others you create here:',
    sendAgain: 'If an email was refused before, send it again.',
  },
}

export type Messages = typeof en

export default en
