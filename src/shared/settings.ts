import type { AccentId, AppSettings, AudioQuality, SeekBarStyle } from './types'

export const ACCENT_IDS = [
  'red',
  'violet',
  'iris',
  'orchid',
  'cyan',
  'coral',
  'amber',
  'gray'
] as const
export const AUDIO_QUALITIES = ['best', 'data-saver'] as const
export const SEEK_BAR_STYLES = ['minimal', 'neon', 'wave'] as const

export const DEFAULT_SETTINGS: AppSettings = {
  audioQuality: 'best',
  accent: 'red',
  seekBarStyle: 'minimal',
  customCss: '',
  closeToTray: false,
  launchAtStartup: false,
  autoUpdate: true,
  discordPresence: false,
  discordClientId: ''
}

export function isAccentId(value: unknown): value is AccentId {
  return typeof value === 'string' && (ACCENT_IDS as readonly string[]).includes(value)
}

export function isAudioQuality(value: unknown): value is AudioQuality {
  return typeof value === 'string' && (AUDIO_QUALITIES as readonly string[]).includes(value)
}

export function isSeekBarStyle(value: unknown): value is SeekBarStyle {
  return typeof value === 'string' && (SEEK_BAR_STYLES as readonly string[]).includes(value)
}

/** Maps the old `snake` and retired `subwoofer` styles to Wave. */
export function parseSeekBarStyle(value: unknown): SeekBarStyle | null {
  if (value === 'snake' || value === 'subwoofer') return 'wave'
  return isSeekBarStyle(value) ? value : null
}
