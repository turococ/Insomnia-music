import { Play } from 'lucide-react'
import type { ReactNode } from 'react'

interface SectionHeaderProps {
  title: string
  meta?: string
  onPlayAll?: () => void
  children?: ReactNode
}

export function SectionHeader({
  title,
  meta,
  onPlayAll,
  children
}: SectionHeaderProps): React.JSX.Element {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
      <div className="min-w-0">
        <div className="flex items-center gap-2.5">
          <span
            aria-hidden
            className="h-5 w-[3px] shrink-0 rounded-full bg-accent shadow-[0_0_14px_rgba(227,38,46,0.55)]"
          />
          <h2 className="truncate font-display text-[21px] font-bold tracking-[-0.02em] text-ink sm:text-[23px]">
            {title}
          </h2>
        </div>
        {meta && <p className="mt-1 truncate pl-[13px] text-[11px] text-faint">{meta}</p>}
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {onPlayAll && (
          <button
            type="button"
            onClick={onPlayAll}
            aria-label={`Play ${title}`}
            className="group/play flex h-8 items-center gap-2 rounded-full border border-line/70 bg-surface-2/40 pl-3 pr-3.5 text-[11px] font-medium text-muted transition hover:border-accent/40 hover:bg-accent/10 hover:text-ink"
          >
            <Play className="size-3 fill-current text-accent transition group-hover/play:scale-110" />
            Play all
          </button>
        )}
        {children}
      </div>
    </div>
  )
}
