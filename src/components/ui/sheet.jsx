import * as DialogPrimitive from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils'

// Escape closes an open date picker first, not the modal around it.
function keepOpenForDatePicker(event) {
  if (document.querySelector('[data-date-picker-layer]')) event.preventDefault()
}

/**
 * Detail panel: a centred card that zooms in over a dimmed page, used for
 * Order details, Patient details and the visit's item and payment pickers.
 * It replaced the right-hand drawers. On phones it becomes a bottom sheet
 * (see the mobile rules for .sheet-content in index.css).
 *
 * Centred with `inset-0 m-auto h-fit` rather than a transform, so anything
 * positioned `fixed` inside it (a date picker) still measures from the
 * viewport.
 */
export const Sheet = DialogPrimitive.Root
export const SheetTrigger = DialogPrimitive.Trigger
export const SheetClose = DialogPrimitive.Close

export function SheetContent({ title, description, children, footer, className }) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="sheet-overlay fixed inset-0 z-50 bg-espresso/45 backdrop-blur-[2px]" />
      <DialogPrimitive.Content
        onEscapeKeyDown={keepOpenForDatePicker}
        className={cn(
          'sheet-content fixed inset-0 z-50 m-auto flex h-fit max-h-[min(88dvh,860px)] w-[calc(100vw-2rem)] max-w-160 flex-col overflow-hidden',
          'rounded-[22px] border border-champagne bg-surface shadow-pop focus:outline-none',
          className,
        )}
      >
        <header className="flex shrink-0 items-start justify-between gap-4 border-b border-champagne px-5 pt-5 pb-4 sm:px-6">
          <div className="min-w-0">
            <DialogPrimitive.Title className="truncate font-display text-lg font-bold tracking-tight text-espresso">
              {title}
            </DialogPrimitive.Title>
            {description ? (
              <DialogPrimitive.Description className="mt-0.5 truncate text-[13px] text-warmgray">
                {description}
              </DialogPrimitive.Description>
            ) : (
              <DialogPrimitive.Description className="sr-only">{title}</DialogPrimitive.Description>
            )}
          </div>
          <DialogPrimitive.Close
            className="-mt-1 -mr-1.5 flex size-9 shrink-0 items-center justify-center rounded-full text-warmgray transition-colors hover:bg-gold-light hover:text-espresso focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
            aria-label="Close"
          >
            <X className="size-4.5" aria-hidden="true" />
          </DialogPrimitive.Close>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5 sm:px-6">{children}</div>

        {footer && (
          <footer className="flex shrink-0 flex-wrap justify-end gap-2.5 border-t border-champagne bg-ivory/60 px-5 py-3.5 sm:px-6">
            {footer}
          </footer>
        )}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  )
}
