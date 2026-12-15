import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import { addDays, toDateKey } from '@/utils/dates'
import { MONTH_LABELS } from '@/utils/format'
import { keyToDate } from '@/utils/date-range'

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']
function startOfMonth(date) {
  return new Date(date.getFullYear(), date.getMonth(), 1, 12)
}

function shiftMonth(date, amount) {
  return new Date(date.getFullYear(), date.getMonth() + amount, 1, 12)
}

/** Six weeks starting on the Sunday on or before the 1st, so months line up. */
function monthGrid(month) {
  const first = startOfMonth(month)
  const start = addDays(first, -first.getDay())
  return Array.from({ length: 42 }, (_, index) => addDays(start, index))
}

/**
 * Pick a date range on one or two month grids. Click a start day, then an end
 * day; the days between fill in as you hover. Clicking an earlier day than
 * the start swaps them, so the order never matters.
 *
 * `from` / `to` are 'YYYY-MM-DD' keys. `onChange({ from, to })` fires once the
 * range is complete; `to` equals `from` for a single day (click it twice, or
 * use `onPartial` to react to the first click).
 */
export function RangeCalendar({
  from,
  to,
  onChange,
  onPartial,
  months = 1,
  minDate,
  maxDate,
  markedMonths,
  className,
}) {
  const [todayKey] = useState(() => toDateKey(new Date()))
  const [anchor, setAnchor] = useState(null)
  const [hoverKey, setHoverKey] = useState(null)
  const [visible, setVisible] = useState(() => {
    const base = startOfMonth(keyToDate(to || from || todayKey))
    // With two months, show the selection's end on the right.
    return months > 1 ? shiftMonth(base, -(months - 1)) : base
  })
  const [focusKey, setFocusKey] = useState(from || todayKey)
  const dayRefs = useRef(new Map())
  const keyboardMoved = useRef(false)

  useEffect(() => {
    if (!keyboardMoved.current) return
    keyboardMoved.current = false
    dayRefs.current.get(focusKey)?.focus()
  }, [focusKey, visible])

  const isAllowed = (key) => (!minDate || key >= minDate) && (!maxDate || key <= maxDate)

  // While choosing the end, preview from the anchor to the hovered day.
  const [rangeStart, rangeEnd] = useMemo(() => {
    if (anchor) {
      const other = hoverKey ?? anchor
      return anchor <= other ? [anchor, other] : [other, anchor]
    }
    return [from || null, to || from || null]
  }, [anchor, from, hoverKey, to])

  const select = (key) => {
    if (!isAllowed(key)) return
    if (!anchor) {
      setAnchor(key)
      setHoverKey(key)
      onPartial?.(key)
      return
    }
    const [start, end] = anchor <= key ? [anchor, key] : [key, anchor]
    setAnchor(null)
    setHoverKey(null)
    onChange({ from: start, to: end })
  }

  const moveFocus = (key, days) => {
    const next = toDateKey(addDays(keyToDate(key), days))
    keyboardMoved.current = true
    setFocusKey(next)
    if (anchor) setHoverKey(next)
    const nextMonth = startOfMonth(keyToDate(next))
    const lastVisible = shiftMonth(visible, months - 1)
    if (nextMonth < visible) setVisible(nextMonth)
    else if (nextMonth > lastVisible) setVisible(shiftMonth(nextMonth, -(months - 1)))
  }

  const handleKeyDown = (event, key) => {
    const steps = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }
    if (steps[event.key]) {
      event.preventDefault()
      moveFocus(key, steps[event.key])
    } else if (event.key === 'PageUp' || event.key === 'PageDown') {
      event.preventDefault()
      const date = keyToDate(key)
      const target = new Date(date.getFullYear(), date.getMonth() + (event.key === 'PageUp' ? -1 : 1), 1, 12)
      const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate()
      target.setDate(Math.min(date.getDate(), lastDay))
      moveFocus(key, Math.round((target - date) / 86_400_000))
    }
  }

  const monthsShown = Array.from({ length: months }, (_, index) => shiftMonth(visible, index))
  const focusVisible = monthsShown.some((month) => {
    const date = keyToDate(focusKey)
    return date.getFullYear() === month.getFullYear() && date.getMonth() === month.getMonth()
  })
  const tabStopKey = focusVisible ? focusKey : toDateKey(monthsShown[0])

  return (
    <div className={cn('range-calendar', className)} onPointerLeave={() => anchor && setHoverKey(anchor)}>
      <div className={cn('grid gap-6', months > 1 && 'sm:grid-cols-2')}>
        {monthsShown.map((month, monthIndex) => {
          const days = monthGrid(month)
          const marked = markedMonths?.has?.(`${month.getFullYear()}-${month.getMonth()}`)
          return (
            <div key={`${month.getFullYear()}-${month.getMonth()}`} className={cn(monthIndex > 0 && 'hidden sm:block')}>
              <div className="mb-2 flex h-9 items-center justify-between">
                {monthIndex === 0 ? (
                  <button
                    type="button"
                    onClick={() => setVisible((current) => shiftMonth(current, -1))}
                    aria-label="Previous month"
                    className="range-calendar-nav"
                  >
                    <ChevronLeft className="size-4" aria-hidden="true" />
                  </button>
                ) : <span className="size-9" aria-hidden="true" />}
                <p className="flex items-center gap-1.5 text-[14px] font-semibold text-espresso" aria-live="polite">
                  {MONTH_LABELS[month.getMonth()]} {month.getFullYear()}
                  {marked && <span className="size-1.5 rounded-full bg-gold" title="Has records" aria-hidden="true" />}
                </p>
                {monthIndex === monthsShown.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => setVisible((current) => shiftMonth(current, 1))}
                    aria-label="Next month"
                    className="range-calendar-nav"
                  >
                    <ChevronRight className="size-4" aria-hidden="true" />
                  </button>
                ) : (
                  <>
                    {/* On phones only the first month shows, so it needs its own "next". */}
                    <button
                      type="button"
                      onClick={() => setVisible((current) => shiftMonth(current, 1))}
                      aria-label="Next month"
                      className="range-calendar-nav sm:hidden"
                    >
                      <ChevronRight className="size-4" aria-hidden="true" />
                    </button>
                    <span className="hidden size-9 sm:block" aria-hidden="true" />
                  </>
                )}
              </div>

              <div role="grid" aria-label={`${MONTH_LABELS[month.getMonth()]} ${month.getFullYear()}`}>
                <div role="row" className="grid grid-cols-7">
                  {WEEKDAYS.map((day) => (
                    <span key={day} role="columnheader" className="pb-1.5 text-center text-[11px] font-semibold text-warmgray">
                      {day}
                    </span>
                  ))}
                </div>
                {Array.from({ length: 6 }, (_, week) => (
                  <div role="row" key={week} className="grid grid-cols-7">
                    {days.slice(week * 7, week * 7 + 7).map((date) => {
                      const key = toDateKey(date)
                      const outside = date.getMonth() !== month.getMonth()
                      if (outside) return <span key={key} role="gridcell" className="h-10" />
                      const allowed = isAllowed(key)
                      const inRange = rangeStart && rangeEnd && key >= rangeStart && key <= rangeEnd
                      const isStart = key === rangeStart
                      const isEnd = key === rangeEnd
                      const single = isStart && isEnd
                      return (
                        <span
                          key={key}
                          role="gridcell"
                          aria-selected={Boolean(inRange)}
                          className={cn(
                            'range-day-cell',
                            inRange && !single && 'range-day-cell-in',
                            isStart && !single && 'range-day-cell-start',
                            isEnd && !single && 'range-day-cell-end',
                          )}
                        >
                          <button
                            ref={(node) => {
                              if (node) dayRefs.current.set(key, node)
                              else dayRefs.current.delete(key)
                            }}
                            type="button"
                            tabIndex={key === tabStopKey ? 0 : -1}
                            disabled={!allowed}
                            aria-label={date.toLocaleDateString('en-PH', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
                            aria-current={key === todayKey ? 'date' : undefined}
                            onClick={() => select(key)}
                            onPointerEnter={() => anchor && allowed && setHoverKey(key)}
                            onFocus={() => setFocusKey(key)}
                            onKeyDown={(event) => handleKeyDown(event, key)}
                            className={cn(
                              'range-day',
                              key === todayKey && 'range-day-today',
                              (isStart || isEnd) && 'range-day-edge',
                            )}
                          >
                            {date.getDate()}
                          </button>
                        </span>
                      )
                    })}
                  </div>
                ))}
              </div>
            </div>
          )
        })}
      </div>
      <p className="mt-2 min-h-4 text-center text-[11px] text-warmgray" aria-live="polite">
        {anchor ? 'Now pick the last day' : ' '}
      </p>
    </div>
  )
}
