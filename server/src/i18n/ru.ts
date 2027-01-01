import type { Messages } from './en.js'

const plural = new Intl.PluralRules('ru')

// Dative: 1 and 21 take the singular, every other count the plural.
const recipientsDative = (count: number) => `${count} ${plural.select(count) === 'one' ? 'получателю' : 'получателям'}`

const ru: Messages = {
  refusals: {
    unopenedWrap: 'Gift wrap не открывается ключом домена',
    notAnEmail: 'Gift wrap не содержит письма',
    noMailFrom: 'В письме нет тега mail-from',
    noRcptTo: 'В письме нет тега rcpt-to',
    unsentDomain: (domain) => `${domain} не отправляет письма, пока не найдены его записи SPF и DKIM`,
    blockedKey: 'Этот ключ заблокирован на этом сервере',
    oneFrom: 'В письме должно быть поле From с одним адресом',
    notMember: (address) => `${address} только принимает письма, пока участник этого сервера не пригласит его ключ`,
    receiveOnly: (address, domain) =>
      `${address} только принимает письма: отправлять с ${domain} могут только администраторы`,
    noPublicAddress: (address, domain) =>
      `${address} не существует: ${domain} открыт не для всех, и у его ключа там нет публичного адреса`,
    notSenderAddress: (address) => `${address} не является адресом отправителя`,
    notRelayable: (value) => `${value} не является адресом, на который можно переслать письмо`,
    tooManyRecipients: (max) => `Письмо пересылается не более чем ${recipientsDative(max)}`,
    empty: 'Письмо пустое',
    invalidBlobHash: 'Письмо ссылается на blob с недействительным хешем',
    noBlobKey: 'Письмо ссылается на blob, не указывая, как его расшифровать',
    undecryptableBlob: 'Не удаётся расшифровать blob письма',
    domainGone: 'Домен больше не подключён',
    keyQuota: (quota) => `Один ключ отправляет письма не более чем ${recipientsDative(quota)} в сутки`,
    ipQuota: (quota) => `Один IP-адрес отправляет письма не более чем ${recipientsDative(quota)} в час`,
    tryLater: (refusal) => `${refusal}, повторите попытку позже`,
    adminsAsked: (refusal) => `${refusal}. Администраторам отправлен запрос`,
    tellAdmins: (refusal, dashboard) => `${refusal}: расскажите им, кто вы, на ${dashboard}`,
  },
  deliveryReport: {
    subject: 'Письмо не доставлено',
    mailSystem: (domain) => `Это почтовая система ${domain}.`,
    notDelivered: 'Ваше письмо не удалось доставить этим получателям:',
    others: (count) => {
      const form = plural.select(count)
      if (form === 'one') return `Ещё ${count} получатель тоже не получил его.`
      return `Ещё ${count} ${form === 'few' ? 'получателя' : 'получателей'} тоже не получили его.`
    },
  },
  membershipRequest: {
    subject: (sender) => `Запрос на участие от ${sender}`,
    asks: 'Этот ключ просит стать участником этого сервера:',
    decide: 'Администратор принимает или отклоняет запрос здесь:',
    reply: (address) => `Чтобы написать ему, ответьте на это письмо: оно уйдёт на ${address}.`,
    noMessage: 'Он пытался отправить письмо и не написал сообщения.',
    message: 'Его сообщение:',
  },
  welcome: {
    subject: 'Теперь вы можете отправлять письма',
    member: 'Теперь вы участник этого сервера.',
    sendFrom: 'Вы можете отправлять письма с этого адреса и с других, которые создадите здесь:',
    sendAgain: 'Если письмо раньше было отклонено, отправьте его снова.',
  },
}

export default ru
