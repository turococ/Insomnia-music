import {
  AudioLines,
  ChevronLeft,
  ChevronRight,
  Disc3,
  Music2,
  Pause,
  Play,
  UserRound
} from 'lucide-react'
import { useRef, useState, type CSSProperties } from 'react'
import type { MediaItem, MediaKind } from '@shared/types'
import { useTrackMenu } from '@renderer/features/player/menu'
import { usePlayer } from '@renderer/features/player/store'
import { cn } from '@renderer/lib/cn'
import {
  formatTime,
  isPlayable,
  itemSubtitle,
  mergeTracks,
  pickThumbnail
} from '@renderer/lib/media'
import { SectionHeader } from './SectionHeader'

const BADGE_LABELS: Partial<Record<MediaKind, string>> = {
  album: 'Album',
  playlist: 'Playlist',
  podcast: 'Podcast',
  video: 'Video'
}

interface RecommendationShelfProps {
  title: string
  items: MediaItem[]
  onSelect: (item: MediaItem, sectionItems: MediaItem[]) => void
  style?: CSSProperties
}

function RecommendationCard({
  item,
  onSelect
}: {
  item: MediaItem
  onSelect: (item: MediaItem) => void
}): React.JSX.Element {
  const current = usePlayer((state) => state.current)
  const isPlaying = usePlayer((state) => state.isPlaying)
  const toggle = usePlayer((state) => state.toggle)
  const openMenu = useTrackMenu((state) => state.open)
  const [imageFailed, setImageFailed] = useState(false)
  const playable = isPlayable(item)
  const active = playable && current?.id === item.id
  const cover = imageFailed ? undefined : pickThumbnail(item.thumbnails, 480)
  const badge = BADGE_LABELS[item.kind]
  const isArtist = item.kind === 'artist'

  const handleClick = (): void => {
    if (active) {
      toggle()
      return
    }
    onSelect(item)
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      onContextMenu={(event) => {
        if (!playable) return
        event.preventDefault()
        openMenu(item, event.clientX, event.clientY)
      }}
      className="group w-full text-left outline-none"
    >
      <div
        className={cn(
          'relative aspect-square overflow-hidden border border-line/60 bg-surface-2 shadow-[0_18px_40px_-18px_rgba(0,0,0,0.8)] transition duration-300 group-hover:-translate-y-1 group-hover:border-accent/30 group-hover:shadow-[0_24px_48px_-18px_rgba(0,0,0,0.95)]',
          isArtist ? 'rounded-full' : 'rounded-2xl'
        )}
      >
        {cover ? (
          <img
            src={cover}
            alt=""
            draggable={false}
            loading="lazy"
            decoding="async"
            onError={() => setImageFailed(true)}
            className={cn(
              'size-full object-cover transition duration-500 group-hover:scale-[1.05]',
              active && 'brightness-[0.78]'
            )}
          />
        ) : (
          <div className="grid size-full place-items-center bg-gradient-to-br from-surface-3 to-surface">
            {isArtist ? (
              <UserRound className="size-12 text-faint" />
            ) : item.kind === 'album' ? (
              <Disc3 className="size-12 text-faint" />
            ) : (
              <Music2 className="size-12 text-faint" />
            )}
          </div>
        )}

        <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-black/25 opacity-80 transition-opacity group-hover:opacity-100" />

        {badge && (
          <span className="absolute left-2.5 top-2.5 rounded-full border border-white/10 bg-black/45 px-2 py-1 font-display text-[8px] font-bold uppercase tracking-[0.12em] text-white/85 backdrop-blur-md">
            {badge}
          </span>
        )}

        {active && (
          <span className="absolute right-2.5 top-2.5 grid size-7 place-items-center rounded-full bg-accent text-accent-ink shadow-lg shadow-black/40">
            <AudioLines className={cn('size-3.5', isPlaying && 'animate-pulse')} />
          </span>
        )}

        {playable && (
          <span
            aria-hidden
            className={cn(
              'absolute bottom-2.5 right-2.5 grid size-10 place-items-center rounded-full bg-accent text-accent-ink shadow-lg shadow-black/45 transition duration-200',
              active
                ? 'translate-y-0 opacity-100'
                : 'translate-y-2 opacity-0 group-hover:translate-y-0 group-hover:opacity-100'
            )}
          >
            {active && isPlaying ? (
              <Pause className="size-4 fill-current" />
            ) : (
              <Play className="ml-0.5 size-4 fill-current" />
            )}
          </span>
        )}
      </div>

      <div className="mt-3 min-w-0 px-0.5">
        <div
          className={cn(
            'truncate text-[13px] font-medium leading-5 transition',
            active ? 'text-accent' : 'text-ink group-hover:text-white'
          )}
        >
          {item.title}
        </div>
        <div className="mt-0.5 flex items-baseline gap-2">
          <span className="min-w-0 flex-1 truncate text-[11px] leading-4 text-faint">
            {itemSubtitle(item) || item.kind}
          </span>
          {item.duration ? (
            <span className="shrink-0 font-mono text-[9px] tabular-nums text-faint/80">
              {formatTime(item.duration)}
            </span>
          ) : null}
        </div>
      </div>
    </button>
  )
}

export function RecommendationShelf({
  title,
  items,
  onSelect,
  style
}: RecommendationShelfProps): React.JSX.Element {
  const scroller = useRef<HTMLDivElement>(null)
  const tracks = mergeTracks(items)

  const scroll = (direction: -1 | 1): void => {
    const element = scroller.current
    if (!element) return
    element.scrollBy({
      left: direction * Math.max(360, element.clientWidth * 0.8),
      behavior: 'smooth'
    })
  }

  const meta =
    tracks.length === items.length
      ? `${items.length} ${items.length === 1 ? 'track' : 'tracks'}`
      : `${items.length} ${items.length === 1 ? 'pick' : 'picks'}`

  return (
    <section className="home-reveal" style={style}>
      <SectionHeader
        title={title}
        meta={meta}
        onPlayAll={tracks.length > 0 ? () => onSelect(tracks[0], items) : undefined}
      >
        <div className="flex items-center gap-0.5 rounded-full border border-line/70 bg-surface-2/40 p-0.5">
          <button
            type="button"
            onClick={() => scroll(-1)}
            aria-label="Scroll left"
            className="grid size-7 place-items-center rounded-full text-muted transition hover:bg-surface-3 hover:text-ink"
          >
            <ChevronLeft className="size-4" />
          </button>
          <button
            type="button"
            onClick={() => scroll(1)}
            aria-label="Scroll right"
            className="grid size-7 place-items-center rounded-full text-muted transition hover:bg-surface-3 hover:text-ink"
          >
            <ChevronRight className="size-4" />
          </button>
        </div>
      </SectionHeader>

      <div
        ref={scroller}
        className="no-scrollbar -mx-2 -mt-3 flex gap-4 overflow-x-auto scroll-smooth px-2 pb-5 pt-3"
      >
        {items.slice(0, 20).map((item) => (
          <div
            key={`${item.kind}:${item.id}`}
            className="w-[160px] shrink-0 sm:w-[176px] xl:w-[192px] 2xl:w-[204px]"
          >
            <RecommendationCard item={item} onSelect={(selected) => onSelect(selected, items)} />
          </div>
        ))}
      </div>
    </section>
  )
}
