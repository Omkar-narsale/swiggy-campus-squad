export const DROP_POINTS = [
  'Hostel Gate A',
  'Hostel Gate B',
  'Library Entrance',
]

export const BATCH_SLOTS = [
  {
    id: 'instant',
    label: 'Express Now',
    window: '15–25 mins',
    tag: 'Standard ₹40 Split',
  },
  {
    id: 'dinner-batch',
    label: '9:30 PM Mega-Batch',
    window: '9:30 PM – 9:45 PM',
    tag: '₹0 Free at 6+ students',
  },
  {
    id: 'night-batch',
    label: '1:30 AM Exam Drop',
    window: '1:30 AM – 1:45 AM',
    tag: '₹0 Free at 6+ students',
  },
]

export function computeBatchDeliveryFee(batchSlotId, memberCount) {
  if (batchSlotId === 'instant' || !batchSlotId) {
    return 40
  }
  if (memberCount >= 6) return 0
  if (memberCount >= 3) return 20
  return 40
}

export function formatRupees(amount) {
  const rounded = Math.round(amount * 100) / 100
  return Number.isInteger(rounded) ? `${rounded}` : rounded.toFixed(2)
}
