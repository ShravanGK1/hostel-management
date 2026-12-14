import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  ArrowUpRight,
  BedDouble,
  Bike,
  BookOpen,
  BriefcaseBusiness,
  Camera,
  ChefHat,
  CircleHelp,
  Droplets,
  Dumbbell,
  Gamepad2,
  KeyRound,
  MapPin,
  ShieldCheck,
  Snowflake,
  Sofa,
  Sparkles,
  Utensils,
  WashingMachine,
  Wifi,
  Wrench,
  Zap,
} from 'lucide-react'
import { useData } from './api'
import { amenities, brand, categories, photos } from './catalog'
import {
  Accordion,
  Button,
  Empty,
  ErrorBox,
  Heading,
  Intro,
  Lightbox,
  Meta,
  PropertyCard,
  Skeleton,
  TourBanner,
} from './ui'

const icons = [
  Wifi,
  ShieldCheck,
  Camera,
  KeyRound,
  Sparkles,
  WashingMachine,
  BedDouble,
  Snowflake,
  Zap,
  Dumbbell,
  Gamepad2,
  BookOpen,
  BriefcaseBusiness,
  Bike,
  Droplets,
  Utensils,
  ChefHat,
  Droplets,
  Wrench,
  Sofa,
]
export function Category({ path }) {
  const [title, , type, description] = categories.find(
    (item) => item[1] === path,
  )
  const search =
    type === 'short' || type === 'long'
      ? 'stay=' + type
      : type === 'private'
        ? 'occupancy=1'
        : type === 'shared'
          ? 'occupancy=shared'
          : 'type=' + type
  const state = useData('/properties?' + search, { preview: true })
  return (
    <>
      <Meta title={title} description={description} />
      <Intro kicker="FIND YOUR FIT" title={title} description={description}>
        <div className="action-row">
          <Button to={'/properties?' + search}>
            Explore matching properties <ArrowUpRight size={16} />
          </Button>
        </div>
      </Intro>
      <div className="container">
        <section className="section">
          <Heading
            title={'Explore ' + title.toLowerCase()}
            description={
              state.demo
                ? 'Demonstration properties in Pune.'
                : 'Compare available stays, amenities and prices.'
            }
          />
          <ErrorBox error={state.error} retry={state.reload} />
          {state.loading ? (
            <Skeleton />
          ) : state.data?.items.length ? (
            <div className="property-grid">
              {state.data.items.map((p) => (
                <PropertyCard property={p} key={p._id} />
              ))}
            </div>
          ) : (
            !state.error && (
              <Empty title="No published stays in this category">
                <Button to="/properties" variant="outline">
                  Explore all properties
                </Button>
              </Empty>
            )
          )}
        </section>
        <section className="section">
          <TourBanner />
        </section>
      </div>
    </>
  )
}
export function Amenities() {
  const state = useData('/amenities', { preview: true })
  const items =
    state.data ||
    amenities.map(([name, description]) => ({ name, description }))
  return (
    <>
      <Meta title="Amenities" />
      <Intro
        kicker="THE EVERYDAY ESSENTIALS"
        title="Everything you need to settle in."
        description="See the facilities and services offered across our homes. Each listing shows what’s available at that address."
      />
      <div className="container">
        <section className="section editorial">
          <div className="editorial-image">
            <img
              src={photos.hero}
              alt="A furnished lounge with seating and natural light"
            />
          </div>
          <div>
            <Heading
              title="Space for your routine"
              description="Settle into a furnished room, work from a shared desk or take a break in the lounge."
            />
            <Button to="/properties" variant="outline">
              Compare properties <ArrowRight size={15} />
            </Button>
          </div>
        </section>
        <section className="section category-grid">
          {items.map(({ name, description }) => {
            const Icon =
              icons[amenities.findIndex(([entry]) => entry === name)] ||
              Sparkles
            return (
              <article className="category-card" key={name}>
                <div className="category-icon">
                  <Icon size={21} />
                </div>
                <h3>{name}</h3>
                <p>{description}</p>
              </article>
            )
          })}
        </section>
      </div>
    </>
  )
}
export function Gallery() {
  const state = useData('/gallery', { preview: true })
  const [category, setCategory] = useState('All')
  const [index, setIndex] = useState(-1)
  const galleryCategories = [
    'All',
    ...new Set(state.data?.map((item) => item.category)),
  ]
  const entries =
    state.data?.filter(
      (item) => category === 'All' || item.category === category,
    ) || []
  return (
    <>
      <Meta title="Gallery" />
      <Intro
        kicker="THE SPACES WE SHARE"
        title={'Inside ' + brand + '.'}
        description={`Browse the rooms, bathrooms, terraces and other spaces at ${brand}.`}
      />
      <section className="container section">
        <div className="chips">
          {galleryCategories.map((name) => (
            <button
              key={name}
              aria-pressed={category === name}
              onClick={() => {
                setCategory(name)
                setIndex(-1)
              }}
            >
              {name}
            </button>
          ))}
        </div>
        <ErrorBox error={state.error} retry={state.reload} />
        {state.loading ? (
          <Skeleton />
        ) : entries.length ? (
          <div className="gallery-grid">
            {entries.map((item, i) => (
              <button key={item._id || item.title} onClick={() => setIndex(i)}>
                <img src={item.url} alt={item.title} loading="lazy" />
                <span>{item.title}</span>
              </button>
            ))}
          </div>
        ) : (
          !state.error && (
            <Empty title="No images in this category">
              <p>Choose another category to keep exploring.</p>
            </Empty>
          )
        )}
        {index >= 0 && (
          <Lightbox
            images={entries}
            index={index}
            onChange={setIndex}
            onClose={() => setIndex(-1)}
          />
        )}
      </section>
    </>
  )
}
export function About() {
  return (
    <>
      <Meta title="About us" />
      <Intro
        kicker="OUR APPROACH"
        title="A home you can settle into."
        description={
          brand +
          ' brings furnished rooms and shared living spaces together across Pune.'
        }
      />
      <div className="container">
        <section className="section editorial">
          <div className="editorial-image">
            <img src={photos.terrace} alt="Covered terrace" />
          </div>
          <div>
            <Heading title="Designed around everyday life" />
            <p>
              Moving for college, work or a new city takes enough planning. We
              make it easy to compare rooms and amenities, arrange a visit, and
              manage your stay from one account.
            </p>
            <Link to="/contact" className="text-link">
              <MapPin size={16} /> Meet the team <ArrowUpRight size={16} />
            </Link>
          </div>
        </section>
        <section className="section">
          <TourBanner />
        </section>
      </div>
    </>
  )
}
export function FAQ() {
  const state = useData('/faqs', { preview: true })
  return (
    <>
      <Meta title="FAQs" />
      <Intro
        kicker="GOOD TO KNOW"
        title="Frequently asked questions"
        description="Answers about booking, payments, amenities and moving in."
      />
      <div className="container section">
        <ErrorBox error={state.error} retry={state.reload} />
        {state.loading ? (
          <Skeleton count={1} />
        ) : (
          <Accordion items={state.data || []} />
        )}
        <p style={{ marginTop: 20 }}>
          <Link to="/contact" className="text-link">
            <CircleHelp size={15} /> Ask us a question
          </Link>
        </p>
      </div>
    </>
  )
}
export function Legal({ privacy = false }) {
  const title = privacy ? 'Privacy policy' : 'Terms and conditions'
  return (
    <>
      <Meta title={title} />
      <Intro title={title} />
      <section className="container section content-page">
        {privacy ? (
          <>
            <h2>Information we use</h2>
            <p>
              We use the contact, account and stay details you provide to
              respond to enquiries, manage bookings and support residents.
              Payments are processed by the configured payment provider.
            </p>
            <h2>Account controls</h2>
            <p>
              Use your profile to update contact information. Contact the
              property team for questions about access, correction or deletion.
            </p>
          </>
        ) : (
          <>
            <h2>Bookings and visits</h2>
            <p>
              A visit request is subject to confirmation by the host. A booking
              is confirmed when it appears as confirmed in your account.
            </p>
            <h2>Property agreements</h2>
            <p>
              Review the property’s rent, deposit, house rules and occupancy
              terms before accepting its agreement. Confirm property-specific
              cancellation and refund conditions with the team.
            </p>
          </>
        )}
        <p style={{ marginTop: 12 }}>
          <Link className="text-link" to="/contact">
            Contact us <ArrowUpRight size={15} />
          </Link>
        </p>
      </section>
    </>
  )
}
export function NotFound() {
  return (
    <>
      <Meta title="Page not found" />
      <Intro
        kicker="404"
        title="This page has moved on."
        description="Explore our properties or return to the homepage."
      >
        <div className="action-row">
          <Button to="/">Back to home</Button>
          <Button variant="outline" to="/properties">
            Explore properties
          </Button>
        </div>
      </Intro>
    </>
  )
}
