const day = 86400000

export function stayEnd(start, count, nightly) {
  if (!start || !Number.isInteger(count) || count < 1) return ''
  const date = new Date(start + 'T00:00:00Z')
  if (!Number.isFinite(date.valueOf())) return ''
  if (nightly) date.setUTCDate(date.getUTCDate() + count)
  else {
    const dayOfMonth = date.getUTCDate()
    date.setUTCDate(1)
    date.setUTCMonth(date.getUTCMonth() + count)
    const lastDay = new Date(
      Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0),
    ).getUTCDate()
    date.setUTCDate(Math.min(dayOfMonth, lastDay))
  }
  return date.toISOString().slice(0, 10)
}

export function stayDuration(booking) {
  const start = booking.start?.slice(0, 10)
  const end = booking.end?.slice(0, 10)
  const legacyNightly =
    booking.months === 1 && start && end && stayEnd(start, 1, false) !== end
  const nights =
    booking.nights ??
    (legacyNightly
      ? Math.round((Date.parse(end) - Date.parse(start)) / day)
      : 0)
  const count = nights || booking.months
  if (!count) return '—'
  return count + ' ' + (nights ? 'night' : 'month') + (count === 1 ? '' : 's')
}
