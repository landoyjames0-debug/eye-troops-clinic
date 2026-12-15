import { useId } from 'react'

/**
 * Solid (filled) icon set for stat cards — friendly, app-style glyphs in the
 * spirit of the filled icons used by social apps, instead of thin line icons.
 * Details are knocked out of the solid shape with an SVG mask, so the icons
 * stay single-colour (`currentColor`) and work on any tinted background.
 *
 * Accepts and ignores `strokeWidth` so they can drop in where Lucide icons were.
 */
function SolidIcon({ className, cutout, overlay, children, strokeWidth: _strokeWidth, ...props }) {
  const maskId = `si-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`

  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      {cutout && (
        <defs>
          <mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
            <rect width="24" height="24" fill="#fff" />
            <g fill="#000" stroke="#000" strokeWidth="0" strokeLinecap="round" strokeLinejoin="round">
              {cutout}
            </g>
          </mask>
        </defs>
      )}
      <g mask={cutout ? `url(#${maskId})` : undefined}>{children}</g>
      {overlay}
    </svg>
  )
}

/**
 * Line counterpart to SolidIcon: rounded 1.8px strokes, for controls and for
 * the idle state of navigation icons (the active state swaps in the solid one).
 */
function LineIcon({ className, children, strokeWidth = 1.8, ...props }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      {children}
    </svg>
  )
}

const line = { fill: 'none', strokeWidth: 2 }

export function WalletSolid(props) {
  return (
    <SolidIcon
      {...props}
      cutout={
        <>
          <rect x="14" y="10.5" width="10" height="6" rx="3" {...line} strokeWidth="1.6" />
          <circle cx="17.3" cy="13.5" r="1.2" />
        </>
      }
    >
      <rect x="4.5" y="3" width="13" height="2.6" rx="1.3" />
      <rect x="2" y="7" width="20" height="14" rx="3.2" />
    </SolidIcon>
  )
}

export function ChartBarsSolid(props) {
  return (
    <SolidIcon {...props}>
      <rect x="3" y="13" width="4.6" height="8" rx="1.6" />
      <rect x="9.7" y="8.5" width="4.6" height="12.5" rx="1.6" />
      <rect x="16.4" y="3.5" width="4.6" height="17.5" rx="1.6" />
    </SolidIcon>
  )
}

export function ReceiptSolid(props) {
  return (
    <SolidIcon
      {...props}
      cutout={
        <>
          <path d="M8.5 7.5h7M8.5 11.5h7M8.5 15.5h4" {...line} strokeWidth="1.8" />
        </>
      }
    >
      <path d="M6.5 2h11A2.5 2.5 0 0 1 20 4.5v16.3a.6.6 0 0 1-.95.49L16.8 19.7l-2.35 1.75a.6.6 0 0 1-.72 0L12 20.1l-1.73 1.35a.6.6 0 0 1-.72 0L7.2 19.7l-2.25 1.59A.6.6 0 0 1 4 20.8V4.5A2.5 2.5 0 0 1 6.5 2z" />
    </SolidIcon>
  )
}

export function BanknoteSolid(props) {
  return (
    <SolidIcon
      {...props}
      cutout={
        <>
          <circle cx="12" cy="12" r="3" />
          <circle cx="6" cy="12" r="1.15" />
          <circle cx="18" cy="12" r="1.15" />
        </>
      }
    >
      <rect x="2" y="5.5" width="20" height="13" rx="2.6" />
    </SolidIcon>
  )
}

export function CoinsSolid(props) {
  return (
    <SolidIcon
      {...props}
      cutout={<circle cx="16.5" cy="8" r="2.6" {...line} strokeWidth="1.4" />}
    >
      <rect x="2" y="16.6" width="12.5" height="4.4" rx="2.2" />
      <rect x="2" y="11.6" width="12.5" height="4.4" rx="2.2" />
      <circle cx="16.5" cy="8" r="5.5" />
    </SolidIcon>
  )
}

export function PackageSolid(props) {
  return (
    <SolidIcon
      {...props}
      cutout={<path d="M3 6.6 12 11l9-4.4M12 11v11" {...line} strokeWidth="1.6" />}
    >
      <path
        d="M12 3 20 7v10l-8 4-8-4V7z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </SolidIcon>
  )
}

function CalendarBase({ cutout, ...props }) {
  return (
    <SolidIcon
      {...props}
      cutout={
        <>
          <path d="M2 9.6h20" {...line} strokeWidth="1.5" strokeLinecap="butt" />
          {cutout}
        </>
      }
    >
      <rect x="6.3" y="1.5" width="2.4" height="5" rx="1.2" />
      <rect x="15.3" y="1.5" width="2.4" height="5" rx="1.2" />
      <rect x="3" y="4" width="18" height="17.5" rx="3" />
    </SolidIcon>
  )
}

