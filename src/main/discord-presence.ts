import { BrowserWindow } from 'electron'
import { randomUUID } from 'node:crypto'
import net from 'node:net'
import { join } from 'node:path'
import { IPC } from '@shared/ipc'
import type { DiscordPresenceStatus, DiscordPresenceTrack } from '@shared/types'

const OP_HANDSHAKE = 0
const OP_FRAME = 1
const OP_CLOSE = 2
const OP_PING = 3
const OP_PONG = 4

const MAX_FRAME_BYTES = 8 * 1024 * 1024
const UPDATE_INTERVAL_MS = 2000
const RECONNECT_DELAY_MS = 15_000
const ERROR_RETRY_DELAY_MS = 60_000
const CONNECT_TIMEOUT_MS = 750
const HANDSHAKE_TIMEOUT_MS = 5000

function ipcPaths(): string[] {
  const paths: string[] = []

  if (process.platform === 'win32') {
    for (let index = 0; index < 10; index += 1) {
      paths.push(`\\\\?\\pipe\\discord-ipc-${index}`)
    }
    return paths
  }

  const bases = new Set<string>()
  const runtime = process.env['XDG_RUNTIME_DIR']
  if (runtime) {
    bases.add(runtime)
    if (process.platform === 'linux') {
      bases.add(join(runtime, 'app', 'com.discordapp.Discord'))
      bases.add(join(runtime, 'snap.discord'))
    }
  }
  for (const key of ['TMPDIR', 'TMP', 'TEMP']) {
    const value = process.env[key]
    if (value) bases.add(value)
  }
  bases.add('/tmp')

  for (const base of bases) {
    for (let index = 0; index < 10; index += 1) {
      paths.push(join(base, `discord-ipc-${index}`))
    }
  }

  return paths
}

function text(value: unknown, maxLength: number): string | undefined {
  if (typeof value !== 'string') return undefined
  const trimmed = value.replace(/\s+/g, ' ').trim()
  return trimmed ? trimmed.slice(0, maxLength) : undefined
}

function seconds(value: unknown): number | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return undefined
  return value
}

function parseTrack(input: unknown): DiscordPresenceTrack | null {
  if (!input || typeof input !== 'object') return null

  const value = input as Record<string, unknown>
  const title = text(value.title, 300)
  if (!title) return null

  return {
    id: text(value.id, 200) ?? '',
    title,
    artist: text(value.artist, 300),
    album: text(value.album, 300),
    thumbnail: text(value.thumbnail, 1000),
    duration: seconds(value.duration),
    progress: seconds(value.progress) ?? 0,
    isPlaying: value.isPlaying === true,
    isLive: value.isLive === true
  }
}

function clip(value: string, maxLength: number): string {
  return value.length > maxLength ? `${value.slice(0, maxLength - 1)}…` : value
}

function buildActivity(track: DiscordPresenceTrack | null): Record<string, unknown> | null {
  if (!track) return null

  const parts: string[] = []
  const subtitle = track.artist ?? track.album
  if (subtitle) parts.push(subtitle)
  if (!track.isPlaying) parts.push('Paused')
  else if (track.isLive) parts.push('Live')

  const activity: Record<string, unknown> = {
    type: 2,
    // 2 = show `details` (track title) in the compact member-list status.
    status_display_type: 2,
    details: clip(track.title, 128),
    state: clip(parts.join(' • ') || 'Insomnia', 128),
    instance: false
  }

  if (track.isPlaying && !track.isLive && track.duration) {
    const progress = Math.min(Math.max(track.progress ?? 0, 0), track.duration)
    const now = Date.now()
    activity.timestamps = {
      start: Math.round(now - progress * 1000),
      end: Math.round(now + (track.duration - progress) * 1000)
    }
  }

  if (track.thumbnail && /^https?:\/\//i.test(track.thumbnail)) {
    const assets: Record<string, string> = {
      large_image: track.thumbnail,
      large_text: clip(track.album ?? track.title, 128)
    }
    if (track.id) {
      assets.large_url = `https://music.youtube.com/watch?v=${encodeURIComponent(track.id)}`
    }
    activity.assets = assets
  }

  return activity
}

class DiscordPresenceClient {
  private socket: net.Socket | null = null
  private buffer = Buffer.alloc(0)
  private enabled = false
  private clientId = ''
  private connecting = false
  private ready = false
  private activity: DiscordPresenceTrack | null = null
  private dirty = false
  private lastSentAt = 0
  private errorMessage: string | null = null
  private flushTimer: NodeJS.Timeout | null = null
  private reconnectTimer: NodeJS.Timeout | null = null
  private handshakeTimer: NodeJS.Timeout | null = null
  private status: DiscordPresenceStatus = { state: 'disabled' }

