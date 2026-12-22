import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'
import { randomUUID } from 'node:crypto'
import { Readable } from 'node:stream'
import type { PlaybackSource } from '@shared/types'
import { musicService } from './yt/music'

/**
 * Chromium requests media with an open-ended `Range: bytes=0-` header.
 * googlevideo.com answers those with 403, but accepts bounded ranges.
 * This proxy turns every open-ended request into a bounded 1 MiB block, streams
 * it back with the original content range, and keeps a small in-memory cache
 * with one-block readahead. Fewer upstream connections means fewer chances for
 * an unstable connection (DPI bypass, flaky Wi-Fi) to interrupt playback, and
 * the next block is already buffered before Chromium asks for it.
 */
const BLOCK_SIZE = 1024 * 1024
const MAX_ATTEMPTS = 5
const ATTEMPT_TIMEOUT_MS = 6000
const STREAM_IDLE_TIMEOUT_MS = 12_000
const BLOCK_DOWNLOAD_TIMEOUT_MS = 30_000
const MAX_CACHE_BYTES = 16 * 1024 * 1024
const MAX_CACHE_ENTRIES = 24
const MAX_PREFETCHES = 4
const DEBUG = process.env.NODE_ENV !== 'production'

interface RangeInfo {
  header: string
  start: number
  end: number
  /** True when the client asked for an open-ended range (`bytes=N-`). */
  openEnded: boolean
}

interface CachedBlock {
  status: number
  contentType: string
  contentRange: string | null
  totalBytes: number | null
  data: Buffer
}

class MediaProxy {
  private server = createServer((request, response) => {
    void this.handle(request, response)
  })

  private port: number | null = null
  private starting: Promise<void> | null = null
  private readonly token = randomUUID()
  private readonly cache = new Map<string, CachedBlock>()
  private readonly pendingBlocks = new Map<string, Promise<CachedBlock>>()
  private readonly refreshingSources = new Map<string, Promise<PlaybackSource>>()

  async urlFor(videoId: string): Promise<string> {
    await this.start()
    return `http://127.0.0.1:${this.port}/media/${encodeURIComponent(videoId)}?token=${this.token}`
  }

  /**
   * Warms the next track before it is played. Resolving the stream metadata is
   * the slow part (YouTube request + PoToken) and the first block is what
   * Chromium needs before audio can start. Both are cached, so switching to a
   * prefetched track has almost no gap.
   */
  async prefetch(videoId: string): Promise<void> {
    await this.start()

    const firstRange: RangeInfo = {
      header: `bytes=0-${BLOCK_SIZE - 1}`,
      start: 0,
      end: BLOCK_SIZE - 1,
      openEnded: true
    }
    const key = this.cacheKey(videoId, firstRange.header)
    if (this.cache.has(key)) return

    try {
      await musicService.resolve(videoId)
    } catch (error) {
      if (DEBUG) {
        console.log(
          '[media] prefetch resolve failed',
          videoId,
          error instanceof Error ? error.message : error
        )
      }
      return
    }

    if (this.cache.has(key)) return

    const pending = this.pendingBlocks.get(key)
    if (pending) {
      await pending.catch(() => undefined)
      return
    }
    if (this.pendingBlocks.size >= MAX_PREFETCHES) return

    const task = this.downloadBlock(videoId, firstRange.header, key)
    this.pendingBlocks.set(key, task)
    try {
      await task
    } catch (error) {
      if (DEBUG) {
        console.log(
          '[media] prefetch failed',
          videoId,
          error instanceof Error ? error.message : error
        )
      }
    } finally {
      if (this.pendingBlocks.get(key) === task) this.pendingBlocks.delete(key)
    }
  }

  private async start(): Promise<void> {
    if (this.port !== null) return
    if (this.starting) return this.starting

    this.starting = new Promise((resolve, reject) => {
      const onError = (error: Error): void => {
        this.starting = null
        reject(error)
      }

      this.server.once('error', onError)
      this.server.listen(0, '127.0.0.1', () => {
        this.server.off('error', onError)
        this.port = (this.server.address() as AddressInfo).port
        resolve()
      })
    })

    return this.starting
  }

