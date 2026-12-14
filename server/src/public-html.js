import { photos } from '../../client/src/catalog.js'

const copy = {
  '/': [
    'Find a Space. Build a Life.',
    'Thoughtfully furnished rooms, easy everyday living, and a community that feels like home in Pune.',
  ],
  '/properties': [
    'Find your next home.',
    'Compare furnished hostels, private rooms and co-living spaces across Pune.',
  ],
  '/co-living': [
    'Premium Co-Living',
    'Furnished rooms and shared lounges in Pune’s co-living neighbourhoods.',
  ],
  '/student-hostels': [
    'Student Hostels',
    'Find a furnished room with a comfortable place to study near your college.',
  ],
  '/professional-hostels': [
    'Professional Stays',
    'Explore well-connected furnished accommodation near Pune’s business districts.',
  ],
  '/short-term': [
    'Short-Term Stays',
    'Flexible rooms for projects, internships and visits.',
  ],
  '/long-term': [
    'Long-Term Rentals',
    'Find furnished rooms for extended stays in Pune.',
  ],
  '/private-rooms': [
    'Private Rooms',
    'Compare single-occupancy furnished rooms across Pune.',
  ],
  '/shared-rooms': [
    'Shared Rooms',
    'Find double and triple occupancy rooms across Pune.',
  ],
  '/amenities': [
    'Everything you need to settle in.',
    'Compare amenities such as Wi-Fi, housekeeping and furnished rooms across our properties.',
  ],
  '/gallery': [
    'Inside {brand}.',
    'See rooms, lounges and the spaces residents share.',
  ],
  '/about': [
    'A home you can settle into.',
    'Explore our approach to furnished hostel and co-living accommodation in Pune.',
  ],
  '/contact': [
    'Let’s talk about your stay.',
    'Contact the property team about rooms, tours or an existing booking.',
  ],
  '/faq': [
    'Frequently asked questions',
    'Find answers about booking, payments, amenities and moving in.',
  ],
  '/schedule-visit': [
    'Come see your next home.',
    'Request a visit to a Pune hostel or co-living property.',
  ],
  '/privacy': [
    'Privacy policy',
    'Read how {brand} uses account and booking information.',
  ],
  '/terms': [
    'Terms and conditions',
    'Review the terms for property visits, stays and booking requests.',
  ],
}
const escape = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (char) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        char
      ],
  )
export function renderPage({ template, path, site, brand, property }) {
  const base = copy[path]
  const heading = property?.name || base?.[0].replace('{brand}', () => brand)
  const description =
    property?.description ||
    base?.[1].replace('{brand}', () => brand) ||
    'Furnished hostel and co-living accommodation in Pune.'
  const title =
    (heading ||
      path
        .slice(1)
        .replaceAll('/', ' · ')
        .replaceAll('-', ' ')
        .replace(/\b\w/g, (char) => char.toUpperCase()) ||
      'Explore') +
    ' | ' +
    brand
  const image = new URL(property?.images?.[0] || photos.hero, site).href
  const canonical = escape(site + path)
  const structure = property
    ? '<script type="application/ld+json" data-rh="true">' +
      JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'LodgingBusiness',
        name: property.name,
        image,
        address: {
          '@type': 'PostalAddress',
          addressLocality: property.city,
          streetAddress: property.address || property.locality,
        },
      }).replaceAll('<', '\\u003c') +
      '</script>'
    : ''
  const html = template
    .replace(
      /<title>.*?<\/title>/,
      () => '<title>' + escape(title) + '</title>',
    )
    .replace(
      /<meta\s+name="description"[^>]*>/,
      () =>
        '<meta name="description" data-rh="true" content="' +
        escape(description) +
        '">',
    )
    .replace(
      '</head>',
      () =>
        '<link rel="canonical" data-rh="true" href="' +
        canonical +
        '"><meta property="og:title" data-rh="true" content="' +
        escape(title) +
        '"><meta property="og:description" data-rh="true" content="' +
        escape(description) +
        '"><meta property="og:image" data-rh="true" content="' +
        escape(image) +
        '">' +
        structure +
        '</head>',
    )
  if (!heading) return html
  const links = property
    ? '<a href="/properties">All properties</a> <a href="/schedule-visit?property=' +
      property._id +
      '">Schedule a visit</a>'
    : '<a href="/properties">Explore properties</a> <a href="/schedule-visit">Schedule a visit</a>'
  return html.replace(
    '<div id="root"></div>',
    () =>
      '<div id="root"><main class="container section"><h1>' +
      escape(heading) +
      '</h1><p>' +
      escape(description) +
      '</p><nav aria-label="Accommodation options">' +
      links +
      '</nav></main></div>',
  )
}
