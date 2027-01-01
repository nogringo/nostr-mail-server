import type { Messages } from './en.js'

const fr: Messages = {
  refusals: {
    unopenedWrap: "Le gift wrap ne s'ouvre pas avec la clé du domaine",
    notAnEmail: "Le gift wrap ne contient pas d'e-mail",
    noMailFrom: "L'e-mail n'a pas de tag mail-from",
    noRcptTo: "L'e-mail n'a pas de tag rcpt-to",
    unsentDomain: (domain) =>
      `${domain} n'envoie pas d'e-mails tant que ses enregistrements SPF et DKIM ne sont pas trouvés`,
    blockedKey: 'Cette clé est bloquée sur ce serveur',
    oneFrom: "L'e-mail doit avoir un champ From avec une seule adresse",
    notMember: (address) =>
      `${address} ne fait que recevoir des e-mails, jusqu'à ce qu'un membre de ce serveur invite sa clé`,
    receiveOnly: (address, domain) =>
      `${address} ne fait que recevoir des e-mails : seuls les admins envoient depuis ${domain}`,
    noPublicAddress: (address, domain) =>
      `${address} n'existe pas : ${domain} n'est pas ouvert à tous, et sa clé n'y a pas d'adresse publique`,
    notSenderAddress: (address) => `${address} n'est pas une adresse de l'expéditeur`,
    notRelayable: (value) => `${value} n'est pas une adresse à laquelle relayer un e-mail`,
    tooManyRecipients: (max) => `Un e-mail est relayé à ${max} destinataires au plus`,
    empty: "L'e-mail est vide",
    invalidBlobHash: "L'e-mail désigne un blob par un hash invalide",
    noBlobKey: "L'e-mail désigne un blob sans donner de quoi le déchiffrer",
    undecryptableBlob: "Le blob de l'e-mail ne se déchiffre pas",
    domainGone: "Le domaine n'est plus connecté",
    keyQuota: (quota) => `Une clé envoie des e-mails à ${quota} destinataires par jour au plus`,
    ipQuota: (quota) => `Une adresse IP envoie des e-mails à ${quota} destinataires par heure au plus`,
    tryLater: (refusal) => `${refusal}, réessayez plus tard`,
    adminsAsked: (refusal) => `${refusal}. Une demande a été transmise aux admins`,
    tellAdmins: (refusal, dashboard) => `${refusal} : dites-leur qui vous êtes sur ${dashboard}`,
  },
  deliveryReport: {
    subject: 'E-mail non distribué',
    mailSystem: (domain) => `Ceci est le serveur de messagerie de ${domain}.`,
    notDelivered: "Votre e-mail n'a pas pu être distribué à ces destinataires :",
    others: (count) =>
      count === 1
        ? "1 autre destinataire ne l'a pas reçu non plus."
        : `${count} autres destinataires ne l'ont pas reçu non plus.`,
  },
  membershipRequest: {
    subject: (sender) => `${sender} demande à devenir membre`,
    asks: 'Cette clé demande à devenir membre de ce serveur :',
    decide: "Un admin l'accepte ou la refuse ici :",
    reply: (address) => `Pour lui écrire, répondez à cet e-mail : il part à ${address}.`,
    noMessage: "Elle a essayé d'envoyer un e-mail, sans écrire de message.",
    message: 'Son message :',
  },
  welcome: {
    subject: 'Vous pouvez maintenant envoyer des e-mails',
    member: 'Vous êtes maintenant membre de ce serveur.',
    sendFrom: 'Vous pouvez envoyer des e-mails depuis cette adresse, et depuis les autres que vous créez ici :',
    sendAgain: 'Si un e-mail a été refusé avant, envoyez-le à nouveau.',
  },
}

export default fr
