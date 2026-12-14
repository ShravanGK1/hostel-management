import { lazy, Suspense, useEffect } from 'react'
import { Route, Routes, useLocation } from 'react-router-dom'
import { MotionConfig } from 'framer-motion'
import Home from './Home'
import { categories } from './catalog'
import { Footer, Header, Skeleton, Toasts } from './ui'

const pages = (loader) => (name) =>
  lazy(() => loader().then((module) => ({ default: module[name] })))
const publicPage = pages(() => import('./Public'))
const propertyPage = pages(() => import('./Properties'))
const forms = pages(() => import('./Forms'))
const portal = pages(() => import('./Portal'))
const admin = pages(() => import('./Admin'))
const Properties = propertyPage('Properties'),
  PropertyDetails = propertyPage('PropertyDetails')
const Category = publicPage('Category'),
  Amenities = publicPage('Amenities'),
  Gallery = publicPage('Gallery'),
  About = publicPage('About'),
  FAQ = publicPage('FAQ'),
  Legal = publicPage('Legal'),
  NotFound = publicPage('NotFound')
const AuthPage = forms('AuthPage'),
  Contact = forms('Contact'),
  Visit = forms('Visit'),
  Booking = forms('Booking')
const Gate = portal('Gate'),
  PortalLayout = portal('PortalLayout'),
  ResidentHome = portal('ResidentHome'),
  ResidentBookings = portal('ResidentBookings'),
  ResidentPayments = portal('ResidentPayments'),
  ResidentServices = portal('ResidentServices'),
  Profile = portal('Profile')
const Analytics = admin('Analytics'),
  Management = admin('Management')
export default function App() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  return (
    <MotionConfig reducedMotion="user">
      <a className="skip" href="#main">
        Skip to content
      </a>
      <Header />
      <main id="main">
        <Suspense
          fallback={
            <div className="container section">
              <Skeleton />
            </div>
          }
        >
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/properties" element={<Properties />} />
            <Route
              path="/properties/:slug"
              element={<PropertyDetails key={pathname} />}
            />
            {categories.map(([, path]) => (
              <Route
                key={path}
                path={'/' + path}
                element={<Category key={path} path={path} />}
              />
            ))}
            <Route path="/amenities" element={<Amenities />} />
            <Route path="/gallery" element={<Gallery />} />
            <Route path="/about" element={<About />} />
            <Route path="/contact" element={<Contact />} />
            <Route path="/faq" element={<FAQ />} />
            <Route path="/schedule-visit" element={<Visit />} />
            {[
              'login',
              'register',
              'forgot-password',
              'reset-password',
              'verify-email',
            ].map((mode) => (
              <Route
                key={mode}
                path={'/' + mode}
                element={<AuthPage key={mode} mode={mode} />}
              />
            ))}
            <Route element={<Gate />}>
              <Route
                path="/booking/:propertyId"
                element={<Booking key={pathname} />}
              />
              <Route path="/dashboard" element={<PortalLayout />}>
                <Route index element={<ResidentHome />} />
                <Route path="bookings" element={<ResidentBookings />} />
                <Route path="payments" element={<ResidentPayments />} />
                <Route path="services" element={<ResidentServices />} />
                <Route path="profile" element={<Profile />} />
              </Route>
            </Route>
            <Route element={<Gate staff />}>
              <Route path="/admin" element={<PortalLayout admin />}>
                <Route index element={<Analytics overview />} />
                <Route path="analytics" element={<Analytics />} />
                {[
                  'properties',
                  'rooms',
                  'bookings',
                  'residents',
                  'payments',
                  'enquiries',
                  'services',
                  'content',
                ].map((section) => (
                  <Route
                    key={section}
                    path={section}
                    element={<Management key={section} section={section} />}
                  />
                ))}
              </Route>
            </Route>
            <Route path="/privacy" element={<Legal privacy />} />
            <Route path="/terms" element={<Legal />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </main>
      <Footer />
      <Toasts />
    </MotionConfig>
  )
}
