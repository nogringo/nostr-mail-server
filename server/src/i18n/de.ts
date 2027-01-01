import type { Messages } from './en.js'

// Du, as in Nmail.
const de: Messages = {
  refusals: {
    unopenedWrap: 'Der Gift Wrap lässt sich mit dem Schlüssel der Domain nicht öffnen',
    notAnEmail: 'Der Gift Wrap enthält keine E-Mail',
    noMailFrom: 'Die E-Mail hat kein mail-from-Tag',
    noRcptTo: 'Die E-Mail hat kein rcpt-to-Tag',
    unsentDomain: (domain) =>
      `${domain} versendet keine E-Mails, solange seine SPF- und DKIM-Einträge nicht gefunden werden`,
    blockedKey: 'Dieser Schlüssel ist auf diesem Server blockiert',
    oneFrom: 'Die E-Mail braucht ein From-Feld mit genau einer Adresse',
    notMember: (address) => `${address} empfängt nur E-Mails, bis ein Mitglied dieses Servers ihren Schlüssel einlädt`,
    receiveOnly: (address, domain) => `${address} empfängt nur E-Mails: Von ${domain} senden nur die Admins`,
    noPublicAddress: (address, domain) =>
      `${address} existiert nicht: ${domain} ist nicht für alle offen, und ihr Schlüssel hat dort keine öffentliche Adresse`,
    notSenderAddress: (address) => `${address} ist keine Adresse des Absenders`,
    notRelayable: (value) => `${value} ist keine Adresse, an die eine E-Mail weitergeleitet werden kann`,
    tooManyRecipients: (max) => `Eine E-Mail wird an höchstens ${max} Empfänger weitergeleitet`,
    empty: 'Die E-Mail ist leer',
    invalidBlobHash: 'Die E-Mail verweist mit einem ungültigen Hash auf einen Blob',
    noBlobKey: 'Die E-Mail verweist auf einen Blob, ohne anzugeben, wie er zu entschlüsseln ist',
    undecryptableBlob: 'Der Blob der E-Mail lässt sich nicht entschlüsseln',
    domainGone: 'Die Domain ist nicht mehr verbunden',
    keyQuota: (quota) => `Ein Schlüssel sendet E-Mails an höchstens ${quota} Empfänger pro Tag`,
    ipQuota: (quota) => `Eine IP-Adresse sendet E-Mails an höchstens ${quota} Empfänger pro Stunde`,
    tryLater: (refusal) => `${refusal}, versuche es später erneut`,
    adminsAsked: (refusal) => `${refusal}. Die Admins wurden um Aufnahme gebeten`,
    tellAdmins: (refusal, dashboard) => `${refusal}: Sag ihnen auf ${dashboard}, wer du bist`,
  },
  deliveryReport: {
    subject: 'E-Mail nicht zugestellt',
    mailSystem: (domain) => `Hier ist das Mailsystem von ${domain}.`,
    notDelivered: 'Deine E-Mail konnte diesen Empfängern nicht zugestellt werden:',
    others: (count) =>
      count === 1
        ? '1 weiterer Empfänger hat sie ebenfalls nicht erhalten.'
        : `${count} weitere Empfänger haben sie ebenfalls nicht erhalten.`,
  },
  membershipRequest: {
    subject: (sender) => `Mitgliedsantrag von ${sender}`,
    asks: 'Dieser Schlüssel möchte Mitglied dieses Servers werden:',
    decide: 'Ein Admin nimmt den Antrag hier an oder lehnt ihn ab:',
    reply: (address) => `Um ihm zu schreiben, antworte auf diese E-Mail: Sie geht an ${address}.`,
    noMessage: 'Er hat versucht, eine E-Mail zu senden, und keine Nachricht geschrieben.',
    message: 'Seine Nachricht:',
  },
  welcome: {
    subject: 'Du kannst jetzt E-Mails senden',
    member: 'Du bist jetzt Mitglied dieses Servers.',
    sendFrom: 'Du kannst E-Mails von dieser Adresse senden, und von den anderen, die du hier erstellst:',
    sendAgain: 'Wenn eine E-Mail vorher abgelehnt wurde, sende sie erneut.',
  },
}

export default de
