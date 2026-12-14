import { useNavigate, Link } from 'react-router-dom'
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  BedDouble,
  BriefcaseBusiness,
  CalendarDays,
  Clock3,
  GraduationCap,
  House,
  KeyRound,
  MapPin,
  Search,
  ShieldCheck,
  Sparkles,
  Users,
  Wallet,
  Wifi,
} from 'lucide-react'
import { MotionConfig, motion } from 'framer-motion'
import { useData } from './api'
import { brand, categories, faqs, localities, photos, today } from './catalog'
import {
  Accordion,
  Button,
  ErrorBox,
  Heading,
  Meta,
  PropertyCard,
  Reveal,
  Skeleton,
  TourBanner,
} from './ui'

const categoryIcons = [
  GraduationCap,
  BriefcaseBusiness,
  Users,
  Clock3,
  House,
  KeyRound,
  BedDouble,
]
export function SearchForm() {
  const navigate = useNavigate()
  function search(event) {
    event.preventDefault()
    const params = new URLSearchParams(
      [...new FormData(event.currentTarget)].filter(([, value]) => value),
    )
    navigate('/properties?' + params)
  }
  return (
    <form className="hero-search" onSubmit={search}>
      <label>
        <MapPin />
        <span>
          City
          <select name="city" defaultValue="Pune">
            <option value="">All cities</option>
            <option>Pune</option>
          </select>
        </span>
      </label>
      <label>
        <MapPin />
        <span>
          Locality
          <select name="locality">
            <option value="">Any locality</option>
            {localities.map((place) => (
              <option key={place}>{place}</option>
            ))}
          </select>
        </span>
      </label>
      <label>
        <BedDouble />
        <span>
          Stay type
          <select name="type">
            <option value="">Any stay type</option>
            <option value="student">Student hostel</option>
            <option value="professional">Professional stay</option>
            <option value="coliving">Co-living</option>
          </select>
        </span>
      </label>
      <label>
        <Wallet />
        <span>
          Monthly budget
          <select name="max">
            <option value="">Any budget</option>
            <option value="10000">Up to ₹10,000</option>
            <option value="15000">Up to ₹15,000</option>
            <option value="20000">Up to ₹20,000</option>
            <option value="30000">Up to ₹30,000</option>
          </select>
        </span>
      </label>
      <label>
        <CalendarDays />
        <span>
          Move-in date
          <input
            name="moveIn"
            type="date"
            min={today()}
            aria-label="Move-in date"
          />
        </span>
      </label>
      <Button type="submit">
        <Search size={16} /> Find a stay
      </Button>
    </form>
  )
}
export default function Home() {
  const featured = useData('/properties/featured', { preview: true })
  const questions = useData('/faqs', { preview: true })
  const testimonials = useData('/testimonials', { preview: true })
  return (
    <MotionConfig reducedMotion="user">
      <Meta title="Thoughtfully furnished stays in Pune" />
      <section className="hero-shell">
        <div
          className="hero"
          style={{ backgroundImage: 'url(' + photos.hero + ')' }}
        >
          <div className="hero-overlay" />
          <motion.div
            className="hero-copy"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.48 }}
          >
            <div className="hero-kicker">
              <span /> HOSTELS & CO-LIVING IN PUNE
            </div>
            <h1>
              Find a Space.
              <br />
              <em>Build a Life.</em>
            </h1>
            <p>
              Thoughtfully furnished rooms, easy everyday living, and a
              community that feels like home.
            </p>
            <div className="action-row">
              <Button to="/properties" variant="cream">
                Explore properties <ArrowUpRight size={17} />
              </Button>
              <Button to="/schedule-visit" variant="outline-light">
                Schedule a visit <ArrowRight size={17} />
              </Button>
            </div>
          </motion.div>
          <div className="hero-location">
            <MapPin size={17} />
            <span>Pune, Maharashtra</span>
          </div>
        </div>
        <SearchForm />
      </section>
      <div className="container proof-row">
        <span>
          <ShieldCheck /> Verified listings
        </span>
        <span>
          <KeyRound /> Move-in ready rooms
        </span>
        <span>
          <Wallet /> Transparent pricing
        </span>
        <span>
          <Users /> Community living
        </span>
      </div>
      <section className="section container featured">
        <Heading
          kicker="EXPLORE OUR HOMES"
          title="Our Kharadi branches"
          description="Compare private and shared rooms in Raghoba Patil Nagar. Food is included with monthly rent."
        >
          <Button to="/properties" variant="outline">
            View all properties <ArrowUpRight size={16} />
          </Button>
        </Heading>
        {featured.loading ? (
          <Skeleton />
        ) : (
          <>
            <ErrorBox error={featured.error} retry={featured.reload} />
            <div className="property-grid">
              {featured.data?.map((property) => (
                <PropertyCard key={property._id} property={property} />
              ))}
            </div>
            {featured.data?.length === 0 && (
              <p>New properties will appear here when published.</p>
            )}
          </>
        )}
      </section>
      <section className="section category-section">
        <div className="container">
          <Heading
            kicker="FIND YOUR FIT"
            title="A stay for every chapter"
            description="Choose a space that works with your schedule, budget and everyday routine."
          />
          <div className="category-grid">
            {categories.map(([name, path, , description], i) => {
              const Icon = categoryIcons[i]
              return (
                <Link to={'/' + path} key={path} className="category-card">
                  <span className="category-icon">
                    <Icon size={22} />
                  </span>
                  <h3>{name}</h3>
                  <p>{description}</p>
                  <ArrowUpRight size={18} className="category-arrow" />
                </Link>
              )
            })}
          </div>
        </div>
      </section>
      <Reveal>
        <section className="section container editorial">
          <div className="editorial-image">
            <img
              src={photos.terrace}
              loading="lazy"
              alt={'Covered terrace at ' + brand}
            />
            <span>
              <MapPin size={14} /> Shared living in Pune
            </span>
          </div>
          <div>
            <div className="eyebrow">LIFE AT {brand.toUpperCase()}</div>
            <h2>Make yourself at home.</h2>
            <p>
              Catch up over coffee, find a quiet place to study, or come back to
              a room that’s ready for you. Our spaces bring the practical things
              together so you can settle into your own routine.
            </p>
            <div className="editorial-perks">
              <span>
                <Wifi /> High-speed Wi-Fi
              </span>
              <span>
                <Sparkles /> Housekeeping
              </span>
              <span>
                <BedDouble /> Furnished rooms
              </span>
              <span>
                <ShieldCheck /> On-site security
              </span>
            </div>
            <div className="action-row">
              <Link className="text-link" to="/gallery">
                Explore the gallery <ArrowUpRight size={17} />
              </Link>
              <Link className="text-link" to="/amenities">
                View amenities <ArrowUpRight size={17} />
              </Link>
            </div>
          </div>
        </section>
      </Reveal>
      <section className="section cream-section">
        <div className="container">
          <Heading kicker="HOW IT WORKS" title="Three steps to move in" />
          <div className="steps">
            {[
              [
                'Find your place',
                'Compare properties, room types and monthly costs.',
              ],
              [
                'See it in person',
                'Schedule a visit and walk through the spaces.',
              ],
              [
                'Book your room',
                'Pick your move-in date and submit your booking.',
              ],
            ].map(([name, description], i) => (
              <div key={name}>
                <span>0{i + 1}</span>
                <h3>{name}</h3>
                <p>{description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
      <section className="section container">
        <Heading kicker="THE NEIGHBOURHOODS" title="Find your corner of Pune" />
        <div className="chips">
          {localities.map((place) => (
            <Link
              key={place}
              to={'/properties?locality=' + encodeURIComponent(place)}
            >
              <MapPin size={15} />
              {place}
              <ArrowUpRight size={14} />
            </Link>
          ))}
        </div>
      </section>
      {!!testimonials.data?.length && (
        <section className="section cream-section">
          <div className="container">
            <Heading title="From our residents" />
            <div className="property-grid">
              {testimonials.data.map((item) => (
                <blockquote className="panel" key={item._id}>
                  <p>“{item.quote}”</p>
                  <cite>
                    {item.name}
                    {item.demo ? ' · Demonstration' : ''}
                  </cite>
                </blockquote>
              ))}
            </div>
          </div>
        </section>
      )}
      <section className="container section home-faq">
        <Heading kicker="GOOD TO KNOW" title="Frequently asked questions">
          <Button to="/faq" variant="outline">
            See all FAQs <ArrowDown size={15} />
          </Button>
        </Heading>
        <Accordion items={(questions.data || faqs).slice(0, 4)} />
      </section>
      <div className="container section">
        <TourBanner />
      </div>
    </MotionConfig>
  )
}
