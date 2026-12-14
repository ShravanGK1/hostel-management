import { useState } from 'react'
import {
  NavLink,
  Navigate,
  Outlet,
  useLocation,
  useNavigate,
} from 'react-router-dom'
import { useDispatch, useSelector } from 'react-redux'
import { useForm } from 'react-hook-form'
import {
  ArrowRight,
  BarChart3,
  BedDouble,
  Bell,
  CalendarDays,
  CreditCard,
  Folder,
  House,
  LayoutDashboard,
  LogOut,
  Mail,
  Users,
  UserRound,
  Wrench,
} from 'lucide-react'
import { api, message, request, setUser, toast, useData } from './api'
import { label, money, roomName } from './catalog'
import { stayDuration } from './stay-dates'
import { portalAccess } from './access'
import { Button, Empty, ErrorBox, Meta, Skeleton } from './ui'
import { Field, pay, passwordRules, phoneRules, required } from './Forms'

export const residentLinks = [
  ['Overview', '', LayoutDashboard],
  ['My bookings', 'bookings', CalendarDays],
  ['Payments', 'payments', CreditCard],
  ['Service requests', 'services', Wrench],
  ['Profile', 'profile', UserRound],
]
export const adminLinks = [
  ['Overview', '', LayoutDashboard],
  ['Properties', 'properties', House],
  ['Rooms and beds', 'rooms', BedDouble],
  ['Bookings', 'bookings', CalendarDays],
  ['Residents', 'residents', Users],
  ['Payments', 'payments', CreditCard],
  ['Enquiries and visits', 'enquiries', Mail],
  ['Service requests', 'services', Wrench],
  ['Content and reviews', 'content', Folder],
  ['Analytics', 'analytics', BarChart3],
]
export const dateText = (value) =>
  value
    ? new Intl.DateTimeFormat('en-IN', {
        dateStyle: 'medium',
        timeZone: 'Asia/Kolkata',
      }).format(new Date(value))
    : '—'
