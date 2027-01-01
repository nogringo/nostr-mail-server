import type { Messages } from './en.js'

// European Portuguese, as Nmail's pt.
const pt: Messages = {
  refusals: {
    unopenedWrap: 'O gift wrap não se abre com a chave do domínio',
    notAnEmail: 'O gift wrap não contém nenhum email',
    noMailFrom: 'O email não tem a tag mail-from',
    noRcptTo: 'O email não tem a tag rcpt-to',
    unsentDomain: (domain) => `${domain} não envia emails enquanto os seus registos SPF e DKIM não forem encontrados`,
    blockedKey: 'Esta chave está bloqueada neste servidor',
    oneFrom: 'O email precisa de um campo From com um único endereço',
    notMember: (address) => `${address} apenas recebe emails até um membro deste servidor convidar a respetiva chave`,
    receiveOnly: (address, domain) => `${address} apenas recebe emails: só os administradores enviam de ${domain}`,
    noPublicAddress: (address, domain) =>
      `${address} não existe: ${domain} não está aberto a todos, e a respetiva chave não tem lá nenhum endereço público`,
    notSenderAddress: (address) => `${address} não é um endereço do remetente`,
    notRelayable: (value) => `${value} não é um endereço para o qual se possa retransmitir um email`,
    tooManyRecipients: (max) => `Um email é retransmitido a ${max} destinatários no máximo`,
    empty: 'O email está vazio',
    invalidBlobHash: 'O email aponta para um blob com um hash inválido',
    noBlobKey: 'O email aponta para um blob sem indicar como o decifrar',
    undecryptableBlob: 'O blob do email não pode ser decifrado',
    domainGone: 'O domínio já não está ligado',
    keyQuota: (quota) => `Uma chave envia emails a ${quota} destinatários por dia no máximo`,
    ipQuota: (quota) => `Um endereço IP envia emails a ${quota} destinatários por hora no máximo`,
    tryLater: (refusal) => `${refusal}, tente novamente mais tarde`,
    adminsAsked: (refusal) => `${refusal}. Foi enviado um pedido aos administradores`,
    tellAdmins: (refusal, dashboard) => `${refusal}: diga-lhes quem é em ${dashboard}`,
  },
  deliveryReport: {
    subject: 'Email não entregue',
    mailSystem: (domain) => `Este é o sistema de correio de ${domain}.`,
    notDelivered: 'Não foi possível entregar o seu email a estes destinatários:',
    others: (count) =>
      count === 1 ? 'Mais 1 destinatário também não o recebeu.' : `Mais ${count} destinatários também não o receberam.`,
  },
  membershipRequest: {
    subject: (sender) => `Pedido de adesão de ${sender}`,
    asks: 'Esta chave pede para se tornar membro deste servidor:',
    decide: 'Um administrador aceita ou recusa o pedido aqui:',
    reply: (address) => `Para lhe escrever, responda a este email: a resposta segue para ${address}.`,
    noMessage: 'Tentou enviar um email, sem escrever nenhuma mensagem.',
    message: 'Mensagem da chave:',
  },
  welcome: {
    subject: 'Já pode enviar emails',
    member: 'É agora membro deste servidor.',
    sendFrom: 'Pode enviar emails a partir deste endereço, e dos outros que criar aqui:',
    sendAgain: 'Se um email foi recusado antes, envie-o novamente.',
  },
}

export default pt
