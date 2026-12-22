import {
  ArrowLeft,
  Disc3,
  Heart,
  ListMusic,
  ListPlus,
  Loader2,
  MoreHorizontal,
  Music2,
  Pause,
  Play,
  Radio,
  Repeat,
  Repeat1,
  ScrollText,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { cn } from '@renderer/lib/cn'
import { formatTime, itemSubtitle, pickThumbnail } from '@renderer/lib/media'
import { navigateWithViewTransition } from '@renderer/lib/viewTransition'
import { useAuth } from '@renderer/features/auth/context'
import { useLikes } from '@renderer/features/library/likes'
import { LyricsView } from '@renderer/features/player/LyricsView'
import { useTrackMenu } from '@renderer/features/player/menu'
import { SeekBar } from '@renderer/features/player/SeekBar'
import { usePlayer } from '@renderer/features/player/store'

function ActionButton({
  icon: Icon,
  label,
  onClick,
  active,
  disabled,
  className
}: {
  icon: typeof Heart
  label: string
  onClick: () => void
  active?: boolean
  disabled?: boolean
  className?: string
}): React.JSX.Element {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={active}
      className={cn(
        'flex h-9 items-center gap-2 rounded-full border px-3.5 text-[12px] font-medium transition disabled:cursor-not-allowed disabled:opacity-40',
        active
          ? 'border-accent/35 bg-accent/10 text-accent'
          : 'border-line/80 bg-surface/50 text-muted hover:border-line hover:bg-surface-2 hover:text-ink',
        className
      )}
    >
      <Icon className={cn('size-4', active && 'fill-current')} />
      {label}
    </button>
  )
}

