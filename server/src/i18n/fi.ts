import type { Messages } from './en.js'

const fi: Messages = {
  refusals: {
    unopenedWrap: 'Gift wrapia ei voi avata verkkotunnuksen avaimella',
    notAnEmail: 'Gift wrap ei sisällä sähköpostia',
    noMailFrom: 'Sähköpostissa ei ole mail-from-tagia',
    noRcptTo: 'Sähköpostissa ei ole rcpt-to-tagia',
    unsentDomain: (domain) => `${domain} ei lähetä sähköpostia, ennen kuin sen SPF- ja DKIM-tietueet löytyvät`,
    blockedKey: 'Tämä avain on estetty tällä palvelimella',
    oneFrom: 'Sähköpostissa on oltava From-kenttä, jossa on yksi osoite',
    notMember: (address) =>
      `${address} vain vastaanottaa sähköpostia, kunnes joku tämän palvelimen jäsen kutsuu sen avaimen`,
    receiveOnly: (address, domain) =>
      `${address} vain vastaanottaa sähköpostia: verkkotunnuksesta ${domain} lähettävät vain ylläpitäjät`,
    noPublicAddress: (address, domain) =>
      `${address} ei ole olemassa: ${domain} ei ole avoin kaikille, eikä osoitteen avaimella ole siellä julkista osoitetta`,
    notSenderAddress: (address) => `${address} ei ole lähettäjän osoite`,
    notRelayable: (value) => `${value} ei ole osoite, johon sähköpostia voi välittää`,
    tooManyRecipients: (max) => `Sähköposti välitetään enintään ${max} vastaanottajalle`,
    empty: 'Sähköposti on tyhjä',
    invalidBlobHash: 'Sähköposti viittaa blobiin virheellisellä tiivisteellä',
    noBlobKey: 'Sähköposti viittaa blobiin kertomatta, miten sen salaus puretaan',
    undecryptableBlob: 'Sähköpostin blobin salausta ei voi purkaa',
    domainGone: 'Verkkotunnus ei ole enää yhdistetty',
    keyQuota: (quota) => `Yksi avain lähettää sähköpostia enintään ${quota} vastaanottajalle päivässä`,
    ipQuota: (quota) => `Yksi IP-osoite lähettää sähköpostia enintään ${quota} vastaanottajalle tunnissa`,
    tryLater: (refusal) => `${refusal}, yritä myöhemmin uudelleen`,
    adminsAsked: (refusal) => `${refusal}. Ylläpitäjille on lähetetty pyyntö`,
    tellAdmins: (refusal, dashboard) => `${refusal}: kerro heille osoitteessa ${dashboard}, kuka olet`,
  },
  deliveryReport: {
    subject: 'Sähköpostia ei toimitettu',
    mailSystem: (domain) => `Tämä viesti tulee verkkotunnuksen ${domain} sähköpostijärjestelmästä.`,
    notDelivered: 'Sähköpostiasi ei voitu toimittaa näille vastaanottajille:',
    others: (count) =>
      count === 1
        ? 'Myöskään 1 muu vastaanottaja ei saanut sitä.'
        : `Myöskään ${count} muuta vastaanottajaa ei saanut sitä.`,
  },
  membershipRequest: {
    subject: (sender) => `Jäsenyyspyyntö: ${sender}`,
    asks: 'Tämä avain pyytää päästä tämän palvelimen jäseneksi:',
    decide: 'Ylläpitäjä hyväksyy tai hylkää pyynnön täällä:',
    reply: (address) => `Voit kirjoittaa sille vastaamalla tähän sähköpostiin: vastaus menee osoitteeseen ${address}.`,
    noMessage: 'Se yritti lähettää sähköpostin eikä kirjoittanut viestiä.',
    message: 'Sen viesti:',
  },
  welcome: {
    subject: 'Voit nyt lähettää sähköpostia',
    member: 'Olet nyt tämän palvelimen jäsen.',
    sendFrom: 'Voit lähettää sähköpostia tästä osoitteesta ja muista täällä luomistasi osoitteista:',
    sendAgain: 'Jos sähköposti hylättiin aiemmin, lähetä se uudelleen.',
  },
}

export default fi
