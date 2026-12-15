import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  Banknote,
  Ban,
  Check,
  Eye,
  Pencil,
  Plus,
  Printer,
  X,
} from 'lucide-react'
import { AlertSolid, FilterLineIcon, PackageSolid, SearchSolid, WalletSolid } from '@/components/ui/solid-icons'
import { PageHeader, Avatar } from '@/components/layout/page-header'
import { Popover } from '@/components/ui/popover'
import { RangeCalendar } from '@/components/ui/range-calendar'
import { formatDateRange } from '@/utils/date-range'
import { Card, Table, TBody, TD, TH, THead, TR } from '@/components/ui/card'
import { Badge, StatusBadge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Pagination } from '@/components/ui/pagination'
import { EmptyState, ErrorNote, Skeleton, SkeletonRows } from '@/components/ui/feedback'
import { Sheet, SheetContent } from '@/components/ui/sheet'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { AddPaymentDialog } from '@/components/orders/add-payment-dialog'
import { EditOrderDialog } from '@/components/orders/edit-order-dialog'
import { PrescriptionTable } from '@/components/visits/prescription-table'
import { PatientDrawer } from '@/components/patients/patient-drawer'
import { PatientFormDialog } from '@/components/patients/patient-form-dialog'
import { useAuth } from '@/hooks/use-auth'
import { useAsync } from '@/hooks/use-async'
import { useDebouncedSearchParam } from '@/hooks/use-debounced-search-param'
import { useResultDialog } from '@/hooks/use-result-dialog'
import { useSupabaseHealth } from '@/hooks/use-supabase-health'
import {
  cancelOrder,
  getOrderStatusHistory,
  isCompletedPayment,
  listOrders,
  updateOrderStatus,
} from '@/services/orders.service'
import { voidPayment } from '@/services/payments.service'
import { invalidateClinicQueries } from '@/lib/query-client'
import { getPrescriptionForVisit } from '@/services/visits.service'
import {
  ORDER_STATUS,
  ORDER_STATUSES,
  ORDER_STATUS_META,
  ORDER_STATUS_FILTERS,
  paymentMethodOf,
  paymentNoteOf,
  TABLE_PAGE_SIZE,
} from '@/lib/constants'
import { printOrderReceipt } from '@/utils/receipt'
import { addDays, monthBounds, toDateKey } from '@/utils/dates'
import { formatDate, formatTime, formatPeso } from '@/utils/format'
import { formatAge } from '@/utils/age'
import { statusLabel } from '@/utils/strings'
import { AppError } from '@/utils/errors'
import { cn } from '@/lib/utils'
import { SearchInput } from '@/components/ui/search-input'

const PAYMENT_FILTER_OPTIONS = [
  { value: 'ALL', label: 'All' },
  { value: 'OUTSTANDING', label: 'Outstanding' },
  { value: 'PAID', label: 'Paid' },
  { value: 'OVERDUE', label: 'Overdue' },
]

const STATUS_FILTER_OPTIONS = [
  { value: 'ALL', label: 'All' },
  ...ORDER_STATUS_FILTERS.map((meta) => ({
    value: meta.value,
    label: meta.value === ORDER_STATUS.READY_FOR_PICKUP ? 'Ready' : meta.label,
  })),
]

const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest' },
  { value: 'oldest', label: 'Oldest' },
  { value: 'highest-balance', label: 'Highest balance' },
  { value: 'oldest-unpaid', label: 'Oldest unpaid' },
]

const DATE_PRESETS = [
  { value: 'any', label: 'Any time' },
  { value: 'today', label: 'Today' },
  { value: 'last-7', label: 'Last 7 days' },
  { value: 'last-30', label: 'Last 30 days' },
  { value: 'this-month', label: 'This month' },
  { value: 'custom', label: 'Custom…' },
]

function datePresetBounds(value) {
  const today = new Date()
  const todayKey = toDateKey(today)
  if (value === 'today') return { from: todayKey, to: todayKey }
  if (value === 'last-7') return { from: toDateKey(addDays(today, -6)), to: todayKey }
  if (value === 'last-30') return { from: toDateKey(addDays(today, -29)), to: todayKey }
  if (value === 'this-month') return { from: monthBounds(today.getFullYear(), today.getMonth()).from, to: todayKey }
  return null
}

/** Which quick pick the URL's from/to match, 'custom' for anything else. */
function datePresetFor(from, to) {
  if (!from && !to) return null
  const match = DATE_PRESETS.find((preset) => {
    const bounds = datePresetBounds(preset.value)
    return bounds && bounds.from === from && bounds.to === to
  })
  return match?.value ?? 'custom'
}

const OVERDUE_AFTER_DAYS = 30
const MODULE_NOW = Date.now()

function PatientCard({ group, onClick, onEdit }) {
  const statuses = [...new Set(group.orders.map((order) => order.status))]

  return (
    <div className="relative border-b border-champagne/60 transition-colors hover:bg-gold-light/20">
      <button
        type="button"
        aria-label={`Open ${group.patient_name}'s ${group.orderCount} orders`}
        className="group flex w-full cursor-pointer items-start gap-3.5 px-4 py-4 pr-24 text-left focus-visible:outline-2 focus-visible:outline-gold motion-reduce:transition-none"
        onClick={onClick}
      >
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-3">
                <Avatar name={group.patient_name} className="size-9 shrink-0 text-[11px]" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-espresso">{group.patient_name}</p>
                  <p className="text-[12px] text-warmgray">
                    {group.orderCount} {group.orderCount === 1 ? 'order' : 'orders'}
                    {group.patient ? ` · Age: ${formatAge(group.patient)}` : ''}
                    {group.patient_phone ? ` · ${group.patient_phone}` : ''}
                  </p>
                </div>
              </div>
            </div>
            <span className="tabular shrink-0 text-sm font-semibold text-error">
              {formatPeso(group.balance)}
            </span>
          </div>

          <div className="mt-3 flex flex-wrap gap-1.5" aria-label="Order statuses">
            {statuses.map((status) => <StatusBadge key={status} status={status} />)}
          </div>

          <div className="mt-3 grid grid-cols-3 gap-2 border-t border-champagne/60 pt-3 text-[11px]">
            <span className="text-warmgray">Latest {formatDate(group.latestOrderDate)}</span>
            <span className="text-center text-warmgray">Total {formatPeso(group.total)}</span>
            <span className="text-right text-success">Paid {formatPeso(group.paid)}</span>
          </div>
        </div>
      </button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="absolute top-3 right-3 size-9 rounded-lg"
        aria-label={`View ${group.patient_name}'s orders`}
        onClick={onClick}
      >
        <Eye className="size-4" aria-hidden="true" />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="absolute top-3 right-14 size-9 rounded-lg"
        aria-label={`Edit ${group.patient_name}`}
        onClick={onEdit}
        disabled={!group.patient}
      >
        <Pencil className="size-4" aria-hidden="true" />
      </Button>
    </div>
  )
}