export function NowPlayingPage(): React.JSX.Element {
  const navigate = useNavigate()
  const [view, setView] = useState<'player' | 'lyrics'>('player')
  const current = usePlayer((state) => state.current)
  const isPlaying = usePlayer((state) => state.isPlaying)
  const isLoading = usePlayer((state) => state.isLoading)
  const isLive = usePlayer((state) => state.isLive)
  const progress = usePlayer((state) => state.progress)
  const duration = usePlayer((state) => state.duration)
  const repeat = usePlayer((state) => state.repeat)
  const shuffle = usePlayer((state) => state.shuffle)
  const volume = usePlayer((state) => state.volume)
  const muted = usePlayer((state) => state.muted)
  const queueOpen = usePlayer((state) => state.queueOpen)
  const setVolume = usePlayer((state) => state.setVolume)
  const toggleMute = usePlayer((state) => state.toggleMute)
  const toggle = usePlayer((state) => state.toggle)
  const next = usePlayer((state) => state.next)
  const previous = usePlayer((state) => state.previous)
  const seek = usePlayer((state) => state.seek)
  const toggleShuffle = usePlayer((state) => state.toggleShuffle)
  const cycleRepeat = usePlayer((state) => state.cycleRepeat)
  const startRadio = usePlayer((state) => state.startRadio)
  const addToQueue = usePlayer((state) => state.addToQueue)
  const toggleQueue = usePlayer((state) => state.toggleQueue)
  const openMenu = useTrackMenu((state) => state.open)
  const liked = useLikes((state) => (current ? (state.status[current.id] ?? false) : false))
  const likePending = useLikes((state) => (current ? Boolean(state.pending[current.id]) : false))
  const toggleLiked = useLikes((state) => state.toggle)
  const { status } = useAuth()
  const moreRef = useRef<HTMLButtonElement>(null)

  const authenticated = Boolean(status?.authenticated)
  const cover = current ? pickThumbnail(current.thumbnails, 640) : undefined
  const compactCover = current ? pickThumbnail(current.thumbnails, 160) : undefined
  const RepeatIcon = repeat === 'one' ? Repeat1 : Repeat
  const volumePercent = `${Math.round((muted ? 0 : volume) * 100)}%`

  useEffect(() => {
    document.querySelector('main')?.scrollTo({ top: 0 })
  }, [])

  return (
    <div
      className={cn(
        'vt-player-shell relative flex flex-col overflow-hidden',
        view === 'lyrics' ? 'h-full' : 'min-h-full'
      )}
    >
      {cover && (
        <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
          <img
            src={cover}
            alt=""
            draggable={false}
            className="size-full scale-125 object-cover opacity-25 blur-3xl"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-canvas/50 via-canvas/80 to-canvas" />
        </div>
      )}

      <header className="relative flex h-16 shrink-0 items-center gap-3 px-8">
        <button
          type="button"
          onClick={() => navigateWithViewTransition(navigate, -1)}
          aria-label="Back"
          className="grid size-9 place-items-center rounded-full border border-line/70 bg-surface/50 text-muted transition hover:border-line hover:bg-surface-2 hover:text-ink"
        >
          <ArrowLeft className="size-4" />
        </button>
        <div className="min-w-0">
          <div className="font-display text-[10px] font-bold uppercase tracking-[0.12em] text-faint">
            Now playing
          </div>
          <div className="truncate text-[12px] text-muted">
            {isLive ? 'Live stream' : isPlaying ? 'Playing from your queue' : 'Paused'}
          </div>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <div className="flex rounded-full border border-line/70 bg-surface/50 p-0.5">
            <button
              type="button"
              onClick={() => setView('player')}
              aria-pressed={view === 'player'}
              className={cn(
                'flex h-8 items-center gap-1.5 rounded-full px-2.5 text-[11px] font-medium transition',
                view === 'player' ? 'bg-surface-3 text-ink' : 'text-faint hover:text-muted'
              )}
            >
              <Disc3 className="size-3.5" />
              Track
            </button>
            <button
              type="button"
              onClick={() => setView('lyrics')}
              aria-pressed={view === 'lyrics'}
              className={cn(
                'flex h-8 items-center gap-1.5 rounded-full px-2.5 text-[11px] font-medium transition',
                view === 'lyrics' ? 'bg-surface-3 text-ink' : 'text-faint hover:text-muted'
              )}
            >
              <ScrollText className="size-3.5" />
              Lyrics
            </button>
          </div>
          <button
            type="button"
            onClick={toggleQueue}
            aria-label="Queue"
            aria-pressed={queueOpen}
            className={cn(
              'vt-player-queue grid size-9 place-items-center rounded-full border transition',
              queueOpen
                ? 'border-accent/35 bg-accent/10 text-accent'
                : 'border-line/70 bg-surface/50 text-muted hover:border-line hover:bg-surface-2 hover:text-ink'
            )}
          >
            <ListMusic className="size-4" />
          </button>
        </div>
      </header>

      {!current ? (
        <div className="relative flex flex-1 flex-col items-center justify-center gap-4 px-8 pb-12 text-center">
          <div className="grid size-16 place-items-center rounded-2xl border border-line/70 bg-surface-2 text-faint">
            <Music2 className="size-7" />
          </div>
          <div>
            <div className="font-display text-[18px] font-bold tracking-[-0.01em] text-ink">
              Nothing playing yet
            </div>
            <p className="mt-1 text-[12px] text-faint">
              Pick a track and its artwork and controls will appear here.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="mt-1 rounded-full bg-accent px-5 py-2 text-[12px] font-semibold text-accent-ink transition hover:bg-accent-soft"
          >
            Browse home
          </button>
        </div>
      ) : view === 'lyrics' ? (
        <div className="relative flex min-h-0 flex-1 flex-col px-8 pb-8">
          <div className="mx-auto flex min-h-0 w-full max-w-[900px] flex-1 flex-col">
            <div className="flex shrink-0 items-center gap-3 py-3">
              <div className="relative size-12 shrink-0 overflow-hidden rounded-xl border border-line/70 bg-surface-2">
                {compactCover ? (
                  <img
                    src={compactCover}
                    alt=""
                    draggable={false}
                    className="size-full object-cover"
                  />
                ) : (
                  <div className="grid size-full place-items-center text-faint">
                    <Music2 className="size-4" />
                  </div>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-[15px] font-semibold text-ink">{current.title}</div>
                <div className="truncate text-[11px] text-faint">{itemSubtitle(current)}</div>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (current) void toggleLiked(current)
                }}
                disabled={!authenticated || likePending}
                aria-label={liked ? 'Remove from liked songs' : 'Like'}
                aria-pressed={liked}
                className={cn(
                  'grid size-9 shrink-0 place-items-center rounded-full border border-line/70 bg-surface/50 transition hover:border-line hover:bg-surface-2 disabled:opacity-30',
                  liked ? 'text-accent' : 'text-faint hover:text-ink'
                )}
              >
                <Heart className={cn('size-4', liked && 'fill-current')} />
              </button>
            </div>

            <div className="flex min-h-0 flex-1 flex-col rounded-2xl border border-line/60 bg-surface/40 p-4 backdrop-blur-sm">
              <LyricsView key={current.id} track={current} />
            </div>
          </div>
        </div>
      ) : (
        <div className="relative flex flex-1 items-center px-8 pb-10">
          <div className="mx-auto grid w-full max-w-[1080px] items-center gap-10 lg:grid-cols-[minmax(280px,380px)_minmax(0,1fr)] lg:gap-14">
            <div className="mx-auto w-full max-w-[380px]">
              <div
                className={cn(
                  'vt-player-cover relative aspect-square overflow-hidden rounded-[28px] border border-line/70 bg-surface-2',
                  'shadow-[0_32px_90px_-24px_rgba(0,0,0,0.85)]'
                )}
              >
                {cover ? (
                  <img
                    src={cover}
                    alt={current.title}
                    draggable={false}
                    className="size-full object-cover"
                  />
                ) : (
                  <div className="grid size-full place-items-center text-faint">
                    <Music2 className="size-16" />
                  </div>
                )}
                <div className="pointer-events-none absolute inset-0 rounded-[28px] ring-1 ring-inset ring-white/[0.06]" />
              </div>
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-2 font-display text-[10px] font-bold uppercase tracking-[0.12em] text-accent">
                {isLive ? (
                  <>
                    <span className="size-1.5 animate-pulse rounded-full bg-red-400" />
                    Live
                  </>
                ) : (
                  <>
                    <span className="flex items-end gap-[2px]" aria-hidden>
                      {[6, 10, 7, 12].map((height, index) => (
                        <span
                          key={index}
                          style={{ height }}
                          className={cn(
                            'w-[2px] rounded-full bg-accent',
                            isPlaying ? 'animate-pulse' : 'opacity-40'
                          )}
                        />
                      ))}
                    </span>
                    {isPlaying ? 'Now playing' : 'Paused'}
                  </>
                )}
              </div>

              <h1 className="vt-player-title mt-3 text-[clamp(28px,4vw,44px)] font-semibold leading-[1.08] tracking-tight text-ink">
                {current.title}
              </h1>

              <div className="vt-player-artist mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted">
                {current.artists.map((artist, index) => (
                  <span
                    key={`${artist.id ?? artist.name}:${index}`}
                    className="flex items-center gap-2"
                  >
                    {index > 0 && <span className="text-faint">·</span>}
                    {artist.id ? (
                      <button
                        type="button"
                        onClick={() => navigate(`/artist/${artist.id}`)}
                        className="font-medium transition hover:text-accent"
                      >
                        {artist.name}
                      </button>
                    ) : (
                      <span className="font-medium">{artist.name}</span>
                    )}
                  </span>
                ))}
                {current.album && (
                  <>
                    {current.artists.length > 0 && <span className="text-faint">·</span>}
                    {current.album.id ? (
                      <button
                        type="button"
                        onClick={() => navigate(`/album/${current.album?.id}`)}
                        className="flex items-center gap-1.5 transition hover:text-ink"
                      >
                        <Disc3 className="size-3.5" />
                        {current.album.name}
                      </button>
                    ) : (
                      <span className="flex items-center gap-1.5">
                        <Disc3 className="size-3.5" />
                        {current.album.name}
                      </span>
                    )}
                  </>
                )}
                {current.year && (
                  <>
                    <span className="text-faint">·</span>
                    <span>{current.year}</span>
                  </>
                )}
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-2">
                <ActionButton
                  icon={Heart}
                  label={liked ? 'Liked' : 'Like'}
                  active={liked}
                  disabled={!authenticated || likePending}
                  className="vt-player-like"
                  onClick={() => {
                    if (current) void toggleLiked(current)
                  }}
                />
                <ActionButton
                  icon={Radio}
                  label="Start radio"
                  onClick={() => void startRadio(current)}
                />
                <ActionButton
                  icon={ListPlus}
                  label="Add to queue"
                  onClick={() => addToQueue(current)}
                />
                <button
                  ref={moreRef}
                  type="button"
                  aria-label="More options"
                  onClick={() => {
                    const rect = moreRef.current?.getBoundingClientRect()
                    if (rect) openMenu(current, rect.left, rect.bottom + 6)
                  }}
                  className="grid size-9 place-items-center rounded-full border border-line/80 bg-surface/50 text-muted transition hover:border-line hover:bg-surface-2 hover:text-ink"
                >
                  <MoreHorizontal className="size-4" />
                </button>
              </div>

              <div className="vt-player-progress mt-8">
                <SeekBar
                  value={Math.min(progress, duration || 0)}
                  max={duration || 0}
                  disabled={!duration || isLive}
                  playing={isPlaying && !isLoading}
                  onChange={seek}
                />
                <div className="mt-2 flex items-center justify-between font-mono text-[9px] tabular-nums text-faint">
                  <span>{isLive ? 'LIVE' : formatTime(progress)}</span>
                  <span>{isLive ? '' : formatTime(duration)}</span>
                </div>
              </div>

              <div className="mt-5 grid grid-cols-[1fr_auto_1fr] items-center gap-4">
                <div aria-hidden="true" />
                <div className="flex items-center justify-center gap-5">
                  <button
                    type="button"
                    onClick={toggleShuffle}
                    aria-label="Shuffle"
                    className={cn(
                      'vt-player-shuffle grid size-9 place-items-center rounded-full transition hover:bg-surface-2',
                      shuffle ? 'text-accent' : 'text-faint hover:text-ink'
                    )}
                  >
                    <Shuffle className="size-4" />
                  </button>
                  <button
                    type="button"
                    onClick={previous}
                    aria-label="Previous"
                    className="vt-player-prev grid size-11 place-items-center rounded-full text-ink transition hover:bg-surface-2"
                  >
                    <SkipBack className="size-5 fill-current" />
                  </button>
                  <button
                    type="button"
                    onClick={toggle}
                    aria-label={isPlaying ? 'Pause' : 'Play'}
                    className="vt-player-play grid size-16 place-items-center rounded-full bg-accent text-accent-ink shadow-[0_0_44px_-10px] shadow-accent/70 transition hover:scale-105 hover:bg-accent-soft"
                  >
                    {isLoading ? (
                      <Loader2 className="size-6 animate-spin" />
                    ) : isPlaying ? (
                      <Pause className="size-6 fill-current" />
                    ) : (
                      <Play className="ml-1 size-6 fill-current" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={next}
                    aria-label="Next"
                    className="vt-player-next grid size-11 place-items-center rounded-full text-ink transition hover:bg-surface-2"
                  >
                    <SkipForward className="size-5 fill-current" />
                  </button>
                  <button
                    type="button"
                    onClick={cycleRepeat}
                    aria-label="Repeat"
                    className={cn(
                      'vt-player-repeat grid size-9 place-items-center rounded-full transition hover:bg-surface-2',
                      repeat === 'off' ? 'text-faint hover:text-ink' : 'text-accent'
                    )}
                  >
                    <RepeatIcon className="size-4" />
                  </button>
                </div>
                <div className="flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={toggleMute}
                    aria-label={muted ? 'Unmute' : 'Mute'}
                    title={muted ? 'Unmute (M)' : 'Mute (M)'}
                    className="grid size-8 shrink-0 place-items-center rounded-full text-muted transition hover:bg-surface-2 hover:text-ink"
                  >
                    {muted || volume === 0 ? (
                      <VolumeX className="size-4" />
                    ) : (
                      <Volume2 className="size-4" />
                    )}
                  </button>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.01}
                    value={muted ? 0 : volume}
                    onChange={(event) => setVolume(Number(event.target.value))}
                    aria-label="Volume"
                    style={{ '--volume': volumePercent } as React.CSSProperties}
                    className="volume-slider w-24"
                  />
                </div>
              </div>

              <div className="mt-6 flex items-center gap-2 text-[10px] text-faint">
                <span className="rounded-md border border-line/70 px-1.5 py-0.5">Space</span>
                play / pause
                <span className="ml-2 rounded-md border border-line/70 px-1.5 py-0.5">Q</span>
                queue
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