  getStatus(): DiscordPresenceStatus {
    return { ...this.status }
  }

  configure(enabled: boolean, clientId: string): void {
    const normalized = clientId.replace(/\D/g, '').slice(0, 25)
    const active = this.socket || this.connecting || this.reconnectTimer

    if (!enabled || !normalized) {
      this.enabled = false
      this.clientId = ''
      this.errorMessage = null
      this.disconnect()
      this.setStatus({ state: 'disabled' })
      return
    }

    if (this.enabled && this.clientId === normalized && active) return

    this.enabled = true
    this.clientId = normalized
    this.errorMessage = null
    this.disconnect()
    this.connect()
  }

  setActivity(track: DiscordPresenceTrack | null): void {
    this.activity = track
    this.dirty = true
    this.scheduleFlush()
  }

  shutdown(): void {
    this.enabled = false
    this.disconnect()
  }

  private connect(): void {
    if (!this.enabled || !this.clientId || this.connecting || this.socket) return

    this.clearReconnect()
    this.connecting = true
    this.setStatus({ state: 'connecting' })
    this.tryPaths(ipcPaths(), 0)
  }

  private tryPaths(paths: string[], index: number): void {
    if (!this.enabled || !this.clientId) {
      this.connecting = false
      return
    }

    if (index >= paths.length) {
      this.connecting = false
      this.setStatus({ state: 'unavailable' })
      this.scheduleReconnect(RECONNECT_DELAY_MS)
      return
    }

    const socket = net.connect(paths[index])
    let settled = false
    let timer: NodeJS.Timeout | null = null

    const fail = (): void => {
      if (settled) return
      settled = true
      if (timer) clearTimeout(timer)
      socket.removeAllListeners()
      socket.destroy()
      this.tryPaths(paths, index + 1)
    }

    timer = setTimeout(fail, CONNECT_TIMEOUT_MS)
    socket.once('error', fail)
    socket.once('close', fail)
    socket.once('connect', () => {
      if (settled) return
      settled = true
      if (timer) clearTimeout(timer)
      socket.removeListener('error', fail)
      socket.removeListener('close', fail)
      socket.setTimeout(0)
      this.connecting = false
      this.attach(socket)
    })
  }

  private attach(socket: net.Socket): void {
    this.socket = socket
    this.buffer = Buffer.alloc(0)
    this.ready = false
    this.lastSentAt = 0

    const closed = (): void => this.handleSocketClosed(socket)
    socket.on('data', (chunk: Buffer) => {
      if (this.socket === socket) this.onData(chunk)
    })
    socket.on('error', closed)
    socket.on('close', closed)

    this.send(socket, OP_HANDSHAKE, { v: 1, client_id: this.clientId })
    this.clearHandshakeTimer()
    this.handshakeTimer = setTimeout(() => {
      if (this.socket === socket && !this.ready) socket.destroy()
    }, HANDSHAKE_TIMEOUT_MS)
  }

  private handleSocketClosed(socket: net.Socket): void {
    if (this.socket !== socket) return

    this.clearHandshakeTimer()
    this.clearFlushTimer()
    this.socket = null
    this.ready = false
    this.connecting = false
    this.buffer = Buffer.alloc(0)
    this.lastSentAt = 0
    socket.removeAllListeners()
    socket.destroy()

    if (!this.enabled || !this.clientId) {
      this.setStatus({ state: 'disabled' })
      return
    }

    if (this.errorMessage) {
      this.setStatus({ state: 'error', message: this.errorMessage })
      this.scheduleReconnect(ERROR_RETRY_DELAY_MS)
      return
    }

    this.setStatus({ state: 'unavailable' })
    this.scheduleReconnect(RECONNECT_DELAY_MS)
  }

  private disconnect(): void {
    this.clearReconnect()
    this.clearFlushTimer()
    this.clearHandshakeTimer()

    const socket = this.socket
    this.socket = null
    this.ready = false
    this.connecting = false
    this.buffer = Buffer.alloc(0)
    this.lastSentAt = 0
    this.dirty = true

    if (socket) {
      socket.removeAllListeners()
      socket.end()
      socket.destroy()
    }
  }

