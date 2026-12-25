import { AudioLines, Music2, Pause, Play, Sparkles } from 'lucide-react'
import { useState, type CSSProperties } from 'react'
import type { MediaItem } from '@shared/types'
import { useTrackMenu } from '@renderer/features/player/menu'
import { usePlayer } from '@renderer/features/player/store'
import { cn } from '@renderer/lib/cn'
import { formatTime, itemSubtitle, mergeTracks, pickThumbnail } from '@renderer/lib/media'
import { SectionHeader } from './SectionHeader'

interface QuickPicksProps {
  title: string
  items: MediaItem[]
  onPlay: (item: MediaItem, sectionItems: MediaItem[]) => void
  style?: CSSProperties
}

function FeaturedPick({
  item,
  onPlay
}: {
  item: MediaItem
  onPlay: (item: MediaItem) => void
}): React.JSX.Element {
  const current = usePlayer((state) => state.current)
  const isPlaying = usePlayer((state) => state.isPlaying)
  const toggle = usePlayer((state) => state.toggle)
  const openMenu = useTrackMenu((state) => state.open)
  const [imageFailed, setImageFailed] = useState(false)
  const active = current?.id === item.id
  const cover = imageFailed ? undefined : pickThumbnail(item.thumbnails, 640)

  const handleClick = (): void => {
    if (active) {
      toggle()
      return
    }
    onPlay(item)
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      onContextMenu={(event) => {
        event.preventDefault()
        openMenu(item, event.clientX, event.clientY)
      }}
      className="group relative flex min-h-[300px] w-full flex-col justify-between overflow-hidden rounded-3xl border border-line/60 bg-surface-2 p-5 text-left shadow-xl shadow-black/25 outline-none transition duration-300 hover:border-accent/30 hover:shadow-2xl hover:shadow-black/40"
    >
      {cover ? (
        <img
          src={cover}
          alt=""
          draggable={false}
          onError={() => setImageFailed(true)}
          className="absolute inset-0 size-full object-cover transition duration-700 group-hover:scale-[1.04]"
        />
      ) : (
        <div className="absolute inset-0 grid place-items-center bg-gradient-to-br from-surface-3 to-surface">
          <Music2 className="size-16 text-faint" />
        </div>
      )}

      <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/40 to-black/10" />
      <div className="absolute inset-0 bg-gradient-to-r from-black/45 via-transparent to-transparent" />

      <div className="relative z-10 flex items-start justify-between gap-3">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-black/35 px-3 py-1 font-display text-[8px] font-bold uppercase tracking-[0.16em] text-white/85 backdrop-blur-md">
          <Sparkles className="size-3 text-accent" />
          Featured pick
        </span>
        {active && (
          <span className="grid size-7 place-items-center rounded-full bg-accent text-accent-ink shadow-lg shadow-black/40">
            <AudioLines className={cn('size-3.5', isPlaying && 'animate-pulse')} />
          </span>
        )}
      </div>

      <div className="relative z-10">
        <h3 className="line-clamp-2 text-[24px] font-semibold leading-[1.08] tracking-[-0.03em] text-white sm:text-[28px]">
          {item.title}
        </h3>
        <p className="mt-2 truncate text-[12px] text-white/60">{itemSubtitle(item) || item.kind}</p>

        <div className="mt-5 flex items-center gap-3">
          <span
            className={cn(
              'inline-flex h-9 items-center gap-2 rounded-full px-4 text-[12px] font-semibold transition',
              active
                ? 'bg-white text-black'
                : 'bg-accent text-accent-ink shadow-lg shadow-accent/25 group-hover:brightness-105'
            )}
          >
            {active && isPlaying ? (
              <Pause className="size-3.5 fill-current" />
            ) : (
              <Play className="size-3.5 fill-current" />
            )}
            {active ? (isPlaying ? 'Now playing' : 'Resume') : 'Play now'}
          </span>
          {item.duration ? (
            <span className="font-mono text-[10px] tabular-nums text-white/50">
              {formatTime(item.duration)}
            </span>
          ) : null}
        </div>
      </div>
    </button>
  )
}

