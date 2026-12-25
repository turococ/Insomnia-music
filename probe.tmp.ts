import { Innertube, Platform, Log } from 'youtubei.js'

async function main() {
  Platform.shim.eval = async (data) => new Function(data.output)()
  Log.setLevel(Log.Level.NONE)

  const videoId = process.argv[2] ?? 'hCS7vlpeXwE'
  const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36'
  const yt = await Innertube.create({ lang: 'en', location: 'US', user_agent: UA, retrieve_player: true })

  for (const client of ['YTMUSIC', 'IOS', 'ANDROID_VR']) {
    console.log('\n=== client', client)
    try {
      const info = await yt.getInfo(videoId, { client })
      console.log('status:', info.playability_status?.status, info.playability_status?.reason)
      if (!info.streaming_data) { console.log('no streaming_data'); continue }
      const formats = info.chooseFormat({ type: 'audio', quality: 'best', codec: 'opus', format: 'webm' })
      console.log('chosen:', formats.mime_type, formats.itag, formats.bitrate, 'hasUrl:', Boolean(formats.url), 'hasSigCipher:', Boolean(formats.signature_cipher))
      const url = await formats.decipher(yt.session.player)
      console.log('url:', url.slice(0, 120), '...')
      const u = new URL(url)
      console.log('host:', u.host, 'expire:', u.searchParams.get('expire'), 'mime:', u.searchParams.get('mime'), 'pot:', Boolean(u.searchParams.get('pot')), 'n:', Boolean(u.searchParams.get('n')))
      for (const range of ['bytes=0-1048575']) {
        try {
        const res = await fetch(url, {
          headers: { Accept: '*/*', 'Accept-Encoding': 'identity', Range: range, 'User-Agent': UA }
        })
        console.log('fetch', range, '->', res.status, res.headers.get('content-type'), res.headers.get('content-length'), res.headers.get('content-range'))
        const buf = new Uint8Array(await res.arrayBuffer())
        console.log('  bytes:', buf.byteLength, 'first4:', Buffer.from(buf.slice(0, 4)).toString('hex'))
        } catch (e: any) {
          console.log('fetch err:', e?.message, e?.cause?.code, JSON.stringify(e?.cause))
        }
      }
    } catch (e: any) {
      console.log('ERR:', e?.message, e?.cause?.code, e?.cause?.message ?? e?.cause)
    }
  }
}

main().catch((e) => { console.error(e); process.exit(1) })
