import { type ComponentType, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { type Locale, LocaleContext, localize, MESSAGES } from '../i18n'
import { isKnownAdmin, subscribeToAdmins } from '../lib/admins'
import { keepFocus } from '../lib/focus'
import { listAccounts, restoreSession, type Signer, signOut, switchAccount } from '../lib/signer'
import AccountMenu from './AccountMenu'
import Admin from './Admin'
import BunkerNotice from './BunkerNotice'
import Connect from './Connect'
import Dashboard from './Dashboard'
import DomainPage from './DomainPage'
import SignIn from './SignIn'
import { useHash } from './Tabs'
import { LanguageMenu } from './ui'

interface View {
  area: 'addresses' | 'admin'
  Page: ComponentType<{ signer: Signer }>
  // Picks which of the signed-in accounts opens the page.
  prefer?: (pubkey: string) => boolean
}

const VIEWS: Record<'dashboard' | 'connect' | 'domain' | 'admin', View> = {
  dashboard: { area: 'addresses', Page: Dashboard },
  connect: { area: 'admin', Page: Connect, prefer: isKnownAdmin },
  domain: { area: 'admin', Page: DomainPage, prefer: isKnownAdmin },
  admin: { area: 'admin', Page: Admin, prefer: isKnownAdmin },
}

const hasAdminAccount = () => listAccounts().some((account) => isKnownAdmin(account.pubkey))

export default function App({ view, locale }: { view: keyof typeof VIEWS; locale: Locale }) {
  const [signer, setSigner] = useState<Signer | null>(null)
  const [restoring, setRestoring] = useState(true)
  const [adding, setAdding] = useState(false)
  const main = useRef<HTMLElement>(null)
  const hash = useHash()
  const linksAdmin = useSyncExternalStore(subscribeToAdmins, hasAdminAccount)
  const { area, Page, prefer } = VIEWS[view]
  const t = MESSAGES[locale]

  useEffect(keepFocus, [])

  useEffect(() => {
    restoreSession(prefer)
      .then(setSigner)
      .finally(() => setRestoring(false))
  }, [prefer])

  // The view changes under the focus, which goes to the top of the new one.
  function show(change: () => void) {
    change()
    main.current?.focus()
  }

  // Only the account in use keeps its bunker connected.
  async function activate(next: Signer) {
    await signer?.close()
    show(() => {
      setSigner(next)
      setAdding(false)
    })
  }

  async function leave() {
    if (signer) await signOut(signer)
    const next = await restoreSession(prefer)
    show(() => setSigner(next))
  }

  return (
    <LocaleContext value={locale}>
      <div className="mx-auto max-w-4xl px-4 pb-24 sm:px-8">
        <header className="flex flex-wrap items-center gap-x-8 gap-y-3 py-6">
          <a href={localize('/', locale)} className="font-semibold text-lg tracking-tight pointer-coarse:py-2">
            Nostr Mail <span className="font-normal text-muted">{t.app.subtitle[area]}</span>
          </a>
          {signer && (
            <nav aria-label={t.app.nav} className="order-last flex w-full gap-x-5 text-sm sm:order-none sm:w-auto">
              <NavLink href={localize('/dashboard', locale)} current={area === 'addresses'}>
                {t.common.yourAddresses}
              </NavLink>
              {(area === 'admin' || linksAdmin) && (
                <NavLink href={localize('/admin', locale)} current={area === 'admin'}>
                  {t.app.admin}
                </NavLink>
              )}
            </nav>
          )}
          <div className="ml-auto flex items-center gap-5 text-sm">
            {signer && (
              <AccountMenu
                pubkey={signer.pubkey}
                onSwitch={async (pubkey) => activate(await switchAccount(pubkey))}
                onAdd={() => show(() => setAdding(true))}
                onSignOut={leave}
              />
            )}
            <LanguageMenu
              current={locale}
              href={(other) => `${localize(`/${view}`, other)}${window.location.search}${hash && `#${hash}`}`}
            />
          </div>
        </header>
        <main ref={main} tabIndex={-1} className="focus-visible:outline-hidden">
          {restoring ? null : adding ? (
            <SignIn title={t.app.addAccount} onSignIn={activate} onCancel={() => show(() => setAdding(false))}>
              {t.app.addAccountIntro}
            </SignIn>
          ) : signer ? (
            <Page key={signer.pubkey} signer={signer} />
          ) : (
            <SignIn title={t.app.signIn[area].title} onSignIn={activate}>
              {t.app.signIn[area].intro}
            </SignIn>
          )}
        </main>
        <BunkerNotice />
      </div>
    </LocaleContext>
  )
}

function NavLink({ href, current, children }: { href: string; current: boolean; children: string }) {
  return (
    <a
      href={href}
      aria-current={current ? 'page' : undefined}
      className={`font-medium pointer-coarse:py-3 ${current ? 'text-ink' : 'text-muted hover:text-ink'}`}
    >
      {children}
    </a>
  )
}