export function CalendarSolid(props) {
  return (
    <CalendarBase
      {...props}
      cutout={
        <>
          <circle cx="8" cy="13.6" r="1.25" />
          <circle cx="12" cy="13.6" r="1.25" />
          <circle cx="16" cy="13.6" r="1.25" />
          <circle cx="8" cy="17.4" r="1.25" />
          <circle cx="12" cy="17.4" r="1.25" />
        </>
      }
    />
  )
}

export function CalendarCheckSolid(props) {
  return (
    <CalendarBase
      {...props}
      cutout={<path d="m8.6 15.2 2.4 2.4 4.5-4.6" {...line} strokeWidth="2" />}
    />
  )
}

export function ClockSolid(props) {
  return (
    <SolidIcon {...props} cutout={<path d="M12 6.8v5.4l3.4 2.1" {...line} strokeWidth="2" />}>
      <circle cx="12" cy="12" r="10" />
    </SolidIcon>
  )
}

export function UserSolid(props) {
  return (
    <SolidIcon {...props}>
      <circle cx="12" cy="7.5" r="4.6" />
      <path d="M3.5 20.1c0-4.1 3.8-6.9 8.5-6.9s8.5 2.8 8.5 6.9a1.4 1.4 0 0 1-1.4 1.4H4.9a1.4 1.4 0 0 1-1.4-1.4z" />
    </SolidIcon>
  )
}

export function UsersSolid(props) {
  return (
    <SolidIcon {...props}>
      <circle cx="9" cy="7.6" r="4.1" />
      <path d="M1.5 19.6c0-3.6 3.4-6.2 7.5-6.2s7.5 2.6 7.5 6.2a1.3 1.3 0 0 1-1.3 1.3H2.8a1.3 1.3 0 0 1-1.3-1.3z" />
      <circle cx="17.2" cy="8.4" r="3.2" />
      <path d="M17.6 13.4c2.9.3 4.9 2.5 4.9 5.3a1.2 1.2 0 0 1-1.2 1.2h-3.4c.1-.4.1-.8.1-1.2 0-2-.8-3.8-2.2-5.1.6-.2 1.2-.2 1.8-.2z" />
    </SolidIcon>
  )
}

export function AlertSolid(props) {
  return (
    <SolidIcon
      {...props}
      cutout={
        <>
          <path d="M12 7v5.6" {...line} strokeWidth="2.2" />
          <circle cx="12" cy="16.4" r="1.35" />
        </>
      }
    >
      <circle cx="12" cy="12" r="10" />
    </SolidIcon>
  )
}

export function GlassesSolid(props) {
  return (
    <SolidIcon
      {...props}
      cutout={
        <>
          <path d="M4.4 12.4a2.3 2.3 0 0 1 2-1.6M16.4 12.4a2.3 2.3 0 0 1 2-1.6" {...line} strokeWidth="1.4" />
        </>
      }
      overlay={
        <path
          d="M10.2 11.6c1.1-.9 2.5-.9 3.6 0M2.3 10.6 3.9 6.4M21.7 10.6l-1.6-4.2"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      }
    >
      <rect x="1.5" y="9" width="9" height="8" rx="3.6" />
      <rect x="13.5" y="9" width="9" height="8" rx="3.6" />
    </SolidIcon>
  )
}

export function ClipboardSolid(props) {
  return (
    <SolidIcon
      {...props}
      cutout={
        <>
          <rect x="7" y="0.8" width="10" height="6.6" rx="2.4" />
          <path d="M8.5 11.5h7M8.5 15.5h4.5" {...line} strokeWidth="1.8" />
        </>
      }
      overlay={<rect x="8.6" y="2.2" width="6.8" height="3.8" rx="1.4" />}
    >
      <rect x="4" y="3.6" width="16" height="18.4" rx="3" />
    </SolidIcon>
  )
}

export function SearchSolid(props) {
  return (
    <SolidIcon
      {...props}
      cutout={<circle cx="10.5" cy="10.5" r="4.4" />}
      overlay={
        <path d="m16.2 16.2 4.8 4.8" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
      }
    >
      <circle cx="10.5" cy="10.5" r="7.6" />
    </SolidIcon>
  )
}

export function NotebookSolid(props) {
  return (
    <SolidIcon
      {...props}
      cutout={
        <>
          <path d="M8.2 2.5v19" {...line} strokeWidth="1.4" />
          <path d="M11 8h5.5M11 12h5.5M11 16h3.5" {...line} strokeWidth="1.8" />
        </>
      }
    >
      <rect x="4.5" y="2.5" width="15" height="19" rx="3" />
    </SolidIcon>
  )
}

/* ── Navigation pairs: line when idle, solid when on that page ── */

