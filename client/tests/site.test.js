import { describe, expect, it } from 'vitest'
import { portalAccess, emailRules, passwordRules } from '../src/access'
import {
  branchCatalog,
  catalog,
  categories,
  gallery,
  money,
  previewSearch,
  roomRates,
} from '../src/catalog'
import { stayDuration, stayEnd } from '../src/stay-dates'

describe('protected route decisions', () => {
  it('waits on session restore and directs guests to login', () => {
    expect(portalAccess({ user: null, loading: true })).toBe('loading')
    expect(portalAccess({ user: null, loading: false })).toBe('login')
  })
  it('protects the admin portal and accepts property managers', () => {
    expect(portalAccess({ user: { role: 'resident' } }, true)).toBe('resident')
    expect(portalAccess({ user: { role: 'manager' } }, true)).toBe('allow')
    expect(portalAccess({ user: { role: 'admin' } }, true)).toBe('allow')
    expect(portalAccess({ user: { role: 'resident' } })).toBe('allow')
  })
})
describe('form validation', () => {
  it('rejects malformed email addresses', () => {
    expect(emailRules.pattern.value.test('resident@')).toBe(false)
    expect(emailRules.pattern.value.test('resident@staynest.example')).toBe(
      true,
    )
  })
  it('restricts password length in bcrypt input bytes', () => {
    expect(passwordRules.minLength.value).toBe(10)
    expect(passwordRules.validate('😀'.repeat(19))).toMatch(/72/)
    expect(passwordRules.validate('😀'.repeat(18))).toBe(true)
  })
})
describe('preview catalogue', () => {
  it('offers seven category routes and twelve fictional properties', () => {
    expect(categories).toHaveLength(7)
    expect(catalog).toHaveLength(12)
    expect(new Set(catalog.map((p) => p.slug)).size).toBe(12)
  })
  it('preserves locality, budget and amenity filters', () => {
    const { items } = previewSearch(
      new URLSearchParams({
        city: 'pune',
        locality: 'Kharadi',
        max: '14000',
        amenity: 'Meals',
      }),
    )
    expect(items.length).toBeGreaterThan(0)
    expect(
      items.every(
        (p) =>
          p.locality === 'Kharadi' &&
          p.rentPaise <= 1400000 &&
          p.amenities.includes('Meals'),
      ),
    ).toBe(true)
  })
  it('paginates and formats integer paise', () => {
    const first = previewSearch(new URLSearchParams(), catalog)
    const second = previewSearch(new URLSearchParams({ page: '2' }), catalog)
    expect(first.items).toHaveLength(9)
    expect(second.items).toHaveLength(3)
    expect(money(1250000)).toBe('₹12,500')
  })
  it('publishes three Kharadi branches with four food-inclusive rates and the supplied photos', () => {
    expect(previewSearch(new URLSearchParams()).items).toEqual(branchCatalog)
    expect(
      branchCatalog.every(
        (branch) =>
          branch.address.includes('Raghoba Patil Nagar') &&
          branch.mapUrl.includes('google.com/maps'),
      ),
    ).toBe(true)
    expect(roomRates.map((room) => room.rentPaise)).toEqual([
      799900, 1099900, 749900, 1599900,
    ])
    expect(roomRates.every((room) => room.mealsIncluded)).toBe(true)
    expect(new Set(gallery.map((photo) => photo.url)).size).toBe(23)
  })
})

it('shows nightly and monthly durations without treating February as a fixed length', () => {
  expect(stayEnd('2027-01-31', 1, false)).toBe('2027-02-28')
  expect(
    stayDuration({ months: 1, start: '2027-01-31', end: '2027-02-28' }),
  ).toBe('1 month')
  expect(
    stayDuration({ nights: 28, start: '2027-01-31', end: '2027-02-28' }),
  ).toBe('28 nights')
})
