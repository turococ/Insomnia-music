import { useEffect } from 'react'
import { pickThumbnail } from '@renderer/lib/media'
import { usePlayer } from '@renderer/features/player/store'

function publishPresence(): void {
  const state = usePlayer.getState()
  const current = state.current

  if (!current) {
    window.api.presence.update(null)
    return
  }

  window.api.presence.update({
    id: current.id,
    title: current.title,
    artist: current.artists.map((artist) => artist.name).join(', ') || undefined,
    album: current.album?.name,
    thumbnail: pickThumbnail(current.thumbnails, 512),
    duration: state.duration || current.duration,
    progress: state.isLive ? undefined : state.progress,
    isPlaying: state.isPlaying,
    isLive: state.isLive
  })
}

/**
 * Mirrors the player state into the main process, which owns the Discord RPC
 * connection. Only transitions are sent; Discord timestamps handle ticking.
 */
export function DiscordPresenceBridge(): null {
  useEffect(() => {
    let lastKey = ''

    const sync = (force = false): void => {
      const state = usePlayer.getState()

      if (!state.current) {
        if (force || lastKey !== '') {
          lastKey = ''
          window.api.presence.update(null)
        }
        return
      }

      // Wait for the stream to resolve so a loading track never flashes as paused.
      if (state.isLoading) return

      const key = [
        state.current.id,
        state.isPlaying ? 'playing' : 'paused',
        state.isLive ? 'live' : 'vod',
        state.duration
      ].join(':')
      if (!force && key === lastKey) return

      lastKey = key
      publishPresence()
    }

    // A restored queue is paused after launch, so don't announce a stale track.
    if (usePlayer.getState().isPlaying) sync(true)
    else window.api.presence.update(null)

    const unsubscribe = usePlayer.subscribe((state, previous) => {
      if (
        state.current?.id !== previous.current?.id ||
        state.isPlaying !== previous.isPlaying ||
        state.isLoading !== previous.isLoading ||
        state.isLive !== previous.isLive ||
        state.duration !== previous.duration
      ) {
        sync()
      }
    })

    return () => {
      unsubscribe()
      window.api.presence.update(null)
    }
  }, [])

  return null
}
