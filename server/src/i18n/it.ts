import type { Messages } from './en.js'

const it: Messages = {
  refusals: {
    unopenedWrap: 'Il gift wrap non si apre con la chiave del dominio',
    notAnEmail: "Il gift wrap non contiene un'email",
    noMailFrom: "L'email non ha il tag mail-from",
    noRcptTo: "L'email non ha il tag rcpt-to",
    unsentDomain: (domain) => `${domain} non invia email finché i suoi record SPF e DKIM non vengono trovati`,
    blockedKey: 'Questa chiave è bloccata su questo server',
    oneFrom: "L'email deve avere un campo From con un solo indirizzo",
    notMember: (address) =>
      `${address} riceve soltanto email finché un membro di questo server non invita la sua chiave`,
    receiveOnly: (address, domain) => `${address} riceve soltanto email: da ${domain} inviano solo gli amministratori`,
    noPublicAddress: (address, domain) =>
      `${address} non esiste: ${domain} non è aperto a tutti, e la sua chiave non vi ha alcun indirizzo pubblico`,
    notSenderAddress: (address) => `${address} non è un indirizzo del mittente`,
    notRelayable: (value) => `${value} non è un indirizzo a cui inoltrare un'email`,
    tooManyRecipients: (max) => `Un'email viene inoltrata a ${max} destinatari al massimo`,
    empty: "L'email è vuota",
    invalidBlobHash: "L'email indica un blob con un hash non valido",
    noBlobKey: "L'email indica un blob senza dare modo di decifrarlo",
    undecryptableBlob: "Il blob dell'email non si può decifrare",
    domainGone: 'Il dominio non è più collegato',
    keyQuota: (quota) => `Una chiave invia email a ${quota} destinatari al giorno al massimo`,
    ipQuota: (quota) => `Un indirizzo IP invia email a ${quota} destinatari all'ora al massimo`,
    tryLater: (refusal) => `${refusal}, riprova più tardi`,
    adminsAsked: (refusal) => `${refusal}. È stata inviata una richiesta agli amministratori`,
    tellAdmins: (refusal, dashboard) => `${refusal}: di' loro chi sei su ${dashboard}`,
  },
  deliveryReport: {
    subject: 'Email non consegnata',
    mailSystem: (domain) => `Questo è il sistema di posta di ${domain}.`,
    notDelivered: 'Non è stato possibile consegnare la tua email a questi destinatari:',
    others: (count) =>
      count === 1
        ? "Non l'ha ricevuta nemmeno 1 altro destinatario."
        : `Non l'hanno ricevuta nemmeno altri ${count} destinatari.`,
  },
  membershipRequest: {
    subject: (sender) => `Richiesta di adesione da ${sender}`,
    asks: 'Questa chiave chiede di diventare membro di questo server:',
    decide: 'Un amministratore accetta o rifiuta la richiesta qui:',
    reply: (address) => `Per scriverle, rispondi a questa email: arriva a ${address}.`,
    noMessage: "Ha provato a inviare un'email, senza scrivere alcun messaggio.",
    message: 'Il suo messaggio:',
  },
  welcome: {
    subject: 'Ora puoi inviare email',
    member: 'Ora sei membro di questo server.',
    sendFrom: 'Puoi inviare email da questo indirizzo, e dagli altri che crei qui:',
    sendAgain: "Se un'email è stata rifiutata prima, inviala di nuovo.",
  },
}

export default it
