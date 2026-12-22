import { useEffect, useState } from 'react'
import { cn } from '@renderer/lib/cn'
import { useSettings } from '@renderer/features/settings/context'
import { getPlaybackTime } from './store'

interface SeekBarProps {
  value: number
  max: number
  step?: number
  disabled?: boolean
  playing?: boolean
  ariaLabel?: string
  onChange: (value: number) => void
}

/**
 * Native range inputs only move when the controlled value changes, and the
 * player updates progress a few times per second. While audio is playing we
 * follow the real playback clock every frame so the thumb glides instead of
 * stepping.
 */
function useDisplayValue(value: number, max: number, playing: boolean, disabled: boolean): number {
  const active = playing && !disabled && max > 0
  const [display, setDisplay] = useState(value)

  // Keep the resting position ready so resuming playback never flashes an old value.
  useEffect(() => {
    if (active) return
    const frame = requestAnimationFrame(() => setDisplay(value))
    return () => cancelAnimationFrame(frame)
  }, [active, value])

  useEffect(() => {
    if (!active) return
    let frame = 0
    let lastFrame = performance.now()
    let position = Math.min(max, Math.max(0, getPlaybackTime()))
    let anchorSeconds = position
    let anchorTime = lastFrame

    const tick = (now: number): void => {
      const actual = Math.min(max, Math.max(0, getPlaybackTime()))
      if (actual !== anchorSeconds) {
        anchorSeconds = actual
        anchorTime = now
      }

      // Extrapolate between clock updates so coarse media timestamps still move linearly.
      const predicted = Math.min(
        max,
        Math.max(0, anchorSeconds + Math.max(0, now - anchorTime) / 1000)
      )
      const delta = Math.min(0.1, Math.max(0, (now - lastFrame) / 1000))
      lastFrame = now
      // Low-pass filter hides tiny clock jumps and keeps the motion continuous.
      position += (predicted - position) * (1 - Math.exp(-delta * 18))
      setDisplay(position)
      frame = requestAnimationFrame(tick)
    }

    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [active, max])

  return active ? display : value
}

interface StyledSeekBarProps extends SeekBarProps {
  ratio: number
}

function RangeInput({
  value,
  max,
  step = 0.1,
  disabled,
  ariaLabel = 'Seek',
  onChange,
  className,
  style
}: SeekBarProps & { className: string; style?: React.CSSProperties }): React.JSX.Element {
  return (
    <input
      type="range"
      min={0}
      max={max}
      step={step}
      value={Math.min(value, max)}
      onChange={(event) => onChange(Number(event.target.value))}
      disabled={disabled}
      aria-label={ariaLabel}
      className={className}
      style={style}
    />
  )
}

function WaveSeekBar({ ratio, ...props }: StyledSeekBarProps): React.JSX.Element {
  return (
    <div className="seek-wave" style={{ '--ratio': ratio } as React.CSSProperties}>
      <div aria-hidden="true" className="seek-wave-track" />
      <div aria-hidden="true" className="seek-wave-fill" />
      <RangeInput {...props} className="seek-wave-input" />
    </div>
  )
}

export function SeekBar({
  value,
  max,
  step = 0.1,
  disabled,
  playing = false,
  ariaLabel = 'Seek',
  onChange
}: SeekBarProps): React.JSX.Element {
  const { settings } = useSettings()
  const style = settings.seekBarStyle
  const displayValue = useDisplayValue(value, max, playing, Boolean(disabled))
  const ratio = max > 0 ? Math.min(1, Math.max(0, displayValue / max)) : 0
  const baseProps: SeekBarProps = { value: displayValue, max, step, disabled, ariaLabel, onChange }

  if (style === 'wave') {
    return <WaveSeekBar {...baseProps} ratio={ratio} />
  }

  return (
    <RangeInput
      {...baseProps}
      className={cn('seek-slider', `seek-${style}`)}
      // The plain slider renders its progress through a CSS custom property.
      style={{ '--progress': `${ratio * 100}%` } as React.CSSProperties}
    />
  )
}
