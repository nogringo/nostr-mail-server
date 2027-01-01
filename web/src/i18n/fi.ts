import type { Messages } from './en'

// After any number but 1, Finnish puts the noun in the partitive singular.
const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

const fi: Messages = {
  language: 'Suomi',
  languageMenu: (language: string) => `Kieli: ${language}`,
  exampleDomain: 'verkkotunnuksesi.fi',

  pages: {
    index: {
      title: 'Nostr Mail, sähköpostiosoite npubillesi',
      description: 'Luo sähköpostiosoitteita Nostr-avaimellesi, ja lue ja lähetä niiden postia Nostr Mailissa.',
    },
    dashboard: {
      title: 'Osoitteesi Nostr Mailissa',
      description: 'Sähköpostiosoitteet, jotka toimittavat postin Nostr-avaimellesi.',
    },
    connect: {
      title: 'Yhdistä verkkotunnus Nostr Mailiin',
      description: 'Yhdistä verkkotunnus tähän Nostr Mail -palvelimeen.',
    },
    domain: {
      title: 'Verkkotunnus Nostr Mailissa',
      description: 'Nostr Mailiin yhdistetyn verkkotunnuksen osoitteet, DNS-tietueet ja asetukset.',
    },
    admin: {
      title: 'Nostr Mailin ylläpito',
      description:
        'Tämän Nostr Mail -palvelimen verkkotunnukset, jäsenyyspyynnöt, jäsenet, kiintiöt, väärinkäyttöilmoitukset ja asetukset.',
    },
  },

  common: {
    signIn: 'Kirjaudu sisään',
    cancel: 'Peruuta',
    yourAddresses: 'Osoitteesi',
    yourKey: 'avaimesi',
    yourNpub: 'npubisi',
    deliveredTo: (to: string) => `Saaja: ${to}`,
    noReport: 'Ei vielä ilmoituksia.',
    checked: (when: string) => `tarkistettu ${when}`,
    justNow: 'juuri nyt',
    loading: 'Ladataan',
    saving: 'Tallennetaan',
    save: 'Tallenna',
    remove: 'Poista',
    removing: 'Poistetaan',
    domain: 'Verkkotunnus',
  },

  copy: {
    action: 'Kopioi',
    done: 'Kopioitu',
    failed: 'Kopiointi epäonnistui',
    label: (what: string) => `Kopioi ${what}`,
  },

  landing: {
    title: 'Sähköpostiosoite npubillesi.',
    intro:
      'Kirjaudu sisään Nostr-avaimellasi ja luo osoitteita: yksi ihmisille, muita sivustoille, jotka sellaista pyytävät. Niiden posti saapuu sinulle Nostr Mailiin, ja kun jäsen kutsuu sinut, voit myös lähettää niistä.',
    getAddress: 'Hanki osoite',
    getApp: 'Hanki Nostr Mail',
    caption:
      'Npubisi on osoite, ja voit luoda muita. Kaikki ne vastaanottavat postia, ja kun joku palvelimen jäsen on kutsunut sinut, ne myös lähettävät. Julkinen osoite on myös NIP-05-tunnisteesi, kun taas yksityinen pitää avaimesi piilossa.',
    how: 'Näin se toimii',
    steps: [
      {
        title: 'Kirjaudu sisään Nostr-avaimellasi',
        text: 'Käytä selainlaajennusta, allekirjoitussovellusta tai bunkeria. Tiliä ei tarvitse luoda, eikä salasanaa valita.',
      },
      {
        title: 'Luo osoite',
        text: 'Valitse nimi tai ota satunnainen sivustolle, johon et luota. Poista se käytöstä, poista se kokonaan tai estä sen lähettäjät milloin vain.',
      },
      {
        title: 'Lue ja lähetä sen postia Nostr Mailissa',
        text: 'Osoitteeseen lähetetty posti tulee avaimellesi Nostrin kautta. Kun jäsen on kutsunut sinut, siitä lähettämäsi posti lähtee allekirjoitettuna sen verkkotunnuksen puolesta, joten vastaanottajat luottavat siihen.',
      },
    ],
    selfHost: 'Onko sinulla verkkotunnus? Pyöritä tätä palvelinta itse ja yhdistä verkkotunnuksesi siihen.',
    source: 'Lähdekoodi',
  },

  app: {
    subtitle: { addresses: 'npubillesi', admin: 'ylläpito' },
    signIn: {
      addresses: {
        title: 'Kirjaudu sisään Nostr-avaimellasi',
        intro:
          'Luomasi osoitteet toimittavat postin tälle avaimelle: kirjaudu myöhemmin samalla avaimella hallitaksesi niitä.',
      },
      admin: {
        title: 'Palvelimen ylläpitäjä',
        intro:
          'Kirjaudu sisään avaimella, joka on ADMIN_PUBKEYS-listassa, niin voit hallita tämän palvelimen verkkotunnuksia ja asetuksia.',
      },
    },
    nav: 'Sivusto',
    admin: 'Ylläpito',
    addAccount: 'Lisää tili',
    addAccountIntro: 'Kirjaudu sisään toisella avaimella. Jokaisen sivun yläreunan valikosta voit vaihtaa tiliä.',
  },

  account: {
    methods: { extension: 'Laajennus', bunker: 'Etäallekirjoittaja', key: 'Salainen avain' },
    menu: 'Tili',
    signedInAs: 'Kirjautuneena',
    switchTo: 'Vaihda tiliin',
    switching: 'Vaihdetaan',
    signOut: 'Kirjaudu ulos',
    signingOut: 'Kirjaudutaan ulos',
  },

  signIn: {
    connecting: 'Yhdistetään',
    unlocking: 'Avataan',
    withExtension: 'Kirjaudu laajennuksella',
    waitingForExtension: 'Odotetaan laajennusta',
    noExtension: 'Tästä selaimesta ei löytynyt Nostr-laajennusta.',
    signerApp: 'Tai käytä allekirjoitussovellusta',
    qrTitle: 'QR-koodi allekirjoitussovelluksen yhdistämiseen',
    scan: 'Skannaa se Amberilla tai muulla NIP-46-allekirjoittajalla ja hyväksy sitten yhteys.',
    openInApp: 'Avaa allekirjoitussovelluksessa',
    connectionLink: 'yhteyslinkki',
    hideQr: 'Piilota QR-koodi',
    showQr: 'Näytä QR-koodi',
    credential: 'Tai käytä bunkeria tai salaista avaintasi',
    credentialPlaceholder: 'bunker://..., name@domain, nsec1... tai ncryptsec1...',
    passwordLabel: 'ncryptsecin salasana',
    keyStays: 'Avain pysyy tässä selaimessa, eikä sitä lähetetä minnekään. Kirjaudu ulos poistaaksesi sen.',
    waitingForBunker: 'Bunkerisi ei ole vielä vastannut. Hyväksy pyyntö siellä tai tarkista, että se on verkossa.',
    approve: 'Bunkerisi pyytää sinua hyväksymään tämän sivuston.',
    openApproval: 'Avaa hyväksyntäsivu',
  },

  dashboard: {
    intro:
      'Luo osoitteita, jotka toimittavat postin avaimellesi, ja poista niitä milloin haluat. Myös tämän palvelimen ylläpitäjät voivat poistaa niitä.',
    blocked:
      'Tämän palvelimen ylläpitäjät ovat estäneet tämän avaimen: se ei lähetä postia eikä luo osoitteita. Osoitteesi vastaanottavat silti postia.',
    adminEmpty:
      'Yksikään osoite ei vielä toimita postia avaimellesi. Lisää sellainen verkkotunnuksen sivulta tai avaa verkkotunnus kaikille.',
    quotas: {
      title: 'Tämän palvelimen rajat',
      addressesPerHour: (limit: number) => `${count(limit, 'uusi osoite', 'uutta osoitetta')} tunnissa`,
      recipientsPerDay: (limit: number) =>
        `${count(limit, 'vastaanottaja', 'vastaanottajaa')} päivässä lähettämässäsi postissa`,
      addressesPerIpPerHour: (limit: number) =>
        `${count(limit, 'uusi osoite', 'uutta osoitetta')} tunnissa yhdestä IP-osoitteesta, kaikki avaimet yhteensä`,
      recipientsPerIpPerHour: (limit: number) =>
        `${count(limit, 'vastaanottaja', 'vastaanottajaa')} tunnissa yhdestä IP-osoitteesta lähetetyssä postissa, kaikki avaimet yhteensä`,
    },
  },

  privateServer: {
    title: 'Tämä palvelin on yksityinen',
    text: 'Sen ylläpitäjä jakaa osoitteet. Lähetä hänelle npubisi, niin saat osoitteen.',
  },

  joinRequest: {
    title: 'Luomasi osoitteet voivat vain vastaanottaa',
    text: 'Jotta voit lähettää niistä ja npub-osoitteestasi, pyydä tämän palvelimen jäsentä tai ylläpitäjää kutsumaan sinut ja anna hänelle npubisi.',
    label: 'Tai pyydä täällä, kun olet luonut osoitteen: kerro ylläpitäjille, kuka olet ja kenelle haluat kirjoittaa.',
    submit: 'Lähetä pyyntö',
    submitting: 'Lähetetään',
    waiting: (when: string) => `Lähetit pyynnön ylläpitäjille ${when}. Saat sähköpostin, jos he hyväksyvät sen.`,
    refused: 'Ylläpitäjät hylkäsivät pyyntösi. Jäsen voi silti kutsua sinut.',
    tried: (when: string) =>
      `Yritit lähettää sähköpostia ${when}, joten ylläpitäjiltä pyydettiin päästämään sinut jäseneksi. Saat sähköpostin, jos he hyväksyvät.`,
    triedRefused:
      'Yritit lähettää sähköpostia, eivätkä ylläpitäjät päästäneet sinua jäseneksi. Voit silti kirjoittaa heille kerran, ja jäsen voi silti kutsua sinut.',
    triedLabel: 'Kerro ylläpitäjille, kuka olet ja kenelle haluat kirjoittaa.',
  },

  invitations: {
    title: 'Kutsut',
    note: 'Olet jäsen: lähetät postia npub-osoitteestasi ja luomistasi osoitteista, ja samoin tekevät kutsumasi ihmiset. Kutsu vain ihmisiä, joihin luotat: jos joku heistä käyttää palvelinta väärin, sen ylläpitäjät voivat estää sinut ja kaikki, jotka toit mukaan.',
    invited: (when: string) => `Kutsuttu ${when}`,
    left: (n: number) => (n ? `${count(n, 'kutsu', 'kutsua')} jäljellä` : 'Ei kutsuja jäljellä'),
    waiting: (when: string) => `Voit alkaa kutsua ${when}.`,
    newKey: 'Kutsuttava avain',
    submit: 'Kutsu',
    submitting: 'Kutsutaan',
  },

  connect: {
    title: 'Yhdistä verkkotunnus',
    intro:
      'Kirjoita omistamasi verkkotunnus. Sen osoitteisiin lähetetty posti tulee sinulle Nostr Mailiin, kun sen DNS-tietueet on julkaistu.',
    connecting: 'Yhdistetään',
    submit: 'Yhdistä verkkotunnus',
  },

  domainStatus: {
    unchecked: 'Julkaise DNS-tietueet ja tarkista ne sitten',
    noMx: 'Odotetaan MX-tietuetta',
    waitingForA: 'Vastaanottaa postia, odotetaan A-tietuetta',
    waitingForNip05: 'Vastaanottaa postia, NIP-05:stä puuttuu vielä _smtp',
    waitingForSending: 'Vastaanottaa postia, lähettäminen odottaa SPF- ja DKIM-tietueita',
    ok: 'Lähettää ja vastaanottaa postia',
  },

  record: {
    name: (type: string) => `${type}-nimi`,
    value: (type: string) => `${type}-arvo`,
    priority: (priority: number) => `Prioriteetti ${priority}`,
    found: 'Löytyi:',
    status: { ok: 'Löytyi', missing: 'Puuttuu', mismatch: 'Eri arvo', error: 'Haku epäonnistui' },
    unchecked: 'Ei tarkistettu',
    optional: 'Valinnainen',
  },

  domainPage: {
    documentTitle: (domain: string) => `${domain} Nostr Mailissa`,
    tabs: { addresses: 'Osoitteet', dns: 'DNS', settings: 'Asetukset' },
    sections: (domain: string) => `Verkkotunnuksen ${domain} osiot`,
    missing: 'Tätä verkkotunnusta ei ole yhdistetty tähän palvelimeen.',
    shared: {
      title: 'Kenelle verkkotunnus on avoinna',
      audiences: {
        admins: 'Vain ylläpitäjät',
        allowlist: 'Ylläpitäjät ja sallittujen avainten luettelo',
        everyone: 'Kaikki',
      },
      note: 'Avaimet, joille avaat verkkotunnuksen, saavat postia osoitteeseen npub1...@ tässä verkkotunnuksessa ja luovat siihen muita osoitteita, jos sallit sen. Sallittujen avainten luettelo valitaan Ylläpito-sivun asetuksissa. Kun suljet verkkotunnuksen taas, jo luodut osoitteet säilyvät, samoin niiden avainten npub-osoitteet, joilla on julkinen osoite.',
      blocked: 'Kytke ensin catch-all-osoite pois päältä.',
    },
    creating: {
      title: 'Kuka voi luoda osoitteita',
      creators: { users: 'Kaikki avaimet, joille verkkotunnus on avoinna', admins: 'Vain ylläpitäjät' },
      note: 'Osoitteet, joita avaimet luovat itselleen, näkyvät yllä olevassa luettelossa, josta voit poistaa niitä. Nimet kuten abuse, postmaster ja support jäävät ylläpitäjille. Jos vain ylläpitäjät luovat osoitteita, muilla avaimilla on npub1...@ tässä verkkotunnuksessa ja jo luomansa osoitteet, ei muuta.',
    },
    sending: {
      title: 'Kuka voi lähettää sähköpostia',
      senders: { members: 'Jäsenet, sallittujen avainten luettelo ja ylläpitäjät', admins: 'Vain ylläpitäjät' },
      note: 'Osoitteista, joita avaimet luovat itselleen, ja osoitteesta npub1...@ tässä verkkotunnuksessa. Avaimet, jotka eivät voi lähettää, saavat niihin silti postia. Avaimelle antamastasi osoitteesta voi aina lähettää, samoin catch-all-osoitteista.',
    },
    receive: {
      title: 'Postin vastaanottamiseen',
      note: 'MX-tietue ohjaa kaiken verkkotunnuksen postin tänne. Jotkin DNS-palveluntarjoajat haluavat nimestä vain verkkotunnustasi edeltävän osan, kuten _dmarc, ja itse verkkotunnukselle ei mitään.',
    },
    send: {
      title: 'Postin lähettämiseen',
      note: 'SPF ja DKIM todistavat, että verkkotunnuksen posti todella tulee siltä. Jos verkkotunnuksella on jo SPF-tietue, lisää include siihen äläkä julkaise toista.',
    },
    checking: 'Tarkistetaan',
    check: 'Tarkista DNS',
    remove: {
      title: 'Poista verkkotunnus',
      effect: (domain: string) =>
        `${domain} lakkaa vastaanottamasta ja lähettämästä postia, ja sen osoitteet poistetaan. Posti osoitteeseen abuse@${domain} tulee silti tämän palvelimen ylläpitäjille.`,
      confirm: (domain: string) => `Poistetaanko ${domain}?`,
      button: 'Poista verkkotunnus',
    },
  },

  catchAll: {
    title: 'Catch-all',
    on: 'päällä',
    off: 'pois päältä',
    note: 'Osoite, jota ei vielä ole, kuten shop@ tai you+news@, luodaan yksityisenä valitsemallesi avaimelle, kun sen ensimmäinen posti saapuu, ja se näkyy yllä olevassa luettelossa. Poistettua osoitetta ei luoda uudelleen.',
    blocked: 'Avaa verkkotunnus ensin vain ylläpitäjille.',
    key: 'Avain, joka saa postin',
    change: 'Vaihda avain',
    turnOn: 'Kytke päälle',
    turnOff: 'Kytke pois',
  },

  addresses: {
    intro:
      'Osoitteeseen lähetetty posti menee Nostr-avaimille, joihin osoite viittaa, ja jokainen niistä voi lähettää siitä. Kuka tahansa voi selvittää julkisen osoitteen avaimen (NIP-05), kun taas yksityinen osoite pitää sen piilossa, samoin osoite, jolla on useita avaimia. Käytöstä poistettu osoite hävittää postinsa lähettäjän tietämättä ja voi silti lähettää.',
    createdBy: (key: string) => `${key}, joka loi sen`,
    deleted: (n: number) => `Poistetut osoitteet (${n})`,
    deletedNote:
      'Niihin tuleva posti hylätään, eikä kukaan luo niitä uudelleen, ei käsin eikä catch-all-osoitteen kautta, ennen kuin sallit ne.',
    allowing: 'Sallitaan',
    allowAll: 'Salli kaikki',
    allowAgain: 'Salli uudelleen',
    private: 'Yksityinen',
    disabled: 'Pois käytöstä',
    receiveOnly: 'Vain vastaanotto',
    makePublic: 'Tee julkiseksi',
    makePrivate: 'Tee yksityiseksi',
    enable: 'Ota käyttöön',
    disable: 'Poista käytöstä',
    keys: 'Avaimet',
    keysNote:
      'Jokainen avain saa osoitteeseen lähetetyn postin ja voi lähettää siitä. Kun avaimia on useampi, osoite on yksityinen: NIP-05 näyttää vain yhden avaimen, joten Nostr-sovellusten postin on kuljettava tämän palvelimen kautta, jotta se tavoittaa ne kaikki.',
    newKey: 'Uusi avain',
    addKey: 'Lisää avain',
    removeKey: 'Poista',
    removingKey: 'Poistetaan',
    counts: (received: number, blocked: number, sent: number) =>
      `${count(received, 'vastaanotettu', 'vastaanotettua')}, ${count(blocked, 'estetty', 'estettyä')}, ${count(sent, 'lähetetty', 'lähetettyä')}`,
    senders: (n: number) => (n ? `Estetyt lähettäjät (${n})` : 'Estä lähettäjiä'),
    sendersNote:
      'Näiden lähettäjien posti otetaan vastaan ja hävitetään heille kertomatta, kuten käytöstä poistettu osoite tekee. Verkkotunnus estää myös aliverkkotunnuksensa. Jokainen viesti tarkistetaan sen From-kentän ja kirjekuoren lähettäjän perusteella.',
    newSender: 'Estettävä lähettäjä',
    senderPlaceholder: 'spam@example.com tai example.com',
    block: 'Estä',
    blocking: 'Estetään',
    unblock: 'Poista esto',
    unblocking: 'Poistetaan estoa',
    newAddress: 'Uusi osoite',
    namePlaceholder: 'nimi',
    nameLength: (n: number) => `Vähintään ${count(n, 'merkki', 'merkkiä')}.`,
    deliveredTo: 'Saaja',
    privateNote: 'Posti saapuu edelleen, mutta kukaan ei voi selvittää avainta, jolle se menee.',
    adding: 'Lisätään',
    add: 'Lisää osoite',
    addRandom: 'Lisää satunnainen osoite',
    randomNote: 'Palvelin valitsee nimen, joka ei ole kenelläkään, kuten ribbon_forest042.',
  },

  yourAddresses: {
    withOthers: (others: number) => `avaimesi ja ${count(others, 'muu', 'muuta')}`,
    given: 'avaimesi, tämän palvelimen ylläpitäjien hallinnoima',
  },

  abuseReport: {
    noSubject: '(ei aihetta)',
    from: (sender: string) => `Lähettäjä: ${sender}`,
    emptySender: 'tyhjä',
    to: (domain: string) => `Vastaanottaja: abuse@${domain}`,
    hide: 'Piilota viesti',
    show: 'Näytä viesti',
    download: 'Lataa .eml',
    confirm: 'Poistetaanko tämä ilmoitus?',
    deleting: 'Poistetaan',
    delete: 'Poista',
    cutShort: 'Katkaistu tähän: lataa .eml lukeaksesi loput.',
  },

  domainKey: {
    title: 'Verkkotunnuksen avain',
    intro: (domain: string) =>
      `Sovellukset löytävät tämän avaimen nimellä _smtp@${domain}. Se kirjoittaa verkkotunnuksen vastaanottaman postin ja avaa sen lähettämän postin.`,
    publicKey: 'Julkinen avain',
    thePublicKey: 'julkinen avain',
    hidden: 'Piilotettu',
    secretKey: 'Salainen avain. Kuka tahansa, jolla se on, voi lukea verkkotunnuksesta lähetetyn postin.',
    theSecretKey: 'salainen avain',
    hide: 'Piilota',
    show: 'Näytä',
    ownKey: 'Käytä omaa avaintasi',
    ownKeyNote: (domain: string) =>
      `Liitä sellaisen avaimen nsec, joka on luotu vain tätä verkkotunnusta varten. Palvelin avaa jokaisen avaimelle lähetetyn viestin ja korvaa sen releluettelot. Avaimesi korvaa verkkotunnuksen ${domain} nykyisen avaimen, joten tallenna ensin nykyinen nsec, jos tarvitset sitä.`,
    placeholder: 'nsec1...',
    replacing: 'Korvataan',
    submit: 'Käytä tätä avainta',
  },

  nip05: {
    title: 'Nostr-sovelluksille (NIP-05)',
    intro: (domain: string) =>
      `Nostr-sovellukset hakevat verkkotunnuksen ${domain} osoitteet ja _smtp-avaimen, jonka kautta ne lähettävät sen postin, osoitteesta https://${domain}/.well-known/nostr.json.`,
    hosts: { server: 'Tämä palvelin A-tietueen kautta', owner: 'Oma verkkosivustoni' },
    hostLegend: (domain: string) => `Kuka tarjoaa verkkotunnuksen ${domain} NIP-05:n`,
    serverAnswers: (domain: string) =>
      `Tämä palvelin vastaa siellä, kun A-tietue osoittaa tänne, verkkotunnuksen ${domain} mahdollisen verkkosivuston sijaan.`,
    relay:
      'Välitä tämä polku tähän osoitteeseen välityspalvelimella, älä uudelleenohjauksella, jonka NIP-05-asiakkaat jättävät huomiotta. Silloin tämä palvelin vastaa verkkotunnuksen jokaisesta osoitteesta ja pitää yksityiset piilossa.',
    relayAddress: 'välitysosoite',
    nginx: 'nginx, verkkotunnuksen server-lohkossa',
    caddy: 'Caddy, verkkotunnuksen sivustolohkossa',
    withoutRelay: 'Ilman välitystä',
    staticNote:
      'Lisää nämä nimet tiedostoon, joka tarjoillaan otsakkeella Access-Control-Allow-Origin: *, ja päivitä se aina, kun jokin osoite muuttuu. Yksityiset osoitteet ja osoitteet, joilla on useita avaimia, jäävät siitä pois.',
    names: 'nostr.json-nimet',
  },

  admin: {
    tabs: {
      domains: 'Verkkotunnukset',
      requests: 'Pyynnöt',
      members: 'Jäsenet',
      blocked: 'Estetyt avaimet',
      quotas: 'Kiintiöt',
      abuse: 'Väärinkäyttö',
      server: 'Palvelin',
      settings: 'Asetukset',
    },
    sections: 'Ylläpidon osiot',
    noDomain: 'Yhtään verkkotunnusta ei ole vielä yhdistetty.',
    summary: (connected: number, sending: number, addresses: number) =>
      `${count(connected, 'verkkotunnus', 'verkkotunnusta')} yhdistetty, ${sending} lähettää ja vastaanottaa. ${count(addresses, 'nimetty osoite', 'nimettyä osoitetta')}.`,
    abuseNote:
      'Verkkotunnusten abuse@-osoitteisiin lähetetty posti, uusin ensin. Poistamasi ilmoitus poistuu kaikilta ylläpitäjiltä.',
    toFix: (n: number) => `${count(n, 'tietue', 'tietuetta')} korjattavana`,
    allFound: 'Kaikki tietueet löytyivät',
    serverHints: {
      host: 'Yhdistettyjen verkkotunnusten MX. Ei AAAA-tietuetta.',
      ptr: 'Asetetaan hosting-palveluntarjoajalla.',
      spf: 'Yhdistettyjen verkkotunnusten SPF sisältää sen.',
      nostr: 'Rele ja Blossom-palvelin. Myös CNAME sivustoon toimii.',
    },
    namedAddresses: (n: number) => count(n, 'nimetty osoite', 'nimettyä osoitetta'),
    sharedWith: { allowlist: 'avoin sallittujen avainten luettelolle', everyone: 'avoin kaikille' },
  },

  requests: {
    note: 'Avaimet, jotka pyytävät päästä jäseniksi tai yrittivät lähettää sähköpostia olematta jäseniä, jäsentesi eniten seuraamat ensin. Hylätty avain ei voi pyytää uudelleen, mutta avain, joka vain yritti lähettää, voi vielä kirjoittaa ylläpitäjille kerran. Voit silti lisätä minkä tahansa niistä Jäsenet-välilehdeltä.',
    empty: 'Ei odottavia pyyntöjä.',
    followers: (n: number) => count(n, 'jäsen seuraa', 'jäsentä seuraa'),
    addressSince: (when: string) => `Ensimmäinen osoite luotu ${when}`,
    noAddress: 'Ei luotuja osoitteita',
    asked: (when: string) => `Pyysi ${when}`,
    tried: (address: string) => `Yritti lähettää sähköpostia osoitteesta ${address} eikä kirjoittanut viestiä.`,
    triedWhen: (when: string) => `Yritti ${when}`,
    accept: 'Hyväksy',
    refuse: 'Hylkää',
    more: (n: number) =>
      `${count(n, 'muu, vähemmän seurattu pyyntö', 'muuta, vähemmän seurattua pyyntöä')}. Vastaa näihin ja lataa sivu uudelleen nähdäksesi ne.`,
  },

  members: {
    note: 'Jäsen lähettää postia npub-osoitteestaan ja luomistaan osoitteista ja kutsuu muita kiintiöiden rajoissa. Muut avaimet lähettävät vain osoitteista, jotka annat niille, paitsi asetuksissa valitun luettelon avaimet. Estetty jäsen palaa jäseneksi, kun poistat sen avaimen eston.',
    empty: 'Ei vielä jäseniä.',
    invitedBy: (npub: string, when: string) => `${npub} kutsui ${when}`,
    broughtIn: (n: number) => `Toi mukaan ${count(n, 'jäsenen', 'jäsentä')}`,
    blocked: 'Estetty',
    blockBranch: 'Estä haara',
    confirmBranch: (n: number) =>
      n === 1
        ? 'Estetäänkö tämä avain ja jäsen, jonka se toi mukaan?'
        : `Estetäänkö tämä avain ja ${n} jäsentä, jotka se toi mukaan suoraan tai välillisesti?`,
    newKey: 'Lisättävä avain',
    submit: 'Lisää jäsen',
    submitting: 'Lisätään',
  },

  keySearch: {
    label: 'Hae avainta',
    notFound: 'Mikään avain ei vastaa hakua.',
    more: (n: number) => `${count(n, 'muu avain', 'muuta avainta')} löytyy haulla.`,
  },

  blockedKeys: {
    note: 'Estetty avain ei lähetä postia eikä luo osoitteita. Sen osoitteet vastaanottavat silti postia.',
    empty: 'Yhtään avainta ei ole estetty.',
    blocked: (when: string) => `Estetty ${when}`,
    newKey: 'Estettävä avain',
    submit: 'Estä avain',
  },

  quotas: {
    names: {
      minNameLength: 'Osoitteen lyhin nimi',
      addressesPerHour: 'Luotuja osoitteita tunnissa',
      recipientsPerDay: 'Vastaanottajia avainta kohden päivässä',
      addressesPerIpPerHour: 'Luotuja osoitteita tunnissa yhdestä IP-osoitteesta',
      recipientsPerIpPerHour: 'Vastaanottajia tunnissa yhdestä IP-osoitteesta',
      invitations: 'Kutsuja jäsentä kohden',
      daysBeforeInviting: 'Päiviä ennen kutsumista',
      requestsPerIpPerHour: 'Jäsenyyspyyntöjä tunnissa yhdestä IP-osoitteesta',
    },
    notes: {
      minNameLength:
        'Merkkeinä, avainten itse valitsemille nimille. Lyhyempiä nimiä antavat vain ylläpitäjät. Raja ei koske satunnaisia nimiä, catch-all-osoitetta eikä jo olemassa olevia osoitteita.',
      addressesPerHour:
        'Avainta kohden ja verkkotunnuksen catch-all-osoitetta kohden, viimeisen tunnin aikana, poistetut osoitteet mukaan lukien. Kun catch-all-osoite saavuttaa rajan, posti sen verkkotunnuksen tuntemattomiin osoitteisiin hylätään.',
      recipientsPerDay:
        'Viimeisen 24 tunnin aikana, avaimen kaikista osoitteista. Postia, joka ylittäisi rajan, ei lähetetä.',
      addressesPerIpPerHour:
        'Viimeisen tunnin aikana, kaikki avaimet yhteensä, poistetut osoitteet mukaan lukien. IPv6-osoitteet lasketaan /64-lohkoittain. Laskuri on vain muistissa: IP-osoitteita ei tallenneta, ja uudelleenkäynnistys nollaa sen.',
      recipientsPerIpPerHour:
        'Tämän palvelimen releen kautta viimeisen tunnin aikana lähetetyn postin vastaanottajat, kaikki avaimet yhteensä. Posti, joka ylittäisi rajan, odottaa, ja sovellus lähettää sen myöhemmin uudelleen. IPv6-osoitteet lasketaan /64-lohkoittain, ja laskuri on vain muistissa.',
      invitations: 'Yhteensä, estetyt jäsenet mukaan lukien. Arvolla 0 vain ylläpitäjät tuovat jäseniä.',
      daysBeforeInviting:
        'Kuinka kauan uusi jäsen odottaa ennen ensimmäistä kutsuaan, jottei kukaan kasvata valetilien ketjua yhdessä päivässä.',
      requestsPerIpPerHour:
        'Kaikki avaimet yhteensä. Myös avain, joka yrittää lähettää olematta jäsen, tekee pyynnön. Arvolla 0 kukaan ei voi pyytää. IPv6-osoitteet lasketaan /64-lohkoittain, ja laskuri on vain muistissa.',
    },
    serverTitle: 'Palvelimen kiintiöt',
    serverNote:
      'Ne koskevat kaikkia avaimia ylläpitäjien avaimia lukuun ottamatta sekä jokaisen verkkotunnuksen catch-all-osoitetta. Tyhjä kenttä tarkoittaa, ettei rajaa ole.',
    noLimit: 'Ei rajaa',
  },

  settings: {
    receivedSize: {
      title: 'Suurin vastaanotettu viesti',
      note: 'Tätä suurempi posti muilta palvelimilta hylätään sen saapuessa. Liitteet kasvavat kolmanneksella koodattuina: Gmail ja Outlook lähettävät noin 35 Mt:n viestejä.',
      label: 'Suurin vastaanotettu viesti megatavuina',
      unit: 'Mt',
    },
    sentSize: {
      title: 'Suurin lähetetty viesti',
      note: 'Tätä suurempaa postia ei lähetetä, kun sovellus antaa sen lähetettäväksi. Gmailin käyttäjät voivat liittää 25 Mt, noin 34 Mt koodattuna. Vastaanottajien palvelimilla on omat rajansa.',
      label: 'Suurin lähetetty viesti megatavuina',
      unit: 'Mt',
    },
    blobStorage: {
      title: 'Blobien tallennustila',
      note: 'Palvelimen sisäänrakennetulle Blossom-palvelimelle ladattavat tiedostot hylätään, kun sen säilyttämät blobit saavuttavat yhteensä tämän koon. Blob poistuu pian sen sähköpostin lähettämisen jälkeen tai vuorokauden kuluttua latauksesta. Pidä raja reilusti suurinta lähetettyä viestiä suurempana.',
      label: 'Blobien tallennustila megatavuina',
      unit: 'Mt',
    },
    blossom: {
      title: 'Blossom-palvelimet',
      note: 'Annetaan uusille verkkotunnuksille sitä vastaanotettua postia varten, joka on liian suuri gift wrapiin, ja palvelimen oma avain käyttää niitä. Jo yhdistetyt verkkotunnukset pitävät omansa. Verkkotunnusten lähettämä posti kulkee palvelimen sisäänrakennetun Blossom-palvelimen kautta.',
    },
    indexerRelays: {
      title: 'Indeksointireleet',
      note: 'Niistä palvelin etsii muiden avainten releet ja Blossom-palvelimet, ja niihin verkkotunnusten avaimet julkaisevat luettelonsa. Tallentaminen julkaisee jokaisen verkkotunnusavaimen luettelot uudelleen.',
    },
    dnsbl: {
      title: 'DNS-estolistat',
      note: 'Posti palvelimelta, jonka nämä vyöhykkeet listaavat, hylätään sen saapuessa, paitsi valitukset osoitteeseen abuse@. Spamhaus hylkää kyselyt, jotka tulevat julkisten nimipalvelimien kautta: määritä oma nimipalvelin muuttujassa DNS_SERVERS tai käytä Spamhaus DQS -avaimen vyöhykettä, kuten avaimesi.zen.dq.spamhaus.net. Jätä tyhjäksi, niin mitään listaa ei tarkisteta.',
    },
    requestWatchers: {
      title: 'Jäsenyyspyynnöistä kerrottavat avaimet',
      note: 'Ylläpitäjät saavat sähköpostin ja Nmail-ilmoituksen jokaisesta jäsenyyspyynnöstä. Lisää muiden avainten npubit, enintään kymmenen, niin nekin saavat tiedon: ne näkevät pyytävän avaimen npubin, osoitteen ja viestin, mutta niistä ei tule ylläpitäjiä. Jätä tyhjäksi, jos haluat kertoa vain ylläpitäjille.',
    },
    allowlist: {
      title: 'Sallittujen avainten luettelo',
      note: 'Tämän luettelon avaimet lähettävät sähköpostia kuten jäsenet, ilman kutsua, mutta eivät kutsu ketään. Anna https://-osoite tekstitiedostoon, jossa on yksi npub tai heksamuotoinen julkinen avain riviä kohden. Palvelin lukee sen tallennettaessa ja sen jälkeen tunnin välein, ja säilyttää viimeisimmän kopion, jos lukeminen ei onnistu. Avain, jonka estät tai jonka pyynnön olet hylännyt, ei lähetä. Jätä tyhjäksi, jos et halua käyttää luetteloa.',
    },
    onePerLine: (title: string) => `${title}, yksi riviä kohden`,
  },

  errors: {
    codes: {
      invalid_domain: 'Anna verkkotunnus, kuten example.com.',
      domain_not_found: 'Tätä verkkotunnusta ei ole enää yhdistetty tähän palvelimeen. Lataa sivu uudelleen.',
      invalid_local_part: 'Käytä kirjaimia, numeroita, pisteitä, yhdysmerkkejä ja alaviivoja, enintään 64 merkkiä.',
      reserved_local_part: 'Tämä nimi on varattu.',
      local_part_too_short:
        'Tämä nimi on liian lyhyt. Valitse pidempi tai pyydä tätä nimeä tämän palvelimen ylläpitäjältä.',
      invalid_pubkey: 'Anna npub tai heksamuotoinen julkinen avain.',
      invalid_pubkeys: 'Anna npub tai heksamuotoinen julkinen avain.',
      too_many_pubkeys: 'Osoitteella voi olla enintään 50 avainta. Poista ensin yksi.',
      address_not_found: 'Tätä osoitetta ei ole enää olemassa. Lataa sivu uudelleen.',
      address_taken: 'Tämä osoite on jo käytössä. Valitse toinen nimi.',
      address_deleted:
        'Tämä osoite on poistettu. Tämän palvelimen ylläpitäjän on sallittava se uudelleen, ennen kuin kukaan voi luoda sen.',
      deleted_address_not_found: 'Tätä osoitetta ei ole enää merkitty poistetuksi. Lataa sivu uudelleen.',
      domain_not_shared: 'Tämä verkkotunnus ei enää anna avaimesi luoda osoitteita. Lataa sivu uudelleen.',
      invalid_shared: 'Palvelin ei ymmärtänyt tätä muutosta. Lataa sivu uudelleen.',
      invalid_creating: 'Palvelin ei ymmärtänyt tätä muutosta. Lataa sivu uudelleen.',
      invalid_sending: 'Palvelin ei ymmärtänyt tätä muutosta. Lataa sivu uudelleen.',
      domain_shared: 'Tämä verkkotunnus on avoinna muille avaimille. Avaa se ensin vain ylläpitäjille.',
      domain_catch_all: 'Catch-all-osoite on päällä. Kytke se ensin pois.',
      invalid_nsec: 'Anna nsec1-alkuinen salainen avain.',
      admin_key: 'Tämä avain kuuluu tämän palvelimen ylläpitäjälle. Käytä toista.',
      key_in_use: 'Toinen verkkotunnus käyttää jo tätä avainta.',
      not_admin: 'Tämä avain ei ole tämän palvelimen ylläpitäjä. Lisää sen npub muuttujaan ADMIN_PUBKEYS.',
      key_blocked: 'Tämän palvelimen ylläpitäjät ovat estäneet tämän avaimen.',
      not_member: 'Vain tämän palvelimen jäsenet voivat kutsua muita.',
      already_member: 'Tämä avain on jo jäsen.',
      invitation_too_early: 'Liityit liian hiljattain, jotta voisit kutsua ketään. Yritä myöhemmin uudelleen.',
      invitation_limit: 'Sinulla ei ole kutsuja jäljellä.',
      invalid_message: 'Kirjoita enintään 500 merkin viesti.',
      no_address: 'Luo ensin osoite ja pyydä sitten.',
      already_requested: 'Olet jo pyytänyt. Lataa sivu uudelleen.',
      request_ip_quota:
        'IP-osoitteestasi on tullut viimeisen tunnin aikana liikaa pyyntöjä. Yritä myöhemmin uudelleen.',
      request_not_found: 'Tähän pyyntöön on jo vastattu. Lataa sivu uudelleen.',
      blocked_key_not_found: 'Tämä avain ei ole enää estetty. Lataa sivu uudelleen.',
      abuse_report_not_found: 'Tätä ilmoitusta ei ole enää olemassa. Lataa sivu uudelleen.',
      invalid_max_received_message_bytes: 'Anna koko 1 ja 1024 Mt:n väliltä.',
      invalid_max_sent_message_bytes: 'Anna koko 1 ja 1024 Mt:n väliltä.',
      invalid_max_blob_storage_bytes: 'Anna koko 1 Mt:n ja 1 Tt:n väliltä.',
      invalid_blossom_servers: 'Anna vähintään yhden julkisen palvelimen https://-URL, yksi riviä kohden.',
      invalid_indexer_relays: 'Anna vähintään yhden julkisen releen wss://-URL, yksi riviä kohden.',
      invalid_dnsbl_zones: 'Anna enintään viisi vyöhykkeen nimeä, kuten zen.spamhaus.org, yksi riviä kohden.',
      invalid_request_watchers: 'Anna enintään kymmenen npubia tai heksamuotoista julkista avainta, yksi riviä kohden.',
      invalid_allowlist_url: 'Anna julkisen tiedoston https://-osoite.',
      unreadable_allowlist:
        'Tästä osoitteesta ei löytynyt yhtään avainta. Sen on oltava tekstitiedosto, jossa on yksi npub tai heksamuotoinen julkinen avain riviä kohden.',
      invalid_quotas: 'Anna kokonaislukuja tai jätä kenttä tyhjäksi.',
      address_rate_quota:
        'Olet luonut niin monta osoitetta kuin tämä palvelin sallii tunnissa. Yritä myöhemmin uudelleen.',
      address_ip_quota:
        'IP-osoitteestasi on luotu viimeisen tunnin aikana niin monta osoitetta kuin tämä palvelin sallii. Yritä myöhemmin uudelleen.',
      invalid_sender: 'Anna osoite, kuten spam@example.com, tai verkkotunnus, kuten example.com.',
      blocked_senders_limit:
        'Tämä osoite estää jo niin monta lähettäjää kuin se voi. Poista ensin yhden esto tai estä heidän verkkotunnuksensa.',
      blocked_sender_not_found: 'Tämä lähettäjä ei ole enää estetty. Lataa sivu uudelleen.',
      no_extension: 'Tästä selaimesta ei löytynyt Nostr-laajennusta.',
      invalid_bunker: 'Anna bunker://-linkki, bunkerisi name@domain-osoite, nsec tai ncryptsec.',
      bunker_canceled: 'Peruutit pyynnön ennen kuin bunkerisi vastasi.',
      bunker_unreachable: 'Bunkeriisi ei saatu yhteyttä sen releiden kautta. Yritä uudelleen.',
      stale_event:
        'Tämä allekirjoitus on yli 10 minuuttia vanha, tai tämän laitteen kello on väärässä. Yritä uudelleen.',
      nostr_connect_closed: 'Releet sulkivat yhteyden. Näytä QR-koodi uudelleen.',
      invalid_secret_key: 'Anna nsec1- tai ncryptsec1-alkuinen salainen avain.',
      wrong_password: 'Tämä salasana ei avaa tätä ncryptseciä.',
      account_signed_out: 'Tämä tili kirjattiin ulos toisessa välilehdessä. Kirjaudu sillä uudelleen sisään.',
    },
    signatureRefused: (code: string) => `Palvelin hylkäsi allekirjoituksen (${code}).`,
    status: (status: number, code: string) => `Palvelin vastasi ${status} (${code}).`,
    unreachable: 'Palvelinta ei tavoitettu.',
  },
}

export default fi
