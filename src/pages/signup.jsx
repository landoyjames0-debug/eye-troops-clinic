import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Mail, Phone, ShieldCheck, UserRound } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { AuthFormHeader, AuthLayout } from '@/components/auth/auth-layout'
import { useResultDialog } from '@/hooks/use-result-dialog'
import { classifyConnectivityFailure, toAppError } from '@/utils/errors'

const API_URL = '/api/signup'

const INITIAL_VALUES = {
  fullName: '',
  email: '',
  phone: '',
}

function validateField(field, value) {
  const normalizedValue = value.trim()

  if (!normalizedValue) return 'This field is required.'
  if (field === 'fullName' && normalizedValue.length < 2) {
    return 'Enter at least 2 characters.'
  }
  if (field === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedValue)) {
    return 'Enter a valid email address.'
  }
  if (field === 'phone' && !/^\+?\d{10,15}$/.test(normalizedValue)) {
    return 'Enter 10 to 15 digits, with an optional leading +.'
  }

  return ''
}

function validateForm(values) {
  return Object.fromEntries(
    Object.entries(values).map(([field, value]) => [field, validateField(field, value)]),
  )
}

export default function SignUpPage() {
  const [values, setValues] = useState(INITIAL_VALUES)
  const [errors, setErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)
  const resultDialog = useResultDialog()

  function handleChange(event) {
    const { name, value } = event.target
    setValues((current) => ({ ...current, [name]: value }))

    if (errors[name]) {
      setErrors((current) => ({ ...current, [name]: validateField(name, value) }))
    }
  }

  function handleBlur(event) {
    const { name, value } = event.target
    setErrors((current) => ({ ...current, [name]: validateField(name, value) }))
  }

  async function performSignup() {
    setSubmitting(true)
    try {
      const response = await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: values.fullName.trim(),
          email: values.email.trim(),
          phone: values.phone.trim(),
        }),
      })

      if (!response.ok) {
        let message = 'We could not complete your sign up. Please try again.'
        try {
          const result = await response.json()
          if (typeof result.message === 'string' && result.message.trim()) {
            message = result.message
          }
        } catch {
          // Keep the friendly fallback when the server does not return JSON.
        }
        if (/already registered|already exists|duplicate/i.test(message)) {
          message = 'This email is already registered. Sign in or use a different email address.'
        }
        const requestError = new Error(message)
        requestError.status = response.status
        throw requestError
      }

      setValues(INITIAL_VALUES)
      setErrors({})
      resultDialog.success({
        title: 'Sign-up request received',
        message: 'Thanks for signing up. Your details were submitted successfully.',
        primaryLabel: 'Continue',
        autoCloseMs: 7000,
      })
    } catch (caught) {
      const isConnectivityFailure = Boolean(classifyConnectivityFailure(caught))
      const friendly = isConnectivityFailure ? toAppError(caught, 'signup') : caught
      resultDialog.error({
        title: 'Could not complete sign up',
        message: friendly.message || 'Something went wrong. Please try again.',
        details: isConnectivityFailure ? undefined : caught.message,
        retryLabel: 'Try again',
        onRetry: performSignup,
      })
    } finally {
      setSubmitting(false)
    }
  }

  async function handleSubmit(event) {
    event.preventDefault()
    const nextErrors = validateForm(values)
    setErrors(nextErrors)
    if (Object.values(nextErrors).some(Boolean)) return
    await performSignup()
  }

  return (
    <AuthLayout
      headline={<>One clear view<br />for the whole team.</>}
      description="Create your staff account to manage patient records, orders and the day's work with the team."
    >
      <AuthFormHeader badge="New staff" title="Create an account" subtitle="It only takes a few details." />

      <form onSubmit={handleSubmit} className="auth-form" noValidate>
        <Input
          id="signup-full-name"
          name="fullName"
          label="Full name"
          type="text"
          autoComplete="name"
          placeholder="Juan Dela Cruz"
          leading={<UserRound className="size-4.25" strokeWidth={1.8} />}
          value={values.fullName}
          onChange={handleChange}
          onBlur={handleBlur}
          error={errors.fullName}
          minLength={2}
          autoFocus
          className="auth-input"
        />

        <Input
          id="signup-email"
          name="email"
          label="Email address"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          leading={<Mail className="size-4.25" strokeWidth={1.8} />}
          value={values.email}
          onChange={handleChange}
          onBlur={handleBlur}
          error={errors.email}
          className="auth-input"
        />

        <Input
          id="signup-phone"
          name="phone"
          label="Phone number"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="09171234567"
          leading={<Phone className="size-4.25" strokeWidth={1.8} />}
          value={values.phone}
          onChange={handleChange}
          onBlur={handleBlur}
          error={errors.phone}
          className="auth-input"
        />

        <Button type="submit" loading={submitting} loadingText="Signing up..." className="auth-submit w-full">
          Create account
        </Button>
      </form>

      <p className="auth-switch">
        Already have an account? <Link to="/login" className="auth-link">Sign in</Link>
      </p>

      <p className="auth-footnote">
        <ShieldCheck className="size-3.5" strokeWidth={2} aria-hidden="true" />
        Authorized clinic personnel only
      </p>
    </AuthLayout>
  )
}