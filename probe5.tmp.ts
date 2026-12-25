import { Innertube, Platform, Log } from 'youtubei.js'
import { poTokenProvider } from './src/main/yt/po-token'

async function main() {
  Platform.shim.eval = async (data) => new Function(data.output)()
  Log.setLevel(Log.Level.NONE)
  const videoId = process.argv[2] ?? 'hCS7vlpeXwE'
  const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36'
  const yt = await Innertube.create({ lang: 'en', location: 'US', user_agent: UA, retrieve_player: true })
  const info = await yt.getInfo(videoId, { client: 'YTMUSIC' })
  const format = info.chooseFormat({ type: 'audio', quality: 'best', codec: 'opus', format: 'webm' })
  const baseUrl = await format.decipher(yt.session.player)
  const token = await poTokenProvider.getToken(yt, videoId)
  const withPot = new URL(baseUrl)
  withPot.searchParams.set('pot', token)
  console.log('host', new URL(baseUrl).host)

  async function probe(url: string) {
    const t = Date.now()
    try {
      const res = await fetch(url, {
        headers: { Accept: '*/*', 'Accept-Encoding': 'identity', Range: 'bytes=0-1048575', 'User-Agent': UA },
        signal: AbortSignal.timeout(6000)
      })
      await res.arrayBuffer()
      return `${res.status} ${Date.now() - t}ms`
    } catch (e: any) {
      return `ERR ${e?.name} ${Date.now() - t}ms`
    }
  }

  const stats: Record<string, number[]> = { 'no-pot': [], 'with-pot': [] }
  for (let i = 0; i < 8; i++) {
    const a = await probe(baseUrl)
    const b = await probe(withPot.toString())
    console.log(`#${i + 1} no-pot: ${a} | with-pot: ${b}`)
    stats['no-pot'].push(a.startsWith('206') ? 1 : 0)
    stats['with-pot'].push(b.startsWith('206') ? 1 : 0)
  }
  console.log('ok counts', stats['no-pot'].reduce((a, b) => a + b), stats['with-pot'].reduce((a, b) => a + b))
}
main().catch((e) => { console.error(e); process.exit(1) })
