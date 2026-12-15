import { APP_NAME, LOGO_PATH } from '@/lib/constants'
import { ThemeToggle } from '@/components/ui/theme-toggle'

/**
 * Centered sign-in card: a brand panel on the left, the form on the right.
 * Below 860px the brand panel steps aside and the form stands alone.
 */
export function AuthLayout({ headline, description, children }) {
  return (
    <div className="auth-page">
      <main className="auth-stage">
        <div className="auth-card">
          <aside className="auth-visual">
            <div className="auth-visual-rings" aria-hidden="true" />

            <img src={LOGO_PATH} alt="" width={76} height={76} className="auth-visual-seal" />

            <div className="auth-visual-copy">
              <h2 className="auth-visual-headline">{headline}</h2>
              {description && <p className="auth-visual-description">{description}</p>}
            </div>

            <div className="auth-visual-footer">
              <span className="auth-visual-rule" aria-hidden="true" />
              <div>
                <p className="auth-visual-name">{APP_NAME} Optical Clinic</p>
                <p className="auth-visual-caption">Clinic management system</p>
              </div>
            </div>
          </aside>

          <section className="auth-form-side">
            <div className="auth-theme-toggle">
              <ThemeToggle />
            </div>
            <div className="auth-form-inner">{children}</div>
          </section>
        </div>
      </main>
    </div>
  )
}

/** Logo, role pill and title at the top of the form. */
export function AuthFormHeader({ badge, title, subtitle }) {
  return (
    <header className="auth-form-header">
      <img src={LOGO_PATH} alt={`${APP_NAME} logo`} width={56} height={56} className="auth-form-logo" />
      {badge && <span className="auth-badge">{badge}</span>}
      <h1 className="auth-title">{title}</h1>
      {subtitle && <p className="auth-subtitle">{subtitle}</p>}
    </header>
  )
}
