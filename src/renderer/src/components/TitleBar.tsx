import { MoonStar, Search, Sun, Sunrise, Sunset } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { cn } from '@renderer/lib/cn'
import { greetingFor, useDayPeriod, type DayPeriod } from '@renderer/lib/timeOfDay'
import { WindowControls } from './WindowControls'

const periodIcons: Record<DayPeriod, typeof Sun> = {
  night: MoonStar,
  morning: Sunrise,
  afternoon: Sun,
  evening: Sunset
}

function BrandMark(): React.JSX.Element {
  const period = useDayPeriod()
  const PeriodIcon = periodIcons[period]
  const periodLabel = greetingFor(period)

  return (
    <div className="flex items-center gap-2.5" title={`${periodLabel} · INSOMNIA`}>
      <div className="grid size-8 shrink-0 place-items-center rounded-[10px] border border-accent/70 bg-accent text-accent-ink">
        <PeriodIcon key={period} className="period-icon size-4" strokeWidth={2.5} />
      </div>
      <div className="flex items-center gap-2 whitespace-nowrap font-mono text-[14px] font-bold tracking-[0.12em]">
        <span>INSOMNIA</span>
        <span className="rounded-sm border border-accent/40 bg-accent/10 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-widest text-accent">
          beta
        </span>
      </div>
    </div>
  )
}

function SearchForm({ initialQuery }: { initialQuery: string }): React.JSX.Element {
  const navigate = useNavigate()
  const [query, setQuery] = useState(initialQuery)
  const inputRef = useRef<HTMLInputElement>(null)
  const shortcut = window.electron.process.platform === 'darwin' ? '⌘K' : 'Ctrl K'

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      const isShortcut = (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k'
      if (isShortcut) {
        event.preventDefault()
        inputRef.current?.focus()
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const submit = (event: React.FormEvent): void => {
    event.preventDefault()
    const trimmed = query.trim()
    if (!trimmed) return
    navigate(`/search?q=${encodeURIComponent(trimmed)}`)
  }

  return (
    <form onSubmit={submit} className="relative w-full">
      <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-faint" />
      <input
        ref={inputRef}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Search songs, albums, artists…"
        className="h-10 w-full rounded-xl border border-line/80 bg-surface/90 pl-11 pr-20 text-[13px] text-ink outline-none transition placeholder:text-faint focus:border-accent/45 focus:bg-surface-2 focus:ring-4 focus:ring-accent/5"
      />
      <kbd className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rounded-md border border-line bg-surface-2 px-1.5 py-0.5 font-mono text-[9px] font-semibold tabular-nums text-faint">
        {shortcut}
      </kbd>
    </form>
  )
}

export function TitleBar(): React.JSX.Element {
  const [searchParams] = useSearchParams()
  const routeQuery = searchParams.get('q') ?? ''
  const isMac = window.electron.process.platform === 'darwin'

  return (
    <header className="drag-region relative flex h-12 shrink-0 items-center border-b border-line/50">
      <div className={cn('flex items-center', isMac ? 'pl-[78px]' : 'pl-4')}>
        <BrandMark />
      </div>
      <div
        className={cn(
          'no-drag absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2',
          isMac ? 'w-[min(520px,calc(100%_-_32rem))]' : 'w-[min(520px,calc(100%_-_26rem))]'
        )}
      >
        <SearchForm key={routeQuery} initialQuery={routeQuery} />
      </div>
      <div className="ml-auto flex items-center pr-1.5">
        <WindowControls />
      </div>
    </header>
  )
}
