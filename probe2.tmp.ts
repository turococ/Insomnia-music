import { Innertube, Platform, Log } from 'youtubei.js'
import { writeFileSync } from 'node:fs'

async function main() {
  Platform.shim.eval = async (data) => new Function(data.output)()
  Log.setLevel(Log.Level.NONE)
  const videoId = process.argv[2] ?? 'hCS7vlpeXwE'
  const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36'
  const yt = await Innertube.create({ lang: 'en', location: 'US', user_agent: UA, retrieve_player: true })
  for (const client of ['YTMUSIC', 'IOS', 'ANDROID_VR']) {
    try {
      const info = await yt.getInfo(videoId, { client })
      console.log(client, info.playability_status?.status, info.playability_status?.reason)
      if (!info.streaming_data) continue
      const format = info.chooseFormat({ type: 'audio', quality: 'best', codec: 'opus', format: 'webm' })
      const url = await format.decipher(yt.session.player)
      console.log(client, 'host:', new URL(url).host)
      writeFileSync(`url-${videoId}-${client}.txt`, url)
    } catch (e: any) { console.log(client, 'ERR', e?.message) }
  }
}
main()
