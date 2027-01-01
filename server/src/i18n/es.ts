import type { Messages } from './en.js'

const es: Messages = {
  refusals: {
    unopenedWrap: 'El gift wrap no se puede abrir con la clave del dominio',
    notAnEmail: 'El gift wrap no contiene ningún correo',
    noMailFrom: 'El correo no tiene etiqueta mail-from',
    noRcptTo: 'El correo no tiene etiqueta rcpt-to',
    unsentDomain: (domain) => `${domain} no envía correos hasta que se encuentren sus registros SPF y DKIM`,
    blockedKey: 'Esta clave está bloqueada en este servidor',
    oneFrom: 'El correo necesita un campo From con una sola dirección',
    notMember: (address) => `${address} solo recibe correos hasta que un miembro de este servidor invite a su clave`,
    receiveOnly: (address, domain) => `${address} solo recibe correos: desde ${domain} solo envían los administradores`,
    noPublicAddress: (address, domain) =>
      `${address} no existe: ${domain} no está abierto a todos, y su clave no tiene ahí ninguna dirección pública`,
    notSenderAddress: (address) => `${address} no es una dirección del remitente`,
    notRelayable: (value) => `${value} no es una dirección a la que se pueda retransmitir un correo`,
    tooManyRecipients: (max) => `Un correo se retransmite a ${max} destinatarios como máximo`,
    empty: 'El correo está vacío',
    invalidBlobHash: 'El correo apunta a un blob con un hash no válido',
    noBlobKey: 'El correo apunta a un blob sin indicar cómo descifrarlo',
    undecryptableBlob: 'El blob del correo no se puede descifrar',
    domainGone: 'El dominio ya no está conectado',
    keyQuota: (quota) => `Una clave envía correos a ${quota} destinatarios al día como máximo`,
    ipQuota: (quota) => `Una dirección IP envía correos a ${quota} destinatarios por hora como máximo`,
    tryLater: (refusal) => `${refusal}, vuelve a intentarlo más tarde`,
    adminsAsked: (refusal) => `${refusal}. Se ha enviado una solicitud a los administradores`,
    tellAdmins: (refusal, dashboard) => `${refusal}: diles quién eres en ${dashboard}`,
  },
  deliveryReport: {
    subject: 'Correo no entregado',
    mailSystem: (domain) => `Este es el sistema de correo de ${domain}.`,
    notDelivered: 'Tu correo no se pudo entregar a estos destinatarios:',
    others: (count) =>
      count === 1 ? '1 destinatario más tampoco lo recibió.' : `${count} destinatarios más tampoco lo recibieron.`,
  },
  membershipRequest: {
    subject: (sender) => `Solicitud de membresía de ${sender}`,
    asks: 'Esta clave pide ser miembro de este servidor:',
    decide: 'Un administrador acepta o rechaza la solicitud aquí:',
    reply: (address) => `Para escribirle, responde a este correo: se envía a ${address}.`,
    noMessage: 'Intentó enviar un correo y no escribió ningún mensaje.',
    message: 'Su mensaje:',
  },
  welcome: {
    subject: 'Ya puedes enviar correos',
    member: 'Ahora eres miembro de este servidor.',
    sendFrom: 'Puedes enviar correos desde esta dirección, y desde las demás que crees aquí:',
    sendAgain: 'Si antes se rechazó un correo, vuelve a enviarlo.',
  },
}

export default es
