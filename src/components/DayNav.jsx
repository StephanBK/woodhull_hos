import React from 'react'
import { dayDateOnly } from '../dates'

/**
 * DayNav — the ◄ / ► calendar control for stepping through install days.
 *
 * Props:
 *   dayNumber        the real schedule day number being shown (e.g. 5)
 *   position, total  this day's index among install days (e.g. 5 of 22)
 *   onPrev, onNext   handlers; buttons disable at the ends
 *   projectStartDate ISO date string, or null — drives the calendar label
 */
export default function DayNav({ dayNumber, position, total, onPrev, onNext, projectStartDate }) {
  const canPrev = position > 1
  const canNext = position < total
  const dateLabel =
    dayDateOnly(projectStartDate, dayNumber, { withYear: true }) || 'Start date TBD'

  const btn =
    'border-2 border-ink px-4 font-mono text-lg disabled:opacity-30 ' +
    'disabled:cursor-not-allowed hover:bg-ink hover:text-paper transition-colors'

  return (
    <div className="flex items-stretch gap-2 select-none">
      <button onClick={onPrev} disabled={!canPrev} aria-label="Previous day" className={btn}>
        ◄
      </button>

      <div className="flex-1 border-2 border-ink bg-ink text-paper px-3 py-1.5 leading-tight">
        <div className="font-display text-3xl tracking-wider">
          DAY {String(dayNumber).padStart(2, '0')}{' '}
          <span className="text-flag/90">/</span>{' '}
          <span className="text-paper/60 text-2xl">{String(total).padStart(2, '0')}</span>
        </div>
        <div className="font-mono text-[10px] uppercase tracking-wider text-paper/70">
          {dateLabel}
        </div>
      </div>

      <button onClick={onNext} disabled={!canNext} aria-label="Next day" className={btn}>
        ►
      </button>
    </div>
  )
}
