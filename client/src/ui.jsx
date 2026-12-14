import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { useSelector } from 'react-redux'
import { Helmet } from 'react-helmet-async'
import { motion } from 'framer-motion'
import {
  ArrowRight,
  ArrowUpRight,
  BedDouble,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  House,
  Instagram,
  MapPin,
  Menu,
  Star,
  Wifi,
  X,
} from 'lucide-react'
import { brand, categories, label, money, photos } from './catalog'

export const Button = ({
  to,
  variant = 'primary',
  children,
  className = '',
  ...props
}) =>
  to ? (
    <Link to={to} className={'button ' + variant + ' ' + className} {...props}>
      {children}
    </Link>
  ) : (
    <button className={'button ' + variant + ' ' + className} {...props}>
      {children}
    </button>
  )
export const Logo = () => (
  <Link to="/" className="wordmark" aria-label={brand + ' home'}>
    <span className="logo-icon">
      <House size={19} strokeWidth={1.65} />
    </span>
    <span>{brand}</span>
  </Link>
)
export function Meta({
  title,
  description = 'Furnished co-living, hostels and private rooms in Pune. Explore available properties and schedule a property visit.',
  image = photos.hero,
  structured,
}) {
  const path = useLocation().pathname
  const site = (
    import.meta.env.VITE_SITE_URL || window.location.origin
  ).replace(/\/$/, '')
  const fullTitle = title + ' | ' + brand
  return (
    <Helmet>
      <title>{fullTitle}</title>
      <link rel="canonical" href={site + path} />
      <meta name="description" content={description} />
      <meta property="og:title" content={fullTitle} />
      <meta property="og:description" content={description} />
      <meta property="og:url" content={site + path} />
      <meta property="og:image" content={new URL(image, site).href} />
      {structured && (
        <script type="application/ld+json">
          {JSON.stringify(structured).replaceAll('<', '\\u003c')}
        </script>
      )}
    </Helmet>
  )
}
export function Header() {
  const { user } = useSelector((state) => state.auth)
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)
  const [stays, setStays] = useState(false)
  useEffect(() => {
    setOpen(false)
    setStays(false)
  }, [pathname])
  const portal = ['admin', 'manager'].includes(user?.role)
    ? '/admin'
    : '/dashboard'
  return (
    <header className="header">
      <div className="header-inner">
        <Logo />
        <button
          className="icon-btn burger"
          aria-label={open ? 'Close menu' : 'Open menu'}
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {open ? <X /> : <Menu />}
        </button>
        <div className={'navigation ' + (open ? 'is-open' : '')}>
          <nav aria-label="Main navigation">
            <NavLink to="/" end>
              Home
            </NavLink>
            <NavLink to="/properties">Explore</NavLink>
            <div
              className="nav-drop"
              onKeyDown={(e) => {
                if (e.key === 'Escape') setStays(false)
              }}
            >
              <button aria-expanded={stays} onClick={() => setStays(!stays)}>
                Stay Types <ChevronDown size={14} />
              </button>
              {stays && (
                <div className="dropdown">
                  {categories.map(([name, path]) => (
                    <NavLink key={path} to={'/' + path}>
                      {name}
                    </NavLink>
                  ))}
                </div>
              )}
            </div>
            <NavLink to="/amenities">Amenities</NavLink>
            <NavLink to="/gallery">Gallery</NavLink>
            <NavLink to="/about">About</NavLink>
          </nav>
          <div className="header-actions">
            <Link to={user ? portal : '/login'}>
              {user ? 'My account' : 'Log in'}
            </Link>
            <Button to="/schedule-visit" variant="primary">
              Schedule a visit <ArrowUpRight size={15} />
            </Button>
          </div>
        </div>
      </div>
    </header>
  )
}
export function Footer() {
  return (
    <footer className="footer">
      <div className="container footer-main">
        <div>
          <Logo />
          <p>
            Thoughtfully furnished homes for the way you live, study and work in
            Pune.
          </p>
          <Link to="/gallery" className="text-link">
            <Instagram size={17} /> Life at {brand}
          </Link>
        </div>
        <div>
          <h3>Find a stay</h3>
          <Link to="/properties">All properties</Link>
          <Link to="/student-hostels">Student hostels</Link>
          <Link to="/professional-hostels">Professional stays</Link>
          <Link to="/co-living">Co-living</Link>
        </div>
        <div>
          <h3>Discover</h3>
          <Link to="/amenities">Amenities</Link>
          <Link to="/gallery">Gallery</Link>
          <Link to="/about">About us</Link>
          <Link to="/faq">FAQs</Link>
        </div>
        <div>
          <h3>Get in touch</h3>
          <Link to="/contact">Contact us</Link>
          <Link to="/schedule-visit">Schedule a visit</Link>
          <Link to="/dashboard">Resident portal</Link>
          <span>Pune, Maharashtra, India</span>
        </div>
      </div>
      <div className="container footer-bottom">
        <span>
          © {new Date().getFullYear()} {brand}
        </span>
        <div>
          <Link to="/privacy">Privacy policy</Link>
          <Link to="/terms">Terms & conditions</Link>
        </div>
      </div>
    </footer>
  )
}
export function Heading({ kicker, title, description, children }) {
  return (
    <div className="section-heading">
      <div>
        {kicker && <div className="eyebrow">{kicker}</div>}
        <h2>{title}</h2>
        {description && <p>{description}</p>}
      </div>
      {children}
    </div>
  )
}
export const Reveal = ({ children }) => (
  <motion.div
    initial={{ opacity: 0, y: 12 }}
    whileInView={{ opacity: 1, y: 0 }}
    viewport={{ once: true, amount: 0.08 }}
    transition={{ duration: 0.36 }}
  >
    {children}
  </motion.div>
)
export function Intro({ title, description, kicker, children }) {
  return (
    <section className="page-intro">
      <div className="container">
        {kicker && <div className="eyebrow">{kicker}</div>}
        <h1>{title}</h1>
        {description && <p>{description}</p>}
        {children}
      </div>
    </section>
  )
}
export const Breadcrumb = ({ entries }) => (
  <nav className="breadcrumbs" aria-label="Breadcrumb">
    <Link to="/">Home</Link>
    {entries.map(([name, path]) => (
      <span key={name}>
        <ChevronRight size={13} />
        {path ? (
          <Link to={path}>{name}</Link>
        ) : (
          <span aria-current="page">{name}</span>
        )}
      </span>
    ))}
  </nav>
)
export const Empty = ({ title = 'Nothing to show yet', children }) => (
  <div className="empty">
    <h3>{title}</h3>
    {children}
  </div>
)
export const Skeleton = ({ count = 3 }) => (
  <div className="property-grid" aria-label="Loading" role="status">
    {Array.from({ length: count }, (_, i) => (
      <div className="skeleton" key={i} />
    ))}
  </div>
)
export const ErrorBox = ({ error, retry }) =>
  error && (
    <div className="error-box" role="alert">
      {error}
      {retry && <button onClick={retry}>Try again</button>}
    </div>
  )
