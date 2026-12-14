export const defaultBrand = 'Nakshatra Stays'
export const brand = import.meta.env?.VITE_BRAND_NAME || defaultBrand
export const photos = {
  hero: '/images/property/sunlit-shared-room.webp',
  terrace: '/images/property/terrace-seating.webp',
  shared: '/images/property/shared-room-beds.webp',
  alternate: '/images/property/shared-room-entry.webp',
  private: '/images/property/single-room.webp',
  bathroom: '/images/property/tiled-bathroom.webp',
  exterior: '/images/property/building-exterior.webp',
}
export const localities = [
  'Kharadi',
  'Hinjawadi',
  'Wakad',
  'Viman Nagar',
  'Baner',
  'Hadapsar',
  'Pimpri-Chinchwad',
  'Kothrud',
]
export const categories = [
  [
    'Student Hostels',
    'student-hostels',
    'student',
    'A comfortable base for campus life, with room to study and a community to settle into.',
  ],
  [
    'Professional Stays',
    'professional-hostels',
    'professional',
    'Furnished homes near Puneâ€™s business districts, with reliable Wi-Fi and room for your routine.',
  ],
  [
    'Premium Co-Living',
    'co-living',
    'coliving',
    'Your own space, with shared lounges and a community on your doorstep.',
  ],
  [
    'Short-Term Stays',
    'short-term',
    'short',
    'Flexible furnished accommodation for short projects, internships and visits.',
  ],
  [
    'Long-Term Rentals',
    'long-term',
    'long',
    'A well-equipped home you can make your own for the longer run.',
  ],
  [
    'Private Rooms',
    'private-rooms',
    'private',
    'More privacy and a furnished room all to yourself.',
  ],
  [
    'Shared Rooms',
    'shared-rooms',
    'shared',
    'Share the cost and settle in alongside like-minded housemates.',
  ],
]
export const amenities = [
  ['Wi-Fi', 'High-speed internet for work calls, study and streaming.'],
  ['24/7 Security', 'Round-the-clock support at participating properties.'],
  ['CCTV', 'Monitoring in designated common areas.'],
  ['Biometric Access', 'Controlled entry at selected residences.'],
  ['Housekeeping', 'Scheduled cleaning for common spaces.'],
  ['Laundry', 'On-site machines or scheduled laundry services.'],
  ['Furnished Rooms', 'A bed, storage and the essentials to settle in.'],
  ['Air Conditioning', 'Climate-controlled rooms where available.'],
  ['Power Backup', 'Backup power for essential systems.'],
  ['Gym', 'Convenient access to fitness equipment.'],
  ['Recreation', 'Shared space for downtime and games.'],
  ['Study Area', 'Quiet corners for focused study.'],
  ['Coworking', 'Desks and Wi-Fi for a productive day.'],
  ['Parking', 'Designated vehicle parking at selected properties.'],
  ['RO Water', 'Filtered drinking water on site.'],
  ['Meals', 'See the propertyâ€™s meal schedule and options.'],
  ['Community Kitchen', 'A shared kitchen in selected residences.'],
  ['Hot Water', 'Hot water facilities in resident bathrooms.'],
  ['Maintenance', 'Send and track maintenance requests through your account.'],
  ['Rooftop & Lounge', 'Shared areas for fresh air, reading or catching up.'],
]
export const faqs = [
  {
    question: 'What is included in my monthly rent?',
    answer:
      'Furnishings and the amenities listed on the property page are included unless the listing says otherwise. Meals, utilities or laundry can vary by property.',
  },
  {
    question: 'Can I visit a property before booking?',
    answer:
      'Yes. Choose a property and a preferred time on the Schedule a Visit page. You can track your request after signing in.',
  },
  {
    question: 'How much is the security deposit?',
    answer:
      'The deposit depends on your room and property. You can see it in the cost breakdown before you submit a booking.',
  },
  {
    question: 'Can I book for a short stay?',
    answer:
      'Yes. Use the Short-Term Stays page to see properties offering shorter agreements and check their minimum stay.',
  },
  {
    question: 'How do I pay rent or report a problem?',
    answer:
      'Sign in to the resident portal to view invoices, download receipts or submit a service request.',
  },
]
const names = [
  'The Olive House',
  'Oak & Ivy Residence',
  'The Fern Collective',
  'Juniper Court',
  'Willow Commons',
  'Cedar House',
  'Moss & Maple',
  'The Linden Loft',
  'Sage Residency',
  'Haven on the Hill',
  'Birch House',
  'The Copperleaf',
]
const types = [
  'coliving',
  'professional',
  'student',
  'coliving',
  'professional',
  'student',
]
const images = [photos.shared, photos.private, photos.alternate]
export const catalog = names.map((name, index) => {
  const type = types[index % types.length]
  const rentPaise =
    [1250000, 1090000, 850000][index % 3] + Math.floor(index / 3) * 40000
  return {
    _id: String(index + 1).padStart(24, '0'),
    name,
    slug: name.toLowerCase().replaceAll(' & ', ' and ').replaceAll(' ', '-'),
    city: 'Pune',
    locality: localities[index % localities.length],
    type,
    gender: ['coed', 'coed', 'girls', 'boys'][index % 4],
    occupancy: [1, 2, 3].slice(0, (index % 3) + 1),
    airConditioned: index % 4 !== 2,
    attachedBathroom: index % 3 !== 2,
    stayTypes: index % 3 === 0 ? ['short', 'long'] : ['long'],
    rentPaise,
    depositPaise: rentPaise,
    rating: [4.9, 4.8, 4.7, 4.6][index % 4],
    featured: index < 3,
    availableBeds: index === 9 ? 0 : 3 + (index % 6),
    images: [images[index % 3], photos.hero, images[(index + 1) % 3]],
    amenities: [
      'Wi-Fi',
      'Laundry',
      ['Meals', 'Gym', 'Coworking'][index % 3],
      '24/7 Security',
      'Housekeeping',
      'Furnished Rooms',
      ...(index % 2 === 0 ? ['Parking'] : []),
    ],
    description:
      'A thoughtfully furnished Pune residence with naturally lit rooms, inviting common areas and everyday essentials close at hand.',
    meals:
      index % 3 === 0
        ? 'Check the weekly menu at reception.'
        : 'Ask the host about local meal options.',
    rules: [
      'Quiet hours start at 10 pm.',
      'Guests must check in at reception.',
      'Smoking is restricted to designated outdoor areas.',
    ],
    policy:
      'Check in from 2 pm and check out by 11 am. Bring a government-issued ID.',
    nearby: [
      'Neighbourhood bus stops and shops',
      'Local clinics and pharmacies',
      'Puneâ€™s university and business districts',
    ],
    coordinates: [
      [18.5515, 73.9497],
      [18.5913, 73.7389],
      [18.5991, 73.7624],
      [18.5679, 73.9143],
      [18.559, 73.7868],
      [18.5089, 73.9259],
      [18.6298, 73.7997],
      [18.5074, 73.8077],
    ][index % 8],
  }
})
export const roomRates = [
  { number: 'DOUBLE', name: 'Double sharing', capacity: 2, rentPaise: 799900 },
  { number: 'SINGLE', name: 'Single private', capacity: 1, rentPaise: 1099900 },
  { number: 'TRIPLE', name: 'Triple sharing', capacity: 3, rentPaise: 749900 },
  {
    number: 'STUDIO',
    name: 'Studio private room',
    capacity: 1,
    rentPaise: 1599900,
  },
].map((room) => ({ ...room, mealsIncluded: true }))

