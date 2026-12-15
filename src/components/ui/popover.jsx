import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { cn } from '@/lib/utils'

const GAP = 8
const EDGE = 12
const SHEET_BREAKPOINT = 640

function isSmallScreen() {
  return typeof window !== 'undefined' && window.innerWidth < SHEET_BREAKPOINT
}

/**
 * A panel that pops out of the button that opened it, instead of sliding in
 * from the edge of the screen. It lines up with the button (start or end
 * edge), opens upward when there is no room below, follows the button while
 * the page scrolls, and closes on Escape or a click outside. On phones it
 * becomes a bottom sheet over a dimmed page.
 *
 * Controlled: pass `open`, `onOpenChange` and the `anchorRef` of the button.
 */
export function Popover({
  open,
  onOpenChange,
  anchorRef,
  align = 'start',
  label,
  width = 360,
  className,
  children,
  footer,
}) {
  const panelRef = useRef(null)
  const [position, setPosition] = useState(null)
  const [sheet, setSheet] = useState(isSmallScreen)

  const close = useCallback(() => onOpenChange(false), [onOpenChange])

  const place = useCallback(() => {
    const anchor = anchorRef.current
    const panel = panelRef.current
    if (!anchor || !panel) return
    const small = isSmallScreen()
    setSheet(small)
    if (small) return

    const rect = anchor.getBoundingClientRect()
    const panelWidth = Math.min(width, window.innerWidth - EDGE * 2)
    const below = window.innerHeight - rect.bottom - GAP - EDGE
    const above = rect.top - GAP - EDGE
    // Full height it wants: the chrome plus all of the scrolling body.
    const body = panel.querySelector('[data-popover-body]')
    const natural = body ? panel.offsetHeight - body.clientHeight + body.scrollHeight : panel.scrollHeight
    const fitsBelow = natural <= below
    const fitsAbove = natural <= above
    const openAbove = !fitsBelow && fitsAbove
    const left = align === 'end'
      ? Math.min(rect.right - panelWidth, window.innerWidth - panelWidth - EDGE)
      : Math.min(rect.left, window.innerWidth - panelWidth - EDGE)

    if (!fitsBelow && !fitsAbove) {
      // Too tall for either side: slide it up just enough to stay on screen.
      const maxHeight = window.innerHeight - EDGE * 2
      setPosition({
        left: Math.max(EDGE, left),
        width: panelWidth,
        maxHeight,
        top: Math.max(EDGE, Math.min(rect.bottom + GAP, window.innerHeight - EDGE - natural)),
        origin: 'top',
      })
      return
    }

    setPosition({
      left: Math.max(EDGE, left),
      width: panelWidth,
      maxHeight: openAbove ? above : below,
      ...(openAbove
        ? { bottom: window.innerHeight - rect.top + GAP, origin: 'bottom' }
        : { top: rect.bottom + GAP, origin: 'top' }),
    })
  }, [align, anchorRef, width])

  useLayoutEffect(() => {
    if (!open) {
      setPosition(null)
      return
    }
    place()
  }, [open, place])

  // Content can change height (a calendar opening inside); re-measure.
  useEffect(() => {
    if (!open || !panelRef.current || typeof ResizeObserver === 'undefined') return undefined
    const observer = new ResizeObserver(() => place())
    observer.observe(panelRef.current)
    return () => observer.disconnect()
  }, [open, place])

  useEffect(() => {
    if (!open) return undefined

    const handlePointerDown = (event) => {
      const target = event.target
      if (panelRef.current?.contains(target)) return
      if (anchorRef.current?.contains(target)) return
      // A date picker opened from inside the panel lives in its own layer.
      if (target instanceof Element && target.closest('[data-date-picker-layer]')) return
      close()
    }
    const handleKeyDown = (event) => {
      if (event.key !== 'Escape') return
      if (document.querySelector('[data-date-picker-layer]')) return
      event.preventDefault()
      close()
      anchorRef.current?.focus()
    }
    const handleViewport = () => place()

    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    window.addEventListener('resize', handleViewport)
    window.addEventListener('scroll', handleViewport, true)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('resize', handleViewport)
      window.removeEventListener('scroll', handleViewport, true)
    }
  }, [anchorRef, close, open, place])

  // Move focus into the panel so keyboard users land on its first control.
  useEffect(() => {
    if (!open) return
    const frame = requestAnimationFrame(() => {
      const panel = panelRef.current
      if (!panel || panel.contains(document.activeElement)) return
      const first = panel.querySelector('[data-autofocus], button:not([disabled]), input, [tabindex="0"]')
      ;(first ?? panel).focus({ preventScroll: true })
    })
    return () => cancelAnimationFrame(frame)
  }, [open])

  if (!open) return null

  return createPortal(
    <>
      {sheet && (
        <div className="popover-backdrop fixed inset-0 z-80 bg-espresso/40" aria-hidden="true" />
      )}
      <div
        ref={panelRef}
        role="dialog"
        aria-label={label}
        tabIndex={-1}
        data-origin={position?.origin ?? 'top'}
        style={sheet ? undefined : {
          left: position?.left ?? -9999,
          top: position?.top,
          bottom: position?.bottom,
          width: position?.width ?? width,
          maxHeight: position?.maxHeight,
          visibility: position ? 'visible' : 'hidden',
        }}
        className={cn(
          'popover-panel z-90 flex flex-col overflow-hidden border border-champagne bg-surface shadow-pop focus:outline-none',
          sheet
            ? 'popover-sheet fixed inset-x-0 bottom-0 max-h-[88dvh] rounded-t-[20px] pb-[env(safe-area-inset-bottom)]'
            : 'fixed rounded-[16px]',
          className,
        )}
      >
        {sheet && <span className="mx-auto mt-2.5 mb-1 h-1 w-10 shrink-0 rounded-full bg-champagne" aria-hidden="true" />}
        <div data-popover-body="" className="min-h-0 flex-1 overflow-y-auto overscroll-contain [overflow-anchor:none]">{children}</div>
        {footer && (
          <div className="flex shrink-0 items-center gap-2 border-t border-champagne bg-ivory/60 px-4 py-3">
            {footer}
          </div>
        )}
      </div>
    </>,
    document.body,
  )
}
