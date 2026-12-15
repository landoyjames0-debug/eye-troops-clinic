import { useRef, useState } from 'react'
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'
import { Popover } from '@/components/ui/popover'
import { RangeCalendar } from '@/components/ui/range-calendar'
import { PERIOD_PRESETS, formatDateRange } from '@/utils/date-range'
import { CalendarNavIcon } from '@/components/ui/solid-icons'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { monthBounds, toDateKey, yearBounds } from '@/utils/dates'
import { MONTH_LABELS } from '@/utils/format'

const VIEWS = [
  { value: 'days', label: 'Days' },
  { value: 'months', label: 'Months' },
  { value: 'years', label: 'Years' },
]

function periodTitle(range, year, month) {
  if (range === 'year') return month === 'all' ? `All of ${year}` : `${MONTH_LABELS[Number(month)]} ${year}`
  if (range === 'custom') return 'Custom range'
  return PERIOD_PRESETS.find((preset) => preset.value === range)?.label ?? 'Period'
}

/**
 * A picked range that covers exactly one whole month or year is stored as
 * that month or year, so comparisons use the matching previous month/year.
 */
function rangeToPeriod({ from, to }) {
  const year = Number(from.slice(0, 4))
  const fullYear = yearBounds(year)
  if (from === fullYear.from && to === fullYear.to) return { range: 'year', year, month: 'all' }
  const monthIndex = Number(from.slice(5, 7)) - 1
  const fullMonth = monthBounds(year, monthIndex)
  if (from === fullMonth.from && to === fullMonth.to) return { range: 'year', year, month: String(monthIndex) }
  return { range: 'custom', year, month: 'all', from, to }
}

/**
 * The Sales & Expenses period control: one button that names the period and
 * its dates, with arrows to step a month or year back and forth, opening a
 * calendar panel with quick picks and day / month / year views.
 */