function paymentMatches(order, filter) {
  if (filter === 'OUTSTANDING') {
    return order.balance > 0 && ![ORDER_STATUS.CANCELLED, ORDER_STATUS.CLAIMED].includes(order.status)
  }
  if (filter === 'PAID') return order.balance <= 0
  if (filter === 'OVERDUE') {
    const age = MODULE_NOW - Date.parse(`${order.order_date}T00:00:00`)
    return order.balance > 0 && order.status !== ORDER_STATUS.CANCELLED && age >= OVERDUE_AFTER_DAYS * 86_400_000
  }
  return true
}

function dateMatches(order, from, to) {
  if (from && order.order_date < from) return false
  if (to && order.order_date > to) return false
  return true
}

function sortOrders(rows, sort) {
  return [...rows].sort((left, right) => {
    const dateOrder = Date.parse(right.order_date) - Date.parse(left.order_date)
    if (sort === 'oldest') return -dateOrder
    if (sort === 'highest-balance') return right.balance - left.balance || dateOrder
    if (sort === 'oldest-unpaid') {
      const leftUnpaid = left.balance > 0 && left.status !== ORDER_STATUS.CANCELLED
      const rightUnpaid = right.balance > 0 && right.status !== ORDER_STATUS.CANCELLED
      if (leftUnpaid !== rightUnpaid) return leftUnpaid ? -1 : 1
      return Date.parse(left.order_date) - Date.parse(right.order_date)
    }
    return dateOrder
  })
}

// A small dot names each choice's colour; the chips themselves stay neutral
// so a row of filters never reads as a row of warnings.
const FILTER_DOTS = {
  OUTSTANDING: 'bg-warning',
  PAID: 'bg-success',
  OVERDUE: 'bg-error',
  [ORDER_STATUS.ORDERED]: 'bg-[var(--color-status-ordered)]',
  [ORDER_STATUS.IN_LAB]: 'bg-[var(--color-status-in-lab)]',
  [ORDER_STATUS.READY_FOR_PICKUP]: 'bg-[var(--color-status-ready)]',
  [ORDER_STATUS.CLAIMED]: 'bg-[var(--color-status-claimed)]',
  [ORDER_STATUS.CANCELLED]: 'bg-[var(--color-status-cancelled)]',
}

function FilterSection({ title, children }) {
  return (
    <section className="space-y-2">
      <h3 className="font-sans text-[11px] leading-normal font-semibold tracking-wider text-warmgray uppercase">{title}</h3>
      {children}
    </section>
  )
}

