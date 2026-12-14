import { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { Link } from 'react-router-dom'

export default function PropertyMap({ properties = [] }) {
  const el = useRef(null)
  const hasCoordinates = properties.some((p) => p.coordinates?.length === 2)
  useEffect(() => {
    if (!hasCoordinates) return
    const map = L.map(el.current, { scrollWheelZoom: false }).setView(
      [18.55, 73.86],
      11,
    )
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map)
    const coords = []
    for (const property of properties) {
      if (property.coordinates?.length !== 2) continue
      coords.push(property.coordinates)
      const link = document.createElement('a')
      link.href = '/properties/' + encodeURIComponent(property.slug)
      link.textContent = property.name
      L.circleMarker(property.coordinates, {
        radius: 9,
        color: '#fff',
        weight: 2,
        fillColor: '#163d35',
        fillOpacity: 1,
      })
        .addTo(map)
        .bindPopup(link)
    }
    if (coords.length === 1) map.setView(coords[0], 15)
    if (coords.length > 1)
      map.fitBounds(coords, { padding: [20, 20], maxZoom: 14 })
    return () => map.remove()
  }, [properties, hasCoordinates])
  return (
    <div>
      {hasCoordinates && (
        <div className="map" ref={el} aria-label="Property locations" />
      )}
      <div className="chips" style={{ marginTop: 10 }}>
        {properties.map((p) =>
          p.mapUrl ? (
            <a key={p._id} href={p.mapUrl} target="_blank" rel="noreferrer">
              {p.name} · Google Maps
            </a>
          ) : (
            <Link key={p._id} to={'/properties/' + p.slug}>
              {p.name}
            </Link>
          ),
        )}
      </div>
    </div>
  )
}