export function Status({ value }) {
  return <span className="status">{label(value)}</span>
}
export function Gate({ staff = false }) {
  const { user, loading } = useSelector((state) => state.auth)
  const location = useLocation()
  const access = portalAccess({ user, loading }, staff)
  if (access === 'loading')
    return (
      <div className="container section">
        <Skeleton count={1} />
      </div>
    )
  if (access === 'login')
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: location.pathname + location.search }}
      />
    )
  if (access === 'resident') return <Navigate to="/dashboard" replace />
  return <Outlet />
}
export function PortalLayout({ admin = false }) {
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const user = useSelector((state) => state.auth.user)
  const root = admin ? '/admin' : '/dashboard'
  const links = admin ? adminLinks : residentLinks
  const [error, setError] = useState('')
  async function logout() {
    try {
      await request('post', '/auth/logout')
      dispatch(setUser(null))
      navigate('/')
      toast('Signed out.')
    } catch (error) {
      setError(message(error))
    }
  }
  return (
    <section className="container section portal">
      <aside className="panel stack">
        <h3>{admin ? 'Management' : 'Resident portal'}</h3>
        <p className="caption">
          {user.name} · {label(user.role)}
        </p>
        <nav
          className="portal-nav"
          aria-label={admin ? 'Management menu' : 'Resident menu'}
        >
          {links.map(([name, path, Icon]) => (
            <NavLink
              key={name}
              to={root + (path ? '/' + path : '')}
              end={!path}
            >
              <Icon size={17} />
              {name}
            </NavLink>
          ))}
          <button onClick={logout}>
            <LogOut size={17} /> Sign out
          </button>
        </nav>
        <ErrorBox error={error} />
      </aside>
      <div className="portal-content">
        <Outlet />
      </div>
    </section>
  )
}
export function PortalTitle({ title, description }) {
  return (
    <>
      <Meta title={title} />
      <div className="stack">
        <h1 style={{ fontSize: 'clamp(2rem,5vw,3.55rem)' }}>{title}</h1>
        {description && <p>{description}</p>}
      </div>
    </>
  )
}
export function Table({ items = [], columns, empty = 'No records yet.' }) {
  if (!items.length) return <Empty title={empty} />
  return (
    <div className="panel table-scroll">
      <table>
        <thead>
          <tr>
            {columns.map(([title]) => (
              <th scope="col" key={title}>
                {title}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={item._id}>
              {columns.map(([title, render]) => (
                <td key={title}>
                  {typeof render === 'function'
                    ? render(item)
                    : (item[render] ?? '—')}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
export function RecordPages({ state, page, setPage }) {
  if (!state.data || state.data.pages <= 1) return null
  return (
    <div className="pagination">
      <Button
        variant="outline"
        disabled={page <= 1}
        onClick={() => setPage(page - 1)}
      >
        Previous
      </Button>
      <span>
        Page {page} of {state.data.pages}
      </span>
      <Button
        variant="outline"
        disabled={page >= state.data.pages}
        onClick={() => setPage(page + 1)}
      >
        Next
      </Button>
    </div>
  )
}
export function useAction(reload) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('')
  const run = async (task, success = 'Changes saved.') => {
    setBusy(true)
    setError('')
    try {
      const result = await task()
      if (success) toast(success)
      reload?.()
      return { ok: true, result }
    } catch (error) {
      setError(message(error))
      return { ok: false }
    } finally {
      setBusy(false)
    }
  }
  return { busy, error, run, setError }
}
export async function download(path, name) {
  const response = await api.get(path, { responseType: 'blob' })
  const url = URL.createObjectURL(response.data)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = name
  anchor.click()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}
export function ResidentHome() {
  const state = useData('/dashboard')
  const action = useAction(state.reload)
  const {
    booking,
    invoice,
    services,
    notifications = [],
    announcements = [],
    events = [],
  } = state.data || {}
  return (
    <>
      <PortalTitle
        title="Your home"
        description="Keep track of your stay, invoices and service requests."
      />
      <ErrorBox
        error={state.error || action.error}
        retry={state.error ? state.reload : undefined}
      />
      {state.loading ? (
        <Skeleton count={2} />
      ) : (
        state.data && (
          <>
            <div className="metric-grid">
              <div className="panel">
                <p>Current accommodation</p>
                <strong>{booking?.property?.name || 'No active stay'}</strong>
                <p>
                  {booking?.room
                    ? 'Room ' +
                      booking.room.number +
                      ' · bed ' +
                      booking.bed?.number
                    : 'Explore available properties.'}
                </p>
              </div>
              <div className="panel">
                <p>Next rent payment</p>
                <strong>{invoice ? money(invoice.amountPaise) : '—'}</strong>
                <p>
                  {invoice
                    ? 'Due ' + dateText(invoice.dueAt)
                    : 'No invoices due'}
                </p>
              </div>
              <div className="panel">
                <p>Open service requests</p>
                <strong>{services}</strong>
                <Button to="/dashboard/services" variant="outline">
                  View services
                </Button>
              </div>
            </div>
            <div className="charts">
              <section className="panel stack">
                <h3>
                  <Bell size={17} style={{ display: 'inline' }} /> Notifications
                </h3>
                {notifications.length ? (
                  notifications.map((item) => (
                    <div key={item._id}>
                      <strong>{item.title}</strong>
                      <p>{item.message}</p>
                      {!item.read && (
                        <button
                          className="text-link"
                          disabled={action.busy}
                          onClick={() =>
                            action.run(
                              () =>
                                request(
                                  'patch',
                                  '/notifications/' + item._id + '/read',
                                  {},
                                ),
                              'Marked as read.',
                            )
                          }
                        >
                          Mark as read
                        </button>
                      )}
                    </div>
                  ))
                ) : (
                  <p>No notifications yet.</p>
                )}
              </section>
              <section className="panel stack">
                <h3>Community and announcements</h3>
                {announcements.map((item) => (
                  <div key={item._id}>
                    <strong>{item.title}</strong>
                    <p>{item.body}</p>
                  </div>
                ))}
                {events.map((item) => (
                  <div key={item._id}>
                    <strong>
                      {item.title} · {dateText(item.date)}
                    </strong>
                    <p>{item.body}</p>
                  </div>
                ))}
                {!announcements.length && !events.length && (
                  <p>No upcoming community events or announcements.</p>
                )}
              </section>
            </div>
            <Button
              to={booking ? '/dashboard/bookings' : '/properties'}
              variant="outline"
            >
              {booking ? 'View my bookings' : 'Explore properties'}{' '}
              <ArrowRight size={15} />
            </Button>
          </>
        )
      )}
    </>
  )
}
export function ResidentBookings() {
  const [page, setPage] = useState(1)
  const state = useData('/bookings/my-bookings?page=' + page)
  const visits = useData('/visits/my-visits')
  const action = useAction(state.reload)
  const user = useSelector((s) => s.auth.user)
  const [review, setReview] = useState(null)
  const form = useForm({ defaultValues: { rating: 5 } })
  return (
    <>
      <PortalTitle
        title="My bookings"
        description={
          'View confirmed dates and manage your reservations. Booking confirmations go to ' +
          user.email +
          '.'
        }
      />
      <ErrorBox error={state.error || visits.error || action.error} />
      {state.loading ? (
        <Skeleton count={1} />
      ) : (
        state.data && (
          <Table
            items={state.data.items}
            columns={[
              ['Property', (item) => item.property?.name],
              [
                'Dates',
                (item) => dateText(item.start) + ' – ' + dateText(item.end),
              ],
              ['Duration', stayDuration],
              ['Room', (item) => (item.room ? roomName(item.room) : '—')],
              ['Status', (item) => <Status value={item.status} />],
              [
                'Actions',
                (item) => (
                  <div className="action-row">
                    {['pending', 'payment_pending'].includes(item.status) && (
                      <>
                        <Button
                          type="button"
                          disabled={action.busy}
                          onClick={() =>
                            action.run(async () => {
                              const result = await pay(
                                { booking: item._id },
                                user,
                              )
                              if (result)
                                toast('Payment status: ' + label(result.status))
                            }, '')
                          }
                        >
                          Pay {money(item.totalPaise)}
                        </Button>
                        <button
                          className="text-link"
                          disabled={action.busy}
                          onClick={() => {
                            if (window.confirm('Cancel this reservation?'))
                              action.run(
                                () =>
                                  request(
                                    'patch',
                                    '/bookings/' + item._id + '/cancel',
                                    {},
                                  ),
                                'Reservation cancelled.',
                              )
                          }}
                        >
                          Cancel
                        </button>
                      </>
                    )}
                    {['checked_in', 'checked_out'].includes(item.status) && (
                      <button
                        className="text-link"
                        onClick={() => {
                          setReview(item)
                          form.reset({ rating: 5, comment: '' })
                        }}
                      >
                        Write a review
                      </button>
                    )}
                  </div>
                ),
              ],
            ]}
          />
        )
      )}
      <RecordPages state={state} page={page} setPage={setPage} />
      {review && (
        <form
          className="panel form-panel"
          onSubmit={form.handleSubmit(async (values) => {
            if (
              (
                await action.run(
                  () =>
                    request('post', '/reviews', {
                      ...values,
                      booking: review._id,
                    }),
                  'Review submitted for moderation.',
                )
              ).ok
            )
              setReview(null)
          })}
        >
          <h3>Review {review.property?.name}</h3>
          <Field
            form={form}
            name="rating"
            label="Rating (1–5)"
            type="number"
            min={1}
            max={5}
            rules={{ required, valueAsNumber: true, min: 1, max: 5 }}
          />
          <Field
            form={form}
            name="comment"
            label="Review"
            type="textarea"
            rules={{ required, maxLength: 2000 }}
          />
          <div className="action-row">
            <Button type="submit" disabled={action.busy}>
              Submit review
            </Button>
            <Button
              variant="outline"
              type="button"
              onClick={() => setReview(null)}
            >
              Close
            </Button>
          </div>
        </form>
      )}
      <h2 style={{ fontSize: '1.8rem' }}>Property visits</h2>
      {visits.loading ? (
        <Skeleton count={1} />
      ) : (
        visits.data && (
          <Table
            items={visits.data.items}
            columns={[
              ['Property', (item) => item.property?.name],
              ['Date', (item) => dateText(item.date)],
              ['Time', 'slot'],
              ['Status', (item) => <Status value={item.status} />],
              ['Host note', 'note'],
            ]}
          />
        )
      )}
      <Button to="/schedule-visit" variant="outline">
        Schedule a visit
      </Button>
    </>
  )
}
export function ResidentPayments() {
  const [page, setPage] = useState(1)
  const state = useData('/payments/history?page=' + page)
  const action = useAction(state.reload)
  const user = useSelector((s) => s.auth.user)
  return (
    <>
      <PortalTitle
        title="Payments"
        description="View rent invoices, pay balances and download receipts."
      />
      <ErrorBox error={state.error || action.error} />
      {state.loading ? (
        <Skeleton count={1} />
      ) : (
        state.data && (
          <>
            <h2 style={{ fontSize: '1.8rem' }}>Rent invoices</h2>
            <Table
              items={state.data.invoices}
              columns={[
                ['Property', (item) => item.property?.name],
                ['Due', (item) => dateText(item.dueAt)],
                ['Amount', (item) => money(item.amountPaise)],
                ['Status', (item) => <Status value={item.status} />],
                [
                  'Action',
                  (item) =>
                    item.status === 'due' && (
                      <Button
                        disabled={action.busy}
                        onClick={() =>
                          action.run(async () => {
                            const result = await pay(
                              { invoice: item._id },
                              user,
                            )
                            if (result)
                              toast('Payment status: ' + label(result.status))
                          }, '')
                        }
                      >
                        Pay rent
                      </Button>
                    ),
                ],
              ]}
            />
            <h2 style={{ fontSize: '1.8rem' }}>Payment history</h2>
            <Table
              items={state.data.items}
              columns={[
                ['Property', (item) => item.property?.name],
                ['Paid on', (item) => dateText(item.paidAt)],
                ['Amount', (item) => money(item.amountPaise)],
                ['Status', (item) => <Status value={item.status} />],
                [
                  'Receipt',
                  (item) =>
                    ['paid', 'refunded'].includes(item.status) && (
                      <button
                        className="text-link"
                        onClick={() =>
                          action.run(
                            () =>
                              download(
                                '/payments/' + item._id + '/receipt',
                                'payment-receipt.pdf',
                              ),
                            '',
                          )
                        }
                      >
                        Download PDF
                      </button>
                    ),
                ],
              ]}
            />
            <RecordPages state={state} page={page} setPage={setPage} />
          </>
        )
      )}
    </>
  )
}
export function ResidentServices() {
  const [page, setPage] = useState(1)
  const state = useData('/services/my-requests?page=' + page)
  const action = useAction(state.reload)
  const form = useForm()
  return (
    <>
      <PortalTitle
        title="Service requests"
        description="Ask the property team for help with your room or stay."
      />
      <ErrorBox error={state.error || action.error} />
      <form
        className="panel form-panel"
        onSubmit={form.handleSubmit(async (values) => {
          if (
            (
              await action.run(
                () => request('post', '/services', values),
                'Service request created.',
              )
            ).ok
          )
            form.reset()
        })}
      >
        <h3>New request</h3>
        <Field
          form={form}
          label="Request type"
          name="category"
          type="select"
          rules={{ required }}
        >
          {[
            'maintenance',
            'housekeeping',
            'laundry',
            'room_change',
            'move_out',
            'management',
          ].map((value) => (
            <option key={value} value={value}>
              {label(value)}
            </option>
          ))}
        </Field>
        <Field
          form={form}
          label="Subject"
          name="subject"
          rules={{ required, maxLength: 160 }}
        />
        <Field
          form={form}
          name="description"
          label="Description"
          type="textarea"
          rules={{ required, maxLength: 2000 }}
        />
        <Button type="submit" disabled={action.busy}>
          Submit request
        </Button>
      </form>
      {state.loading ? (
        <Skeleton count={1} />
      ) : (
        state.data && (
          <Table
            items={state.data.items}
            columns={[
              ['Subject', 'subject'],
              ['Type', (item) => label(item.category)],
              ['Created', (item) => dateText(item.createdAt)],
              ['Status', (item) => <Status value={item.status} />],
              ['Latest update', (item) => item.history?.at(-1)?.note || '—'],
            ]}
          />
        )
      )}
      <RecordPages state={state} page={page} setPage={setPage} />
    </>
  )
}
export function Profile() {
  const user = useSelector((s) => s.auth.user)
  const dispatch = useDispatch()
  const form = useForm({
    defaultValues: { name: user.name, phone: user.phone },
  })
  const passwordForm = useForm()
  const action = useAction()
  return (
    <>
      <PortalTitle
        title="Profile"
        description="Update contact information and account security."
      />
      <ErrorBox error={action.error} />
      <form
        className="panel form-panel"
        onSubmit={form.handleSubmit((values) =>
          action.run(async () => {
            const data = await request('patch', '/auth/profile', values)
            dispatch(setUser(data.user))
          }),
        )}
      >
        <h3>Contact information</h3>
        <p>
          {user.email} ·{' '}
          {user.emailVerified ? 'Verified' : 'Awaiting verification'}
        </p>
        <Field
          form={form}
          name="name"
          label="Full name"
          rules={{ required, minLength: 2, maxLength: 120 }}
        />
        <Field
          form={form}
          name="phone"
          label="Mobile number"
          type="tel"
          rules={{ pattern: phoneRules.pattern }}
        />
        <div className="action-row">
          <Button type="submit" disabled={action.busy}>
            Save profile
          </Button>
          {!user.emailVerified && (
            <Button
              type="button"
              variant="outline"
              disabled={action.busy}
              onClick={() =>
                action.run(
                  () => request('post', '/auth/resend-verification', {}),
                  'Verification email sent.',
                )
              }
            >
              Resend verification email
            </Button>
          )}
        </div>
      </form>
      <form
        className="panel form-panel"
        onSubmit={passwordForm.handleSubmit(async (values) => {
          const result = await action.run(
            () => request('post', '/auth/change-password', values),
            'Password updated.',
          )
          if (result.ok) passwordForm.reset()
        })}
      >
        <h3>Change password</h3>
        <Field
          form={passwordForm}
          name="currentPassword"
          label="Current password"
          type="password"
          rules={passwordRules}
        />
        <Field
          form={passwordForm}
          name="password"
          label="New password"
          type="password"
          rules={passwordRules}
        />
        <Button type="submit" disabled={action.busy}>
          Change password
        </Button>
      </form>
    </>
  )
}