function FilterChips({ label, options, selected, onChange, getCount }) {
  return (
    <div role="group" aria-label={`${label} filters`} className="flex flex-wrap gap-1.5">
      {options.map((option) => {
        const active = selected === option.value
        const dot = FILTER_DOTS[option.value]
        const count = getCount?.(option.value)
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className={cn(
              'inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-[12.5px] font-semibold transition-colors',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2 focus-visible:ring-offset-surface',
              active
                ? 'border-espresso bg-espresso text-surface'
                : 'border-champagne bg-surface text-espresso hover:border-gold/60 hover:bg-gold-light/50',
            )}
          >
            {dot && (
              <span
                className={cn('size-2 shrink-0 rounded-full', dot, active && 'ring-2 ring-surface/60')}
                aria-hidden="true"
              />
            )}
            {option.label}
            {count !== undefined && (
              <span
                className={cn(
                  'tabular min-w-5 rounded-full px-1.5 py-px text-center text-[11px] font-semibold',
                  active ? 'bg-surface/20 text-surface' : 'bg-ivory text-warmgray',
                )}
              >
                {count}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}

function ActiveFilterPill({ children, onRemove, label }) {
  return (
    <span className="inline-flex h-7 items-center gap-1 rounded-full border border-champagne bg-ivory pr-1 pl-2.5 text-[12px] font-medium text-espresso">
      {children}
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remove ${label} filter`}
        className="flex size-5 items-center justify-center rounded-full text-warmgray transition-colors hover:bg-champagne hover:text-espresso focus-visible:outline-2 focus-visible:outline-gold"
      >
        <X className="size-3" aria-hidden="true" />
      </button>
    </span>
  )
}

function MiniStat({ icon: Icon, label, value, tone = 'neutral', active = false, onClick }) {
  const tones = {
    neutral: {
      iconBg: 'bg-gradient-to-br from-gold-light to-champagne',
      iconColor: 'text-gold-dark',
      valueColor: 'text-espresso',
    },
    success: {
      iconBg: 'bg-gradient-to-br from-success/15 to-success/5',
      iconColor: 'text-success',
      valueColor: 'text-success',
    },
    warning: {
      iconBg: 'bg-gradient-to-br from-warning/15 to-warning/5',
      iconColor: 'text-warning',
      valueColor: 'text-warning',
    },
    error: {
      iconBg: 'bg-gradient-to-br from-error/15 to-error/5',
      iconColor: 'text-error',
      valueColor: 'text-error',
    },
  }
  const s = tones[tone] || tones.neutral

  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'flex w-full items-center gap-3 rounded-card border bg-surface px-4 py-3 text-left shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-raised',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2 focus-visible:ring-offset-surface',
        active ? 'border-gold bg-gold-light/35 shadow-raised' : 'border-champagne/60 hover:border-gold/55',
      )}
    >
      <span
        className={cn(
          'flex size-10 shrink-0 items-center justify-center rounded-xl',
          s.iconBg,
          s.iconColor,
        )}
      >
        <Icon className="size-5" strokeWidth={1.7} aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <p className={cn('truncate font-display text-xl font-bold tabular', s.valueColor)}>
          {value}
        </p>
        <p className="text-[11px] text-warmgray">{label}</p>
      </div>
    </button>
  )
}

/**
 * Ordered → In Lab → Ready for Pickup → Claimed. Each step is clickable so the
 * drawer doubles as the control for advancing an order.
 */
function StatusProgress({ status, onChange, busy }) {
  const currentIndex = ORDER_STATUSES.indexOf(status)

  return (
    <ol className="flex items-center">
      {ORDER_STATUS_META.map((meta, index) => {
        const done = index < currentIndex
        const current = index === currentIndex
        return (
          <li key={meta.value} className={cn('flex items-center', index > 0 && 'flex-1')}>
            {index > 0 && (
              <span
                className={cn(
                  'mx-1.5 h-px flex-1',
                  index <= currentIndex ? 'bg-gold' : 'bg-champagne',
                )}
                aria-hidden="true"
              />
            )}
            <button
              type="button"
              disabled={busy || index !== currentIndex + 1}
              onClick={() => onChange(meta.value)}
              aria-current={current ? 'step' : undefined}
              title={meta.description}
              className={cn(
                'flex size-7 shrink-0 items-center justify-center rounded-full border text-[11px] font-semibold transition-colors',
                'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold',
                'disabled:opacity-60',
                done && 'border-success bg-success text-white',
                current && 'border-gold bg-gold text-white',
                !done && !current && 'border-champagne bg-white text-warmgray hover:bg-gold-light',
              )}
            >
              {done ? <Check className="size-3.5" aria-hidden="true" /> : index + 1}
              <span className="sr-only">{meta.label}</span>
            </button>
          </li>
        )
      })}
    </ol>
  )
}

function StepLabels({ status }) {
  const currentIndex = ORDER_STATUSES.indexOf(status)
  return (
    <div className="mt-2 flex justify-between gap-1">
      {ORDER_STATUS_META.map((meta, index) => (
        <span
          key={meta.value}
          className={cn(
            'flex-1 text-center text-[10px] leading-tight',
            index === currentIndex ? 'font-semibold text-espresso' : 'text-warmgray',
          )}
        >
          {meta.label}
        </span>
      ))}
    </div>
  )
}

function DrawerLabel({ children }) {
  return (
    <h3 className="text-[11px] font-semibold tracking-wider text-warmgray uppercase">{children}</h3>
  )
}

export default function OrdersPage() {
  const { userId } = useAuth()
  const resultDialog = useResultDialog()
  const { isOnline } = useSupabaseHealth()
  const [searchParams, setSearchParams] = useSearchParams()
  const { search, setSearch, deferredSearch, searchPending } = useDebouncedSearchParam()
  const requestedStatus = searchParams.get('status') ?? 'ALL'
  const rawStatus = requestedStatus.toLowerCase() === 'ready' ? ORDER_STATUS.READY_FOR_PICKUP : requestedStatus
  const status = STATUS_FILTER_OPTIONS.some((option) => option.value === rawStatus) ? rawStatus : 'ALL'
  const rawPayment = (searchParams.get('payment') ?? 'ALL').toUpperCase()
  const paymentFilter = PAYMENT_FILTER_OPTIONS.some((option) => option.value === rawPayment)
  ? rawPayment
  : 'ALL'
  const dateFrom = searchParams.get('from') ?? ''
  const dateTo = searchParams.get('to') ?? ''
  const rawSort = searchParams.get('sort') ?? 'newest'
  const sort = SORT_OPTIONS.some((option) => option.value === rawSort) ? rawSort : 'newest'
  const [selectedId, setSelectedId] = useState(null)
  const [patientDrawerId, setPatientDrawerId] = useState(null)
  const [editingPatient, setEditingPatient] = useState(null)
  const [cancelTarget, setCancelTarget] = useState(null)
  const [payFor, setPayFor] = useState(null)
  const [savingStatus, setSavingStatus] = useState(false)
  const [editingOrder, setEditingOrder] = useState(null)
  const [confirmCancel, setConfirmCancel] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  const [voiding, setVoiding] = useState(null)
  const [voidingBusy, setVoidingBusy] = useState(false)
  const [page, setPage] = useState(1)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [customDatesOpen, setCustomDatesOpen] = useState(false)
  const filtersButtonRef = useRef(null)

  const orders = useAsync(
    () => listOrders(deferredSearch, 'ALL', 'ALL'),
    [deferredSearch],
    'loadOrders',
    { key: 'orders-list' },
  )

  const requestedOrderId = searchParams.get('order')
  useEffect(() => {
    if (requestedOrderId) setSelectedId(requestedOrderId)
  }, [requestedOrderId])

  const selected = orders.data?.find((row) => row.id === selectedId) ?? null
  const dateOrders = useMemo(
    () => (orders.data ?? []).filter((order) => dateMatches(order, dateFrom, dateTo)),
    [dateFrom, dateTo, orders.data],
  )

  const statusCounts = useMemo(
    () => Object.fromEntries(
      STATUS_FILTER_OPTIONS.map((option) => [
        option.value,
        dateOrders.filter((order) =>
          (option.value === 'ALL' || order.status === option.value) &&
          paymentMatches(order, paymentFilter),
        ).length,
      ]),
    ),
    [dateOrders, paymentFilter],
  )

  const paymentCounts = useMemo(
    () => Object.fromEntries(
      PAYMENT_FILTER_OPTIONS.map((option) => [
        option.value,
        dateOrders.filter((order) =>
          (status === 'ALL' || order.status === status) &&
          paymentMatches(order, option.value),
        ).length,
      ]),
    ),
    [dateOrders, status],
  )

  const filteredOrders = useMemo(
    () => sortOrders(
      dateOrders.filter((order) =>
        (status === 'ALL' || order.status === status) && paymentMatches(order, paymentFilter),
      ),
      sort,
    ),
    [dateOrders, paymentFilter, sort, status],
  )

  const total = filteredOrders.length
  const patientGroups = useMemo(() => {
    const groups = new Map()
    for (const order of filteredOrders) {
      const group = groups.get(order.patient_id) ?? {
        patient_id: order.patient_id,
        patient_name: order.patient_name,
        patient_phone: order.patient_phone,
        patient: order.patient,
        orders: [],
        total: 0,
        paid: 0,
        balance: 0,
        latestOrderDate: order.order_date,
      }
      group.orders.push(order)
      group.total += Number(order.total_amount)
      group.paid += Number(order.paid)
      if (order.order_date > group.latestOrderDate) group.latestOrderDate = order.order_date
      if (![ORDER_STATUS.CANCELLED, ORDER_STATUS.CLAIMED].includes(order.status)) {
        group.balance += Math.max(Number(order.balance), 0)
      }
      groups.set(order.patient_id, group)
    }

    return [...groups.values()]
      .map((group) => ({
        ...group,
        orderCount: group.orders.length,
        total: Number(group.total.toFixed(2)),
        paid: Number(group.paid.toFixed(2)),
        balance: Number(group.balance.toFixed(2)),
      }))
      .sort((left, right) => {
        if (sort === 'oldest') return left.latestOrderDate.localeCompare(right.latestOrderDate)
        if (sort === 'highest-balance') return right.balance - left.balance || right.latestOrderDate.localeCompare(left.latestOrderDate)
        if (sort === 'oldest-unpaid') {
          const leftOldest = Math.min(...left.orders
            .filter((order) => order.balance > 0 && order.status !== ORDER_STATUS.CANCELLED)
            .map((order) => Date.parse(order.order_date)))
          const rightOldest = Math.min(...right.orders
            .filter((order) => order.balance > 0 && order.status !== ORDER_STATUS.CANCELLED)
            .map((order) => Date.parse(order.order_date)))
          if (leftOldest !== rightOldest) return leftOldest - rightOldest
        }
        return right.latestOrderDate.localeCompare(left.latestOrderDate)
      })
  }, [filteredOrders, sort])

  const patientCount = patientGroups.length
  const pageCount = Math.max(Math.ceil(patientCount / TABLE_PAGE_SIZE), 1)
  const currentPage = Math.min(page, pageCount)
  const patientPageRows = patientGroups.slice(
    (currentPage - 1) * TABLE_PAGE_SIZE,
    currentPage * TABLE_PAGE_SIZE,
  )

  const outstandingCount = useMemo(
    () => filteredOrders.filter(
      (order) => order.balance > 0 && order.status !== ORDER_STATUS.CANCELLED,
    ).length,
    [filteredOrders],
  )

  const totalOutstanding = useMemo(
    () => filteredOrders.reduce(
      (sum, order) =>
        [ORDER_STATUS.CANCELLED, ORDER_STATUS.CLAIMED].includes(order.status) ? sum : sum + Math.max(order.balance, 0),
      0,
    ),
    [filteredOrders],
  )

  const filtersActive =
    Boolean(search.trim()) || status !== 'ALL' || paymentFilter !== 'ALL' ||
    Boolean(dateFrom || dateTo) || sort !== 'newest'

  const searchBusy = searchPending || orders.loading

  // Everything in the Filters drawer (search lives outside it).
  const activeFilterCount =
    (paymentFilter !== 'ALL' ? 1 : 0) +
    (status !== 'ALL' ? 1 : 0) +
    (sort !== 'newest' ? 1 : 0) +
    (dateFrom || dateTo ? 1 : 0)

  useEffect(() => {
    setPage(1)
  }, [deferredSearch, status, paymentFilter, dateFrom, dateTo, sort])

  const updateQuery = (key, value, defaultValue) => {
    const next = new URLSearchParams(searchParams)
    if (!value || value === defaultValue) next.delete(key)
    else next.set(key, value)
    setSearchParams(next, { replace: true })
  }

  const clearSearch = () => {
    setSearch('')
  }

  const clearFilters = () => {
    clearSearch()
    const next = new URLSearchParams(searchParams)
    for (const key of ['search', 'status', 'payment', 'from', 'to', 'sort']) next.delete(key)
    setSearchParams(next, { replace: true })
  }

  const todayKey = toDateKey(MODULE_NOW)
  const activeDatePreset = datePresetFor(dateFrom, dateTo)
  const showCustomDates = customDatesOpen || activeDatePreset === 'custom'

  const updateDates = (from, to) => {
    const next = new URLSearchParams(searchParams)
    if (from) next.set('from', from)
    else next.delete('from')
    if (to) next.set('to', to)
    else next.delete('to')
    setSearchParams(next, { replace: true })
  }

  const chooseDatePreset = (value) => {
    if (value === 'custom') {
      setCustomDatesOpen(true)
      return
    }
    setCustomDatesOpen(false)
    const bounds = datePresetBounds(value)
    updateDates(bounds?.from, bounds?.to)
  }

  const resetDrawerFilters = () => {
    setCustomDatesOpen(false)
    const next = new URLSearchParams(searchParams)
    for (const key of ['status', 'payment', 'from', 'to', 'sort']) next.delete(key)
    setSearchParams(next, { replace: true })
  }

  const updateStatusAction = async (order, next) => {
    setSavingStatus(true)
    try {
      await updateOrderStatus(order.id, next)
      resultDialog.success({
        title: 'Order status updated',
        message: `${order.order_number} is now ${statusLabel(next)}.`,
      })
      invalidateClinicQueries(userId, 'loadOrders', 'dashboard-summary', 'today-activity', 'today-pickups')
      orders.reload()
    } catch (caught) {
      resultDialog.error({
        title: 'Could not update the order status',
        message: caught instanceof AppError ? caught.message : 'Please check your connection and try again.',
        details: caught?.cause?.message ?? caught?.message,
        retryLabel: 'Try again',
        onRetry: () => updateStatusAction(order, next),
      })
    } finally {
      setSavingStatus(false)
    }
  }

  const handleStatusChange = updateStatusAction

  const cancelInProgressRef = useRef(false)
  const refreshOrderViews = async () => {
    invalidateClinicQueries(
      userId,
      'loadOrders',
      'loadPatients',
      'loadVisits',
      'loadSummary',
      'loadFollowups',
    )
    await orders.reload()
  }

  const cancelOrderAction = async (order = cancelTarget) => {
    if (!order || cancelInProgressRef.current) return
    cancelInProgressRef.current = true
    setCancelling(true)
    try {
      await cancelOrder(order.id)
      resultDialog.success({
        title: 'Order cancelled',
        message: `${order.order_number} was cancelled. Its payments remain on record.`,
      })
      setConfirmCancel(false)
      setCancelTarget(null)
      await refreshOrderViews()
    } catch (caught) {
      const databaseMessage = String(caught?.cause?.message ?? caught?.message ?? '').toLowerCase()
      if (databaseMessage.includes('already cancelled')) {
        setConfirmCancel(false)
        setCancelTarget(null)
        await refreshOrderViews()
        resultDialog.success({
          title: 'Order already cancelled',
          message: `${order.order_number} was already cancelled. The order list and balances have been refreshed.`,
        })
        return
      }

      resultDialog.error({
        title: 'Could not cancel the order',
        message: caught instanceof AppError ? caught.message : 'Please check your connection and try again.',
        details: caught?.cause?.message ?? caught?.message,
        retryLabel: 'Try again',
        onRetry: () => cancelOrderAction(order),
      })
    } finally {
      cancelInProgressRef.current = false
      setCancelling(false)
    }
  }

  const handleCancel = cancelOrderAction

  const voidPaymentAction = async () => {
    if (!voiding) return
    setVoidingBusy(true)
    try {
      await voidPayment(voiding.id)
      resultDialog.success({
        title: 'Payment voided',
        message: `The payment for ${voiding.order_number} no longer counts as paid.`,
      })
      setVoiding(null)
      invalidateClinicQueries(userId, 'loadOrders', 'dashboard-summary', 'today-activity', 'today-pickups', 'loadPayments', 'today-collections')
      orders.reload()
    } catch (caught) {
      resultDialog.error({
        title: 'Could not void the payment',
        message: caught instanceof AppError ? caught.message : 'Please check your connection and try again.',
        details: caught?.cause?.message ?? caught?.message,
        retryLabel: 'Try again',
        onRetry: voidPaymentAction,
      })
    } finally {
      setVoidingBusy(false)
    }
  }

  const handleVoid = voidPaymentAction

  const printReceipt = () => {
    if (!selected) return
    // Falls back to the name already on the row if the roster has not loaded.
    const printed = printOrderReceipt(
      selected,
      selected.patient ?? { full_name: selected.patient_name, cp_number: selected.patient_phone },
    )
    if (!printed) {
      resultDialog.error({
        title: 'Could not open the receipt',
        message: 'Allow pop-ups for this site, then try again.',
        retryLabel: 'Try again',
        onRetry: printReceipt,
      })
    }
  }

  const handlePrint = printReceipt

  return (
    <>
      <div style={{ '--container-max': 'var(--container-page-wide)' }}>
      <PageHeader
        title="Orders & Balances"
        description="Track order status, payments, and outstanding balances."
        action={
          <Button asChild size="sm">
            <Link to="/new-visit">
              <Plus className="size-4" aria-hidden="true" />
              New visit
            </Link>
          </Button>
        }
      />

      <div className="flex flex-col gap-6">
      {orders.data && !orders.error && (
        <div className={cn('grid gap-3 today-animate sm:grid-cols-3 transition-opacity duration-150', searchBusy && 'opacity-60')} style={{ animationDelay: '0ms' }}>
          <MiniStat
            icon={PackageSolid}
            label="Patients in view"
            value={patientCount}
            tone="neutral"
            active={status === 'ALL' && paymentFilter === 'ALL'}
            onClick={() => {
              const next = new URLSearchParams(searchParams)
              next.delete('status')
              next.delete('payment')
              setSearchParams(next, { replace: true })
            }}
          />
          <MiniStat
            icon={AlertSolid}
            label="With balance due"
            value={outstandingCount}
            tone={outstandingCount > 0 ? 'error' : 'success'}
            active={paymentFilter === 'OUTSTANDING'}
            onClick={() => updateQuery('payment', 'OUTSTANDING', 'ALL')}
          />
          <MiniStat
            icon={WalletSolid}
            label="Total outstanding"
            value={formatPeso(totalOutstanding)}
            tone={totalOutstanding > 0 ? 'warning' : 'success'}
            active={paymentFilter === 'OUTSTANDING'}
            onClick={() => updateQuery('payment', 'OUTSTANDING', 'ALL')}
          />
        </div>
      )}

      <Card className="overflow-hidden today-animate" style={{ animationDelay: '60ms' }}>
        <div className="space-y-2.5 border-b border-champagne px-5 py-3.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <SearchInput
              value={search}
              onChange={setSearch}
              loading={searchBusy}
              className="min-w-48 flex-1 sm:max-w-sm"
                placeholder="Search order number, patient, or CP number"
              ariaLabel="Search order number, patient name, or CP number"
            />

            <button
              ref={filtersButtonRef}
              type="button"
              onClick={() => setFiltersOpen((open) => !open)}
              aria-haspopup="dialog"
              aria-expanded={filtersOpen}
              className={cn(
                'inline-flex h-11 shrink-0 items-center gap-2 rounded-control border px-3.5 text-[13px] font-semibold transition-colors',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2 focus-visible:ring-offset-surface',
                activeFilterCount > 0
                  ? 'border-espresso bg-espresso text-surface hover:opacity-90'
                  : 'border-champagne bg-surface text-espresso hover:border-gold/60 hover:bg-gold-light/50',
              )}
            >
              <FilterLineIcon className="size-4.5" />
              Filters
              {activeFilterCount > 0 && (
                <span className="tabular flex size-5 items-center justify-center rounded-full bg-gold text-[11px] font-bold text-white">
                  {activeFilterCount}
                </span>
              )}
            </button>

            {orders.data && !orders.error && (
              <span className="ml-auto text-[12px] text-warmgray">
                <span className="tabular font-semibold text-espresso">{patientCount}</span> patients ·{' '}
                <span className="tabular font-semibold text-espresso">{total}</span> orders
              </span>
            )}
          </div>

          {(activeFilterCount > 0 || filtersActive) && (
            <div className="flex flex-wrap items-center gap-1.5" aria-label="Active filters">
              {paymentFilter !== 'ALL' && (
                <ActiveFilterPill label="payment" onRemove={() => updateQuery('payment', 'ALL', 'ALL')}>
                  <span className={cn('size-1.5 rounded-full', FILTER_DOTS[paymentFilter])} aria-hidden="true" />
                  {PAYMENT_FILTER_OPTIONS.find((option) => option.value === paymentFilter)?.label}
                </ActiveFilterPill>
              )}
              {status !== 'ALL' && (
                <ActiveFilterPill label="status" onRemove={() => updateQuery('status', 'ALL', 'ALL')}>
                  <span className={cn('size-1.5 rounded-full', FILTER_DOTS[status])} aria-hidden="true" />
                  {STATUS_FILTER_OPTIONS.find((option) => option.value === status)?.label}
                </ActiveFilterPill>
              )}
              {(dateFrom || dateTo) && (
                <ActiveFilterPill
                  label="date"
                  onRemove={() => {
                    const next = new URLSearchParams(searchParams)
                    next.delete('from')
                    next.delete('to')
                    setSearchParams(next, { replace: true })
                  }}
                >
                  {activeDatePreset && activeDatePreset !== 'custom'
                    ? DATE_PRESETS.find((preset) => preset.value === activeDatePreset)?.label
                    : dateFrom
                      ? formatDateRange(dateFrom, dateTo || dateFrom)
                      : `Until ${formatDate(dateTo)}`}
                </ActiveFilterPill>
              )}
              {sort !== 'newest' && (
                <ActiveFilterPill label="sort" onRemove={() => updateQuery('sort', 'newest', 'newest')}>
                  Sort: {SORT_OPTIONS.find((option) => option.value === sort)?.label}
                </ActiveFilterPill>
              )}
              <button
                type="button"
                onClick={clearFilters}
                className="ml-1 rounded-md px-1.5 py-1 text-[12px] font-semibold text-gold-dark hover:underline focus-visible:outline-2 focus-visible:outline-gold"
              >
                Clear all
              </button>
            </div>
          )}
        </div>

        <Popover
          open={filtersOpen}
          onOpenChange={setFiltersOpen}
          anchorRef={filtersButtonRef}
          label="Filter orders"
          width={showCustomDates ? 780 : 440}
          footer={
            <>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={resetDrawerFilters}
                disabled={activeFilterCount === 0}
                className="mr-auto"
              >
                Reset
              </Button>
              <Button type="button" size="sm" onClick={() => setFiltersOpen(false)}>
                Show {total} {total === 1 ? 'order' : 'orders'}
              </Button>
            </>
          }
        >
          <div className="flex flex-col sm:flex-row">
          <div className={cn('min-w-0 flex-1 space-y-4 p-4 sm:p-5 transition-opacity duration-150', searchBusy && 'opacity-60')}>
            <FilterSection title="Payment">
              <FilterChips
                label="Payment"
                options={PAYMENT_FILTER_OPTIONS}
                selected={paymentFilter}
                onChange={(value) => updateQuery('payment', value, 'ALL')}
                getCount={(value) => paymentCounts[value] ?? 0}
              />
            </FilterSection>

            <FilterSection title="Order status">
              <FilterChips
                label="Status"
                options={STATUS_FILTER_OPTIONS}
                selected={status}
                onChange={(value) => updateQuery('status', value, 'ALL')}
                getCount={(value) => statusCounts[value] ?? 0}
              />
            </FilterSection>

            <FilterSection title="Sort by">
              <FilterChips
                label="Sort"
                options={SORT_OPTIONS}
                selected={sort}
                onChange={(value) => updateQuery('sort', value, 'newest')}
              />
            </FilterSection>

            <FilterSection title="Order date">
              <FilterChips
                label="Order date"
                options={DATE_PRESETS}
                selected={showCustomDates ? 'custom' : activeDatePreset ?? 'any'}
                onChange={chooseDatePreset}
              />
            </FilterSection>
          </div>

          {/* Custom dates open in a column beside the filters (below on phones). */}
          {showCustomDates && (
            <div className="border-t border-champagne bg-ivory/50 p-4 sm:w-85 sm:shrink-0 sm:border-t-0 sm:border-l sm:p-5">
              <p className="mb-1 text-[11px] font-semibold tracking-wider text-warmgray uppercase">Order dates</p>
              <p className="mb-3 text-[13px] font-semibold text-espresso">
                {dateFrom ? formatDateRange(dateFrom, dateTo || dateFrom) : 'Pick the first day'}
              </p>
              <RangeCalendar
                from={dateFrom || undefined}
                to={dateTo || undefined}
                maxDate={todayKey}
                onChange={({ from, to }) => updateDates(from, to)}
              />
            </div>
          )}
          </div>
        </Popover>

        <div
          aria-busy={searchBusy || orders.loading || undefined}
          className={cn(
            'transition-opacity duration-150',
            (searchBusy || orders.loading) && orders.data && 'opacity-60',
          )}
        >
        {orders.error ? (
          <div className="p-5">
            <ErrorNote message={orders.error} />
          </div>
        ) : orders.showSkeleton && !orders.data ? (
          <Table>
            <SkeletonRows rows={6} columns={8} />
          </Table>
        ) : !orders.data ? (
          <div className="min-h-72" />
        ) : total > 0 ? (
          <>
            <div className="hidden md:block">
              <Table>
              <THead>
                <tr>
                  <TH>Patient</TH>
                  <TH className="w-24 text-center">Orders</TH>
                  <TH className="hidden w-36 lg:table-cell">Latest order</TH>
                  <TH className="w-40">Status</TH>
                  <TH className="w-32 text-right">Combined total</TH>
                  <TH className="hidden w-32 text-right md:table-cell">Paid</TH>
                  <TH className="w-32 text-right">Balance due</TH>
                  <TH className="w-24 text-right">Action</TH>
                </tr>
              </THead>
              <TBody>
                {patientPageRows.map((group, idx) => (
                  <TR
                    key={group.patient_id}
                    className={cn(
                      'cursor-pointer transition-colors hover:bg-gold-light/20',
                      idx % 2 === 0 ? 'bg-surface' : 'bg-ivory/40',
                    )}
                    onClick={() => setPatientDrawerId(group.patient_id)}
                  >
                    <TD>
                      <div className="flex items-center gap-3">
                        <Avatar name={group.patient_name} />
                        <div className="min-w-0">
                          <span className="block truncate text-sm font-medium text-espresso">
                            {group.patient_name}
                          </span>
                          <span className="block text-[11px] text-warmgray">
                            {group.patient ? `Age: ${formatAge(group.patient)}` : ''}
                            {group.patient && group.patient_phone ? ' · ' : ''}
                            {group.patient_phone ?? ''}
                          </span>
                        </div>
                      </div>
                    </TD>
                    <TD className="tabular text-center text-[13px] text-espresso">
                      {group.orderCount}
                    </TD>
                    <TD className="tabular hidden text-[13px] text-warmgray lg:table-cell">
                      {formatDate(group.latestOrderDate)}
                    </TD>
                    <TD>
                      <div className="flex flex-wrap gap-1.5">
                        {[...new Set(group.orders.map((order) => order.status))].map((status) => (
                          <StatusBadge key={status} status={status} />
                        ))}
                      </div>
                    </TD>
                    <TD className="tabular text-right text-[13px]">
                      {formatPeso(group.total)}
                    </TD>
                    <TD className="tabular hidden text-right text-[13px] text-success md:table-cell">
                      {formatPeso(group.paid)}
                    </TD>
                    <TD className="text-right">
                      {group.balance <= 0 ? (
                        <Badge variant="success">Paid</Badge>
                      ) : (
                        <span className="tabular text-[13px] font-semibold text-error">
                          {formatPeso(group.balance)}
                        </span>
                      )}
                    </TD>
                    <TD>
                      <div className="flex justify-end gap-1.5">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-9 rounded-lg"
                        aria-label={`View ${group.patient_name}'s orders`}
                        onClick={(event) => {
                          event.stopPropagation()
                          setPatientDrawerId(group.patient_id)
                        }}
                      >
                        <Eye className="size-4" aria-hidden="true" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-9 rounded-lg"
                        aria-label={`Edit ${group.patient_name}`}
                        disabled={!group.patient}
                        onClick={(event) => {
                          event.stopPropagation()
                          setEditingPatient(group.patient)
                        }}
                      >
                        <Pencil className="size-4" aria-hidden="true" />
                      </Button>
                      </div>
                    </TD>
                  </TR>
                ))}
              </TBody>
              </Table>
            </div>

            <div className="md:hidden divide-y divide-champagne/60">
              {patientPageRows.map((group) => (
                <PatientCard
                  key={group.patient_id}
                  group={group}
                  onClick={() => setPatientDrawerId(group.patient_id)}
                  onEdit={() => setEditingPatient(group.patient)}
                />
              ))}
            </div>

            <Pagination
              page={currentPage}
              pageCount={pageCount}
              total={patientCount}
              pageSize={TABLE_PAGE_SIZE}
              itemLabel="patient"
              ariaLabel="patient orders pagination"
              onPageChange={setPage}
            />
          </>
        ) : orders.data?.length === 0 && !filtersActive ? (
          <EmptyState
            icon={PackageSolid}
            title="No orders yet"
            description="Orders created from a visit will appear here."
            action={
              <Button asChild variant="outline" size="sm">
                <Link to="/new-visit">Record a visit</Link>
              </Button>
            }
          />
        ) : (
          <EmptyState
            icon={SearchSolid}
            title="No matching orders"
            description="Try a different search or loosen the status, payment, or date filters."
            action={
              <Button variant="outline" size="sm" onClick={clearFilters}>
                Clear filters
              </Button>
            }
          />
        )}
        </div>
      </Card>
      </div>

      <PatientDrawer
        patientId={patientDrawerId}
        onClose={() => setPatientDrawerId(null)}
        onSelectOrder={(order) => {
          setPatientDrawerId(null)
          setSelectedId(order.id)
        }}
        onCancelOrder={(order) => {
          setPatientDrawerId(null)
          setSelectedId(null)
          setCancelTarget(order)
          setConfirmCancel(true)
        }}
      />

      <PatientFormDialog
        key={editingPatient?.id ?? 'no-order-patient-edit'}
        open={Boolean(editingPatient)}
        patient={editingPatient}
        onClose={() => setEditingPatient(null)}
        onSaved={() => {
          invalidateClinicQueries(userId, 'loadPatients', 'loadOrders', 'dashboard-summary')
          orders.reload()
        }}
      />

      <OrderDrawer
        order={selected}
        busy={savingStatus || !isOnline}
        isOnline={isOnline}
        onClose={() => setSelectedId(null)}
        onPay={() => {
          if (selected) setPayFor(selected)
        }}
        onStatusChange={(next) => {
          if (selected) void handleStatusChange(selected, next)
        }}
        onEdit={() => {
          if (selected) setEditingOrder(selected)
        }}
        onPrint={handlePrint}
        onCancel={() => {
          setPatientDrawerId(null)
          setSelectedId(null)
          setCancelTarget(selected)
          setConfirmCancel(true)
        }}
        onVoid={(payment) =>
          setVoiding({ ...payment, order_number: selected?.order_number ?? '' })
        }
      />

      <AddPaymentDialog
        key={payFor?.id ?? 'no-payment'}
        order={payFor}
        onClose={() => setPayFor(null)}
        onSaved={() => {
          invalidateClinicQueries(userId, 'loadOrders', 'dashboard-summary', 'today-activity', 'today-pickups', 'today-collections', 'loadPayments')
          orders.reload()
        }}
      />

      <EditOrderDialog
        key={editingOrder?.id ?? 'no-edit'}
        order={editingOrder}
        onClose={() => setEditingOrder(null)}
        onSaved={() => {
          invalidateClinicQueries(userId, 'loadOrders', 'dashboard-summary', 'today-activity', 'today-pickups')
          orders.reload()
        }}
      />

      <ConfirmDialog
        open={confirmCancel}
        title="Cancel this order?"
        message={`${cancelTarget?.order_number ?? 'This order'} will be marked cancelled and stop counting toward outstanding balances. Its payments stay on record.`}
        confirmLabel="Cancel order"
        cancelLabel="Keep order"
        variant="danger"
        loading={cancelling}
        onConfirm={() => handleCancel(cancelTarget)}
        onClose={() => {
          setConfirmCancel(false)
          setCancelTarget(null)
        }}
      />

      <ConfirmDialog
        open={Boolean(voiding)}
        title="Void this payment?"
        message={`${formatPeso(voiding?.amount ?? 0)} received on ${formatDate(voiding?.payment_date)} will stop counting toward the amount paid. The entry stays in the ledger.`}
        confirmLabel="Void payment"
        loading={voidingBusy}
        confirmDisabled={!isOnline}
        onConfirm={handleVoid}
        onClose={() => setVoiding(null)}
      />
      </div>
    </>
  )
}

function OrderDrawer({ order, busy, isOnline, onClose, onPay, onStatusChange, onEdit, onPrint, onCancel, onVoid }) {
  // Fully controlled: the parent owns which order is selected.
  const handleOpenChange = (next) => {
    if (!next) onClose()
  }

  const prescription = useAsync(
    () => getPrescriptionForVisit(order?.visit_id ?? null),
    [order?.visit_id],
    'loadVisits',
    { key: 'order-prescription' },
  )

  // Re-reads when the status changes so a freshly logged transition appears
  // without the drawer having to be closed and reopened.
  const history = useAsync(
    () => (order ? getOrderStatusHistory(order.id) : Promise.resolve([])),
    [order?.id, order?.status],
    'loadOrders',
    { key: 'order-status-history' },
  )

  const isCancelled = order?.status === ORDER_STATUS.CANCELLED

  // Derive the pickup moment from the status trail rather than trusting a
  // separately-written `claimed_at`, which may not exist on older rows.
  const claimedEntry = history.data?.find((entry) => entry.status === ORDER_STATUS.CLAIMED)
  const claimedTime = order?.claimed_at ?? claimedEntry?.changed_at
  const claimedBy = order?.claimed_by ?? claimedEntry?.changed_by

  return (
    <Sheet open={Boolean(order)} onOpenChange={handleOpenChange}>
      <SheetContent
        title={order?.order_number ?? 'Order details'}
        description={order?.patient_name}
        footer={
          order && (
            <>
              {order.balance > 0 && !isCancelled && (
                <Button size="sm" onClick={onPay} disabled={!isOnline}>
                  <Banknote className="size-4" aria-hidden="true" />
                  Add payment
                </Button>
              )}
              <Button variant="outline" size="sm" onClick={() => handleOpenChange(false)}>
                Close
              </Button>
            </>
          )
        }
      >
        {order && (
          <div className="space-y-8">
            {/* Balance leads, because it is the reason this drawer gets opened. */}
            <div
              className={cn(
                'rounded-control border px-4 py-3.5',
                order.balance > 0
                  ? 'border-error/25 bg-error/5'
                  : 'border-success/25 bg-success/5',
              )}
            >
              <div className="flex items-baseline justify-between gap-4">
                <p className="text-[11px] font-semibold tracking-wider text-warmgray uppercase">
                  {order.balance > 0 ? 'Balance due' : 'Settled in full'}
                </p>
                <StatusBadge status={order.status} />
              </div>
              <p
                className={cn(
                  'tabular mt-1 font-display text-[28px] leading-none font-bold',
                  order.balance > 0 ? 'text-error' : 'text-success',
                )}
              >
                {order.balance > 0 ? formatPeso(order.balance) : 'Paid'}
              </p>
            </div>

            <section>
              <DrawerLabel>Order</DrawerLabel>
              <dl className="mt-3 grid gap-x-6 sm:grid-cols-2">
                <div className="border-b border-champagne/70 py-2.5">
                  <dt className="text-[11px] tracking-wider text-warmgray uppercase">Patient</dt>
                  <dd className="mt-0.5 text-sm text-espresso">
                    {order.patient_name}
                    {order.patient && (
                      <span className="ml-2 text-xs font-normal text-warmgray">
                        • Age: {formatAge(order.patient)}
                      </span>
                    )}
                  </dd>
                </div>
                <div className="border-b border-champagne/70 py-2.5">
                  <dt className="text-[11px] tracking-wider text-warmgray uppercase">Order date</dt>
                  <dd className="tabular mt-0.5 text-sm text-espresso">
                    {formatDate(order.order_date)}
                  </dd>
                </div>
                <div className="py-2.5 sm:col-span-2">
                  <dt className="text-[11px] tracking-wider text-warmgray uppercase">Items</dt>
                  <dd className="mt-0.5 text-sm text-espresso">{order.description ?? '—'}</dd>
                </div>
              </dl>

              <div className="mt-3 flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onEdit}
                  disabled={isCancelled || !isOnline}
                >
                  <Pencil className="size-4" aria-hidden="true" />
                  Edit order
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={onPrint}>
                  <Printer className="size-4" aria-hidden="true" />
                  Print receipt
                </Button>
                {!isCancelled && order.status !== ORDER_STATUS.CLAIMED && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={onCancel}
                    disabled={!isOnline}
                    className="text-error hover:border-error/40 hover:bg-error/5 hover:text-error"
                  >
                    <Ban className="size-4" aria-hidden="true" />
                    Cancel order
                  </Button>
                )}
              </div>
            </section>

            <section>
              <DrawerLabel>Prescription</DrawerLabel>
              <div className="mt-2.5 overflow-hidden rounded-control border border-champagne">
                {prescription.loading ? (
                  <div className="p-4">
                    <Skeleton className="h-20 w-full" />
                  </div>
                ) : prescription.data ? (
                  <PrescriptionTable prescription={prescription.data} />
                ) : (
                  <p className="px-4 py-4 text-[13px] text-warmgray">
                    No prescription recorded for this order.
                  </p>
                )}
              </div>
            </section>

            <section>
              <DrawerLabel>Financial summary</DrawerLabel>
              <dl className="mt-3 space-y-2.5">
                <div className="flex justify-between">
                  <dt className="text-[13px] text-warmgray">Order total</dt>
                  <dd className="tabular text-sm text-espresso">
                    {formatPeso(order.total_amount)}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[13px] text-warmgray">Amount paid</dt>
                  <dd className="tabular text-sm text-espresso">{formatPeso(order.paid)}</dd>
                </div>
                {Number(order.total_amount) > 0 && order.balance <= 0 && (
                  <div className="flex justify-between">
                    <dt className="text-[13px] text-warmgray">Payment status</dt>
                    <dd><Badge variant="success">Completed</Badge></dd>
                  </div>
                )}
                <div className="flex justify-between border-t border-champagne pt-2.5">
                  <dt className="text-[13px] font-medium text-espresso">Balance</dt>
                  <dd
                    className={cn(
                      'tabular text-sm font-semibold',
                      order.balance > 0 ? 'text-error' : 'text-success',
                    )}
                  >
                    {formatPeso(order.balance)}
                  </dd>
                </div>
              </dl>
            </section>

            <section>
              <DrawerLabel>Order status</DrawerLabel>
              <div className="mt-3">
                {isCancelled ? (
                  <p className="text-[13px] text-warmgray">
                    This order was cancelled. It stays on record for reference but no longer counts
                    toward outstanding balances.
                  </p>
                ) : (
                  <>
                    <StatusProgress
                      status={order.status}
                      busy={busy}
                      onChange={(next) => {
                        if (next !== order.status) onStatusChange(next)
                      }}
                    />
                    <StepLabels status={order.status} />
                    <p className="mt-2.5 text-[13px] text-warmgray">
                      {
                        ORDER_STATUS_META.find((meta) => meta.value === order.status)?.description
                      }
                    </p>
                  </>
                )}
              </div>
            </section>

            {order.status === ORDER_STATUS.CLAIMED && (
              <section>
                <DrawerLabel>Picked up</DrawerLabel>
                <dl className="mt-3 grid gap-x-6 sm:grid-cols-2">
                  <div className="border-b border-champagne/70 py-2.5 sm:col-span-2">
                    <dt className="text-[11px] tracking-wider text-warmgray uppercase">
                      {claimedTime ? 'Date' : 'Claimed'}
                    </dt>
                    <dd className="mt-0.5 text-sm text-espresso">
                      {claimedTime
                        ? `${formatDate(claimedTime)} at ${formatTime(claimedTime)}`
                        : '—'}
                    </dd>
                  </div>
                  <div className="border-b border-champagne/70 py-2.5 sm:col-span-2">
                    <dt className="text-[11px] tracking-wider text-warmgray uppercase">
                      Collected by
                    </dt>
                    <dd className="mt-0.5 text-sm text-espresso">
                      {order.claimed_by || claimedBy || '—'}
                    </dd>
                  </div>
                </dl>
              </section>
            )}

            <section>
              <DrawerLabel>Status history</DrawerLabel>
              {history.loading ? (
                <div className="mt-2.5">
                  <Skeleton className="h-16 w-full" />
                </div>
              ) : history.data && history.data.length > 0 ? (
                <ol className="mt-2.5 space-y-2">
                  {history.data.map((entry) => (
                    <li
                      key={entry.id}
                      className="flex items-center justify-between gap-3 text-[13px]"
                    >
                      <div className="flex items-center gap-2.5">
                        <StatusBadge status={entry.status} />
                        {entry.changed_by && (
                          <span className="text-warmgray">by {entry.changed_by}</span>
                        )}
                      </div>
                      <span className="tabular text-warmgray">
                        {formatDate(entry.changed_at)} · {formatTime(entry.changed_at)}
                      </span>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="mt-2.5 text-[13px] text-warmgray">
                  No status changes recorded for this order.
                </p>
              )}
            </section>

            <section>
              <DrawerLabel>Payment history</DrawerLabel>
              {order.payments.length === 0 ? (
                <p className="mt-2.5 text-[13px] text-warmgray">No payments recorded.</p>
              ) : (
                <ul className="mt-2.5 divide-y divide-champagne/70">
                  {order.payments.map((payment) => {
                    const voided = !isCompletedPayment(payment)
                    return (
                      <li
                        key={payment.id}
                        className="flex items-center justify-between gap-3 py-2.5 first:pt-0"
                      >
                        <div className="min-w-0">
                          <p className="tabular text-[13px] text-espresso">
                            {formatDate(payment.payment_date)}
                          </p>
                          <p className="truncate text-xs text-warmgray">
                            {[
                              paymentMethodOf(payment),
                              paymentNoteOf(payment),
                            ]
                              .filter(Boolean)
                              .join(' · ') || 'Payment'}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <span
                            className={cn(
                              'tabular text-[13px] font-semibold',
                              voided ? 'text-warmgray line-through' : 'text-espresso',
                            )}
                          >
                            {formatPeso(payment.amount)}
                          </span>
                          {voided ? (
                            <StatusBadge status="VOIDED" />
                          ) : !isCancelled ? (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => onVoid(payment)}
                              disabled={!isOnline}
                              aria-label={`Void payment of ${formatPeso(payment.amount)}`}
                              className="text-warmgray hover:text-error"
                            >
                              <Ban className="size-4" aria-hidden="true" />
                            </Button>
                          ) : null}
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}
            </section>
          </div>
        )}
      </SheetContent>
    </Sheet>
  )
}