export function PeriodPicker({
  range,
  year,
  month,
  bounds,
  yearNumbers,
  monthsWithData,
  onSelect,
}) {
  const triggerRef = useRef(null)
  const [open, setOpen] = useState(false)
  const [view, setView] = useState('days')
  const [draft, setDraft] = useState(bounds)
  const [browseYear, setBrowseYear] = useState(year)

  const [today] = useState(() => new Date())
  const todayKey = toDateKey(today)
  const currentYear = today.getFullYear()
  const currentMonth = today.getMonth()
  const oldestYear = yearNumbers[yearNumbers.length - 1] ?? currentYear

  const openPanel = () => {
    setDraft(bounds)
    setBrowseYear(year)
    setView(range === 'year' ? (month === 'all' ? 'years' : 'months') : 'days')
    setOpen((current) => !current)
  }

  const choose = (updates) => {
    onSelect(updates)
    setOpen(false)
  }

  // Step arrows: by month when a month is shown, by year when a year is.
  const canStep = range === 'year'
  const step = (direction) => {
    if (month === 'all') {
      choose({ range: 'year', year: year + direction, month: 'all' })
      return
    }
    const target = new Date(year, Number(month) + direction, 1)
    choose({ range: 'year', year: target.getFullYear(), month: String(target.getMonth()) })
  }
  const canGoBack = canStep && (month === 'all' ? year > oldestYear : year > oldestYear || Number(month) > 0)
  const canGoForward = canStep && (month === 'all'
    ? year < currentYear
    : year < currentYear || Number(month) < currentMonth)

  const markedMonths = new Set([...monthsWithData].map((value) => `${year}-${value}`))

  return (
    <div className="flex min-w-0 items-center gap-1.5">
      {canStep && (
        <button
          type="button"
          onClick={() => step(-1)}
          disabled={!canGoBack}
          aria-label={month === 'all' ? 'Previous year' : 'Previous month'}
          className="period-step"
        >
          <ChevronLeft className="size-4" aria-hidden="true" />
        </button>
      )}

      <button
        ref={triggerRef}
        type="button"
        onClick={openPanel}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={cn('period-trigger', open && 'period-trigger-open')}
      >
        <span className="period-trigger-icon" aria-hidden="true">
          <CalendarNavIcon active className="size-4.5" />
        </span>
        <span className="min-w-0 text-left leading-tight">
          <span className="block truncate text-[13px] font-semibold text-espresso">{periodTitle(range, year, month)}</span>
          <span className="block truncate text-[11.5px] text-warmgray">{formatDateRange(bounds.from, bounds.to)}</span>
        </span>
        <ChevronDown className={cn('ml-1 size-4 shrink-0 text-warmgray transition-transform', open && 'rotate-180')} aria-hidden="true" />
      </button>

      {canStep && (
        <button
          type="button"
          onClick={() => step(1)}
          disabled={!canGoForward}
          aria-label={month === 'all' ? 'Next year' : 'Next month'}
          className="period-step"
        >
          <ChevronRight className="size-4" aria-hidden="true" />
        </button>
      )}

      <Popover
        open={open}
        onOpenChange={setOpen}
        anchorRef={triggerRef}
        label="Choose a period"
        width={720}
        footer={view === 'days' ? (
          <>
            <p className="mr-auto min-w-0 truncate text-[12.5px] text-warmgray">
              {draft?.from ? (
                <>Selected <span className="font-semibold text-espresso">{formatDateRange(draft.from, draft.to || draft.from)}</span></>
              ) : 'Pick a start day'}
            </p>
            <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>Cancel</Button>
            <Button
              type="button"
              size="sm"
              disabled={!draft?.from || !draft?.to}
              onClick={() => choose(rangeToPeriod(draft))}
            >
              Apply
            </Button>
          </>
        ) : null}
      >
        <div className="flex flex-col sm:flex-row">
          <div className="period-presets" role="group" aria-label="Quick picks">
            <p className="period-section-label hidden sm:block">Quick picks</p>
            {PERIOD_PRESETS.map((preset) => (
              <button
                key={preset.value}
                type="button"
                aria-pressed={range === preset.value}
                onClick={() => choose({ range: preset.value, year: currentYear, month: 'all' })}
                className={cn('period-preset', range === preset.value && 'period-preset-active')}
              >
                {preset.label}
              </button>
            ))}
          </div>

          <div className="min-w-0 flex-1 p-4 sm:p-5">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div className="period-views" role="tablist" aria-label="Pick by">
                {VIEWS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    role="tab"
                    aria-selected={view === option.value}
                    onClick={() => setView(option.value)}
                    className={cn('period-view', view === option.value && 'period-view-active')}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
              {view === 'months' && (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    className="range-calendar-nav"
                    onClick={() => setBrowseYear((value) => value - 1)}
                    disabled={browseYear <= oldestYear}
                    aria-label="Previous year"
                  >
                    <ChevronLeft className="size-4" aria-hidden="true" />
                  </button>
                  <span className="w-12 text-center text-[14px] font-semibold text-espresso tabular">{browseYear}</span>
                  <button
                    type="button"
                    className="range-calendar-nav"
                    onClick={() => setBrowseYear((value) => value + 1)}
                    disabled={browseYear >= currentYear}
                    aria-label="Next year"
                  >
                    <ChevronRight className="size-4" aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>

            {view === 'days' && (
              <RangeCalendar
                months={2}
                from={draft?.from}
                to={draft?.to}
                maxDate={todayKey}
                markedMonths={markedMonths}
                onPartial={(key) => setDraft({ from: key, to: null })}
                onChange={(next) => setDraft(next)}
              />
            )}

            {view === 'months' && (
              <>
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                  {MONTH_LABELS.map((label, index) => {
                    const future = browseYear === currentYear && index > currentMonth
                    const active = range === 'year' && year === browseYear && month === String(index)
                    const hasData = browseYear === year && monthsWithData.has(String(index))
                    return (
                      <button
                        key={label}
                        type="button"
                        disabled={future}
                        aria-pressed={active}
                        onClick={() => choose({ range: 'year', year: browseYear, month: String(index) })}
                        className={cn('period-tile', active && 'period-tile-active')}
                      >
                        {label.slice(0, 3)}
                        {hasData && <span className="period-tile-dot" aria-label="has records" />}
                      </button>
                    )
                  })}
                </div>
                <button
                  type="button"
                  onClick={() => choose({ range: 'year', year: browseYear, month: 'all' })}
                  className={cn(
                    'period-tile mt-2 w-full',
                    range === 'year' && year === browseYear && month === 'all' && 'period-tile-active',
                  )}
                >
                  All of {browseYear}
                </button>
              </>
            )}

            {view === 'years' && (
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                {yearNumbers.map((value) => {
                  const active = range === 'year' && month === 'all' && year === value
                  return (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => choose({ range: 'year', year: value, month: 'all' })}
                      className={cn('period-tile', active && 'period-tile-active')}
                    >
                      {value}
                    </button>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      </Popover>
    </div>
  )
}