  private async handle(request: IncomingMessage, response: ServerResponse): Promise<void> {
    response.setHeader('Access-Control-Allow-Origin', '*')
    response.setHeader('Access-Control-Allow-Headers', 'Range')
    response.setHeader(
      'Access-Control-Expose-Headers',
      'Content-Length, Content-Range, Accept-Ranges'
    )
    response.setHeader('Cache-Control', 'no-store')

    if (request.method === 'OPTIONS') {
      response.writeHead(204)
      response.end()
      return
    }

    if (request.method !== 'GET' && request.method !== 'HEAD') {
      response.writeHead(405, { Allow: 'GET, HEAD, OPTIONS' })
      response.end()
      return
    }

    const url = new URL(request.url ?? '/', 'http://127.0.0.1')
    if (!url.pathname.startsWith('/media/') || url.searchParams.get('token') !== this.token) {
      response.writeHead(403)
      response.end('Forbidden')
      return
    }

    const videoId = decodeURIComponent(url.pathname.slice('/media/'.length))
    if (!videoId || videoId.length > 200) {
      response.writeHead(400)
      response.end('Bad request')
      return
    }

    const range = this.boundedRange(request.headers.range)
    if (!range) {
      response.writeHead(416, { 'Content-Range': 'bytes */*' })
      response.end()
      return
    }

    const key = this.cacheKey(videoId, range.header)
    const cached = this.cacheGet(key)
    if (cached) {
      this.serveBlock(request, response, cached)
      this.prefetchNext(videoId, range, cached.totalBytes)
      return
    }

    const pending = this.pendingBlocks.get(key)
    if (pending) {
      try {
        const block = await pending
        this.serveBlock(request, response, block)
        this.prefetchNext(videoId, range, block.totalBytes)
        return
      } catch (error) {
        if (DEBUG) {
          console.log(
            '[media] prefetched block failed, fetching directly',
            videoId,
            range.header,
            error instanceof Error ? error.message : error
          )
        }
      }
    }

    const controller = new AbortController()
    response.on('close', () => controller.abort())

    try {
      const upstream = await this.fetchWithRetry(videoId, range.header, controller.signal)
      if (DEBUG) {
        console.log(
          '[media]',
          request.headers.range ?? 'no-range',
          '->',
          range.header,
          '=',
          upstream.status,
          upstream.headers.get('content-range') ?? ''
        )
      }

      await this.pipeUpstream(request, response, upstream, controller, videoId, range, key)
    } catch (error) {
      if (controller.signal.aborted) return
      console.error('[media] proxy error', error)
      if (!response.headersSent) {
        response.writeHead(502, { 'Content-Type': 'text/plain; charset=utf-8' })
      }
      response.end('Media upstream failed')
    }
  }

  private cacheKey(videoId: string, rangeHeader: string): string {
    return `${videoId}|${rangeHeader}`
  }

  private cacheGet(key: string): CachedBlock | null {
    const block = this.cache.get(key)
    if (!block) return null
    // Refresh recency for the LRU order.
    this.cache.delete(key)
    this.cache.set(key, block)
    return block
  }

  private cachePut(key: string, block: CachedBlock): void {
    this.cache.delete(key)
    this.cache.set(key, block)

    let bytes = 0
    for (const entry of this.cache.values()) bytes += entry.data.byteLength

    while (this.cache.size > MAX_CACHE_ENTRIES || bytes > MAX_CACHE_BYTES) {
      const oldestKey = this.cache.keys().next().value
      if (oldestKey === undefined) break
      const oldest = this.cache.get(oldestKey)
      this.cache.delete(oldestKey)
      if (oldest) bytes -= oldest.data.byteLength
    }
  }

  private serveBlock(request: IncomingMessage, response: ServerResponse, block: CachedBlock): void {
    const headers: Record<string, string> = {
      'Content-Type': block.contentType,
      'Accept-Ranges': 'bytes',
      'Content-Disposition': 'inline',
      'Content-Length': String(block.data.byteLength)
    }
    if (block.contentRange) headers['Content-Range'] = block.contentRange

    response.writeHead(block.status, headers)
    if (request.method === 'HEAD') response.end()
    else response.end(block.data)
  }

  private prefetchNext(videoId: string, range: RangeInfo, totalBytes: number | null): void {
    if (!range.openEnded || totalBytes === null) return

    const nextStart = range.end + 1
    if (nextStart >= totalBytes) return

    // Keep the block size fixed so the prefetch key matches the range the
    // client will ask for (`bytes=nextStart-`). Upstream clamps the last block.
    const nextHeader = `bytes=${nextStart}-${nextStart + BLOCK_SIZE - 1}`
    const key = this.cacheKey(videoId, nextHeader)
    if (this.cache.has(key) || this.pendingBlocks.has(key)) return
    if (this.pendingBlocks.size >= MAX_PREFETCHES) return

    const task = this.downloadBlock(videoId, nextHeader, key)
    this.pendingBlocks.set(key, task)
    void task
      .then(
        () => undefined,
        (error) => {
          if (DEBUG) {
            console.log(
              '[media] prefetch failed',
              videoId,
              nextHeader,
              error instanceof Error ? error.message : error
            )
          }
        }
      )
      .finally(() => {
        if (this.pendingBlocks.get(key) === task) this.pendingBlocks.delete(key)
      })
  }

