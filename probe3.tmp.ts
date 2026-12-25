import { Innertube, Platform, Log } from 'youtubei.js'

async function main() {
  Platform.shim.eval = async (data) => new Function(data.output)()
  Log.setLevel(Log.Level.NONE)
  const videoId = process.argv[2] ?? 'hCS7vlpeXwE'
  const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36'
  const yt = await Innertube.create({ lang: 'en', location: 'US', user_agent: UA, retrieve_player: true })

  async function resolveSource() {
    for (const client of ['YTMUSIC', 'IOS', 'ANDROID_VR']) {
      try {
        const info = await yt.getInfo(videoId, { client })
        if (info.playability_status?.status !== 'OK' || !info.streaming_data) continue
        let fmt
        try { fmt = info.chooseFormat({ type: 'audio', quality: 'best', codec: 'opus', format: 'webm' }) }
        catch { fmt = info.chooseFormat({ type: 'audio', quality: 'best' }) }
        const url = await fmt.decipher(yt.session.player)
        if (url) return { client, url }
      } catch {}
    }
    throw new Error('no source')
  }

  for (let round = 1; round <= 3; round++) {
    console.log(`\n=== round ${round}`)
    let ok = false
    for (let attempt = 1; attempt <= 5; attempt++) {
      const src = await resolveSource()
      const host = new URL(src.url).host
      const t0 = Date.now()
      try {
        const res = await fetch(src.url, {
          headers: { Accept: '*/*', 'Accept-Encoding': 'identity', Range: 'bytes=0-1048575', 'User-Agent': UA },
          signal: AbortSignal.timeout(6000)
        })
        const len = res.headers.get('content-length')
        const buf = Buffer.from(await res.arrayBuffer())
        console.log(`attempt ${attempt} ${src.client} ${host} -> ${res.status} ${len} got=${buf.length} ${Date.now() - t0}ms`)
        if (res.status === 206 && buf.length > 0) { ok = true; break }
      } catch (e: any) {
        console.log(`attempt ${attempt} ${src.client} ${host} -> ERR ${e?.name} ${e?.message} ${e?.cause?.code ?? ''} ${Date.now() - t0}ms`)
      }
      await new Promise((r) => setTimeout(r, 150 + Math.random() * 200))
    }
    console.log('round ok:', ok)
  }
}
main()