export function PropertyCard({ property: p }) {
  return (
    <article className="property-card">
      <Link
        to={'/properties/' + p.slug}
        className="property-photo"
        aria-label={'View ' + p.name}
      >
        <img
          src={p.images?.[0] || photos.hero}
          alt={
            p.mapUrl
              ? 'Shared room from the ' + brand + ' photo collection'
              : 'Furnished interior at ' + p.name
          }
          loading="lazy"
        />
        <span className="availability">
          <i />
          {p.previewInventory
            ? 'Preview availability'
            : p.availableBeds
              ? 'Available'
              : 'Check availability'}
        </span>
        {p.rating > 0 && (
          <span className="rating">
            <Star size={13} fill="currentColor" /> {Number(p.rating).toFixed(1)}
          </span>
        )}
      </Link>
      <div className="property-content">
        <div className="property-topline">
          <span>
            <MapPin size={14} /> {p.locality}, {p.city}
          </span>
          <span>{label(p.type)}</span>
        </div>
        <Link to={'/properties/' + p.slug}>
          <h3>{p.name}</h3>
        </Link>
        {p.mapUrl && p.address && (
          <a
            className="text-link"
            href={p.mapUrl}
            target="_blank"
            rel="noreferrer"
          >
            <MapPin size={14} /> {p.address}
          </a>
        )}
        <div className="property-perks">
          <span>
            <BedDouble size={15} />{' '}
            {p.occupancy?.map(label).join(' / ') || 'Furnished rooms'}
          </span>
          {p.amenities?.includes('Wi-Fi') && (
            <span>
              <Wifi size={15} /> Wi-Fi
            </span>
          )}
          {p.amenities?.includes('Meals') && <span>Food included</span>}
        </div>
        <div className="property-price">
          <div>
            <strong>{money(p.rentPaise)}</strong>
            <span> / month</span>
          </div>
          <Link
            to={'/properties/' + p.slug}
            aria-label={'Details for ' + p.name}
            className="icon-btn"
          >
            <ArrowUpRight size={20} />
          </Link>
        </div>
        <Link className="tour-link" to={'/schedule-visit?property=' + p._id}>
          <CalendarDays size={14} /> Book a tour
        </Link>
      </div>
    </article>
  )
}
export function Accordion({ items = [] }) {
  return (
    <div className="accordion">
      {items.map((item) => (
        <details key={item.question}>
          <summary>
            {item.question}
            <ChevronDown size={19} />
          </summary>
          <p>{item.answer}</p>
        </details>
      ))}
    </div>
  )
}
export function Lightbox({ images, index, onChange, onClose }) {
  const dialog = useRef(null)
  useEffect(() => {
    const el = dialog.current
    el.showModal()
    return () => el.close()
  }, [])
  const move = (step) =>
    onChange((index + step + images.length) % images.length)
  return (
    <dialog
      ref={dialog}
      className="lightbox"
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onKeyDown={(event) => {
        if (event.key === 'ArrowLeft') move(-1)
        if (event.key === 'ArrowRight') move(1)
      }}
      onClick={(event) => {
        if (event.target === dialog.current) onClose()
      }}
    >
      <button
        type="button"
        className="icon-btn close-lightbox"
        aria-label="Close gallery"
        onClick={onClose}
      >
        <X />
      </button>
      <div>
        <button
          type="button"
          className="icon-btn"
          aria-label="Previous image"
          onClick={() => move(-1)}
        >
          <ChevronLeft />
        </button>
        <img
          src={images[index].url || images[index]}
          alt={images[index].title || 'Property interior'}
        />
        <button
          type="button"
          className="icon-btn"
          aria-label="Next image"
          onClick={() => move(1)}
        >
          <ChevronRight />
        </button>
      </div>
      <p>
        {index + 1} / {images.length}
      </p>
    </dialog>
  )
}
export function Toasts() {
  const [items, setItems] = useState([])
  useEffect(() => {
    const timers = new Set()
    const add = (event) => {
      const item = event.detail
      setItems((list) => [...list, item])
      const timer = setTimeout(() => {
        setItems((list) => list.filter((entry) => entry.id !== item.id))
        timers.delete(timer)
      }, 4500)
      timers.add(timer)
    }
    window.addEventListener('staynest-toast', add)
    return () => {
      window.removeEventListener('staynest-toast', add)
      timers.forEach(clearTimeout)
    }
  }, [])
  return (
    <div className="toast-list" aria-live="polite">
      {items.map((item) => (
        <div className={'toast ' + item.kind} key={item.id}>
          <Check size={17} />
          {item.text}
        </div>
      ))}
    </div>
  )
}
export function TourBanner() {
  return (
    <section className="tour-banner">
      <div>
        <div className="eyebrow">SEE IT FOR YOURSELF</div>
        <h2>Come on in.</h2>
        <p>
          Walk through the rooms, meet the team and get a feel for your next
          neighbourhood.
        </p>
      </div>
      <Button to="/schedule-visit" variant="cream">
        Schedule a visit <ArrowRight size={17} />
      </Button>
    </section>
  )
}
