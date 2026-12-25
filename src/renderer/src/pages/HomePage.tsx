import { Search, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import type { MediaItem } from '@shared/types'
import { QuickPicks } from '@renderer/features/home/QuickPicks'
import { RecommendationShelf } from '@renderer/features/home/RecommendationShelf'
import { usePlayer } from '@renderer/features/player/store'
import { cn } from '@renderer/lib/cn'
import { greetingFor, useDayPeriod } from '@renderer/lib/timeOfDay'
import { collectionPath, isPlayable, mergeTracks } from '@renderer/lib/media'

function QuickPicksSkeleton(): React.JSX.Element {
  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <div className="h-5 w-40 animate-pulse rounded-full bg-surface-2" />
        <div className="h-2.5 w-24 animate-pulse rounded-full bg-surface-2" />
      </div>
      <div className="grid gap-3 xl:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
        <div className="min-h-[300px] animate-pulse rounded-3xl bg-surface-2" />
        <div className="grid gap-2 sm:grid-cols-2">
          {Array.from({ length: 8 }).map((_, index) => (
            <div
              key={index}
              className="flex items-center gap-3 rounded-2xl border border-line/40 p-2.5"
            >
              <div className="size-12 shrink-0 animate-pulse rounded-xl bg-surface-2" />
              <div className="flex-1 space-y-2">
                <div className="h-3 w-3/4 animate-pulse rounded-full bg-surface-2" />
                <div className="h-2.5 w-1/2 animate-pulse rounded-full bg-surface-2" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function HomeSkeleton(): React.JSX.Element {
  return (
    <div className="space-y-10 p-8">
      <div className="space-y-5">
        <div className="space-y-2">
          <div className="h-3 w-24 animate-pulse rounded-full bg-surface-2" />
          <div className="h-8 w-52 animate-pulse rounded-full bg-surface-2" />
          <div className="h-2.5 w-64 animate-pulse rounded-full bg-surface-2" />
        </div>
        <div className="flex gap-2">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="h-9 w-24 animate-pulse rounded-full bg-surface-2" />
          ))}
        </div>
      </div>

      <QuickPicksSkeleton />

      {[0, 1].map((row) => (
        <div key={row} className="space-y-4">
          <div className="space-y-2">
            <div className="h-5 w-40 animate-pulse rounded-full bg-surface-2" />
            <div className="h-2.5 w-20 animate-pulse rounded-full bg-surface-2" />
          </div>
          <div className="flex gap-4">
            {Array.from({ length: 6 }).map((_, index) => (
              <div
                key={index}
                className="w-[160px] shrink-0 space-y-3 sm:w-[176px] xl:w-[192px] 2xl:w-[204px]"
              >
                <div className="aspect-square animate-pulse rounded-2xl bg-surface-2" />
                <div className="h-3 w-3/4 animate-pulse rounded-full bg-surface-2" />
                <div className="h-2.5 w-1/2 animate-pulse rounded-full bg-surface-2" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

export function HomePage(): React.JSX.Element {
  const playTrack = usePlayer((state) => state.playTrack)
  const navigate = useNavigate()
  const period = useDayPeriod()
  const [filter, setFilter] = useState<string | null>(null)

  const { data, isLoading, isError, isFetching, refetch } = useQuery({
    queryKey: ['home', filter],
    queryFn: () => window.api.music.home(filter ?? undefined),
    placeholderData: keepPreviousData
  })

  const sections = data?.sections ?? []
  const filters = ['All', ...(data?.filters ?? [])]

  const handlePlay = (item: MediaItem, sectionItems: MediaItem[]): void => {
    const tracks = mergeTracks(sectionItems)
    if (tracks.some((track) => track.id === item.id)) {
      void playTrack(item, tracks)
    }
  }

  const handleSelect = (item: MediaItem, sectionItems: MediaItem[]): void => {
    if (isPlayable(item)) {
      handlePlay(item, sectionItems)
      return
    }

    const path = collectionPath(item)
    if (path) navigate(path)
  }

  if (isLoading) return <HomeSkeleton />

  if (isError || !data) {
    return (
      <div className="grid h-full place-items-center p-8">
        <div className="max-w-md rounded-3xl border border-line bg-surface p-8 text-center">
          <Sparkles className="mx-auto size-8 text-accent" />
          <h2 className="mt-4 font-display text-[18px] font-bold tracking-[-0.01em]">
            Could not load your home feed
          </h2>
          <p className="mt-2 text-sm text-muted">
            YouTube Music did not return any sections. Check your connection and try again.
          </p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="mt-5 rounded-full bg-accent px-5 py-2 text-sm font-semibold text-accent-ink"
          >
            Retry
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-10 p-8">
      <div className="space-y-5">
        <div className="flex items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 font-display text-[10px] font-bold uppercase tracking-[0.14em] text-accent">
              <Sparkles className="size-3" />
              Home
            </div>
            <h1 className="mt-1.5 font-display text-[30px] font-bold tracking-[-0.02em] text-ink">
              {greetingFor(period)}
            </h1>
            <p className="mt-1 text-[12px] text-faint">Recommendations tuned to your listening.</p>
          </div>
          {isFetching && (
            <div className="flex items-center gap-2 font-display text-[9px] font-bold uppercase tracking-[0.08em] text-faint">
              <span className="size-1.5 animate-pulse rounded-full bg-accent" />
              Updating
            </div>
          )}
        </div>

        <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
          {filters.map((label) => {
            const value = label === 'All' ? null : label
            const active = filter === value

            return (
              <button
                key={label}
                type="button"
                onClick={() => setFilter(value)}
                aria-pressed={active}
                className={cn(
                  'shrink-0 rounded-full border px-4 py-2 text-[12px] font-medium transition',
                  active
                    ? 'border-accent bg-accent text-accent-ink shadow-lg shadow-accent/15'
                    : 'border-line/70 bg-surface-2/40 text-muted hover:border-line hover:bg-surface-2/70 hover:text-ink'
                )}
              >
                {label}
              </button>
            )
          })}
        </div>
      </div>

      <div className={cn('space-y-11 transition-opacity duration-300', isFetching && 'opacity-55')}>
        {sections.map((section, index) => {
          const style = { animationDelay: `${Math.min(index, 6) * 55}ms` }

          return section.title.toLowerCase().includes('quick picks') ? (
            <QuickPicks
              key={section.title}
              title={section.title}
              items={section.items}
              onPlay={handlePlay}
              style={style}
            />
          ) : (
            <RecommendationShelf
              key={section.title}
              title={section.title}
              items={section.items}
              onSelect={handleSelect}
              style={style}
            />
          )
        })}

        {sections.length === 0 && (
          <div className="rounded-3xl border border-dashed border-line p-10 text-center">
            <Sparkles className="mx-auto size-7 text-faint" />
            <h2 className="mt-4 font-display text-[16px] font-bold tracking-[-0.01em]">
              Nothing here yet
            </h2>
            <p className="mt-2 text-sm text-muted">
              Try a different mood, or search for something to play.
            </p>
            <button
              type="button"
              onClick={() => navigate('/search')}
              className="mt-5 inline-flex items-center gap-2 rounded-full border border-line/80 bg-surface-2/60 px-4 py-2 text-[12px] font-medium text-muted transition hover:border-accent/30 hover:text-ink"
            >
              <Search className="size-3.5" />
              Find music
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
