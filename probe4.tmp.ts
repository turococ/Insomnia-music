import { Innertube, Platform, Log } from 'youtubei.js'
import { poTokenProvider } from './src/main/yt/po-token'

async function main() {
  Platform.shim.eval = async (data) => new Function(data.output)()
  Log.setLevel(Log.Level.NONE)
  const videoId = process.argv[2] ?? 'hCS7vlpeXwE'
  const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36'
  const yt = await Innertube.create({ lang: 'en', location: 'US', user_agent: UA, retrieve_player: true })

  const info = await yt.getInfo(videoId, { client: 'YTMUSIC' })
  console.log('status', info.playability_status?.status)
  const format = info.chooseFormat({ type: 'audio', quality: 'best', codec: 'opus', format: 'webm' })
  const baseUrl = await format.decipher(yt.session.player)
  console.log('base host', new URL(baseUrl).host)

  const t0 = Date.now()
  let token: string | null = null
  try {
    token = await poTokenProvider.getToken(yt, videoId)
    console.log('token minted in', Date.now() - t0, 'ms, len', token.length, token.slice(0, 30))
  } catch (e: any) {
    console.log('token error', e?.message, e?.stack)
  }

  const urls: Array<[string, string]> = [['no-pot', baseUrl]]
  if (token) {
    const u = new URL(baseUrl)
    u.searchParams.set('pot', token)
    urls.push(['with-pot', u.toString()])
  }

  for (const [label, url] of urls) {
    console.log('\n===', label)
    for (let attempt = 1; attempt <= 5; attempt++) {
      const t = Date.now()
      try {
        const res = await fetch(url, {
          headers: { Accept: '*/*', 'Accept-Encoding': 'identity', Range: 'bytes=0-1048575', 'User-Agent': UA },
          signal: AbortSignal.timeout(6000)
        })
        const buf = Buffer.from(await res.arrayBuffer())
        console.log(`attempt ${attempt} -> ${res.status} len=${buf.length} ${Date.now() - t}ms`)
        if (res.status !== 206) console.log('body:', buf.toString('utf8').slice(0, 300))
        if (res.status === 206 && buf.length > 0) break
      } catch (e: any) {
        console.log(`attempt ${attempt} -> ERR ${e?.name} ${e?.message} ${Date.now() - t}ms`)
      }
    }
  }
}
main().catch((e) => { console.error(e); process.exit(1) })
