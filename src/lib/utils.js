export const CAMPUSES = [
  {
    id: 'iitb',
    name: 'IIT Bombay — Powai Campus',
    shortName: 'IITB Powai',
    pickupPoints: [
      {
        id: 'hostel-gate-a',
        name: 'Hostel Gate A (H1–H6)',
        instructions:
          'Meet near the Hostel 4 security desk. Verify the 4-digit OTP before handing over bags.',
      },
      {
        id: 'hostel-gate-b',
        name: 'Hostel Gate B (H12–H15)',
        instructions:
          'Collect from the shaded cycle stand counter opposite H12 main gate.',
      },
      {
        id: 'library-entrance',
        name: 'Central Library Porch',
        instructions:
          'Wait outside the ground-floor reading hall turnstile. No food inside reading rooms.',
      },
    ],
  },
  {
    id: 'nitk',
    name: 'NITK Surathkal — Hostel Zone',
    shortName: 'NITK Surathkal',
    pickupPoints: [
      {
        id: 'mega-tower-gate',
        name: 'Mega Tower Block Gate',
        instructions:
          'Collect at the Mega Tower ground porch bench. Confirm squad code & OTP.',
      },
      {
        id: 'girls-hostel-gate',
        name: 'GH Block Main Gate',
        instructions:
          'Handover at the GH security kiosk counter. Verify 4-digit pickup OTP.',
      },
      {
        id: 'main-bldg-circle',
        name: 'Academic Pavilion Circle',
        instructions:
          'Meet near the central atrium steps next to the campus shuttle stop.',
      },
    ],
  },
  {
    id: 'bits',
    name: 'BITS Pilani — Campus',
    shortName: 'BITS Pilani',
    pickupPoints: [
      {
        id: 'fk-circle',
        name: 'FD-II & Akshay Gate',
        instructions:
          'Collect near the Akshay Supermarket steps. Verify OTP before closing order.',
      },
      {
        id: 'ram-budh-gate',
        name: 'Ram–Budh Hostel Chowk',
        instructions:
          'Handover at the hostel quad lamp post desk. Gate Runner checks OTP.',
      },
      {
        id: 'library-lawn',
        name: 'Central Library Lawn',
        instructions:
          'Meet at the library entry bollard counter before taking parcels to rooms.',
      },
    ],
  },
]

export const DEMAND_CATEGORIES = [
  'Biryani & Bowls',
  'Chai & Bakery',
  'Burgers & Fries',
  'South Indian',
  'Late-Night Maggi & Rolls',
  'Healthy & Protein',
]

export const BATCH_SLOTS = [
  {
    id: 'lunch-batch',
    label: '1:00 PM Lunch Batch',
    window: '1:00 PM – 1:15 PM',
    tag: 'Between Lectures',
  },
  {
    id: 'evening-batch',
    label: '5:30 PM Chai & Snacks',
    window: '5:30 PM – 5:45 PM',
    tag: 'Post-Lab Drop',
  },
  {
    id: 'dinner-batch',
    label: '9:30 PM Mega-Batch',
    window: '9:30 PM – 9:45 PM',
    tag: 'Most Popular Slot',
  },
  {
    id: 'night-batch',
    label: '1:30 AM Exam Drop',
    window: '1:30 AM – 1:45 AM',
    tag: 'All-Nighter Batch',
  },
]

// Configurable demo batch pricing assumptions (illustrative prototype rules)
export const BATCH_PRICING_TIERS = [
  { minMembers: 1, maxMembers: 2, fee: 40, label: '1–2 members: ₹40 batch fee' },
  { minMembers: 3, maxMembers: 5, fee: 20, label: '3–5 members: ₹20 batch fee' },
  { minMembers: 6, maxMembers: 99, fee: 0, label: '6+ members: ₹0 batch fee' },
]

export const LOYALTY_REWARDS = [
  {
    id: 'chai-pass',
    title: 'Campus Chai Credit',
    description: '₹15 instant discount on any MegaBatch order ≥ ₹150',
    pointsCost: 40,
    discountAmount: 15,
    minOrder: 150,
  },
  {
    id: 'batch-waiver',
    title: 'Zero-Fee Batch Boost',
    description: 'Waives up to ₹20 batch delivery fee on 2+ member squads',
    pointsCost: 80,
    discountAmount: 20,
    minOrder: 100,
    waivesBatchFee: true,
  },
  {
    id: 'feast-bonus',
    title: 'Squad Feast ₹35 Booster',
    description: '₹35 off group orders ≥ ₹350 with 3+ members',
    pointsCost: 140,
    discountAmount: 35,
    minOrder: 350,
    minMembers: 3,
  },
]

export function computeBatchFee(memberCount) {
  const count = Math.max(1, memberCount)
  if (count >= 6) return 0
  if (count >= 3) return 20
  return 40
}

export function generateSquadCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let code = ''
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)]
  }
  return code
}

export function generateDemoOtp(seed) {
  const str = String(seed || 'SWG4K9')
  let hash = 0
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 31 + str.charCodeAt(i)) % 9000
  }
  return String(1000 + hash)
}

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