const HOME_PATH =
  'M3.5 10.4 11.1 4a1.4 1.4 0 0 1 1.8 0l7.6 6.4V19a2 2 0 0 1-2 2H15v-5a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v5H5.5a2 2 0 0 1-2-2z'

export function HomeNavIcon({ active, ...props }) {
  return active ? (
    <SolidIcon {...props}>
      <path d={HOME_PATH} />
    </SolidIcon>
  ) : (
    <LineIcon {...props}>
      <path d={HOME_PATH} />
    </LineIcon>
  )
}

export function PatientsNavIcon({ active, ...props }) {
  return active ? (
    <UsersSolid {...props} />
  ) : (
    <LineIcon {...props}>
      <circle cx="9" cy="8" r="3.6" />
      <path d="M2.5 20c0-3.5 2.9-6 6.5-6s6.5 2.5 6.5 6" />
      <path d="M16 4.6a3.3 3.3 0 0 1 0 6.6M17.6 14.2c2.3.5 3.9 2.5 3.9 5.3" />
    </LineIcon>
  )
}

export function CalendarNavIcon({ active, ...props }) {
  return active ? (
    <CalendarSolid {...props} />
  ) : (
    <LineIcon {...props}>
      <rect x="3.5" y="5" width="17" height="16" rx="3" />
      <path d="M3.5 10h17M8 2.8v4M16 2.8v4" />
      <path d="M8 14h.01M12 14h.01M16 14h.01M8 17.5h.01M12 17.5h.01" strokeWidth="2.4" />
    </LineIcon>
  )
}

export function CreateNavIcon({ active, ...props }) {
  return active ? (
    <SolidIcon {...props} cutout={<path d="M12 8v8M8 12h8" {...line} strokeWidth="2" />}>
      <rect x="3" y="3" width="18" height="18" rx="5.5" />
    </SolidIcon>
  ) : (
    <LineIcon {...props}>
      <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
      <path d="M12 8.2v7.6M8.2 12h7.6" />
    </LineIcon>
  )
}

export function OrdersNavIcon({ active, ...props }) {
  return active ? (
    <ClipboardSolid {...props} />
  ) : (
    <LineIcon {...props}>
      <path d="M8.5 4.4H7a2.5 2.5 0 0 0-2.5 2.5v12.2A2.5 2.5 0 0 0 7 21.6h10a2.5 2.5 0 0 0 2.5-2.5V6.9A2.5 2.5 0 0 0 17 4.4h-1.5" />
      <rect x="8.5" y="2.4" width="7" height="4" rx="1.4" />
      <path d="M8.8 11.5h6.4M8.8 15.5h4" />
    </LineIcon>
  )
}

export function SalesNavIcon({ active, ...props }) {
  return active ? (
    <ChartBarsSolid {...props} />
  ) : (
    <LineIcon {...props}>
      <rect x="3.5" y="13" width="4" height="7.5" rx="1.4" />
      <rect x="10" y="8.5" width="4" height="12" rx="1.4" />
      <rect x="16.5" y="3.5" width="4" height="17" rx="1.4" />
    </LineIcon>
  )
}

/* ── Header controls ── */

export function SearchLineIcon(props) {
  return (
    <LineIcon {...props}>
      <circle cx="11" cy="11" r="6.6" />
      <path d="m20 20-4.3-4.3" />
    </LineIcon>
  )
}

export function MoonLineIcon(props) {
  return (
    <LineIcon {...props}>
      <path d="M20.2 14.4A8.3 8.3 0 1 1 9.6 3.8a6.6 6.6 0 0 0 10.6 10.6z" />
    </LineIcon>
  )
}

export function SunLineIcon(props) {
  return (
    <LineIcon {...props}>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" />
    </LineIcon>
  )
}

export function SignOutLineIcon(props) {
  return (
    <LineIcon {...props}>
      <path d="M10 3.8H6.8A2.8 2.8 0 0 0 4 6.6v10.8a2.8 2.8 0 0 0 2.8 2.8H10" />
      <path d="m15 8 4 4-4 4M19 12H9.5" />
    </LineIcon>
  )
}

export function MenuLineIcon(props) {
  return (
    <LineIcon {...props}>
      <path d="M4 7h16M4 12h16M4 17h10" />
    </LineIcon>
  )
}

export function CloseLineIcon(props) {
  return (
    <LineIcon {...props}>
      <path d="M6 6l12 12M18 6 6 18" />
    </LineIcon>
  )
}

export function SidebarLineIcon(props) {
  return (
    <LineIcon {...props}>
      <rect x="3.5" y="4.5" width="17" height="15" rx="3" />
      <path d="M9.5 4.5v15" />
    </LineIcon>
  )
}

export function FilterLineIcon(props) {
  return (
    <LineIcon {...props}>
      <path d="M4 6.5h16M7 12h10M10 17.5h4" />
    </LineIcon>
  )
}
