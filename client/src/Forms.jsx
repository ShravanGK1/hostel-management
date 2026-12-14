import { useState } from 'react'
import {
  Link,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom'
import { useDispatch, useSelector } from 'react-redux'
import { useForm } from 'react-hook-form'
import {
  ArrowRight,
  CalendarDays,
  Info,
  Mail,
  MapPin,
  Phone,
} from 'lucide-react'
import { message, request, setUser, toast, useData } from './api'
import { brand, label, money, roomName, today } from './catalog'
import { stayDuration, stayEnd } from './stay-dates'
import { emailRules, passwordRules } from './access'
export { passwordRules } from './access'
import { Button, Empty, ErrorBox, Intro, Meta, Skeleton } from './ui'

export const required = 'Please fill out this field.'
export const phoneRules = {
  required,
  pattern: {
    value: /^\+?[0-9 ()-]{7,25}$/,
    message: 'Enter a valid phone number.',
  },
}
export function Field({
  label,
  name,
  form,
  rules = {},
  type = 'text',
  children,
  ...props
}) {
  const error = form.formState.errors[name]
  const attrs = {
    ...form.register(name, rules),
    id: name,
    'aria-invalid': !!error,
    'aria-describedby': error ? name + '-error' : undefined,
    ...props,
  }
  return (
    <label className="field" htmlFor={name}>
      <span>{label}</span>
      {type === 'select' ? (
        <select {...attrs}>{children}</select>
      ) : type === 'textarea' ? (
        <textarea {...attrs} />
      ) : (
        <input type={type} {...attrs} />
      )}
      {error && (
        <span className="field-error" id={name + '-error'}>
          {error.message || required}
        </span>
      )}
    </label>
  )
}
const commonNameRules = {
  required,
  minLength: { value: 2, message: 'Enter your full name.' },
  maxLength: 120,
}
export function AuthPage({ mode }) {
  const [params] = useSearchParams()
  const token = params.get('token') || ''
  const form = useForm()
  const [error, setError] = useState('')
  const [done, setDone] = useState('')
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const location = useLocation()
  const titles = {
    login: 'Welcome back.',
    register: 'Create an account.',
    'forgot-password': 'Reset your password.',
    'reset-password': 'Choose a new password.',
    'verify-email': 'Verify your email.',
  }
  const authForm = ['login', 'register'].includes(mode)
  async function submit(values) {
    setError('')
    try {
      const result = await request('post', '/auth/' + mode, {
        ...values,
        ...(token ? { token } : {}),
      })
      if (authForm) {
        dispatch(setUser(result.user))
        toast(mode === 'login' ? 'You’re signed in.' : 'Your account is ready.')
        const target = location.state?.from
        navigate(
          typeof target === 'string' &&
            target.startsWith('/') &&
            !target.startsWith('//')
            ? target
            : ['admin', 'manager'].includes(result.user.role)
              ? '/admin'
              : '/dashboard',
          { replace: true },
        )
      } else {
        setDone(
          mode === 'forgot-password'
            ? 'If the email matches an account, you’ll receive a reset link.'
            : mode === 'verify-email'
              ? 'Your email address is verified.'
              : 'Your password has been reset.',
        )
      }
    } catch (error) {
      setError(message(error))
    }
  }
  return (
    <>
      <Meta title={titles[mode]} />
      <Intro kicker={brand.toUpperCase() + ' ACCOUNT'} title={titles[mode]} />
      <div className="container section auth-wrap">
        <form
          className="panel form-panel"
          onSubmit={form.handleSubmit(submit)}
          noValidate
        >
          <ErrorBox error={error} />
          {done ? (
            <>
              <p role="status">{done}</p>
              <Button to="/login">Go to login</Button>
            </>
          ) : (
            <>
              {mode === 'register' && (
                <Field
                  label="Full name"
                  name="name"
                  form={form}
                  autoComplete="name"
                  rules={commonNameRules}
                />
              )}
              {(authForm || mode === 'forgot-password') && (
                <Field
                  label="Email address"
                  name="email"
                  type="email"
                  autoComplete="email"
                  form={form}
                  rules={emailRules}
                />
              )}
              {mode === 'register' && (
                <Field
                  label="Phone number (optional)"
                  name="phone"
                  type="tel"
                  autoComplete="tel"
                  form={form}
                  rules={{ pattern: phoneRules.pattern }}
                />
              )}
              {(authForm || mode === 'reset-password') && (
                <Field
                  label={
                    mode === 'reset-password' ? 'New password' : 'Password'
                  }
                  name="password"
                  type="password"
                  autoComplete={
                    mode === 'login' ? 'current-password' : 'new-password'
                  }
                  form={form}
                  rules={passwordRules}
                />
              )}
              {mode === 'verify-email' && (
                <p>
                  Confirm your address to link guest visits and receive account
                  messages.
                </p>
              )}
              {['verify-email', 'reset-password'].includes(mode) && !token ? (
                <ErrorBox error="Open the link from your email to continue." />
              ) : (
                <Button type="submit" disabled={form.formState.isSubmitting}>
                  {mode === 'login'
                    ? 'Log in'
                    : mode === 'register'
                      ? 'Create account'
                      : mode === 'forgot-password'
                        ? 'Send reset link'
                        : mode === 'verify-email'
                          ? 'Verify email'
                          : 'Save password'}{' '}
                  <ArrowRight size={15} />
                </Button>
              )}
              {mode === 'login' && (
                <div className="action-row">
                  <Link className="text-link" to="/forgot-password">
                    Forgot password?
                  </Link>
                  <Link
                    className="text-link"
                    to="/register"
                    state={location.state}
                  >
                    Create an account
                  </Link>
                </div>
              )}
              {mode === 'register' && (
                <p>
                  Already registered?{' '}
                  <Link
                    className="text-link"
                    to="/login"
                    state={location.state}
                  >
                    Log in
                  </Link>
                </p>
              )}
            </>
          )}
        </form>
      </div>
    </>
  )
}
export function Contact() {
  const form = useForm()
  const [error, setError] = useState('')
  const [reference, setReference] = useState('')
  const settings = useData('/settings', { preview: true })
  async function submit(values) {
    setError('')
    try {
      const result = await request('post', '/enquiries', values)
      setReference(result.reference)
      form.reset()
      toast('Enquiry submitted.')
    } catch (error) {
      setError(message(error))
    }
  }
  return (
    <>
      <Meta title="Contact us" />
      <Intro
        kicker="GET IN TOUCH"
        title="Let’s talk about your stay."
        description="Ask about availability, room types, visits or an existing booking."
      />
      <section className="container section form-shell">
        <form
          className="panel form-panel"
          onSubmit={form.handleSubmit(submit)}
          noValidate
        >
          <h2>Send an enquiry</h2>
          <ErrorBox error={error} />
          {reference && (
            <p role="status">
              Your enquiry was received. Reference {reference}.
            </p>
          )}
          <Field
            label="Full name"
            name="name"
            form={form}
            rules={commonNameRules}
          />
          <Field
            label="Email address"
            name="email"
            form={form}
            type="email"
            rules={emailRules}
          />
          <Field
            label="Mobile (optional)"
            name="phone"
            type="tel"
            form={form}
            rules={{ pattern: phoneRules.pattern }}
          />
          <Field
            label="Subject"
            name="subject"
            form={form}
            rules={{ required, maxLength: 160 }}
          />
          <Field
            label="Message"
            name="message"
            type="textarea"
            form={form}
            rules={{
              required,
              minLength: {
                value: 5,
                message: 'Enter at least five characters.',
              },
              maxLength: 2000,
            }}
          />
          <Button type="submit" disabled={form.formState.isSubmitting}>
            Send enquiry <ArrowRight size={16} />
          </Button>
        </form>
        <aside className="panel stack">
          <h3>{brand} Pune</h3>
          <p className="inline">
            <MapPin size={17} />{' '}
            {settings.data?.address || 'Pune, Maharashtra, India'}
          </p>
          {settings.data?.contactEmail && (
            <a
              className="text-link"
              href={'mailto:' + settings.data.contactEmail}
            >
              <Mail size={16} />
              {settings.data.contactEmail}
            </a>
          )}
          {settings.data?.contactPhone && (
            <a className="text-link" href={'tel:' + settings.data.contactPhone}>
              <Phone size={16} />
              {settings.data.contactPhone}
            </a>
          )}
          <p>Want to see a room in person?</p>
          <Button to="/schedule-visit" variant="outline">
            <CalendarDays size={15} /> Schedule a visit
          </Button>
        </aside>
      </section>
    </>
  )
}
export function Visit() {
  const [params] = useSearchParams()
  const user = useSelector((state) => state.auth.user)
  const properties = useData('/properties?limit=24', { preview: true })
  const form = useForm({
    defaultValues: {
      property: params.get('property') || '',
      name: user?.name || '',
      email: user?.email || '',
      phone: user?.phone || '',
      visitors: 1,
    },
  })
  const property = form.watch('property'),
    date = form.watch('date')
  const slots = useData(
    property && date && !properties.demo
      ? '/visits/slots?' + new URLSearchParams({ property, date })
      : null,
  )
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  async function submit(values) {
    setError('')
    try {
      const result = await request('post', '/visits', values)
      setResult(result)
      toast('Visit request submitted.')
    } catch (error) {
      setError(message(error))
    }
  }
  return (
    <>
      <Meta title="Schedule a visit" />
      <Intro
        kicker="THE PROPERTY TOUR"
        title="Come see your next home."
        description="Choose a Pune property and tell us when you’d like to visit."
      />
      <div className="container section form-shell">
        {result ? (
          <div className="panel stack">
            <h2>Visit requested</h2>
            <p role="status">
              Status: {label(result.visit.status)}. Reference {result.visit._id}
              .
            </p>
            <p>
              {result.emailSent
                ? 'We sent a copy to your email.'
                : 'Keep your reference for future enquiries.'}
            </p>
            {user && (
              <Button to="/dashboard/bookings">
                Track your visit <ArrowRight size={16} />
              </Button>
            )}
            <Button variant="outline" onClick={() => setResult(null)}>
              Schedule another visit
            </Button>
          </div>
        ) : (
          <form
            className="panel form-panel"
            onSubmit={form.handleSubmit(submit)}
            noValidate
          >
            <h2>Choose a visit time</h2>
            <ErrorBox error={error || properties.error || slots.error} />
            {properties.demo && (
              <p className="caption">
                Demo properties are visible. Visit requests require a running
                database and API.
              </p>
            )}
            <Field
              label="Property"
              name="property"
              type="select"
              form={form}
              value={property || ''}
              rules={{ required }}
              onChange={(event) => {
                form.setValue('property', event.target.value)
                form.setValue('slot', '')
              }}
            >
              <option value="">Select a property</option>
              {properties.data?.items.map((item) => (
                <option key={item._id} value={item._id}>
                  {item.name} · {item.locality}
                </option>
              ))}
            </Field>
            <div className="pair">
              <Field
                label="Preferred date"
                name="date"
                type="date"
                form={form}
                min={today()}
                rules={{
                  required,
                  validate: (value) =>
                    value >= today() || 'Choose today or a later date.',
                }}
                onChange={(event) => {
                  form.setValue('date', event.target.value)
                  form.setValue('slot', '')
                }}
              />
              <Field
                label="Available time (IST)"
                name="slot"
                type="select"
                form={form}
                rules={{ required }}
              >
                <option value="">
                  {slots.loading ? 'Loading…' : 'Select a time'}
                </option>
                {slots.data?.map((slot) => (
                  <option key={slot}>{slot}</option>
                ))}
              </Field>
            </div>
            <Field
              label="Full name"
              name="name"
              form={form}
              rules={commonNameRules}
            />
            <Field
              label="Email address"
              name="email"
              type="email"
              form={form}
              rules={emailRules}
            />
            <Field
              label="Mobile number"
              name="phone"
              type="tel"
              form={form}
              rules={phoneRules}
            />
            <Field
              label="Number of visitors"
              name="visitors"
              type="number"
              form={form}
              min={1}
              max={8}
              rules={{
                required,
                min: { value: 1, message: 'At least one visitor.' },
                max: { value: 8, message: 'Up to eight visitors.' },
                valueAsNumber: true,
              }}
            />
            <Field
              label="Additional requirements (optional)"
              name="requirements"
              type="textarea"
              form={form}
              rules={{ maxLength: 1000 }}
            />
            <Button
              type="submit"
              disabled={form.formState.isSubmitting || properties.demo}
            >
              Request visit <ArrowRight size={16} />
            </Button>
          </form>
        )}
        <aside className="panel stack">
          <h3>Before you visit</h3>
          <p>
            Bring a photo ID and wait for the host to approve your request. A
            property visit is free.
          </p>
          <p>Signed-in customers can track their visit in My Bookings.</p>
          <Link to="/properties" className="text-link">
            Browse properties <ArrowRight size={15} />
          </Link>
        </aside>
      </div>
    </>
  )
}
let razorScript
function loadCheckout() {
  if (window.Razorpay) return Promise.resolve()
  razorScript ||= new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = 'https://checkout.razorpay.com/v1/checkout.js'
    script.onload = resolve
    script.onerror = () => {
      script.remove()
      razorScript = null
      reject(Error('Could not load Razorpay checkout. Try again.'))
    }
    document.head.appendChild(script)
  })
  return razorScript
}
export async function pay(values, user) {
  const order = await request('post', '/payments/create-order', values)
  if (order.mock) {
    const accepted = window.confirm(
      'Development mock payment for ' +
        money(order.amount) +
        '. No money will be charged.',
    )
    if (!accepted) return null
    return request('post', '/payments/verify', {
      payment: order.id,
      mock: true,
    })
  }
  await loadCheckout()
  return new Promise((resolve, reject) => {
    const checkout = new window.Razorpay({
      key: order.keyId,
      order_id: order.orderId,
      amount: order.amount,
      currency: order.currency,
      name: brand,
      prefill: { name: user?.name, email: user?.email, contact: user?.phone },
      theme: { color: '#163D35' },
      modal: { ondismiss: () => resolve(null) },
      handler: (response) =>
        request('post', '/payments/verify', {
          payment: order.id,
          ...response,
        }).then(resolve, reject),
    })
    checkout.on('payment.failed', (response) => {
      toast(
        response.error?.description || 'Payment failed. Please try again.',
        'error',
      )
    })
    checkout.open()
  })
}
export function Booking() {
  const { propertyId } = useParams()
  const [params] = useSearchParams()
  const user = useSelector((state) => state.auth.user)
  const form = useForm({
    defaultValues: {
      room: params.get('room') || '',
      start: params.get('moveIn') || today(),
      months: 1,
      duration: 'months',
      contactName: user?.name || '',
      phone: user?.phone || '',
      bed: '',
    },
  })
  const rooms = useData('/properties/' + propertyId + '/rooms')
  const roomId = form.watch('room'),
    start = form.watch('start'),
    count = Number(form.watch('months')),
    short = form.watch('duration') === 'nights'
  const end = stayEnd(start, count, short)
  const room = rooms.data?.find((item) => item._id === roomId)
  const offersNights = rooms.data?.[0]?.stayTypes?.includes('short')
  const beds = useData(
    roomId && start && end && count <= (short ? 29 : 24)
      ? '/rooms/' +
          roomId +
          '/availability?' +
          new URLSearchParams({ start, end })
      : null,
  )
  const [booking, setBooking] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const navigate = useNavigate()
  async function submit(values) {
    setError('')
    try {
      const { bed, duration, months, ...rest } = values
      const reserved = await request('post', '/bookings', {
        ...rest,
        property: propertyId,
        ...(bed ? { bed } : {}),
        ...(duration === 'nights' ? { nights: months } : { months }),
      })
      setBooking(reserved)
      toast('Room held for 20 minutes.')
    } catch (error) {
      setError(message(error))
      beds.reload()
    }
  }
  async function checkout() {
    setBusy(true)
    setError('')
    try {
      const result = await pay({ booking: booking._id }, user)
      if (result) {
        toast('Payment status: ' + label(result.status))
        navigate('/dashboard/bookings')
      }
    } catch (error) {
      setError(message(error))
    } finally {
      setBusy(false)
    }
  }
  const rent = room
    ? short
      ? Math.ceil((room.rentPaise * (count || 1)) / 30)
      : room.rentPaise
    : 0
  const deposit = room?.depositPaise || 0,
    fee = room?.feePaise || 0
  return (
    <>
      <Meta title="Book a room" />
      <Intro
        kicker="RESERVATION"
        title="Plan your move-in."
        description="Choose your room and dates to see the cost and hold a bed."
      />
      <section className="container section form-shell">
        {booking ? (
          <div className="panel stack">
            <h2>Your room is on hold</h2>
            <ErrorBox error={error} />
            <p>
              Reference {booking._id}. Your hold expires at{' '}
              {new Date(booking.holdExpires).toLocaleTimeString('en-IN', {
                hour: '2-digit',
                minute: '2-digit',
              })}
              .
            </p>
            <p>
              Stay: {stayDuration(booking)} · {booking.start.slice(0, 10)} to{' '}
              {booking.end.slice(0, 10)}.
            </p>
            <p>Confirmation email address: {user.email}</p>
            <p>Due now {money(booking.totalPaise)}.</p>
            <div className="action-row">
              <Button onClick={checkout} disabled={busy}>
                Pay securely
              </Button>
              <Button to="/dashboard/bookings" variant="outline">
                View submitted request
              </Button>
            </div>
          </div>
        ) : (
          <form
            className="panel form-panel"
            onSubmit={form.handleSubmit(submit)}
            noValidate
          >
            <h2>Room and resident details</h2>
            {rooms.data?.[0]?.previewInventory && (
              <p className="caption">
                This local preview uses sample room availability.
              </p>
            )}
            <ErrorBox
              error={error || rooms.error || beds.error}
              retry={rooms.error ? rooms.reload : undefined}
            />
            {rooms.loading && <Skeleton count={1} />}
            {!rooms.loading && !rooms.error && !rooms.data?.length && (
              <Empty title="No active rooms">
                <Button to="/properties" variant="outline">
                  Explore properties
                </Button>
              </Empty>
            )}
            <Field
              label="Room configuration"
              name="room"
              type="select"
              form={form}
              value={roomId}
              rules={{ required }}
              onChange={(event) => {
                form.setValue('room', event.target.value)
                form.setValue('bed', '')
              }}
            >
              <option value="">Choose a room</option>
              {rooms.data?.map((item) => (
                <option value={item._id} key={item._id}>
                  {roomName(item)} · {money(item.rentPaise)}/month
                  {item.capacity > 1 && ' per bed'}
                  {item.mealsIncluded && ' with food'}
                </option>
              ))}
            </Field>
            <div className="pair">
              <Field
                label="Move-in date"
                name="start"
                type="date"
                form={form}
                rules={{ required }}
                min={today()}
              />
              <Field
                label="Stay unit"
                name="duration"
                type="select"
                form={form}
              >
                <option value="months">Months</option>
                {offersNights && <option value="nights">Nights</option>}
              </Field>
            </div>
            <Field
              label={short ? 'Number of nights' : 'Number of months'}
              name="months"
              type="number"
              form={form}
              rules={{
                required,
                valueAsNumber: true,
                min: {
                  value: 1,
                  message: 'Choose a duration of at least one.',
                },
                max: {
                  value: short ? 29 : 24,
                  message: 'Choose a shorter stay.',
                },
              }}
              min={1}
              max={short ? 29 : 24}
            />
            <Field label="Bed preference" name="bed" type="select" form={form}>
              <option value="">Any available bed</option>
              {beds.data?.beds.map((bed) => (
                <option value={bed._id} key={bed._id}>
                  Bed {bed.number}
                </option>
              ))}
            </Field>
            {beds.data && (
              <p>
                {beds.data.beds.length} beds available for {start} to {end}.
              </p>
            )}
            <Field
              label="Full name"
              name="contactName"
              form={form}
              rules={commonNameRules}
            />
            <Field
              label="Mobile number"
              name="phone"
              type="tel"
              form={form}
              rules={phoneRules}
            />
            <label className="checkbox-row">
              <input
                type="checkbox"
                {...form.register('terms', {
                  required: 'Confirm that you have read the terms.',
                })}
              />{' '}
              <span>
                I’ve read the{' '}
                <Link className="text-link" to="/terms" target="_blank">
                  terms and conditions
                </Link>
                .
              </span>
            </label>
            {form.formState.errors.terms && (
              <ErrorBox error={form.formState.errors.terms.message} />
            )}
            <Button
              type="submit"
              disabled={form.formState.isSubmitting || !beds.data?.beds.length}
            >
              Hold this room <ArrowRight size={16} />
            </Button>
          </form>
        )}
        <aside className="panel stack">
          <h3>Cost summary</h3>
          <dl className="costs">
            <div>
              <dt>
                {short ? 'Rent for selected nights' : 'First month’s rent'}
              </dt>
              <dd>{money(rent)}</dd>
            </div>
            <div>
              <dt>Security deposit</dt>
              <dd>{money(deposit)}</dd>
            </div>
            <div>
              <dt>Fees</dt>
              <dd>{money(fee)}</dd>
            </div>
            <div>
              <dt>Estimated due</dt>
              <dd>{money(rent + deposit + fee)}</dd>
            </div>
          </dl>
          <p className="inline">
            <Info size={16} /> The server confirms the price and availability
            before payment.
          </p>
        </aside>
      </section>
    </>
  )
}