  private onData(chunk: Buffer): void {
    this.buffer = Buffer.concat([this.buffer, chunk])

    while (this.buffer.length >= 8) {
      const opcode = this.buffer.readInt32LE(0)
      const length = this.buffer.readInt32LE(4)
      if (length <= 0 || length > MAX_FRAME_BYTES) {
        this.socket?.destroy()
        return
      }
      if (this.buffer.length < 8 + length) return

      const payload = this.buffer.subarray(8, 8 + length).toString('utf8')
      this.buffer = this.buffer.subarray(8 + length)
      this.handleFrame(opcode, payload)
    }
  }

  private handleFrame(opcode: number, payload: string): void {
    if (opcode === OP_PING) {
      if (this.socket) this.sendRaw(this.socket, OP_PONG, payload)
      return
    }

    if (opcode === OP_CLOSE) {
      this.socket?.destroy()
      return
    }

    if (opcode !== OP_FRAME) return

    let message: Record<string, unknown>
    try {
      message = JSON.parse(payload) as Record<string, unknown>
    } catch {
      return
    }

    if (message.evt === 'READY') {
      this.clearHandshakeTimer()
      this.ready = true
      this.errorMessage = null
      this.lastSentAt = 0
      this.dirty = true
      this.setStatus({ state: 'connected' })
      this.flush()
      return
    }

    if (message.evt === 'ERROR') {
      const data = message.data as { message?: unknown } | undefined
      const detail =
        typeof data?.message === 'string' && data.message.trim()
          ? data.message.trim()
          : 'Discord rejected the request.'

      if (!this.ready) {
        this.errorMessage = detail
        this.setStatus({ state: 'error', message: detail })
        this.socket?.destroy()
      } else {
        console.warn('[discord] activity update rejected:', detail)
      }
    }
  }

  private scheduleFlush(): void {
    if (!this.ready || !this.socket || this.flushTimer) return

    const delay = Math.max(0, UPDATE_INTERVAL_MS - (Date.now() - this.lastSentAt))
    if (delay === 0) {
      this.flush()
      return
    }

    this.flushTimer = setTimeout(() => {
      this.flushTimer = null
      this.flush()
    }, delay)
  }

  private flush(): void {
    if (!this.ready || !this.socket || !this.dirty) return

    const elapsed = Date.now() - this.lastSentAt
    if (elapsed < UPDATE_INTERVAL_MS) {
      this.scheduleFlush()
      return
    }

    this.dirty = false
    this.lastSentAt = Date.now()
    this.send(this.socket, OP_FRAME, {
      cmd: 'SET_ACTIVITY',
      args: {
        pid: process.pid,
        activity: buildActivity(this.activity)
      },
      nonce: randomUUID()
    })
  }

  private scheduleReconnect(delay: number): void {
    if (this.reconnectTimer) return
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null
      if (this.enabled) this.connect()
    }, delay)
  }

  private clearReconnect(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer)
      this.reconnectTimer = null
    }
  }

  private clearFlushTimer(): void {
    if (this.flushTimer) {
      clearTimeout(this.flushTimer)
      this.flushTimer = null
    }
  }

  private clearHandshakeTimer(): void {
    if (this.handshakeTimer) {
      clearTimeout(this.handshakeTimer)
      this.handshakeTimer = null
    }
  }

  private send(socket: net.Socket, opcode: number, payload: unknown): void {
    if (socket.destroyed || !socket.writable) return
    this.sendRaw(socket, opcode, JSON.stringify(payload))
  }

  private sendRaw(socket: net.Socket, opcode: number, payload: string): void {
    if (socket.destroyed || !socket.writable) return
    const body = Buffer.from(payload, 'utf8')
    const header = Buffer.alloc(8)
    header.writeInt32LE(opcode, 0)
    header.writeInt32LE(body.length, 4)
    socket.write(Buffer.concat([header, body]))
  }

  private setStatus(next: DiscordPresenceStatus): void {
    if (this.status.state === next.state && this.status.message === next.message) return
    this.status = next
    for (const window of BrowserWindow.getAllWindows()) {
      if (!window.isDestroyed()) {
        window.webContents.send(IPC.presenceStatusChanged, next)
      }
    }
  }
}

const client = new DiscordPresenceClient()

export function configureDiscordPresence(enabled: boolean, clientId: string): void {
  client.configure(enabled, clientId)
}

export function updateDiscordPresence(input: unknown): void {
  client.setActivity(parseTrack(input))
}

export function getDiscordPresenceStatus(): DiscordPresenceStatus {
  return client.getStatus()
}

export function shutdownDiscordPresence(): void {
  client.shutdown()
}
