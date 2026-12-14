import { Suspense, lazy, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Grid2X2,
  Images,
  List,
  Map,
  MapPin,
  MessageCircle,
  SlidersHorizontal,
  Star,
} from 'lucide-react'
import { useData } from './api'
import { label, localities, money, photos, roomName, today } from './catalog'
import {
  Accordion,
  Breadcrumb,
  Button,
  Empty,
  ErrorBox,
  Heading,
  Intro,
  Lightbox,
  Meta,
  PropertyCard,
  Skeleton,
} from './ui'

const PropertyMap = lazy(() => import('./PropertyMap'))
const filterAmenities = ['Wi-Fi', 'Meals', 'Parking', 'Laundry']
export function Properties() {
  const [params, setParams] = useSearchParams()
  const [view, setView] = useState('grid')
  const [filters, setFilters] = useState(false)
  const state = useData('/properties?' + params, { preview: true })
  const get = (key) => params.get(key) || ''
  function update(key, value) {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    if (key !== 'page') next.delete('page')
    setParams(next)
  }
  function apply(event) {
    event.preventDefault()
    const found = new URLSearchParams(
      [...new FormData(event.currentTarget)].filter(([, value]) => value),
    )
    if (get('sort')) found.set('sort', get('sort'))
    setParams(found)
    setFilters(false)
  }
  return (
    <>
      <Meta title="Explore properties" />
      <Intro
        kicker="THE PROPERTY COLLECTION"
        title="Find your next home."
        description="Explore furnished hostels, private rooms and co-living spaces across Pune."
      />
      <div className="container">
        <Breadcrumb entries={[['Explore properties']]} />
        <div className="filters-layout section" style={{ paddingTop: 7 }}>
          <form
            key={params.toString()}
            className={'panel filter-panel ' + (filters ? 'is-open' : '')}
            onSubmit={apply}
          >
            <h3>Filter stays</h3>
            <label>
              Property name
              <input
                name="q"
                defaultValue={get('q')}
                placeholder="Search by name"
              />
            </label>
            <label>
              City
              <select name="city" defaultValue={get('city')}>
                <option value="">All cities</option>
                <option>Pune</option>
              </select>
            </label>
            <label>
              Locality
              <select name="locality" defaultValue={get('locality')}>
                <option value="">All localities</option>
                {localities.map((place) => (
                  <option key={place}>{place}</option>
                ))}
              </select>
            </label>
            <div className="pair">
              <label>
                Min rent
                <input
                  name="min"
                  type="number"
                  min="0"
                  defaultValue={get('min')}
                  placeholder="₹ min"
                />
              </label>
              <label>
                Max rent
                <input
                  name="max"
                  type="number"
                  min="0"
                  defaultValue={get('max')}
                  placeholder="₹ max"
                />
              </label>
            </div>
            <label>
              Stay type
              <select name="type" defaultValue={get('type')}>
                <option value="">Any</option>
                {['student', 'professional', 'coliving'].map((value) => (
                  <option key={value} value={value}>
                    {label(value)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Household
              <select name="gender" defaultValue={get('gender')}>
                <option value="">Any</option>
                {[
                  ['boys', 'Boys hostel'],
                  ['girls', 'Girls hostel'],
                  ['coed', 'Co-ed'],
                ].map(([value, name]) => (
                  <option key={value} value={value}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Occupancy
              <select name="occupancy" defaultValue={get('occupancy')}>
                <option value="">Any</option>
                {[1, 2, 3].map((value) => (
                  <option key={value} value={value}>
                    {label(value)}
                  </option>
                ))}
                <option value="shared">Any shared room</option>
              </select>
            </label>
            <label>
              Air conditioning
              <select name="ac" defaultValue={get('ac')}>
                <option value="">Any</option>
                <option value="true">AC</option>
                <option value="false">Non-AC</option>
              </select>
            </label>
            <label>
              Duration
              <select name="stay" defaultValue={get('stay')}>
                <option value="">Any duration</option>
                <option value="short">Short term</option>
                <option value="long">Long term</option>
              </select>
            </label>
            <label>
              Move-in date
              <input
                type="date"
                name="moveIn"
                min={today()}
                defaultValue={get('moveIn')}
              />
            </label>
            {[
              ['bathroom', 'Attached bathroom'],
              ['available', 'Available beds only'],
            ].map(([value, name]) => (
              <label className="checkbox-row" key={value}>
                <input
                  type="checkbox"
                  name={value}
                  value="true"
                  defaultChecked={params.has(value)}
                />
                {name}
              </label>
            ))}
            {filterAmenities.map((name) => (
              <label className="checkbox-row" key={name}>
                <input
                  type="checkbox"
                  name="amenity"
                  value={name}
                  defaultChecked={params.getAll('amenity').includes(name)}
                />
                {name}
              </label>
            ))}
            <Button type="submit">Apply filters</Button>
            <Button
              variant="outline"
              type="button"
              onClick={() => setParams({})}
            >
              Reset
            </Button>
          </form>
          <div>
            <div className="results-head">
              <span className="results-count">
                {state.data?.total ?? '–'} properties
                {state.demo ? ' · Demo' : ''}
              </span>
              <Button
                type="button"
                variant="outline"
                className="filter-toggle"
                onClick={() => setFilters(!filters)}
                aria-expanded={filters}
              >
                <SlidersHorizontal size={16} /> Filters
              </Button>
              <div className="action-row">
                <select
                  aria-label="Sort properties"
                  value={get('sort')}
                  onChange={(e) => update('sort', e.target.value)}
                >
                  <option value="">Recommended</option>
                  <option value="price_asc">Price: low to high</option>
                  <option value="price_desc">Price: high to low</option>
                  <option value="rating">Highest rated</option>
                  <option value="recent">Recently added</option>
                  <option value="availability">Availability</option>
                </select>
                {[
                  [Grid2X2, 'grid'],
                  [List, 'list'],
                  [Map, 'map'],
                ].map(([Icon, name]) => (
                  <button
                    className="icon-btn"
                    key={name}
                    aria-label={name + ' view'}
                    aria-pressed={view === name}
                    onClick={() => setView(name)}
                  >
                    <Icon size={17} />
                  </button>
                ))}
              </div>
            </div>
            <ErrorBox error={state.error} retry={state.reload} />
            {state.loading ? (
              <Skeleton />
            ) : state.data?.items.length ? (
              view === 'map' ? (
                <Suspense fallback={<Skeleton count={1} />}>
                  <PropertyMap properties={state.data.items} />
                </Suspense>
              ) : (
                <div
                  className={view === 'list' ? 'listing-list' : 'property-grid'}
                >
                  {state.data.items.map((property) => (
                    <PropertyCard key={property._id} property={property} />
                  ))}
                </div>
              )
            ) : (
              !state.error && (
                <Empty title="No stays match these filters">
                  <p>Try a different locality, budget or room type.</p>
                  <Button variant="outline" onClick={() => setParams({})}>
                    Reset filters
                  </Button>
                </Empty>
              )
            )}
            {state.data?.pages > 1 && (
              <div className="pagination">
                <button
                  aria-label="Previous page"
                  className="icon-btn"
                  disabled={state.data.page <= 1}
                  onClick={() => update('page', String(state.data.page - 1))}
                >
                  <ArrowLeft size={16} />
                </button>
                <span>
                  Page {state.data.page} of {state.data.pages}
                </span>
                <button
                  aria-label="Next page"
                  className="icon-btn"
                  disabled={state.data.page >= state.data.pages}
                  onClick={() => update('page', String(state.data.page + 1))}
                >
                  <ArrowRight size={16} />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  )
}

export function PropertyDetails() {
  const { slug } = useParams()
  const [date, setDate] = useState(today)
  const [roomId, setRoomId] = useState('')
  const [lightbox, setLightbox] = useState(-1)
  const state = useData('/properties/' + encodeURIComponent(slug), {
    preview: true,
  })
  const p = state.data?.property
  const rooms = useData(
    p && !state.demo
      ? '/properties/' + p._id + '/rooms' + (date ? '?moveIn=' + date : '')
      : null,
  )
  const room =
    rooms.data?.find((item) => item._id === roomId) ||
    rooms.data?.find((item) => item.availableBeds > 0) ||
    rooms.data?.[0]
  const availability = useData(
    room && date ? '/rooms/' + room._id + '/availability?start=' + date : null,
  )
  const settings = useData('/settings', { preview: true })
  if (state.loading)
    return (
      <div className="container section">
        <Skeleton count={1} />
      </div>
    )
  if (!p)
    return (
      <div className="container section">
        <Empty title="Property unavailable">
          <ErrorBox error={state.error} retry={state.reload} />
          <Button to="/properties" variant="outline">
            Browse properties
          </Button>
        </Empty>
      </div>
    )
  const images = p.images?.length ? p.images : [photos.hero]
  const rates = rooms.data?.length ? rooms.data : state.data.roomRates
  const rent = room?.rentPaise ?? p.rentPaise,
    deposit = room?.depositPaise ?? p.depositPaise
  const whatsapp =
    settings.data?.whatsapp || import.meta.env.VITE_WHATSAPP_NUMBER
  return (
    <div className="container">
      <Meta
        title={p.name + ' in ' + p.locality}
        description={p.description}
        image={images[0]}
        structured={{
          '@context': 'https://schema.org',
          '@type': 'LodgingBusiness',
          name: p.name,
          image: images[0],
          address: {
            '@type': 'PostalAddress',
            addressLocality: p.city,
            streetAddress: p.locality,
          },
        }}
      />
      <Breadcrumb entries={[['Explore properties', '/properties'], [p.name]]} />
      <div className="details-top">
        <div>
          <div className="eyebrow">{label(p.type).toUpperCase()}</div>
          <h1>{p.name}</h1>
          <p>
            <MapPin size={16} /> {p.locality}, {p.city}
            {state.demo || p.demo ? ' · Demonstration property' : ''}
          </p>
        </div>
        {p.rating > 0 && (
          <span className="inline">
            <Star size={17} /> {p.rating} / 5
          </span>
        )}
      </div>
      <div className="detail-gallery">
        {images.slice(0, 3).map((url, i) => (
          <button
            key={url + i}
            type="button"
            onClick={() => setLightbox(i)}
            aria-label={'Open photo ' + (i + 1)}
          >
            <img src={url} alt={p.name + ' interior ' + (i + 1)} />
            {(i === 0 || i === 2) && (
              <span>
                <Images size={13} style={{ display: 'inline' }} />{' '}
                {i === 0 ? 'View photos' : images.length + ' photos'}
              </span>
            )}
          </button>
        ))}
      </div>
      {lightbox >= 0 && (
        <Lightbox
          images={images}
          index={lightbox}
          onChange={setLightbox}
          onClose={() => setLightbox(-1)}
        />
      )}
      <div className="details-layout">
        <div className="detail-content">
          <section className="panel">
            <h2>About the property</h2>
            <p>{p.description}</p>
            {p.address && <p>{p.address}</p>}
            <p>
              {label(p.gender)} · {p.availableBeds} beds available for the
              current period{p.previewInventory ? ' (local preview)' : ''}
            </p>
          </section>
          <section className="panel">
            <h2>Rooms and monthly rent</h2>
            <ErrorBox error={rooms.error} retry={rooms.reload} />
            {rates?.length ? (
              <ul>
                {rates.map((item) => (
                  <li key={item._id || item.number}>
                    {roomName(item)} ·{' '}
                    <strong>{money(item.rentPaise)} / month</strong>
                    {item.capacity > 1 && ' per bed'}
                    {item.mealsIncluded && ' · With food'}
                  </li>
                ))}
              </ul>
            ) : (
              <p>
                {p.occupancy.map(label).join(', ')} rooms from{' '}
                {money(p.rentPaise)} / month.
              </p>
            )}
          </section>
          <section className="panel">
            <h2>Amenities</h2>
            <div className="chips">
              {p.amenities?.map((item) => (
                <span key={item}>{item}</span>
              ))}
            </div>
          </section>
          <section className="panel stack">
            <h2>Meals and house rules</h2>
            <p>{p.meals}</p>
            <ul>
              {p.rules?.map((rule) => (
                <li key={rule}>{rule}</li>
              ))}
            </ul>
            <p>{p.policy}</p>
          </section>
          <section className="panel stack">
            <h2>Branch location</h2>
            {p.address && <p>{p.address}</p>}
            {p.mapUrl && (
              <a
                className="text-link"
                href={p.mapUrl}
                target="_blank"
                rel="noreferrer"
              >
                <MapPin size={16} /> Directions on Google Maps
              </a>
            )}
            <ul>
              {p.nearby?.map((place) => (
                <li key={place}>{place}</li>
              ))}
            </ul>
            {p.coordinates?.length === 2 && (
              <Suspense fallback={<p>Loading map…</p>}>
                <PropertyMap properties={[p]} />
              </Suspense>
            )}
          </section>
          <section className="panel">
            <h2>Resident reviews</h2>
            {state.data.reviews?.length ? (
              state.data.reviews.map((review) => (
                <blockquote className="stack" key={review._id}>
                  <strong>
                    {review.rating} / 5{' '}
                    {review.demo
                      ? '· Demonstration review'
                      : '· Verified resident'}
                  </strong>
                  <p>{review.comment}</p>
                </blockquote>
              ))
            ) : (
              <p>No published resident reviews yet.</p>
            )}
          </section>
          <section className="panel">
            <h2>Questions about this stay</h2>
            <Accordion items={state.data.faqs || []} />
          </section>
        </div>
        <aside className="panel booking-panel">
          <h3>Plan your stay</h3>
          <label className="field">
            Room
            <select
              value={room?._id || ''}
              onChange={(e) => setRoomId(e.target.value)}
            >
              {!rooms.data?.length && (
                <option value="">Room availability</option>
              )}
              {rooms.data?.map((item) => (
                <option key={item._id} value={item._id}>
                  {roomName(item)}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Move-in date
            <input
              type="date"
              value={date}
              min={today()}
              onChange={(e) => setDate(e.target.value)}
            />
          </label>
          <dl className="costs">
            <div>
              <dt>Monthly rent{room?.mealsIncluded ? ' with food' : ''}</dt>
              <dd>{money(rent)}</dd>
            </div>
            <div>
              <dt>Security deposit</dt>
              <dd>{money(deposit)}</dd>
            </div>
            <div>
              <dt>Estimated due at booking</dt>
              <dd>{money(rent + deposit)}</dd>
            </div>
          </dl>
          <ErrorBox error={availability.error} retry={availability.reload} />
          {availability.data && (
            <p className="caption">
              {availability.data.beds.length} beds available for these dates.
            </p>
          )}
          {room && date && availability.data?.beds.length > 0 ? (
            <Button
              to={'/booking/' + p._id + '?room=' + room._id + '&moveIn=' + date}
            >
              Book now <ArrowRight size={15} />
            </Button>
          ) : (
            <p className="caption">
              {state.demo
                ? 'Demo inventory. Start the API to reserve a room.'
                : 'Select a room and date with available beds.'}
            </p>
          )}
          <Button variant="outline" to={'/schedule-visit?property=' + p._id}>
            <CalendarDays size={15} /> Schedule a visit
          </Button>
          {whatsapp ? (
            <a
              className="text-link"
              target="_blank"
              rel="noreferrer"
              href={
                'https://wa.me/' +
                whatsapp.replace(/\D/g, '') +
                '?text=' +
                encodeURIComponent('Hi, I have a question about ' + p.name)
              }
            >
              <MessageCircle size={15} /> WhatsApp enquiry
            </a>
          ) : (
            <Link className="text-link" to="/contact">
              <MessageCircle size={15} /> Send an enquiry
            </Link>
          )}
        </aside>
      </div>
      <section className="section">
        <Heading title="Similar properties" />
        <div className="property-grid">
          {state.data.similar?.map((item) => (
            <PropertyCard key={item._id} property={item} />
          ))}
        </div>
      </section>
    </div>
  )
}
