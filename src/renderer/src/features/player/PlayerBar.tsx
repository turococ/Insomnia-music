import {
  Heart,
  ListMusic,
  Loader2,
  Maximize2,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { cn } from '@renderer/lib/cn'
import { formatTime, itemSubtitle, pickThumbnail } from '@renderer/lib/media'
import { isViewTransitionActive, navigateWithViewTransition } from '@renderer/lib/viewTransition'
import { useAuth } from '@renderer/features/auth/context'
import { useLikes } from '@renderer/features/library/likes'
import { SeekBar } from '@renderer/features/player/SeekBar'
import { usePlayer } from '@renderer/features/player/store'

function PlayerBarShell({ children }: { children: React.ReactNode }): React.JSX.Element {
  const [animateEnter] = useState(() => !isViewTransitionActive())

  return (
    <footer
      className={cn(
        'vt-player-shell relative z-20 h-[92px] shrink-0 overflow-hidden border-t border-line/80 bg-surface/95 backdrop-blur-xl',
        animateEnter && 'player-bar-enter'
      )}
    >
      <div
        className={cn(
          'grid h-[92px] grid-cols-[minmax(0,1fr)_minmax(360px,1.35fr)_minmax(0,1fr)] items-center gap-6 px-6',
          animateEnter && 'player-bar-content'
        )}
      >
        {children}
      </div>
    </footer>
  )
}

export function PlayerBar(): React.JSX.Element | null {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const current = usePlayer((state) => state.current)
  const isPlaying = usePlayer((state) => state.isPlaying)
  const isLoading = usePlayer((state) => state.isLoading)
  const isLive = usePlayer((state) => state.isLive)
  const progress = usePlayer((state) => state.progress)
  const duration = usePlayer((state) => state.duration)
  const volume = usePlayer((state) => state.volume)
  const muted = usePlayer((state) => state.muted)
  const repeat = usePlayer((state) => state.repeat)
  const shuffle = usePlayer((state) => state.shuffle)
  const queueOpen = usePlayer((state) => state.queueOpen)
  const error = usePlayer((state) => state.error)
  const { status } = useAuth()
  const authenticated = Boolean(status?.authenticated)
  const liked = useLikes((state) => (current ? (state.status[current.id] ?? false) : false))
  const likePending = useLikes((state) => (current ? Boolean(state.pending[current.id]) : false))
  const ensureLike = useLikes((state) => state.ensure)
  const toggleLiked = useLikes((state) => state.toggle)
  const resetLikes = useLikes((state) => state.reset)

  const toggle = usePlayer((state) => state.toggle)
  const next = usePlayer((state) => state.next)
  const previous = usePlayer((state) => state.previous)
  const seek = usePlayer((state) => state.seek)
  const setVolume = usePlayer((state) => state.setVolume)
  const toggleMute = usePlayer((state) => state.toggleMute)
  const toggleShuffle = usePlayer((state) => state.toggleShuffle)
  const cycleRepeat = usePlayer((state) => state.cycleRepeat)
  const toggleQueue = usePlayer((state) => state.toggleQueue)
  const wasAuthenticated = useRef(authenticated)
  const accountKey = authenticated ? (status?.account?.name ?? 'signed-in') : 'signed-out'

  useEffect(() => {
    // Like status is session-cached, so drop it when the active account
    // changes; otherwise another account's hearts could leak through.
    resetLikes()
  }, [accountKey, resetLikes])

  useEffect(() => {
    if (!current) return
    if (!authenticated) {
      wasAuthenticated.current = false
      return
    }

    // Refresh the like status after a sign-in: any cached value predates the
    // new session and could belong to another account.
    const justSignedIn = !wasAuthenticated.current
    wasAuthenticated.current = true
    void ensureLike(current.id, justSignedIn)
  }, [current, authenticated, ensureLike])

  if (!current || pathname === '/now-playing') return null

  const cover = current ? pickThumbnail(current.thumbnails, 160) : undefined
  const RepeatIcon = repeat === 'one' ? Repeat1 : Repeat
  const volumePercent = `${Math.round((muted ? 0 : volume) * 100)}%`

  return (
    <PlayerBarShell>
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={() => navigateWithViewTransition(navigate, '/now-playing')}
          title="Open now playing"
          className="flex min-w-0 items-center gap-3 rounded-lg text-left outline-none focus-visible:ring-1 focus-visible:ring-accent/40"
        >
          <div className="vt-player-cover relative size-14 shrink-0 overflow-hidden rounded-lg border border-line/70 bg-surface-2">
            {cover ? (
              <img src={cover} alt="" draggable={false} className="size-full object-cover" />
            ) : (
              <div className="grid size-full place-items-center text-faint">
                <ListMusic className="size-5" />
              </div>
            )}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <div className="vt-player-title truncate text-[13px] font-medium text-ink">
                {current?.title ?? 'Nothing playing'}
              </div>
              {isLive && (
                <span className="flex shrink-0 items-center gap-1 rounded-full bg-red-500/15 px-1.5 py-0.5 font-display text-[8px] font-bold uppercase tracking-[0.08em] text-red-300">
                  <span className="size-1 rounded-full bg-red-400" />
                  Live
                </span>
              )}
            </div>
            <div
              className={cn(
                'vt-player-artist mt-0.5 truncate text-[11px]',
                error ? 'text-red-400' : 'text-faint'
              )}
            >
              {error ?? (current ? itemSubtitle(current) : 'Pick a track to start listening')}
            </div>
          </div>
        </button>
        <button
          type="button"
          onClick={() => {
            if (current) void toggleLiked(current)
          }}
          disabled={!current || likePending || !authenticated}
          aria-label={liked ? 'Remove from liked songs' : 'Like'}
          aria-pressed={liked}
          title={
            !authenticated
              ? 'Sign in to like songs'
              : liked
                ? 'Remove from liked songs (L)'
                : 'Like (L)'
          }
          className={cn(
            'vt-player-like ml-1 hidden size-8 shrink-0 place-items-center rounded-full transition hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-30 sm:grid',
            liked ? 'text-accent' : 'text-faint hover:text-ink'
          )}
        >
          <Heart className={cn('size-4', liked && 'fill-current')} />
        </button>
      </div>

      <div className="flex min-w-0 flex-col items-center gap-1.5">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={toggleShuffle}
            aria-label="Shuffle"
            title="Shuffle (S)"
            className={cn(
              'vt-player-shuffle grid size-8 place-items-center rounded-full transition hover:text-ink',
              shuffle ? 'text-accent' : 'text-faint'
            )}
          >
            <Shuffle className="size-[15px]" />
          </button>

          <button
            type="button"
            onClick={previous}
            disabled={!current}
            aria-label="Previous"
            title="Previous (Shift+←)"
            className="vt-player-prev grid size-8 place-items-center rounded-full text-muted transition hover:text-ink disabled:opacity-30"
          >
            <SkipBack className="size-[18px] fill-current" />
          </button>

          <button
            type="button"
            onClick={toggle}
            disabled={!current}
            aria-label={isPlaying ? 'Pause' : 'Play'}
            title="Play / pause (Space)"
            className="vt-player-play grid size-11 place-items-center rounded-full bg-accent text-accent-ink shadow-[0_0_28px_-6px] shadow-accent/70 transition hover:scale-105 hover:bg-accent-soft disabled:opacity-40"
          >
            {isLoading ? (
              <Loader2 className="size-5 animate-spin" />
            ) : isPlaying ? (
              <Pause className="size-5 fill-current" />
            ) : (
              <Play className="ml-0.5 size-5 fill-current" />
            )}
          </button>

          <button
            type="button"
            onClick={next}
            disabled={!current}
            aria-label="Next"
            title="Next (Shift+→)"
            className="vt-player-next grid size-8 place-items-center rounded-full text-muted transition hover:text-ink disabled:opacity-30"
          >
            <SkipForward className="size-[18px] fill-current" />
          </button>

          <button
            type="button"
            onClick={cycleRepeat}
            aria-label="Repeat"
            title="Repeat (R)"
            className={cn(
              'vt-player-repeat grid size-8 place-items-center rounded-full transition hover:text-ink',
              repeat === 'off' ? 'text-faint' : 'text-accent'
            )}
          >
            <RepeatIcon className="size-[15px]" />
          </button>
        </div>

        <div className="vt-player-progress flex w-full max-w-[520px] items-center gap-2.5">
          <span className="w-9 text-right font-mono text-[9px] tabular-nums text-faint">
            {isLive ? 'LIVE' : formatTime(progress)}
          </span>
          <SeekBar
            value={Math.min(progress, duration || 0)}
            max={duration || 0}
            disabled={!current || !duration || isLive}
            playing={isPlaying && !isLoading}
            onChange={seek}
          />
          <span className="w-9 font-mono text-[9px] tabular-nums text-faint">
            {isLive ? '' : formatTime(duration)}
          </span>
        </div>
      </div>

      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={() => navigateWithViewTransition(navigate, '/now-playing')}
          aria-label="Open now playing"
          title="Open now playing"
          className="grid size-8 place-items-center rounded-full text-faint transition hover:bg-surface-2 hover:text-ink"
        >
          <Maximize2 className="size-[15px]" />
        </button>
        <button
          type="button"
          onClick={toggleQueue}
          aria-label="Queue"
          aria-pressed={queueOpen}
          title="Queue (Q)"
          className={cn(
            'vt-player-queue grid size-8 place-items-center rounded-full transition',
            queueOpen ? 'bg-accent/10 text-accent' : 'text-faint hover:bg-surface-2 hover:text-ink'
          )}
        >
          <ListMusic className="size-[16px]" />
        </button>
        <button
          type="button"
          onClick={toggleMute}
          aria-label={muted ? 'Unmute' : 'Mute'}
          title={muted ? 'Unmute (M)' : 'Mute (M)'}
          className="grid size-8 place-items-center rounded-full text-faint transition hover:bg-surface-2 hover:text-ink"
        >
          {muted || volume === 0 ? (
            <VolumeX className="size-[16px]" />
          ) : (
            <Volume2 className="size-[16px]" />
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
    </PlayerBarShell>
  )
}