function QuickPickRow({
  item,
  onPlay
}: {
  item: MediaItem
  onPlay: (item: MediaItem) => void
}): React.JSX.Element {
  const current = usePlayer((state) => state.current)
  const isPlaying = usePlayer((state) => state.isPlaying)
  const toggle = usePlayer((state) => state.toggle)
  const openMenu = useTrackMenu((state) => state.open)
  const [imageFailed, setImageFailed] = useState(false)
  const active = current?.id === item.id
  const cover = imageFailed ? undefined : pickThumbnail(item.thumbnails, 160)

  const handleClick = (): void => {
    if (active) {
      toggle()
      return
    }
    onPlay(item)
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      onContextMenu={(event) => {
        event.preventDefault()
        openMenu(item, event.clientX, event.clientY)
      }}
      className={cn(
        'group flex min-w-0 items-center gap-3 rounded-2xl border p-2.5 text-left outline-none transition duration-200',
        active
          ? 'border-accent/30 bg-accent/[0.08]'
          : 'border-line/50 bg-surface/40 hover:border-line hover:bg-surface-2/80'
      )}
    >
      <div className="relative size-12 shrink-0 overflow-hidden rounded-xl border border-line/60 bg-surface-2">
        {cover ? (
          <img
            src={cover}
            alt=""
            draggable={false}
            loading="lazy"
            decoding="async"
            onError={() => setImageFailed(true)}
            className="size-full object-cover transition duration-300 group-hover:scale-[1.05]"
          />
        ) : (
          <div className="grid size-full place-items-center text-faint">
            <Music2 className="size-4" />
          </div>
        )}
        <span
          aria-hidden
          className={cn(
            'absolute inset-0 grid place-items-center bg-black/45 text-white transition',
            active ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
          )}
        >
          {active && isPlaying ? (
            <Pause className="size-4 fill-current text-accent" />
          ) : (
            <Play className="ml-0.5 size-4 fill-current" />
          )}
        </span>
      </div>

      <div className="min-w-0 flex-1">
        <div
          className={cn(
            'truncate text-[12px] font-medium leading-5 transition',
            active ? 'text-accent' : 'text-ink group-hover:text-white'
          )}
        >
          {item.title}
        </div>
        <div className="mt-0.5 truncate text-[10px] leading-4 text-faint">
          {itemSubtitle(item) || item.kind}
        </div>
      </div>

      <span className="flex w-8 shrink-0 justify-end">
        {active ? (
          <AudioLines className={cn('size-3.5 text-accent', isPlaying && 'animate-pulse')} />
        ) : (
          <span className="font-mono text-[9px] tabular-nums text-faint">
            {item.duration ? formatTime(item.duration) : ''}
          </span>
        )}
      </span>
    </button>
  )
}

export function QuickPicks({
  title,
  items,
  onPlay,
  style
}: QuickPicksProps): React.JSX.Element | null {
  const tracks = mergeTracks(items)
  if (tracks.length === 0) return null

  const picks = tracks.slice(0, 9)
  const [featured, ...rest] = picks
  const totalMinutes = Math.round(
    tracks.reduce((sum, track) => sum + (track.duration ?? 0), 0) / 60
  )
  const meta =
    totalMinutes > 0
      ? `${tracks.length} tracks · ${totalMinutes} min`
      : `${tracks.length} ${tracks.length === 1 ? 'track' : 'tracks'}`

  return (
    <section className="home-reveal" style={style}>
      <SectionHeader title={title} meta={meta} onPlayAll={() => onPlay(tracks[0], items)} />

      <div
        className={cn(
          'grid gap-3',
          rest.length > 0 && 'xl:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]'
        )}
      >
        <FeaturedPick item={featured} onPlay={(track) => onPlay(track, items)} />

        {rest.length > 0 && (
          <div className="grid gap-2 sm:grid-cols-2">
            {rest.map((item) => (
              <QuickPickRow
                key={`${item.kind}:${item.id}`}
                item={item}
                onPlay={(track) => onPlay(track, items)}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