const area = 'Raghoba Patil Nagar, Kharadi, Pune'
const maps = (address) =>
  'https://www.google.com/maps/search/?api=1&query=' +
  encodeURIComponent(address)

export const branchCatalog = [
  [
    'Kranti Park Lane',
    'kranti-park-lane',
    'Kranti Park Lane 1, ' + area + ' 411014',
  ],
  ['Kharadkar Park', 'kharadkar-park', 'Kharadkar Park, ' + area],
  [
    'Swami Samarth Colony',
    'swami-samarth-colony',
    'Swami Samarth Colony Lane 1, ' + area,
  ],
].map(([name, slug, address], index) => ({
  _id: String(index + 101).padStart(24, '0'),
  name,
  slug,
  address,
  mapUrl: maps(address),
  city: 'Pune',
  locality: 'Kharadi',
  type: 'coliving',
  gender: 'coed',
  occupancy: [1, 2, 3],
  stayTypes: ['long'],
  description:
    'A branch in Raghoba Patil Nagar, Kharadi. Choose a shared room, a private room or a private studio, with food included in the monthly rent.',
  rentPaise: Math.min(...roomRates.map((room) => room.rentPaise)),
  depositPaise: 0,
  featured: true,
  availableBeds: 0,
  images: [
    photos.hero,
    photos.private,
    photos.terrace,
    photos.exterior,
    photos.bathroom,
  ],
  amenities: ['Meals', 'Furnished Rooms'],
  meals: 'Food is included with all four monthly room options.',
}))

