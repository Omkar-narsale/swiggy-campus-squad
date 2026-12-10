export const DROP_POINTS = [
  'Hostel Gate A',
  'Hostel Gate B',
  'Library Entrance',
]

export function formatRupees(amount) {
  const rounded = Math.round(amount * 100) / 100
  return Number.isInteger(rounded) ? `${rounded}` : rounded.toFixed(2)
}
