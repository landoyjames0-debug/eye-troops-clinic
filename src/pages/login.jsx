import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Check, CheckCircle2, Eye, EyeOff, LockKeyhole, Mail, ShieldCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { AuthFormHeader, AuthLayout } from '@/components/auth/auth-layout'
import { isSupabaseConfigured } from '@/lib/supabase'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/hooks/use-auth'
import { useResultDialog } from '@/hooks/use-result-dialog'
import { useSupabaseHealth } from '@/hooks/use-supabase-health'

const REMEMBER_KEY = 'eyetroops.remembered-email'

function validateEmail(value) {
  const email = value.trim()
  if (!email) return 'Enter your email address.'
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return 'Enter a valid email address.'
  return ''
}

function validatePassword(value) {
  return value ? '' : 'Enter your password.'
}

export default function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { signIn } = useAuth()
  const resultDialog = useResultDialog()
  const { isOnline } = useSupabaseHealth()
  const emailInputRef = useRef(null)
  const passwordInputRef = useRef(null)
  const [signedOutBanner] = useState(() => location.state?.signedOut === true)

  useEffect(() => {
    if (location.state?.signedOut) {
      navigate(location.pathname, { replace: true, state: {} })
    }
  }, [location.pathname, location.state, navigate])
  // Read once during the first render rather than in an effect.
  const [remembered] = useState(() => window.localStorage.getItem(REMEMBER_KEY) ?? '')
  const [email, setEmail] = useState(remembered)
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [remember, setRemember] = useState(Boolean(remembered))
  const [loading, setLoading] = useState(false)
  const [emailError, setEmailError] = useState('')
  const [passwordError, setPasswordError] = useState('')
  const [shake, setShake] = useState(false)
  const [forgotOpen, setForgotOpen] = useState(false)
  const [resetEmail, setResetEmail] = useState(remembered)
  const [resetEmailError, setResetEmailError] = useState('')
  const [resetLoading, setResetLoading] = useState(false)

  const performSignIn = async () => {
    const nextEmailError = validateEmail(email)
    const nextPasswordError = validatePassword(password)
    setEmailError(nextEmailError)
    setPasswordError(nextPasswordError)

    if (nextEmailError || nextPasswordError) {
      if (nextEmailError) emailInputRef.current?.focus()
      else passwordInputRef.current?.focus()
      return
    }

    setLoading(true)
    try {
      await signIn(email.trim(), password)
      if (remember) {
        window.localStorage.setItem(REMEMBER_KEY, email.trim())
      } else {
        window.localStorage.removeItem(REMEMBER_KEY)
      }
      navigate('/today', { replace: true })
    } catch (caught) {
      resultDialog.error({
        title: 'Could not sign in',
        message: caught?.message || (window.navigator.onLine
          ? 'Check your email and password, then try again.'
          : 'You appear to be offline. Check your connection and try again.'),
        details: caught?.cause?.message,
        retryLabel: 'Try again',
        onRetry: performSignIn,
      })
      setShake(true)
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    await performSignIn()
  }

  const handlePasswordReset = async (event) => {
    event.preventDefault()
    setResetEmailError('')

    const validationError = validateEmail(resetEmail)
    if (validationError) {
      setResetEmailError(validationError)
      return
    }

    if (!supabase) {
      resultDialog.error({
        title: 'Password reset unavailable',
        message: 'Supabase is not configured. Please try again after the service is available.',
      })
      return
    }

    setResetLoading(true)
    try {
      const { error: authError } = await supabase.auth.resetPasswordForEmail(resetEmail.trim())
      if (authError) throw authError
      resultDialog.success({
        title: 'Reset email sent',
        message: 'If an account exists for that email, a reset link has been sent.',
        primaryLabel: 'Done',
        autoCloseMs: 6000,
      })
      setForgotOpen(false)
    } catch (caught) {
      resultDialog.error({
        title: 'Could not send reset email',
        message: 'Check your connection and try again.',
        details: caught?.message,
        retryLabel: 'Try again',
        onRetry: () => handlePasswordReset({ preventDefault() {} }),
      })
    } finally {
      setResetLoading(false)
    }
  }

  return (
    <AuthLayout
      headline={<>Care for every patient.<br />Clarity for every record.</>}
      description="Patient records, orders, payments and the day's appointments, all in one place."
    >
      <div
        className={shake ? 'login-card-shake' : undefined}
        onAnimationEnd={(event) => {
          if (event.animationName === 'login-shake') setShake(false)
        }}
      >
        {forgotOpen ? (
          <>
            <AuthFormHeader
              badge="Password reset"
              title="Forgot your password?"
              subtitle="Enter your email and we'll send you a link to set a new one."
            />

            <form onSubmit={handlePasswordReset} className="auth-form" noValidate>
              <Input
                id="reset-email"
                label="Email address"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                leading={<Mail className="size-4.25" strokeWidth={1.8} />}
                value={resetEmail}
                onChange={(event) => {
                  setResetEmail(event.target.value)
                  setResetEmailError('')
                }}
                onBlur={(event) => setResetEmailError(validateEmail(event.target.value))}
                error={resetEmailError}
                autoFocus
                className="auth-input"
              />

              {!isSupabaseConfigured && (
                <p className="auth-notice" role="status">
                  Password reset is unavailable until Supabase is configured.
                </p>
              )}

              <Button
                type="submit"
                loading={resetLoading}
                loadingText="Sending..."
                disabled={!isSupabaseConfigured || !isOnline}
                className="auth-submit w-full"
              >
                Send reset link
              </Button>
            </form>

            <button type="button" onClick={() => setForgotOpen(false)} className="auth-link auth-back">
              Back to sign in
            </button>
          </>
        ) : (
          <>
            <AuthFormHeader badge="Staff sign in" title="Welcome back" subtitle="Sign in to manage your clinic." />

            {signedOutBanner && (
              <p className="auth-success" role="status">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0" strokeWidth={2} aria-hidden="true" />
                <span>You have been signed out successfully.</span>
              </p>
            )}

            <form onSubmit={handleSubmit} className="auth-form" noValidate>
              <Input
                id="email"
                label="Email address"
                type="email"
                autoComplete="username"
                placeholder="you@example.com"
                leading={<Mail className="size-4.25" strokeWidth={1.8} />}
                value={email}
                inputRef={emailInputRef}
                onChange={(event) => {
                  const nextEmail = event.target.value
                  setEmail(nextEmail)
                  if (emailError) setEmailError(validateEmail(nextEmail))
                }}
                onBlur={(event) => {
                  if (event.target.value) setEmailError(validateEmail(event.target.value))
                }}
                autoFocus={!remembered}
                error={emailError}
                className="auth-input"
              />

              <Input
                id="password"
                label="Password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Enter your password"
                leading={<LockKeyhole className="size-4.25" strokeWidth={1.8} />}
                value={password}
                inputRef={passwordInputRef}
                onChange={(event) => {
                  setPassword(event.target.value)
                  if (passwordError) setPasswordError(validatePassword(event.target.value))
                }}
                autoFocus={Boolean(remembered)}
                error={passwordError}
                className="auth-input"
                trailing={
                  <button
                    type="button"
                    onClick={() => setShowPassword((value) => !value)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    aria-pressed={showPassword}
                    className="auth-password-toggle"
                  >
                    {showPassword ? (
                      <EyeOff className="size-4.5" strokeWidth={1.7} aria-hidden="true" />
                    ) : (
                      <Eye className="size-4.5" strokeWidth={1.7} aria-hidden="true" />
                    )}
                  </button>
                }
              />

              <div className="auth-options">
                <label className="auth-remember">
                  <input
                    type="checkbox"
                    checked={remember}
                    onChange={(event) => setRemember(event.target.checked)}
                    className="sr-only"
                  />
                  <span aria-hidden="true" className={`auth-checkbox${remember ? ' auth-checkbox-on' : ''}`}>
                    {remember && <Check className="size-3" strokeWidth={3} aria-hidden="true" />}
                  </span>
                  Remember me
                </label>

                <button
                  type="button"
                  onClick={() => {
                    setForgotOpen(true)
                    setResetEmail(email)
                    setResetEmailError('')
                  }}
                  className="auth-link"
                >
                  Forgot password?
                </button>
              </div>

              {!isSupabaseConfigured && (
                <p className="auth-notice" role="status">
                  Supabase is not configured. Add the project URL and API key to .env.local, then restart the app.
                </p>
              )}

              <Button
                type="submit"
                loading={loading}
                loadingText="Signing in..."
                disabled={!isSupabaseConfigured || !isOnline}
                className="auth-submit w-full"
              >
                Sign in
              </Button>
            </form>

            <p className="auth-switch">
              New to the clinic? <Link to="/signup" className="auth-link">Create an account</Link>
            </p>
          </>
        )}

        <p className="auth-footnote">
          <ShieldCheck className="size-3.5" strokeWidth={2} aria-hidden="true" />
          Authorized clinic personnel only
        </p>
      </div>
    </AuthLayout>
  )
}
