import type { Messages } from './en.js'

const ptBR: Messages = {
  refusals: {
    unopenedWrap: 'O gift wrap não abre com a chave do domínio',
    notAnEmail: 'O gift wrap não contém nenhum e-mail',
    noMailFrom: 'O e-mail não tem a tag mail-from',
    noRcptTo: 'O e-mail não tem a tag rcpt-to',
    unsentDomain: (domain) => `${domain} não envia e-mails enquanto seus registros SPF e DKIM não forem encontrados`,
    blockedKey: 'Esta chave está bloqueada neste servidor',
    oneFrom: 'O e-mail precisa de um campo From com um único endereço',
    notMember: (address) => `${address} só recebe e-mails até que um membro deste servidor convide a chave dele`,
    receiveOnly: (address, domain) => `${address} só recebe e-mails: só os administradores enviam de ${domain}`,
    noPublicAddress: (address, domain) =>
      `${address} não existe: ${domain} não está aberto a todos, e a chave dele não tem nenhum endereço público lá`,
    notSenderAddress: (address) => `${address} não é um endereço do remetente`,
    notRelayable: (value) => `${value} não é um endereço para o qual um e-mail possa ser retransmitido`,
    tooManyRecipients: (max) => `Um e-mail é retransmitido para no máximo ${max} destinatários`,
    empty: 'O e-mail está vazio',
    invalidBlobHash: 'O e-mail aponta para um blob com um hash inválido',
    noBlobKey: 'O e-mail aponta para um blob sem informar como descriptografá-lo',
    undecryptableBlob: 'Não é possível descriptografar o blob do e-mail',
    domainGone: 'O domínio não está mais conectado',
    keyQuota: (quota) => `Uma chave envia e-mails para no máximo ${quota} destinatários por dia`,
    ipQuota: (quota) => `Um endereço IP envia e-mails para no máximo ${quota} destinatários por hora`,
    tryLater: (refusal) => `${refusal}, tente novamente mais tarde`,
    adminsAsked: (refusal) => `${refusal}. Uma solicitação foi enviada aos administradores`,
    tellAdmins: (refusal, dashboard) => `${refusal}: conte a eles quem você é em ${dashboard}`,
  },
  deliveryReport: {
    subject: 'E-mail não entregue',
    mailSystem: (domain) => `Este é o sistema de e-mail de ${domain}.`,
    notDelivered: 'Não foi possível entregar seu e-mail a estes destinatários:',
    others: (count) =>
      count === 1 ? 'Mais 1 destinatário também não o recebeu.' : `Mais ${count} destinatários também não o receberam.`,
  },
  membershipRequest: {
    subject: (sender) => `Solicitação de adesão de ${sender}`,
    asks: 'Esta chave pede para se tornar membro deste servidor:',
    decide: 'Um administrador aceita ou recusa a solicitação aqui:',
    reply: (address) => `Para escrever para ela, responda a este e-mail: a resposta vai para ${address}.`,
    noMessage: 'Ela tentou enviar um e-mail e não escreveu nenhuma mensagem.',
    message: 'Mensagem da chave:',
  },
  welcome: {
    subject: 'Agora você pode enviar e-mails',
    member: 'Agora você é membro deste servidor.',
    sendFrom: 'Você pode enviar e-mails deste endereço e dos outros que criar aqui:',
    sendAgain: 'Se um e-mail foi recusado antes, envie-o novamente.',
  },
}

export default ptBR
