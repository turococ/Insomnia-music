import { Home, Library, Loader2, LogIn, LogOut, Search, Settings, UserRound } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { NavLink } from 'react-router-dom'
import { useAuth } from '@renderer/features/auth/context'
import { cn } from '@renderer/lib/cn'

const navigation = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/search', label: 'Search', icon: Search },
  { to: '/library', label: 'Library', icon: Library },
  { to: '/settings', label: 'Settings', icon: Settings }
]

export function Sidebar(): React.JSX.Element {
  const { status, isLoading, isPending, signIn, cancelSignIn, signOut } = useAuth()
  const account = status?.account
  const authenticated = Boolean(status?.authenticated)
  const [version, setVersion] = useState('')
  const [open, setOpen] = useState(false)
  const closeTimer = useRef<number | null>(null)

  useEffect(() => {
    let cancelled = false
    window.api.app
      .version()
      .then((value) => {
        if (!cancelled) setVersion(value)
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [])

  const cancelClose = (): void => {
    if (closeTimer.current !== null) {
      window.clearTimeout(closeTimer.current)
      closeTimer.current = null
    }
  }

  const openSidebar = (): void => {
    cancelClose()
    setOpen(true)
  }

  const scheduleClose = (): void => {
    cancelClose()
    closeTimer.current = window.setTimeout(() => {
      setOpen(false)
      closeTimer.current = null
    }, 140)
  }

  useEffect(() => cancelClose, [])

  return (
    <aside
      aria-label="Main navigation"
      style={{ width: open ? 248 : 76 }}
      className={cn(
        'sidebar-panel relative z-20 flex shrink-0 flex-col overflow-hidden px-2 pb-4 pt-4',
        open
          ? 'bg-surface/95 shadow-2xl shadow-black/50 backdrop-blur-xl'
          : 'bg-transparent shadow-none'
      )}
      onMouseEnter={openSidebar}
      onMouseLeave={scheduleClose}
    >
      <nav className="space-y-1">
        {navigation.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            title={label}
            aria-label={label}
            className={({ isActive }) =>
              cn(
                'group relative flex h-10 items-center gap-3 rounded-lg border border-transparent transition-[padding,background-color,color,border-color] duration-300',
                open ? 'pl-3 pr-3' : 'pl-[21px] pr-2',
                isActive
                  ? 'border-line/70 bg-surface-3 text-ink'
                  : 'text-muted hover:bg-surface-2 hover:text-ink'
              )
            }
          >
            {({ isActive }) => (
              <>
                <Icon
                  className={cn(
                    'size-[18px] shrink-0 transition',
                    isActive ? 'text-accent' : 'text-faint group-hover:text-muted'
                  )}
                  strokeWidth={2}
                />
                <span
                  aria-hidden={!open}
                  className={cn(
                    'w-[150px] shrink-0 overflow-hidden whitespace-nowrap transition-opacity',
                    open
                      ? 'opacity-100 delay-[80ms] duration-200'
                      : 'opacity-0 delay-0 duration-200'
                  )}
                >
                  {label}
                </span>
                {isActive && open && <span className="ml-auto size-1.5 rounded-full bg-accent" />}
                {isActive && !open && (
                  <span className="absolute -left-2 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-full bg-accent" />
                )}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <div
        aria-hidden={!open}
        className={cn(
          'mt-auto overflow-hidden whitespace-nowrap px-2 font-mono text-[9px] tabular-nums text-faint transition-all',
          open
            ? 'mb-3 h-4 opacity-100 delay-[180ms] duration-300'
            : 'mb-0 h-0 opacity-0 delay-0 duration-200'
        )}
      >
        Insomnia {version || '…'} · unofficial client
      </div>

      {authenticated ? (
        <div
          className={cn(
            'w-full transition-all duration-300',
            open
              ? 'rounded-xl border border-line/80 bg-surface-2 py-3.5 pr-3.5'
              : 'rounded-xl border border-transparent'
          )}
        >
          <div
            className={cn(
              'flex items-center gap-2.5 transition-[padding] duration-300',
              open ? 'pl-3.5' : 'pl-[10px]'
            )}
          >
            <button
              type="button"
              onClick={open ? undefined : openSidebar}
              disabled={open}
              tabIndex={open ? -1 : undefined}
              title={account?.name ?? 'Account'}
              aria-label={open ? 'Account' : 'Open account panel'}
              className="grid size-10 shrink-0 place-items-center rounded-full border border-line/70 bg-surface-2/80 text-muted transition hover:border-accent/40 hover:text-ink disabled:cursor-default disabled:opacity-100"
            >
              {account?.avatarUrl ? (
                <img
                  src={account.avatarUrl}
                  alt=""
                  draggable={false}
                  className="size-9 rounded-full object-cover"
                />
              ) : (
                <UserRound className="size-4" />
              )}
            </button>
            <div
              aria-hidden={!open}
              className={cn(
                'w-[110px] shrink-0 overflow-hidden whitespace-nowrap transition-opacity',
                open ? 'opacity-100 delay-[140ms] duration-200' : 'opacity-0 delay-0 duration-200'
              )}
            >
              <div className="truncate text-[12px] font-medium text-ink">
                {account?.name ?? 'YouTube Music'}
              </div>
              <div className="truncate text-[10px] text-faint">
                {account?.handle ?? 'Account connected'}
              </div>
            </div>
            <button
              type="button"
              onClick={() => void signOut()}
              disabled={isPending}
              tabIndex={open ? undefined : -1}
              aria-hidden={!open}
              aria-label="Sign out of YouTube Music"
              title="Sign out"
              className={cn(
                'ml-auto grid size-7 shrink-0 place-items-center rounded-full text-faint transition-opacity hover:bg-surface-3 hover:text-ink disabled:cursor-wait disabled:opacity-50',
                open
                  ? 'opacity-100 delay-[180ms] duration-150'
                  : 'pointer-events-none opacity-0 delay-0 duration-200'
              )}
            >
              {isPending ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <LogOut className="size-3.5" />
              )}
            </button>
          </div>
        </div>
      ) : (
        <div className="grid w-full">
          <div
            aria-hidden={!open}
            className={cn(
              'col-start-1 row-start-1 grid transition-[grid-template-rows,opacity] ease-[cubic-bezier(0.22,1,0.36,1)]',
              open
                ? 'pointer-events-auto grid-rows-[1fr] opacity-100 duration-300'
                : 'pointer-events-none grid-rows-[0fr] opacity-0 duration-200'
            )}
          >
            <div className="min-h-0 overflow-hidden">
              <div className="rounded-xl border border-line/80 bg-surface-2 p-3.5">
                <div className="text-[12px] font-medium text-ink">Sign in to YouTube Music</div>
                <p className="mt-1 text-[11px] leading-relaxed text-faint">
                  Sync your library, playlists and recommendations.
                </p>
                <button
                  type="button"
                  onClick={() => (isPending ? void cancelSignIn() : void signIn())}
                  disabled={isLoading}
                  tabIndex={open ? undefined : -1}
                  className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg bg-accent px-3 py-2 text-[12px] font-semibold text-accent-ink transition hover:bg-accent-soft disabled:cursor-wait disabled:opacity-60"
                >
                  {(isLoading || isPending) && <Loader2 className="size-3.5 animate-spin" />}
                  {isPending ? 'Cancel sign-in' : 'Connect account'}
                </button>
              </div>
            </div>
          </div>
          <div
            aria-hidden={open}
            className={cn(
              'col-start-1 row-start-1 flex items-center justify-center self-center transition-opacity duration-200',
              open ? 'pointer-events-none opacity-0' : 'opacity-100'
            )}
          >
            <button
              type="button"
              onClick={() => (isPending ? void cancelSignIn() : void signIn())}
              disabled={isLoading}
              tabIndex={open ? -1 : undefined}
              title={isPending ? 'Cancel sign-in' : 'Sign in to YouTube Music'}
              aria-label={isPending ? 'Cancel sign-in' : 'Sign in to YouTube Music'}
              className="grid size-10 place-items-center rounded-full bg-accent text-accent-ink shadow-[0_0_24px_-6px] shadow-accent/60 transition hover:bg-accent-soft disabled:cursor-wait disabled:opacity-60"
            >
              {isLoading || isPending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <LogIn className="size-4" />
              )}
            </button>
          </div>
        </div>
      )}
    </aside>
  )
}
