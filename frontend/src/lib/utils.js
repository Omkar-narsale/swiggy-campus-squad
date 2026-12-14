// Pure display helpers. All domain configuration (campuses, slots, rewards,
// categories, pricing tiers) is served by the backend at GET /config.

export function formatRupees(amount) {
  const rounded = Math.round(amount * 100) / 100
  return Number.isInteger(rounded) ? `${rounded}` : rounded.toFixed(2)
}

export function isOfferExpired(expiresAt) {
  if (!expiresAt) return false
  return Date.now() > new Date(expiresAt).getTime()
}

export function formatTimeRemaining(expiresAt) {
  if (!expiresAt) return 'Active'
  const diffMs = new Date(expiresAt).getTime() - Date.now()
  if (diffMs <= 0) return 'Expired'
  const mins = Math.floor(diffMs / 60000)
  if (mins < 60) return `${mins}m left`
  const hrs = Math.floor(mins / 60)
  const remMins = mins % 60
  return `${hrs}h ${remMins}m left`
}