export const gallery = [
  ['sunlit-shared-room', 'Sunlit shared room', 'Rooms'],
  ['shared-room-beds', 'Beds and wardrobes in a shared room', 'Rooms'],
  ['shared-room-entry', 'Shared room from the doorway', 'Rooms'],
  ['shared-room-interior', 'Shared room interior', 'Rooms'],
  ['room-with-window', 'Room with a window', 'Rooms'],
  ['room-storage', 'Bedside storage', 'Rooms'],
  ['room-entrance', 'Room entrance', 'Rooms'],
  ['room-with-desk', 'Room with a desk', 'Rooms'],
  ['single-room', 'Single room with a bed', 'Rooms'],
  ['single-room-angle', 'Another view of the single room', 'Rooms'],
  ['room-wardrobe', 'Wardrobe and storage', 'Rooms'],
  ['terrace-seating', 'Roof terrace', 'Common spaces'],
  ['terrace-walkway', 'Terrace walkway', 'Common spaces'],
  ['covered-terrace', 'Covered terrace', 'Common spaces'],
  ['interior-staircase', 'Interior staircase', 'Common spaces'],
  ['drinking-water-station', 'Drinking water station', 'Facilities'],
  ['laundry-area', 'Laundry area', 'Facilities'],
  ['tiled-bathroom', 'Tiled bathroom', 'Bathrooms'],
  ['compact-bathroom', 'Compact bathroom', 'Bathrooms'],
  ['bathroom-with-window', 'Bathroom with a window', 'Bathrooms'],
  ['building-exterior', 'Building exterior', 'Exteriors'],
  ['main-entrance', 'Main entrance', 'Exteriors'],
  ['building-at-night', 'Building at night', 'Exteriors'],
].map(([file, title, category]) => ({
  title,
  category,
  url: '/images/property/' + file + '.webp',
}))
export const money = (paise) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: paise % 100 ? 2 : 0,
  }).format((paise || 0) / 100)
export const today = () =>
  new Date(Date.now() + 19800000).toISOString().slice(0, 10)
export const roomName = (room) =>
  room.name || 'Room ' + room.number + ' · ' + label(room.capacity)
export const label = (token) =>
  ({
    coliving: 'Co-Living',
    professional: 'Professional Stay',
    student: 'Student Hostel',
    coed: 'Co-ed',
    short: 'Short term',
    long: 'Long term',
    1: 'Single',
    2: 'Double',
    3: 'Triple',
  })[token] ||
  String(token ?? '')
    .replaceAll('_', ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
export function previewSearch(params, properties = branchCatalog) {
  const get = (key) => params.get(key)
  let items = properties.filter(
    (p) =>
      (!get('q') ||
        p.name.toLowerCase().includes(get('q').trim().toLowerCase())) &&
      (!get('city') || get('city').toLowerCase() === p.city.toLowerCase()) &&
      (!get('locality') || p.locality === get('locality')) &&
      (!get('type') || p.type === get('type')) &&
      (!get('gender') || p.gender === get('gender')) &&
      (!get('stay') || p.stayTypes.includes(get('stay'))) &&
      (!get('min') || p.rentPaise >= Number(get('min')) * 100) &&
      (!get('max') || p.rentPaise <= Number(get('max')) * 100) &&
      (!get('occupancy') ||
        (get('occupancy') === 'shared'
          ? p.occupancy.some((size) => size > 1)
          : p.occupancy.includes(Number(get('occupancy'))))) &&
      (!get('ac') || p.airConditioned === (get('ac') === 'true')) &&
      (!get('bathroom') || p.attachedBathroom) &&
      (!get('available') || p.availableBeds > 0) &&
      params.getAll('amenity').every((a) => p.amenities.includes(a)),
  )
  const comparators = {
    price_asc: (a, b) => a.rentPaise - b.rentPaise,
    price_desc: (a, b) => b.rentPaise - a.rentPaise,
    rating: (a, b) => b.rating - a.rating,
    availability: (a, b) => b.availableBeds - a.availableBeds,
    recent: (a, b) => b._id.localeCompare(a._id),
  }
  items = items.sort(
    comparators[get('sort')] ||
      ((a, b) => Number(b.featured) - Number(a.featured)),
  )
  const page = Math.max(1, Number(get('page')) || 1)
  return {
    items: items.slice((page - 1) * 9, page * 9),
    total: items.length,
    pages: Math.max(1, Math.ceil(items.length / 9)),
    page,
  }
}