  private async downloadBlock(
    videoId: string,
    rangeHeader: string,
    key: string
  ): Promise<CachedBlock> {
    const signal = AbortSignal.timeout(BLOCK_DOWNLOAD_TIMEOUT_MS)
    const upstream = await this.fetchWithRetry(videoId, rangeHeader, signal)
    if (!upstream.ok || !upstream.body) {
      await upstream.body?.cancel().catch(() => undefined)
      throw new Error(`Media upstream error ${upstream.status}`)
    }

    const data = Buffer.from(await upstream.arrayBuffer())
    const contentRange = upstream.headers.get('content-range')
    const block: CachedBlock = {
      status: upstream.status,
      contentType: upstream.headers.get('content-type') ?? 'application/octet-stream',
      contentRange,
      totalBytes: parseTotalBytes(contentRange),
      data
    }
    this.cachePut(key, block)
    return block
  }

  private async refreshSource(videoId: string, previous: PlaybackSource): Promise<PlaybackSource> {
    const pending = this.refreshingSources.get(videoId)
    if (pending) {
      try {
        return await pending
      } catch {
        return previous
      }
    }

    const task = musicService.resolve(videoId, true)
    this.refreshingSources.set(videoId, task)
    try {
      const source = await task
      if (DEBUG && hostOf(source.url) !== hostOf(previous.url)) {
        console.log(
          '[media] refreshed host',
          videoId,
          hostOf(previous.url),
          '->',
          hostOf(source.url)
        )
      }
      return source
    } catch (error) {
      if (DEBUG) {
        console.log(
          '[media] could not refresh source',
          videoId,
          error instanceof Error ? error.message : error
        )
      }
      return previous
    } finally {
      if (this.refreshingSources.get(videoId) === task) this.refreshingSources.delete(videoId)
    }
  }

  private async fetchWithRetry(
    videoId: string,
    range: string,
    signal: AbortSignal
  ): Promise<Response> {
    let source = await musicService.resolve(videoId)
    let lastError: unknown = null

    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
      if (signal.aborted) throw new DOMException('Aborted', 'AbortError')

      const startedAt = Date.now()

      try {
        const upstream = await this.fetchUpstream(source.url, range, signal)
        const retryableStatus =
          upstream.status === 403 || upstream.status === 429 || upstream.status >= 500

        if (retryableStatus && attempt < MAX_ATTEMPTS - 1) {
          await upstream.body?.cancel().catch(() => undefined)
          if (DEBUG) {
            console.log('[media] status', upstream.status, 'refreshing source', videoId, range)
          }
          source = await this.refreshSource(videoId, source)
          await delay(150 + Math.floor(Math.random() * 200))
          continue
        }
        if (DEBUG) {
          console.log(
            '[media] upstream ok',
            videoId,
            range,
            hostOf(source.url),
            `${Date.now() - startedAt}ms`
          )
        }
        return upstream
      } catch (error) {
        lastError = error
        if (signal.aborted) throw error
        if (DEBUG) {
          console.log(
            '[media] upstream attempt failed',
            attempt + 1,
            videoId,
            range,
            hostOf(source.url),
            `${Date.now() - startedAt}ms`,
            error instanceof Error ? error.message : error
          )
        }
        if (attempt < MAX_ATTEMPTS - 1) {
          // A fresh resolve usually returns a different googlevideo host, which
          // is what recovers playback when the current host is unreachable.
          source = await this.refreshSource(videoId, source)
          await delay(150 + Math.floor(Math.random() * 250))
        }
      }
    }

