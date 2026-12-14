import { useState } from 'react'
import { useSelector } from 'react-redux'
import { useForm } from 'react-hook-form'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Download, Pencil, Plus } from 'lucide-react'
import { request, useData } from './api'
import { label, money, roomName, today } from './catalog'
import { stayDuration } from './stay-dates'
import { Button, Empty, ErrorBox, Skeleton } from './ui'
import { Field } from './Forms'
import {
  dateText,
  download,
  PortalTitle,
  RecordPages,
  Status,
  Table,
  useAction,
} from './Portal'

const chartColors = [
  '#163d35',
  '#c49a5a',
  '#739180',
  '#a8a67d',
  '#d3bc9e',
  '#618280',
]
const chartItems = [
  ['Monthly revenue', 'revenue', 'line', true],
  ['Occupancy by property', 'occupancy', 'bar'],
  ['Booking trends', 'trends', 'line'],
  ['Room distribution', 'rooms', 'pie'],
  ['Property revenue this month', 'propertyRevenue', 'bar', true],
  ['Service requests by type', 'services', 'bar'],
]
function Chart({ rows, title, kind, paise }) {
  const chartData = rows.map((row) => ({
    name:
      kind === 'pie' ? label(row._id) : String(row._id).replaceAll('_', ' '),
    value: paise ? row.value / 100 : row.value,
  }))
  return (
    <section className="panel">
      <h3>{title}</h3>
      {chartData.length ? (
        <ResponsiveContainer width="100%" height={210} minWidth={0}>
          {kind === 'line' ? (
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 4" />
              <XAxis dataKey="name" tick={{ fontSize: 10 }} />
              <YAxis tick={{ fontSize: 10 }} width={61} />
              <Tooltip
                formatter={(value) => (paise ? money(value * 100) : value)}
              />
              <Line
                dataKey="value"
                name={title}
                stroke="#163d35"
                strokeWidth={2}
              />
            </LineChart>
          ) : kind === 'pie' ? (
            <PieChart>
              <Pie
                data={chartData}
                dataKey="value"
                nameKey="name"
                outerRadius={70}
                label
              >
                {chartData.map((row, i) => (
                  <Cell
                    key={row.name}
                    fill={chartColors[i % chartColors.length]}
                  />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          ) : (
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 4" />
              <XAxis
                dataKey="name"
                tick={{ fontSize: 9 }}
                interval="preserveStartEnd"
              />
              <YAxis tick={{ fontSize: 10 }} width={61} />
              <Tooltip
                formatter={(value) =>
                  paise
                    ? money(value * 100)
                    : title.startsWith('Occupancy')
                      ? value + '%'
                      : value
                }
              />
              <Bar
                dataKey="value"
                name={title}
                fill="#456b5c"
                maxBarSize={36}
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          )}
        </ResponsiveContainer>
      ) : (
        <p>No data to chart yet.</p>
      )}
    </section>
  )
}
export function Analytics({ overview = false }) {
  const state = useData('/admin/' + (overview ? 'dashboard' : 'analytics'))
  return (
    <>
      <PortalTitle
        title={overview ? 'Management overview' : 'Analytics'}
        description={
          overview
            ? 'Monitor occupancy, revenue, check-ins and daily operations.'
            : 'Explore booking trends, room distribution and property performance.'
        }
      />
      <ErrorBox error={state.error} retry={state.reload} />
      {state.loading ? (
        <Skeleton count={2} />
      ) : (
        state.data && (
          <>
            <div className="metric-grid">
              {Object.entries(state.data.metrics).map(([key, value]) => (
                <div className="panel" key={key}>
                  <p>
                    {key
                      .replace(/([A-Z])/g, ' $1')
                      .replace(/Paise|Percent/, '')
                      .trim()
                      .replace(/^./, (letter) => letter.toUpperCase())}
                  </p>
                  <strong>
                    {key.endsWith('Paise')
                      ? money(value)
                      : key.endsWith('Percent')
                        ? value + '%'
                        : value}
                  </strong>
                </div>
              ))}
            </div>
            <div className="charts">
              {chartItems.map(([title, key, kind, paise]) => (
                <Chart
                  key={key}
                  title={title}
                  kind={kind}
                  paise={paise}
                  rows={state.data.charts[key] || []}
                />
              ))}
            </div>
          </>
        )
      )}
    </>
  )
}
const options = (values) => values.map((value) => [String(value), label(value)])
const fieldConfigs = {
  properties: [
    ['name', 'Property name', 'text', true],
    ['slug', 'URL slug', 'text', true],
    ['city', 'City', 'text', true],
    ['locality', 'Locality', 'text', true],
    ['address', 'Street address'],
    ['mapUrl', 'Google Maps link'],
    ['description', 'Description', 'textarea', true],
    [
      'type',
      'Stay type',
      'select',
      true,
      options(['coliving', 'student', 'professional']),
    ],
    ['gender', 'Household', 'select', true, options(['coed', 'boys', 'girls'])],
    ['rentPaise', 'Starting monthly rent (₹)', 'rupees', true],
    ['depositPaise', 'Deposit (₹)', 'rupees', true],
    ['feePaise', 'Fees (₹)', 'rupees'],
    ['occupancy', 'Occupancy options (comma-separated numbers)', 'numbers'],
    ['amenities', 'Amenities (comma-separated)', 'array'],
    ['stayTypes', 'Lengths offered (short, long)', 'array'],
    ['coordinates', 'Latitude, longitude', 'numbers'],
    ['images', 'Image URLs (one per line)', 'images'],
    ['meals', 'Meals and dining', 'textarea'],
    ['rules', 'House rules (one per line)', 'lines'],
    ['policy', 'Check-in and checkout', 'textarea'],
    ['nearby', 'Nearby landmarks (one per line)', 'lines'],
    ['published', 'Published', 'checkbox'],
    ['previewInventory', 'Preview inventory', 'checkbox'],
    ['featured', 'Featured', 'checkbox'],
    ['airConditioned', 'Air conditioning', 'checkbox'],
    ['attachedBathroom', 'Attached bathroom', 'checkbox'],
  ],
  rooms: [
    ['property', 'Property', 'property', true],
    ['number', 'Room number', 'text', true],
    ['name', 'Room type name'],
    ['capacity', 'Bed capacity', 'select', true, options([1, 2, 3])],
    ['rentPaise', 'Monthly rent (₹)', 'rupees', true],
    ['depositPaise', 'Deposit (₹)', 'rupees', true],
    ['feePaise', 'Fees (₹)', 'rupees'],
    ['airConditioned', 'Air conditioning', 'checkbox'],
    ['attachedBathroom', 'Attached bathroom', 'checkbox'],
    ['mealsIncluded', 'Food included', 'checkbox'],
    ['maintenance', 'Under maintenance', 'checkbox'],
  ],
  faqs: [
    ['question', 'Question', 'text', true],
    ['answer', 'Answer', 'textarea', true],
    ['order', 'Display order', 'number'],
    ['published', 'Published', 'checkbox'],
  ],
  gallery: [
    ['title', 'Image title', 'text', true],
    ['url', 'Image URL', 'image', true],
    [
      'category',
      'Category',
      'select',
      true,
      [
        'Rooms',
        'Bathrooms',
        'Dining',
        'Study spaces',
        'Fitness',
        'Community events',
        'Exteriors',
        'Common spaces',
        'Facilities',
      ].map((value) => [value, value]),
    ],
    ['published', 'Published', 'checkbox'],
  ],
  amenities: [
    ['name', 'Amenity name', 'text', true],
    ['description', 'Description', 'textarea', true],
  ],
  announcements: [
    ['property', 'Property (optional)', 'property'],
    ['title', 'Title', 'text', true],
    ['body', 'Announcement', 'textarea', true],
    ['published', 'Published', 'checkbox'],
  ],
  events: [
    ['property', 'Property (optional)', 'property'],
    ['title', 'Title', 'text', true],
    ['body', 'Details', 'textarea', true],
    ['date', 'Event date', 'date', true],
    ['published', 'Published', 'checkbox'],
  ],
  testimonials: [
    ['name', 'Resident name', 'text', true],
    ['quote', 'Quote', 'textarea', true],
    ['published', 'Published', 'checkbox'],
  ],
  settings: [
    [
      'key',
      'Setting',
      'select',
      true,
      [
        ['contactEmail', 'Contact email'],
        ['contactPhone', 'Contact phone'],
        ['whatsapp', 'WhatsApp number'],
        ['address', 'Business address'],
      ],
    ],
    ['value', 'Value', 'text', true],
  ],
}
const initial = {
  city: 'Pune',
  type: 'coliving',
  gender: 'coed',
  stayTypes: 'long',
  occupancy: '1, 2',
  published: true,
  capacity: '1',
  category: 'Rooms',
}
function formValue(item, key, kind) {
  if (!item) return initial[key] ?? (kind === 'checkbox' ? false : '')
  const value = item[key]
  if (kind === 'rupees') return value === undefined ? '' : value / 100
  if (kind === 'property') return value?._id || value || ''
  if (kind === 'date') return value?.slice(0, 10) || ''
  if (Array.isArray(value))
    return value.join(['lines', 'images'].includes(kind) ? '\n' : ', ')
  return value ?? (kind === 'checkbox' ? false : '')
}
function editorPayload(values, fields) {
  const payload = {}
  for (const [name, , kind] of fields) {
    const value = values[name]
    if (value === undefined) continue
    if (kind === 'property' && !value) continue
    if (kind === 'checkbox') payload[name] = !!value
    else if (kind === 'rupees')
      payload[name] = Math.round(Number(value || 0) * 100)
    else if (
      kind === 'numbers' ||
      kind === 'array' ||
      kind === 'lines' ||
      kind === 'images'
    ) {
      const parts = String(value || '')
        .split(['lines', 'images'].includes(kind) ? /\r?\n/ : ',')
        .map((part) => part.trim())
        .filter(Boolean)
      payload[name] = kind === 'numbers' ? parts.map(Number) : parts
    } else if (kind === 'number' || name === 'capacity')
      payload[name] = Number(value || 0)
    else payload[name] = value
  }
  return payload
}
function RecordEditor({ resource, item, onClose, onSave, action }) {
  const role = useSelector((state) => state.auth.user.role)
  const fields = fieldConfigs[resource].filter(
    ([key]) => !(resource === 'rooms' && item && key === 'property'),
  )
  const properties = useData(
    fields.some((field) => field[2] === 'property')
      ? '/admin/properties?limit=100'
      : null,
  )
  const form = useForm({
    defaultValues: Object.fromEntries(
      fields.map(([name, , kind]) => [name, formValue(item, name, kind)]),
    ),
  })
  async function upload(file, name, kind) {
    const body = new FormData()
    body.append('image', file)
    const response = await action.run(
      () => request('post', '/admin/uploads', body),
      'Image uploaded.',
    )
    if (response.ok) {
      const current = form.getValues(name)
      form.setValue(
        name,
        kind === 'images' && current
          ? current + '\n' + response.result.url
          : response.result.url,
      )
    }
  }
  return (
    <form
      className="panel form-panel"
      onSubmit={form.handleSubmit((values) =>
        onSave(editorPayload(values, fields)),
      )}
    >
      <h3>
        {item ? 'Edit' : 'Add'} {label(resource)}
      </h3>
      <ErrorBox error={properties.error || action.error} />
      {fields.map(([name, title, kind, required, choices]) => {
        if (kind === 'checkbox')
          return (
            <label className="checkbox-row" key={name}>
              <input type="checkbox" {...form.register(name)} />
              {title}
            </label>
          )
        const select = kind === 'select' || kind === 'property'
        const values =
          kind === 'property'
            ? (properties.data?.items || [])
                .filter((item) => !item.archived)
                .map((item) => [item._id, item.name])
            : choices
        const fieldType = select
          ? 'select'
          : ['textarea', 'lines', 'images'].includes(kind)
            ? 'textarea'
            : kind === 'rupees'
              ? 'number'
              : ['number', 'date'].includes(kind)
                ? kind
                : 'text'
        return (
          <div className="stack" key={name}>
            <Field
              name={name}
              label={title}
              type={fieldType}
              form={form}
              rules={required ? { required: 'This field is required.' } : {}}
              {...(kind === 'rupees' ? { min: 0, step: '0.01' } : {})}
            >
              {select && (
                <>
                  <option value="">Choose {title.toLowerCase()}</option>
                  {values?.map(([value, name]) => (
                    <option key={value} value={value}>
                      {name}
                    </option>
                  ))}
                </>
              )}
            </Field>
            {['image', 'images'].includes(kind) && role === 'admin' && (
              <label className="field">
                Upload to Cloudinary
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  disabled={action.busy}
                  onChange={(event) => {
                    if (event.target.files[0])
                      void upload(event.target.files[0], name, kind)
                  }}
                />
              </label>
            )}
          </div>
        )
      })}
      <div className="action-row">
        <Button type="submit" disabled={action.busy}>
          Save changes
        </Button>
        <Button type="button" variant="outline" onClick={onClose}>
          Close editor
        </Button>
      </div>
    </form>
  )
}
const transitions = {
  pending: ['confirmed', 'rejected', 'cancelled'],
  payment_pending: ['confirmed', 'rejected', 'cancelled'],
  confirmed: ['checked_in', 'cancelled'],
  checked_in: ['checked_out'],
}
function SelectAction({ title, choices, disabled, change }) {
  return (
    <select
      aria-label={title}
      disabled={disabled}
      value=""
      onChange={(event) => {
        if (event.target.value) change(event.target.value)
      }}
    >
      <option value="">{title}</option>
      {choices.map((value) => (
        <option key={value} value={value}>
          {label(value)}
        </option>
      ))}
    </select>
  )
}
function VisitEditor({ item, onSave, onClose, action }) {
  const form = useForm({
    defaultValues: {
      date: item.date?.slice(0, 10),
      slot: item.slot,
      note: item.note || '',
    },
  })
  return (
    <form className="panel form-panel" onSubmit={form.handleSubmit(onSave)}>
      <h3>Reschedule {item.name}’s visit</h3>
      <Field
        form={form}
        type="date"
        name="date"
        label="New date"
        min={today()}
        rules={{ required: true }}
      />
      <Field
        form={form}
        type="select"
        name="slot"
        label="Time (IST)"
        rules={{ required: true }}
      >
        {['10:00', '11:00', '12:00', '14:00', '15:00', '16:00', '17:00'].map(
          (slot) => (
            <option key={slot}>{slot}</option>
          ),
        )}
      </Field>
      <Field form={form} name="note" label="Note to visitor" />
      <div className="action-row">
        <Button type="submit" disabled={action.busy}>
          Reschedule
        </Button>
        <Button type="button" variant="outline" onClick={onClose}>
          Close
        </Button>
      </div>
    </form>
  )
}
function TransferEditor({ item, onSave, onClose, action }) {
  const beds = useData('/admin/beds?limit=100')
  const form = useForm()
  return (
    <form className="panel form-panel" onSubmit={form.handleSubmit(onSave)}>
      <h3>Transfer {item.user?.name} to another bed</h3>
      <ErrorBox error={beds.error} />
      <Field
        form={form}
        name="bed"
        label="Destination bed"
        type="select"
        rules={{ required: true }}
      >
        <option value="">Select a bed</option>
        {beds.data?.items
          .filter(
            (bed) =>
              bed.active &&
              bed.property?._id === item.property?._id &&
              bed._id !== item.bed?._id,
          )
          .map((bed) => (
            <option key={bed._id} value={bed._id}>
              Room {bed.room?.number}, bed {bed.number}
            </option>
          ))}
      </Field>
      <div className="action-row">
        <Button type="submit" disabled={action.busy}>
          Transfer
        </Button>
        <Button type="button" variant="outline" onClick={onClose}>
          Close
        </Button>
      </div>
    </form>
  )
}
function ServiceEditor({ item, onSave, onClose, action }) {
  const form = useForm({
    defaultValues: {
      status: item.status,
      priority: item.priority,
      assignee: item.assignee || '',
    },
  })
  return (
    <form className="panel form-panel" onSubmit={form.handleSubmit(onSave)}>
      <h3>{item.subject}</h3>
      <p>{item.description}</p>
      <Field form={form} name="status" type="select" label="Status">
        {['open', 'in_progress', 'resolved', 'closed'].map((value) => (
          <option key={value} value={value}>
            {label(value)}
          </option>
        ))}
      </Field>
      <Field form={form} name="priority" type="select" label="Priority">
        {['low', 'normal', 'high', 'urgent'].map((value) => (
          <option key={value} value={value}>
            {label(value)}
          </option>
        ))}
      </Field>
      <Field form={form} name="assignee" label="Assigned staff" />
      <Field form={form} name="note" label="Resolution note" type="textarea" />
      <div className="action-row">
        <Button type="submit" disabled={action.busy}>
          Update service
        </Button>
        <Button type="button" variant="outline" onClick={onClose}>
          Close
        </Button>
      </div>
      {item.history?.length > 0 && (
        <ul>
          {item.history.map((entry, i) => (
            <li key={i}>
              {dateText(entry.at)} · {label(entry.status)}{' '}
              {entry.note ? '· ' + entry.note : ''}
            </li>
          ))}
        </ul>
      )}
    </form>
  )
}
function ResidentEditor({ item, onSave, onClose, action }) {
  const form = useForm({
    defaultValues: {
      role: item.role,
      assignedProperties: item.assignedProperties || [],
    },
  })
  const properties = useData('/admin/properties?limit=100')
  return (
    <form className="panel form-panel" onSubmit={form.handleSubmit(onSave)}>
      <h3>Manage {item.name}</h3>
      <ErrorBox error={properties.error} />
      <Field form={form} name="role" label="Role" type="select">
        {['customer', 'resident', 'manager'].map((value) => (
          <option key={value} value={value}>
            {label(value)}
          </option>
        ))}
      </Field>
      {form.watch('role') === 'manager' && (
        <label className="field">
          Assigned properties
          <select multiple {...form.register('assignedProperties')}>
            {properties.data?.items
              .filter((item) => !item.archived)
              .map((item) => (
                <option value={item._id} key={item._id}>
                  {item.name}
                </option>
              ))}
          </select>
        </label>
      )}
      <div className="action-row">
        <Button type="submit" disabled={action.busy}>
          Save role
        </Button>
        <Button type="button" variant="outline" onClick={onClose}>
          Close
        </Button>
      </div>
    </form>
  )
}

const statuses = {
  bookings: [
    'pending',
    'payment_pending',
    'confirmed',
    'checked_in',
    'checked_out',
    'cancelled',
    'rejected',
    'expired',
  ],
  payments: ['pending', 'paid', 'failed', 'refund_pending', 'refunded'],
  services: ['open', 'in_progress', 'resolved', 'closed'],
  visits: ['pending', 'approved', 'rescheduled', 'rejected'],
  enquiries: ['new', 'open', 'resolved'],
  invoices: ['due', 'paid', 'void'],
}
const tabsFor = {
  rooms: ['rooms', 'beds'],
  payments: ['payments', 'invoices'],
  enquiries: ['enquiries', 'visits'],
  content: [
    'faqs',
    'gallery',
    'amenities',
    'announcements',
    'events',
    'testimonials',
    'settings',
    'reviews',
  ],
}
export function Management({ section }) {
  const role = useSelector((s) => s.auth.user.role)
  const tabs = (tabsFor[section] || [section]).filter(
    (tab) => section !== 'content' || role === 'admin' || tab === 'reviews',
  )
  const [resource, setResource] = useState(tabs[0]),
    [page, setPage] = useState(1),
    [status, setStatus] = useState(''),
    [query, setQuery] = useState('')
  const [editing, setEditing] = useState(null)
  const content = tabsFor.content.includes(resource) && resource !== 'reviews'
  const path = '/admin/' + (content ? 'content/' : '') + resource
  const state = useData(
    path +
      '?' +
      new URLSearchParams({
        page,
        ...(status ? { status } : {}),
        ...(query ? { q: query } : {}),
      }),
  )
  const action = useAction(state.reload)
  const title =
    {
      rooms: 'Rooms and beds',
      enquiries: 'Enquiries and visits',
      content: 'Content and reviews',
      services: 'Service requests',
    }[section] || label(section)
  function tab(resource) {
    setResource(resource)
    setEditing(null)
    setPage(1)
    setStatus('')
    setQuery('')
    action.setError('')
  }
  const mutate = (method, url, values, success) =>
    action.run(() => request(method, url, values), success)
  const editable = Boolean(fieldConfigs[resource])
  const add = editable && (role === 'admin' || resource === 'rooms')
  function selectEditor(mode, item) {
    setEditing({ mode, item })
    action.setError('')
  }
  async function save(values) {
    const { item, mode } = editing
    let url = path + (item ? '/' + item._id : '')
    if (mode === 'transfer') url += '/transfer'
    if (mode === 'service' || mode === 'visit') {
      url =
        mode === 'service'
          ? '/services/' + item._id + '/status'
          : '/visits/' + item._id + '/status'
      if (mode === 'visit') values.status = 'rescheduled'
    }
    if ((await mutate(item ? 'patch' : 'post', url, values)).ok)
      setEditing(null)
  }
  const editButton = (item, mode = 'edit', name = 'Edit') => (
    <button className="text-link" onClick={() => selectEditor(mode, item)}>
      <Pencil size={14} />
      {name}
    </button>
  )
  const propertyName = (item) => item.property?.name || '—'
  const userName = (item) => item.user?.name || '—'
  const statusColumn = ['Status', (item) => <Status value={item.status} />]
  const tools = {
    properties: () => [
      ['Property', 'name'],
      ['Locality', 'locality'],
      ['Rent', (item) => money(item.rentPaise)],
      [
        'Visibility',
        (item) => (
          <Status
            value={
              item.archived
                ? 'Archived'
                : item.published
                  ? 'Published'
                  : 'Draft'
            }
          />
        ),
      ],
      [
        'Actions',
        (item) => (
          <div className="action-row">
            {editButton(item)}
            {!item.archived && (
              <button
                className="text-link"
                disabled={action.busy}
                onClick={() => {
                  if (window.confirm('Archive ' + item.name + '?'))
                    mutate(
                      'delete',
                      path + '/' + item._id,
                      undefined,
                      'Property archived.',
                    )
                }}
              >
                Archive
              </button>
            )}
          </div>
        ),
      ],
    ],
    rooms: () => [
      ['Property', propertyName],
      ['Room', 'number'],
      ['Capacity', 'capacity'],
      ['Monthly rent', (item) => money(item.rentPaise)],
      [
        'Status',
        (item) => (
          <Status value={item.maintenance ? 'Maintenance' : 'Active'} />
        ),
      ],
      ['Action', (item) => editButton(item)],
    ],
    beds: () => [
      ['Property', propertyName],
      ['Room', (item) => item.room?.number],
      ['Bed', 'number'],
      [
        'Status',
        (item) => <Status value={item.active ? 'Active' : 'Blocked'} />,
      ],
      [
        'Action',
        (item) => (
          <Button
            variant="outline"
            disabled={action.busy}
            onClick={() =>
              mutate('patch', '/beds/' + item._id, { active: !item.active })
            }
          >
            {item.active ? 'Block bed' : 'Activate bed'}
          </Button>
        ),
      ],
    ],
    bookings: () => [
      ['Property', propertyName],
      [
        'Resident',
        (item) => (item.user ? item.user.name + ' · ' + item.user.email : '—'),
      ],
      [
        'Room / bed',
        (item) =>
          (item.room ? roomName(item.room) : '—') +
          ' / ' +
          (item.bed?.number || '—'),
      ],
      [
        'Stay dates',
        (item) => dateText(item.start) + ' – ' + dateText(item.end),
      ],
      ['Duration', stayDuration],
      statusColumn,
      [
        'Actions',
        (item) => (
          <div className="action-row">
            {transitions[item.status] && (
              <SelectAction
                title="Update status"
                choices={transitions[item.status]}
                disabled={action.busy}
                change={(value) =>
                  mutate('patch', path + '/' + item._id + '/status', {
                    status: value,
                  })
                }
              />
            )}
            {['confirmed', 'checked_in'].includes(item.status) &&
              editButton(item, 'transfer', 'Transfer bed')}
          </div>
        ),
      ],
    ],
    residents: () => [
      ['Name', 'name'],
      ['Email', 'email'],
      ['Phone', 'phone'],
      ['Role', (item) => <Status value={item.role} />],
      [
        'Current stay',
        (item) =>
          item.stay
            ? item.stay.property?.name + ' · Room ' + item.stay.room?.number
            : '—',
      ],
      [
        'Open rent',
        (item) => (item.balance ? money(item.balance.balancePaise) : '—'),
      ],
      ['Assignments', (item) => item.assignedProperties?.length || 0],
      [
        'Action',
        (item) =>
          role === 'admin' && editButton(item, 'resident', 'Manage role'),
      ],
    ],
    payments: () => [
      ['Property', propertyName],
      ['Resident', userName],
      ['Amount', (item) => money(item.amountPaise)],
      statusColumn,
      ['Paid on', (item) => dateText(item.paidAt)],
      [
        'Actions',
        (item) => (
          <div className="action-row">
            {['paid', 'refunded'].includes(item.status) && (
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
                Receipt
              </button>
            )}
            {['paid', 'refund_pending'].includes(item.status) &&
              !item.refundId &&
              item.providerPaymentId && (
                <button
                  className="text-link"
                  disabled={action.busy}
                  onClick={() => {
                    if (
                      window.confirm(
                        'Request a full refund of ' +
                          money(item.amountPaise) +
                          '?',
                      )
                    )
                      mutate(
                        'post',
                        path + '/' + item._id + '/refund',
                        {},
                        'Refund status updated.',
                      )
                  }}
                >
                  Refund
                </button>
              )}
          </div>
        ),
      ],
    ],
    invoices: () => [
      ['Property', propertyName],
      ['Resident', userName],
      ['Due date', (item) => dateText(item.dueAt)],
      ['Amount', (item) => money(item.amountPaise)],
      statusColumn,
    ],
    enquiries: () => [
      ['Name', 'name'],
      ['Email', 'email'],
      ['Subject', 'subject'],
      ['Message', 'message'],
      statusColumn,
      [
        'Action',
        (item) => (
          <SelectAction
            title="Update enquiry"
            choices={statuses.enquiries}
            disabled={action.busy}
            change={(status) =>
              mutate('patch', path + '/' + item._id, { status })
            }
          />
        ),
      ],
    ],
    visits: () => [
      ['Property', propertyName],
      ['Visitor', 'name'],
      ['Email', 'email'],
      ['Date', (item) => dateText(item.date) + ' ' + item.slot],
      ['Visitors', 'visitors'],
      statusColumn,
      [
        'Actions',
        (item) => (
          <div className="action-row">
            <SelectAction
              title="Update visit"
              choices={['approved', 'rejected']}
              disabled={action.busy}
              change={(status) =>
                mutate('patch', '/visits/' + item._id + '/status', { status })
              }
            />
            {editButton(item, 'visit', 'Reschedule')}
          </div>
        ),
      ],
    ],
    services: () => [
      ['Property', propertyName],
      ['Resident', userName],
      ['Subject', 'subject'],
      ['Priority', (item) => <Status value={item.priority} />],
      statusColumn,
      ['Action', (item) => editButton(item, 'service', 'Manage request')],
    ],
    reviews: () => [
      ['Property', propertyName],
      ['Rating', 'rating'],
      ['Review', 'comment'],
      [
        'Publication',
        (item) => <Status value={item.published ? 'Published' : 'Pending'} />,
      ],
      [
        'Action',
        (item) => (
          <Button
            variant="outline"
            disabled={action.busy}
            onClick={() =>
              mutate('patch', path + '/' + item._id, {
                published: !item.published,
              })
            }
          >
            {item.published ? 'Unpublish' : 'Publish'}
          </Button>
        ),
      ],
    ],
  }
  const columns = tools[resource]?.() || [
    ['Item', (item) => item.title || item.name || item.question || item.key],
    [
      'Publication',
      (item) =>
        typeof item.published === 'boolean' ? (
          <Status value={item.published ? 'Published' : 'Draft'} />
        ) : (
          item.value || '—'
        ),
    ],
    [
      'Actions',
      (item) => (
        <div className="action-row">
          {editButton(item)}
          <button
            className="text-link"
            disabled={action.busy}
            onClick={() => {
              if (window.confirm('Permanently remove this content item?'))
                mutate(
                  'delete',
                  path + '/' + item._id,
                  undefined,
                  'Content removed.',
                )
            }}
          >
            Delete
          </button>
        </div>
      ),
    ],
  ]
  return (
    <>
      <PortalTitle title={title} />
      {tabs.length > 1 && (
        <div className="chips">
          {tabs.map((item) => (
            <button
              key={item}
              aria-pressed={item === resource}
              onClick={() => tab(item)}
            >
              {label(item)}
            </button>
          ))}
        </div>
      )}
      <div className="results-head">
        <div className="action-row">
          {['properties', 'residents'].includes(resource) && (
            <input
              className="search-input"
              aria-label={'Search ' + resource}
              placeholder={'Search ' + resource}
              value={query}
              onChange={(event) => {
                setQuery(event.target.value)
                setPage(1)
              }}
            />
          )}
          {statuses[resource] && (
            <select
              aria-label="Filter status"
              value={status}
              onChange={(event) => {
                setStatus(event.target.value)
                setPage(1)
              }}
            >
              <option value="">All statuses</option>
              {statuses[resource].map((item) => (
                <option key={item} value={item}>
                  {label(item)}
                </option>
              ))}
            </select>
          )}
        </div>
        <div className="action-row">
          {['bookings', 'payments'].includes(resource) && (
            <Button
              variant="outline"
              disabled={action.busy}
              onClick={() =>
                action.run(
                  () =>
                    download(
                      path + '/export' + (status ? '?status=' + status : ''),
                      resource + '.csv',
                    ),
                  '',
                )
              }
            >
              <Download size={15} /> Export CSV
            </Button>
          )}
          {add && (
            <Button onClick={() => selectEditor('edit', null)}>
              <Plus size={15} /> Add {label(resource)}
            </Button>
          )}
        </div>
      </div>
      <ErrorBox
        error={state.error || action.error}
        retry={state.error ? state.reload : undefined}
      />
      {editing &&
        (editable && editing.mode === 'edit' ? (
          <RecordEditor
            key={editing.item?._id || resource}
            resource={resource}
            item={editing.item}
            onClose={() => setEditing(null)}
            onSave={save}
            action={action}
          />
        ) : editing.mode === 'visit' ? (
          <VisitEditor
            key={editing.item._id}
            item={editing.item}
            onClose={() => setEditing(null)}
            onSave={save}
            action={action}
          />
        ) : editing.mode === 'transfer' ? (
          <TransferEditor
            key={editing.item._id}
            item={editing.item}
            onClose={() => setEditing(null)}
            onSave={save}
            action={action}
          />
        ) : editing.mode === 'resident' ? (
          <ResidentEditor
            key={editing.item._id}
            item={editing.item}
            onClose={() => setEditing(null)}
            onSave={save}
            action={action}
          />
        ) : (
          <ServiceEditor
            key={editing.item._id}
            item={editing.item}
            onClose={() => setEditing(null)}
            onSave={save}
            action={action}
          />
        ))}
      {state.loading ? (
        <Skeleton count={1} />
      ) : state.data ? (
        <Table items={state.data.items} columns={columns} />
      ) : (
        !state.error && <Empty />
      )}
      <RecordPages state={state} page={page} setPage={setPage} />
    </>
  )
}
