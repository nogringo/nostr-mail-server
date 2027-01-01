// The names that speak for a domain, which only its admins give: mail from them would pass for the domain's own, and
// mail to them is meant for whoever runs it. Without separators, and in the languages of the website too.
const ROLES = `
abuse hostmaster mailerdaemon majordomo noc postmaster root usenet uucp webmaster www ftp
admin administration administrator admins ssladmin ssladministrator sslwebmaster sysadmin system

client clients contact contacts contactus customer customers feedback hello help
helpcenter helpdesk info information inquiries inquiry enquiries enquiry office reception service services support
welcome

bank banking billing checkout donate donation donations finance invoice invoices order orders pay payment payments
payroll purchase purchases refund refunds renewal sales shop store subscription subscriptions treasurer treasury

2fa access account accounts activate activation alert alerts auth authentication backup confirm confirmation identity
login logout mfa oauth otp passkey passkeys password passwords recover recovery register registration
reset restore security signin signup sso unlock validate validation vault verification
verify wallet

bounty bugbounty cert csirt disclosure emergency fraud incident incidents phishing psirt safety scam soc spam trust
vulnerability

ceo cfo chairman ciso coo cto director founder founders hr humanresources management manager mod moderation moderator
moderators mods official operator owner president staff team

accounting career careers compliance copyright dmca dpo gdpr job jobs law legal marketing media news partner partners
partnership partnerships pr press privacy recruiting recruitment rgpd terms

api app bot dev developer developers devops dns engineering hosting it operations ops server status tech website

announcement announcements autoreply bounce bounces daemon dkim dmarc donotreply email emails imap mail mailer mailing
newsletter newsletters noreply notice notices notification notifications notify pop reply smtp spf tlsrpt unsubscribe
update updates

aide assistance compte comptes comptabilite direction equipe facturation facture factures motdepasse paiement
paiements recuperation remboursement securite

buchhaltung datenschutz hilfe kennwort konto kontakt kundendienst kundenservice passwort rechnung rechnungen
sicherheit zahlung

administracion administrador ayuda clave contacto contrasena cuenta cuentas facturacion pago pagos seguridad soporte

aiuto amministratore amministrazione assistenza contatti contatto fatturazione pagamenti pagamento sicurezza supporto

administracao ajuda atendimento conta contas contato contatos faturacao faturamento senha seguranca suporte

apu asiakaspalvelu laskutus maksu maksut salasana tietoturva tili tuki turvallisuus yllapito
`
  .trim()
  .split(/\s+/)

// Whether a local part is made of such names and of the domain's own alone, like security-team, or examplesupport24 on
// example.com.
export function speaksForDomain(localPart: string, domain: string): boolean {
  const [label] = domain.split('.')
  // Without duplicates, or a long name that does not match would take ages.
  const names = [...new Set([...ROLES, label.replaceAll('-', '')])].join('|')
  return new RegExp(`^(?:${names})+\\d*$`).test(localPart.replace(/[._-]/g, ''))
}