    throw lastError ?? new Error('Media upstream failed')
  }

  private async fetchUpstream(url: string, range: string, signal: AbortSignal): Promise<Response> {
    const controller = new AbortController()
    const onAbort = (): void => controller.abort(signal.reason)
    if (signal.aborted) controller.abort(signal.reason)
    else signal.addEventListener('abort', onAbort, { once: true })

    // Only the response headers are bounded by ATTEMPT_TIMEOUT_MS. Once headers
    // arrive the body is governed by the caller's signal (block timeout or
    // stream idle timeout), so a slow but healthy download is not cut off.
    const headerTimer = setTimeout(() => {
      controller.abort(new DOMException('Upstream headers timeout', 'TimeoutError'))
    }, ATTEMPT_TIMEOUT_MS)

    try {
      return await fetch(url, {
        headers: {
          Accept: '*/*',
          'Accept-Encoding': 'identity',
          Range: range,
          'User-Agent':
            'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36'
        },
        signal: controller.signal
      })
    } catch (error) {
      signal.removeEventListener('abort', onAbort)
      throw error
    } finally {
      clearTimeout(headerTimer)
    }
  }

  private async pipeUpstream(
    request: IncomingMessage,
    response: ServerResponse,
    upstream: Response,
    controller: AbortController,
    videoId: string,
    range: RangeInfo,
    key: string
  ): Promise<void> {
    if (!upstream.ok) {
      if (!response.headersSent) {
        response.writeHead(upstream.status === 403 ? 502 : upstream.status, {
          'Content-Type': 'text/plain; charset=utf-8'
        })
      }
      response.end(upstream.status === 403 ? 'Media URL expired' : 'Media upstream error')
      return
    }

    const contentType = upstream.headers.get('content-type') ?? 'application/octet-stream'
    const contentRange = upstream.headers.get('content-range')
    const contentLengthHeader = upstream.headers.get('content-length')

    const headers: Record<string, string> = {
      'Content-Type': contentType,
      'Accept-Ranges': upstream.headers.get('accept-ranges') ?? 'bytes',
      'Content-Disposition': 'inline'
    }
    if (contentLengthHeader) headers['Content-Length'] = contentLengthHeader
    if (contentRange) headers['Content-Range'] = contentRange

    response.writeHead(upstream.status, headers)

    if (request.method === 'HEAD' || !upstream.body) {
      response.end()
      await upstream.body?.cancel()
      return
    }

    const stream = Readable.fromWeb(upstream.body as Parameters<typeof Readable.fromWeb>[0])
    const chunks: Buffer[] = []
    let received = 0
    let idleTimer: NodeJS.Timeout | null = null

    const clearIdle = (): void => {
      if (idleTimer) {
        clearTimeout(idleTimer)
        idleTimer = null
      }
    }

    const armIdle = (): void => {
      clearIdle()
      idleTimer = setTimeout(() => {
        if (DEBUG) console.log('[media] upstream stalled', videoId, range.header)
        controller.abort()
        stream.destroy(new Error('Upstream stalled'))
      }, STREAM_IDLE_TIMEOUT_MS)
    }

    stream.on('data', (chunk: Buffer) => {
      armIdle()
      chunks.push(chunk)
      received += chunk.length
    })

    // Backpressure pauses the upstream stream while Chromium is not reading
    // (for example while playback is paused). That is not a stall, so stop
    // counting idle time until the consumer resumes.
    stream.on('pause', clearIdle)
    stream.on('resume', armIdle)

    stream.on('end', () => {
      clearIdle()
      const expected = contentLengthHeader ? Number(contentLengthHeader) : null
      if (expected !== null && received !== expected) return
      if (received === 0) return

      this.cachePut(key, {
        status: upstream.status,
        contentType,
        contentRange,
        totalBytes: parseTotalBytes(contentRange),
        data: Buffer.concat(chunks, received)
      })
      this.prefetchNext(videoId, range, parseTotalBytes(contentRange))
    })

    stream.on('error', (error) => {
      clearIdle()
      controller.abort()
      if (!response.destroyed) response.destroy(error)
    })

    response.on('close', () => {
      clearIdle()
      if (!stream.destroyed) stream.destroy()
    })

    armIdle()
    stream.pipe(response)
  }

  private boundedRange(rangeHeader: string | undefined): RangeInfo | null {
    if (!rangeHeader) {
      return {
        header: `bytes=0-${BLOCK_SIZE - 1}`,
        start: 0,
        end: BLOCK_SIZE - 1,
        openEnded: true
      }
    }

    const match = /^bytes=(\d+)-(\d*)$/.exec(rangeHeader.trim())
    if (!match) return null

    const start = Number(match[1])
    if (!Number.isSafeInteger(start) || start < 0) return null

    const endPart = match[2]
    const openEnded = !endPart
    const end = endPart
      ? Number(endPart)
      : Math.min(start + BLOCK_SIZE - 1, Number.MAX_SAFE_INTEGER)

    if (!Number.isSafeInteger(end) || end < start) return null
    return { header: `bytes=${start}-${end}`, start, end, openEnded }
  }
}

function hostOf(url: string): string {
  try {
    return new URL(url).host
  } catch {
    return 'invalid-url'
  }
}

function parseTotalBytes(contentRange: string | null): number | null {
  if (!contentRange) return null
  const match = /^bytes \d+-\d+\/(\d+)$/.exec(contentRange.trim())
  if (!match) return null
  const total = Number(match[1])
  return Number.isSafeInteger(total) && total > 0 ? total : null
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

export const mediaProxy = new MediaProxy()
