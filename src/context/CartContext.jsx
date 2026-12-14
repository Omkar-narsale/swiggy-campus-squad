import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { discoverRestaurants, getLocalCatalogSnapshot } from '../lib/swiggyMcp'
import {
  BATCH_SLOTS,
  CAMPUSES,
  computeBatchFee,
  DEMAND_CATEGORIES,
  generateDemoOtp,
  generateSquadCode,
  isOfferExpired,
  LOYALTY_REWARDS,
} from '../lib/utils'

const CartContext = createContext(null)

const SYNC_CHANNEL = 'swiggy-campus-ecosystem-sync'
const STORAGE_PREFIX = 'swiggy_squad_'
const STATE_KEYS = {
  loyalty: 'swiggy_campus_loyalty_v2',
  demand: 'swiggy_campus_demand_v2',
  offers: 'swiggy_campus_offers_v2',
  telemetry: 'swiggy_campus_telemetry_v2',
  customPoints: 'swiggy_campus_custom_points_v2',
  campusId: 'swiggy_campus_id_v2',
}

const TAB_ID = Math.random().toString(36).slice(2, 10)
const RUNNER_INCENTIVE = 10
const SOLO_FEE_ASSUMPTION = 40
const SIMULATED_FRIENDS = ['Aarav', 'Priya', 'Rohan']
const FEAST_FRIEND_NAMES = ['Aarav', 'Priya', 'Rohan', 'Kabir', 'Meera', 'Sneha']

function safeReadJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch {
    return fallback
  }
}

function safeWriteJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Ignore storage quota or private mode failures
  }
}

function buildSeedDemandSignals() {
  const now = Date.now()
  return [
    {
      id: 'seed-d1',
      category: 'Biryani & Bowls',
      slotId: 'dinner-batch',
      studentCount: 6,
      note: 'Hostel H12 wing dinner craving',
      campusId: 'iitb',
      timestamp: new Date(now - 24 * 60000).toISOString(),
      isDemoSeed: true,
    },
    {
      id: 'seed-d2',
      category: 'Late-Night Maggi & Rolls',
      slotId: 'night-batch',
      studentCount: 5,
      note: 'Midterm quiz all-nighter prep',
      campusId: 'iitb',
      timestamp: new Date(now - 18 * 60000).toISOString(),
      isDemoSeed: true,
    },
    {
      id: 'seed-d3',
      category: 'Chai & Bakery',
      slotId: 'evening-batch',
      studentCount: 4,
      note: 'Post-lab tea & samosas',
      campusId: 'iitb',
      timestamp: new Date(now - 12 * 60000).toISOString(),
      isDemoSeed: true,
    },
    {
      id: 'seed-d4',
      category: 'South Indian',
      slotId: 'lunch-batch',
      studentCount: 3,
      note: 'Quick lunch between lectures',
      campusId: 'iitb',
      timestamp: new Date(now - 8 * 60000).toISOString(),
      isDemoSeed: true,
    },
  ]
}

function buildSeedOffers() {
  const now = Date.now()
  return [
    {
      id: 'offer-biryani-batch',
      restaurantId: 'biryani-blues',
      restaurantName: 'Biryani Blues',
      title: '₹35 Off Hostel Biryani MegaBatch',
      category: 'Biryani & Bowls',
      discountAmount: 35,
      minOrder: 250,
      slotId: 'dinner-batch',
      expiresAt: new Date(now + 3 * 3600 * 1000).toISOString(),
      redemptions: 2,
      isDemoSeed: true,
    },
    {
      id: 'offer-maggi-night',
      restaurantId: 'maggi-junction',
      restaurantName: 'Maggi Junction',
      title: '₹25 Off 1:30 AM Exam Fuel Drop',
      category: 'Late-Night Maggi & Rolls',
      discountAmount: 25,
      minOrder: 160,
      slotId: 'night-batch',
      expiresAt: new Date(now + 6 * 3600 * 1000).toISOString(),
      redemptions: 1,
      isDemoSeed: true,
    },
    {
      id: 'offer-chai-evening',
      restaurantId: 'chai-point',
      restaurantName: 'Chai Point',
      title: '₹20 Off Evening Chai & Snacks',
      category: 'Chai & Bakery',
      discountAmount: 20,
      minOrder: 120,
      slotId: 'evening-batch',
      expiresAt: new Date(now + 2 * 3600 * 1000).toISOString(),
      redemptions: 1,
      isDemoSeed: true,
    },
  ]
}

function pickFriendItems(restaurant, friendIndex) {
  if (!restaurant?.items?.length) return []
  const menu = restaurant.items
  const primary = menu[(friendIndex + 1) % menu.length]
  const secondary = menu[(friendIndex + 3) % menu.length]
  const items = [{ ...primary, qty: 1 }]
  if (secondary && secondary.id !== primary.id && friendIndex % 2 === 0) {
    items.push({ ...secondary, qty: 1 })
  }
  return items.map((item) => ({
    id: item.id,
    name: item.name,
    price: item.price,
    isVeg: item.isVeg,
    qty: item.qty,
  }))
}

function mergeItemIntoList(list, newItem) {
  const updated = [...list]
  const idx = updated.findIndex((i) => i.id === newItem.id)
  if (idx >= 0) {
    updated[idx] = { ...updated[idx], qty: updated[idx].qty + newItem.qty }
  } else {
    updated.push(newItem)
  }
  return updated
}

function distributeItemsAcrossMembers(members, flatItems) {
  if (!members.length) return members
  const cloned = members.map((m) => ({ ...m, items: [...m.items] }))
  flatItems.forEach((item, idx) => {
    const target = cloned[idx % cloned.length]
    target.items = mergeItemIntoList(target.items, item)
  })
  return cloned
}

function saveSquadSnapshot(squadObj) {
  if (!squadObj?.code) return
  safeWriteJson(`${STORAGE_PREFIX}${squadObj.code}`, squadObj)
}

function loadSquadSnapshot(code) {
  if (!code) return null
  return safeReadJson(`${STORAGE_PREFIX}${code.toUpperCase()}`, null)
}

function removeSquadSnapshot(code) {
  if (!code) return
  try {
    localStorage.removeItem(`${STORAGE_PREFIX}${code.toUpperCase()}`)
  } catch {
    // Ignore
  }
}

export function CartProvider({ children }) {
  const initialCatalog = useMemo(() => getLocalCatalogSnapshot(), [])
  const [restaurants, setRestaurants] = useState(initialCatalog.restaurants)
  const [catalogSource, setCatalogSource] = useState({
    isLiveMcp: initialCatalog.isLiveMcp,
    label: initialCatalog.label,
  })

  const [campusId, setCampusIdState] = useState(() =>
    safeReadJson(STATE_KEYS.campusId, CAMPUSES[0].id)
  )
  const [customPickupPoints, setCustomPickupPoints] = useState(() =>
    safeReadJson(STATE_KEYS.customPoints, {})
  )

  const [squad, setSquad] = useState(null)
  const [activeMemberId, setActiveMemberId] = useState(null)
  const [order, setOrder] = useState(null)
  const [toast, setToast] = useState(null)

  const [loyalty, setLoyalty] = useState(() =>
    safeReadJson(STATE_KEYS.loyalty, {
      points: 45,
      totalSavings: 0,
      ordersCompleted: 0,
      streak: 0,
      redeemedCount: 0,
    })
  )

  const [demandSignals, setDemandSignals] = useState(() =>
    safeReadJson(STATE_KEYS.demand, buildSeedDemandSignals())
  )
  const [campusOffers, setCampusOffers] = useState(() =>
    safeReadJson(STATE_KEYS.offers, buildSeedOffers())
  )
  const [telemetry, setTelemetry] = useState(() =>
    safeReadJson(STATE_KEYS.telemetry, {
      aiConversions: 0,
      otpAttemptsTotal: 0,
      otpSuccessTotal: 0,
      completedOrders: [],
    })
  )

  const [notifications, setNotifications] = useState([
    {
      id: 'welcome-notif',
      title: 'Welcome to Swiggy Campus Squad',
      detail: 'Start a MegaBatch or check Demand Exchange for campus deals.',
      time: 'Just now',
      read: false,
    },
  ])

  const channelRef = useRef(null)
  const isRemoteUpdateRef = useRef(false)
  const squadRef = useRef(null)
  const orderRef = useRef(null)

  useEffect(() => {
    squadRef.current = squad
  }, [squad])

  useEffect(() => {
    orderRef.current = order
  }, [order])

  // Check Swiggy MCP adapter on campus change
  const activeCampus = useMemo(
    () => CAMPUSES.find((c) => c.id === campusId) || CAMPUSES[0],
    [campusId]
  )

  useEffect(() => {
    let active = true
    discoverRestaurants({ campusName: activeCampus.name }).then((res) => {
      if (!active) return
      setRestaurants(res.restaurants)
      setCatalogSource({ isLiveMcp: res.isLiveMcp, label: res.label })
    })
    return () => {
      active = false
    }
  }, [activeCampus.name])

  const pushNotification = (title, detail) => {
    setNotifications((prev) => [
      {
        id: `n-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title,
        detail,
        time: new Date().toLocaleTimeString([], {
          hour: 'numeric',
          minute: '2-digit',
        }),
        read: false,
      },
      ...prev.slice(0, 14),
    ])
  }

  const markNotificationsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
  }

  const showToast = (message, action = null) => {
    setToast({ id: Date.now(), message, action })
  }

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), 3500)
    return () => clearTimeout(timer)
  }, [toast])

  // Persist ecosystem states
  useEffect(() => {
    safeWriteJson(STATE_KEYS.loyalty, loyalty)
  }, [loyalty])

  useEffect(() => {
    safeWriteJson(STATE_KEYS.demand, demandSignals)
  }, [demandSignals])

  useEffect(() => {
    safeWriteJson(STATE_KEYS.offers, campusOffers)
  }, [campusOffers])

  useEffect(() => {
    safeWriteJson(STATE_KEYS.telemetry, telemetry)
  }, [telemetry])

  useEffect(() => {
    safeWriteJson(STATE_KEYS.customPoints, customPickupPoints)
  }, [customPickupPoints])

  useEffect(() => {
    safeWriteJson(STATE_KEYS.campusId, campusId)
  }, [campusId])

  // BroadcastChannel multi-tab live sync
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return
    const channel = new BroadcastChannel(SYNC_CHANNEL)
    channelRef.current = channel

    channel.onmessage = (event) => {
      const msg = event.data
      if (!msg || msg.senderId === TAB_ID) return

      if (msg.type === 'SQUAD_UPDATE' && msg.squad) {
        const current = squadRef.current
        if (current && current.code === msg.squad.code) {
          isRemoteUpdateRef.current = true
          setSquad(msg.squad)
          saveSquadSnapshot(msg.squad)
        }
      } else if (msg.type === 'REQUEST_SYNC' && msg.code) {
        const current = squadRef.current
        if (current && current.code === msg.code) {
          channel.postMessage({
            type: 'SQUAD_UPDATE',
            senderId: TAB_ID,
            squad: current,
          })
        }
      } else if (msg.type === 'ORDER_PLACED' && msg.order) {
        const current = squadRef.current
        if (current && current.code === msg.squadCode) {
          setSquad(null)
          setActiveMemberId(null)
          setOrder(msg.order)
          showToast('MegaBatch order placed! Ready for Smart Pickup.')
        }
      } else if (msg.type === 'ORDER_UPDATE' && msg.order) {
        const currentOrder = orderRef.current
        if (currentOrder && currentOrder.id === msg.order.id) {
          setOrder(msg.order)
        }
      } else if (msg.type === 'DEMAND_SYNC') {
        if (Array.isArray(msg.demandSignals)) setDemandSignals(msg.demandSignals)
        if (Array.isArray(msg.campusOffers)) setCampusOffers(msg.campusOffers)
      }
    }

    return () => {
      channel.close()
      channelRef.current = null
    }
  }, [])

  useEffect(() => {
    if (!squad) return
    saveSquadSnapshot(squad)

    if (isRemoteUpdateRef.current) {
      isRemoteUpdateRef.current = false
      return
    }

    channelRef.current?.postMessage({
      type: 'SQUAD_UPDATE',
      senderId: TAB_ID,
      squad,
    })
  }, [squad])

  // Pickup points for active campus
  const allPickupPoints = useMemo(() => {
    const custom = customPickupPoints[activeCampus.id] || []
    return [...activeCampus.pickupPoints, ...custom]
  }, [activeCampus, customPickupPoints])

  const addCustomPickupPoint = ({ name, instructions }) => {
    const cleanName = String(name || '').trim()
    if (!cleanName) return false
    const cleanInstr =
      String(instructions || '').trim() ||
      'Meet at this campus pickup point and verify the 4-digit OTP.'
    const newPoint = {
      id: `custom-${Date.now()}`,
      name: cleanName,
      instructions: cleanInstr,
      isCustom: true,
    }
    setCustomPickupPoints((prev) => ({
      ...prev,
      [activeCampus.id]: [...(prev[activeCampus.id] || []), newPoint],
    }))
    showToast(`Added pickup point: ${cleanName}`)
    return newPoint
  }

  const setCampusId = (nextId) => {
    setCampusIdState(nextId)
    const nextCampus = CAMPUSES.find((c) => c.id === nextId) || CAMPUSES[0]
    if (squad) {
      setSquad((prev) =>
        prev
          ? {
              ...prev,
              dropPoint: nextCampus.pickupPoints[0].name,
            }
          : prev
      )
    }
    showToast(`Switched campus to ${nextCampus.shortName}`)
  }

  const selectedRestaurant = useMemo(() => {
    if (!squad) return null
    return restaurants.find((r) => r.id === squad.restaurantId) || null
  }, [squad, restaurants])

  const startSquad = ({
    restaurantId,
    dropPoint,
    hostName = 'You',
    batchSlot = 'dinner-batch',
  }) => {
    const cleanName = hostName.trim() || 'You'
    const hostId = 'member-host'
    const code = generateSquadCode()
    const resolvedDrop = dropPoint || allPickupPoints[0]?.name || 'Hostel Gate A'

    setSquad({
      code,
      restaurantId,
      dropPoint: resolvedDrop,
      batchSlot,
      hostUpiId: 'campus.squad@okaxis',
      runnerMemberId: hostId,
      appliedOfferId: null,
      appliedRewardId: null,
      friendsSimulated: false,
      members: [
        {
          id: hostId,
          name: cleanName,
          isHost: true,
          items: [],
        },
      ],
    })
    setActiveMemberId(hostId)
    pushNotification(
      `MegaBatch ${code} created`,
      `Pickup at ${resolvedDrop} • Share code or QR to split fees.`
    )
    showToast(`MegaBatch ${code} created!`)
    return code
  }

  const joinSquad = ({
    code,
    displayName,
    restaurantId = restaurants[1].id,
    dropPoint,
    withSimulatedFriends = true,
  }) => {
    const cleanCode = String(code || '').trim().toUpperCase()
    const cleanName = String(displayName || '').trim() || 'You'

    if (!/^[A-Z0-9]{6}$/.test(cleanCode)) {
      const error = 'Enter a valid 6-character squad code (letters & numbers).'
      showToast(error)
      return { ok: false, error }
    }

    const rest =
      restaurants.find((r) => r.id === restaurantId) || restaurants[0]
    const resolvedDrop = dropPoint || allPickupPoints[0]?.name || 'Hostel Gate A'

    // 1. Joining current active squad
    if (squad && squad.code === cleanCode) {
      const existing = squad.members.find(
        (m) => m.name.toLowerCase() === cleanName.toLowerCase()
      )
      if (existing) {
        setActiveMemberId(existing.id)
        showToast(`Switched active member to ${existing.name}.`)
        return { ok: true }
      }
      const newMemberId = `member-${Date.now()}`
      setSquad((prev) => ({
        ...prev,
        members: [
          ...prev.members,
          { id: newMemberId, name: cleanName, isHost: false, items: [] },
        ],
      }))
      setActiveMemberId(newMemberId)
      showToast(`${cleanName} joined MegaBatch ${cleanCode}!`)
      return { ok: true }
    }

    // 2. Joining live squad in peer tab
    const liveSnapshot = loadSquadSnapshot(cleanCode)
    if (liveSnapshot && liveSnapshot.code === cleanCode) {
      const existing = liveSnapshot.members.find(
        (m) => m.name.toLowerCase() === cleanName.toLowerCase()
      )
      if (existing) {
        setSquad(liveSnapshot)
        setActiveMemberId(existing.id)
        channelRef.current?.postMessage({
          type: 'REQUEST_SYNC',
          senderId: TAB_ID,
          code: cleanCode,
        })
        showToast(`Synced live with MegaBatch ${cleanCode} as ${existing.name}!`)
        return { ok: true }
      }

      const newMemberId = `member-${Date.now()}-${TAB_ID}`
      const updatedSquad = {
        ...liveSnapshot,
        members: [
          ...liveSnapshot.members,
          { id: newMemberId, name: cleanName, isHost: false, items: [] },
        ],
      }
      setSquad(updatedSquad)
      setActiveMemberId(newMemberId)
      showToast(`Joined live MegaBatch ${cleanCode} as ${cleanName}!`)
      return { ok: true }
    }

    // 3. Reject if simulation is off and no live squad exists
    if (!withSimulatedFriends) {
      const error = `No active MegaBatch found for code ${cleanCode}. Turn on demo simulation or start a new MegaBatch.`
      showToast(error)
      return { ok: false, error }
    }

    // 4. Demo simulated 3-friend squad join
    const userId = 'member-you'
    const friendMembers = SIMULATED_FRIENDS.map((friendName, idx) => ({
      id: `friend-${idx}`,
      name: friendName,
      isHost: idx === 0,
      items: pickFriendItems(rest, idx),
    }))

    setSquad({
      code: cleanCode,
      restaurantId: rest.id,
      dropPoint: resolvedDrop,
      batchSlot: 'dinner-batch',
      hostUpiId: 'campus.squad@okaxis',
      runnerMemberId: 'friend-0',
      appliedOfferId: null,
      appliedRewardId: null,
      friendsSimulated: true,
      members: [
        ...friendMembers,
        {
          id: userId,
          name: cleanName,
          isHost: false,
          items: [],
        },
      ],
    })
    setActiveMemberId(userId)
    showToast(`Joined ${cleanCode} with 3 simulated friends!`)
    return { ok: true }
  }

  const simulateFriendsJoin = () => {
    if (!squad) return
    const rest = restaurants.find((r) => r.id === squad.restaurantId)
    if (!rest) return

    setSquad((prev) => {
      if (!prev) return prev
      const existingNames = new Set(
        prev.members.map((m) => m.name.toLowerCase())
      )
      const newFriends = SIMULATED_FRIENDS.filter(
        (name) => !existingNames.has(name.toLowerCase())
      ).map((name, idx) => ({
        id: `friend-${Date.now()}-${idx}`,
        name,
        isHost: false,
        items: pickFriendItems(rest, idx),
      }))
      if (newFriends.length === 0) return prev
      return {
        ...prev,
        friendsSimulated: true,
        members: [...prev.members, ...newFriends],
      }
    })
    showToast('Simulated 3 friends joining your MegaBatch!')
  }

  const fillMegaBatch = () => {
    if (!squad) return
    const rest = restaurants.find((r) => r.id === squad.restaurantId)
    if (!rest) return

    setSquad((prev) => {
      if (!prev) return prev
      const existingNames = new Set(
        prev.members.map((m) => m.name.toLowerCase())
      )
      const needed = Math.max(0, 6 - prev.members.length)
      const extras = FEAST_FRIEND_NAMES.filter(
        (name) => !existingNames.has(name.toLowerCase())
      )
        .slice(0, needed)
        .map((name, idx) => ({
          id: `batch-${Date.now()}-${idx}`,
          name,
          isHost: false,
          items: pickFriendItems(rest, idx + prev.members.length),
        }))

      return {
        ...prev,
        friendsSimulated: true,
        members: [...prev.members, ...extras],
      }
    })
    showToast('6 members reached — ₹0 batch fee unlocked!')
  }

  const updateDropPoint = (dropPoint) => {
    setSquad((prev) => (prev ? { ...prev, dropPoint } : prev))
  }

  const updateBatchSlot = (batchSlot) => {
    setSquad((prev) => {
      if (!prev) return prev
      const slotInfo = BATCH_SLOTS.find((b) => b.id === batchSlot)
      if (slotInfo) showToast(`Slot updated: ${slotInfo.label}`)
      return { ...prev, batchSlot }
    })
  }

  const assignGateRunner = (memberId) => {
    setSquad((prev) => {
      if (!prev) return prev
      const nextRunner = prev.runnerMemberId === memberId ? null : memberId
      const member = prev.members.find((m) => m.id === memberId)
      if (nextRunner && member) {
        showToast(`${member.name} assigned as Gate Runner (₹${RUNNER_INCENTIVE} demo perk)`)
      }
      return { ...prev, runnerMemberId: nextRunner }
    })
  }

  const updateHostUpi = (hostUpiId) => {
    setSquad((prev) => (prev ? { ...prev, hostUpiId } : prev))
  }

  const changeRestaurant = (restaurantId) => {
    const rest = restaurants.find((r) => r.id === restaurantId)
    if (!rest) return
    setSquad((prev) => {
      if (!prev) return prev
      return {
        ...prev,
        restaurantId,
        appliedOfferId: null,
        members: prev.members.map((m, idx) => ({
          ...m,
          items:
            m.id.startsWith('friend-') && prev.friendsSimulated
              ? pickFriendItems(rest, idx)
              : [],
        })),
      }
    })
    showToast(`Switched restaurant to ${rest.name}`)
  }

  const addItem = (item, targetMemberId = activeMemberId) => {
    if (!squad) return
    const memberId = targetMemberId || squad.members[0]?.id
    if (!memberId) return

    setSquad((prev) => {
      if (!prev) return prev
      return {
        ...prev,
        members: prev.members.map((member) => {
          if (member.id !== memberId) return member
          return {
            ...member,
            items: mergeItemIntoList(member.items, {
              id: item.id,
              name: item.name,
              price: item.price,
              isVeg: item.isVeg,
              qty: 1,
            }),
          }
        }),
      }
    })
  }

  const updateItemQty = (memberId, itemId, delta) => {
    setSquad((prev) => {
      if (!prev) return prev
      return {
        ...prev,
        members: prev.members.map((member) => {
          if (member.id !== memberId) return member
          return {
            ...member,
            items: member.items
              .map((i) => (i.id === itemId ? { ...i, qty: i.qty + delta } : i))
              .filter((i) => i.qty > 0),
          }
        }),
      }
    })
  }

  const addBasketToMegaBatch = (basket, onNavigateToMegaBatch) => {
    const rest = restaurants.find((r) => r.id === basket.restaurantId)
    if (!rest) return

    const flatItems = basket.items.map((i) => ({
      id: i.id,
      name: i.name,
      price: i.price,
      isVeg: i.isVeg,
      qty: 1,
    }))
    const collapsedItems = flatItems.reduce(
      (acc, item) => mergeItemIntoList(acc, item),
      []
    )

    setTelemetry((prev) => ({
      ...prev,
      aiConversions: prev.aiConversions + 1,
    }))

    if (!squad) {
      const code = generateSquadCode()
      const hostId = 'member-host'
      const isGroup = Boolean(basket.isSquadFeast) && (basket.squadSize || 1) > 1
      const extraFriendsCount = isGroup
        ? Math.min(FEAST_FRIEND_NAMES.length, (basket.squadSize || 2) - 1)
        : 0

      const baseMembers = [
        { id: hostId, name: 'You', isHost: true, items: [] },
        ...FEAST_FRIEND_NAMES.slice(0, extraFriendsCount).map((name, idx) => ({
          id: `friend-${Date.now()}-${idx}`,
          name,
          isHost: false,
          items: [],
        })),
      ]

      const populatedMembers = isGroup
        ? distributeItemsAcrossMembers(baseMembers, flatItems)
        : baseMembers.map((m, idx) =>
            idx === 0 ? { ...m, items: collapsedItems } : m
          )

      setSquad({
        code,
        restaurantId: rest.id,
        dropPoint: allPickupPoints[0]?.name || 'Hostel Gate A',
        batchSlot: 'dinner-batch',
        hostUpiId: 'campus.squad@okaxis',
        runnerMemberId: hostId,
        appliedOfferId: null,
        appliedRewardId: null,
        friendsSimulated: isGroup,
        members: populatedMembers,
      })
      setActiveMemberId(hostId)
      showToast(
        `Added AI Budget Basket from ${rest.name} to MegaBatch ${code}!`,
        onNavigateToMegaBatch
          ? { label: 'Open MegaBatch', onClick: onNavigateToMegaBatch }
          : null
      )
      return
    }

    const targetId = activeMemberId || squad.members[0]?.id

    if (squad.restaurantId !== rest.id) {
      setSquad((prev) => {
        if (!prev) return prev
        if (basket.isSquadFeast && prev.members.length > 1) {
          const cleared = prev.members.map((m) => ({ ...m, items: [] }))
          return {
            ...prev,
            restaurantId: rest.id,
            appliedOfferId: null,
            members: distributeItemsAcrossMembers(cleared, flatItems),
          }
        }
        return {
          ...prev,
          restaurantId: rest.id,
          appliedOfferId: null,
          members: prev.members.map((m, idx) => {
            if (m.id === targetId) return { ...m, items: collapsedItems }
            if (m.id.startsWith('friend-') && prev.friendsSimulated) {
              return { ...m, items: pickFriendItems(rest, idx) }
            }
            return { ...m, items: [] }
          }),
        }
      })
      showToast(
        `Switched MegaBatch to ${rest.name} & added AI Basket!`,
        onNavigateToMegaBatch
          ? { label: 'Open MegaBatch', onClick: onNavigateToMegaBatch }
          : null
      )
      return
    }

    setSquad((prev) => {
      if (!prev) return prev
      if (basket.isSquadFeast && prev.members.length > 1) {
        return {
          ...prev,
          members: distributeItemsAcrossMembers(prev.members, flatItems),
        }
      }
      return {
        ...prev,
        members: prev.members.map((member) => {
          if (member.id !== targetId) return member
          return {
            ...member,
            items: collapsedItems.reduce(
              (acc, item) => mergeItemIntoList(acc, item),
              member.items
            ),
          }
        }),
      }
    })

    showToast(
      `Added AI Basket from ${rest.name} to MegaBatch!`,
      onNavigateToMegaBatch
        ? { label: 'Open MegaBatch', onClick: onNavigateToMegaBatch }
        : null
    )
  }

  // Loyalty & Offer attachments
  const applyRewardToSquad = (rewardId) => {
    setSquad((prev) => {
      if (!prev) return prev
      const nextId = prev.appliedRewardId === rewardId ? null : rewardId
      return { ...prev, appliedRewardId: nextId }
    })
  }

  const redeemOfferToSquad = (offerId, onNavigateToMegaBatch) => {
    const offer = campusOffers.find((o) => o.id === offerId)
    if (!offer || isOfferExpired(offer.expiresAt)) {
      showToast('This campus offer has expired.')
      return false
    }

    const updatedOffers = campusOffers.map((o) =>
      o.id === offerId ? { ...o, redemptions: (o.redemptions || 0) + 1 } : o
    )
    setCampusOffers(updatedOffers)
    channelRef.current?.postMessage({
      type: 'DEMAND_SYNC',
      senderId: TAB_ID,
      campusOffers: updatedOffers,
    })

    if (!squad) {
      const code = generateSquadCode()
      const hostId = 'member-host'
      setSquad({
        code,
        restaurantId: offer.restaurantId,
        dropPoint: allPickupPoints[0]?.name || 'Hostel Gate A',
        batchSlot: offer.slotId || 'dinner-batch',
        hostUpiId: 'campus.squad@okaxis',
        runnerMemberId: hostId,
        appliedOfferId: offer.id,
        appliedRewardId: null,
        friendsSimulated: false,
        members: [{ id: hostId, name: 'You', isHost: true, items: [] }],
      })
      setActiveMemberId(hostId)
      pushNotification(
        `Offer attached to MegaBatch ${code}`,
        `${offer.title} at ${offer.restaurantName} (min ₹${offer.minOrder}).`
      )
      showToast(
        `Started MegaBatch ${code} with "${offer.title}"!`,
        onNavigateToMegaBatch
          ? { label: 'Open MegaBatch', onClick: onNavigateToMegaBatch }
          : null
      )
      return true
    }

    setSquad((prev) => {
      if (!prev) return prev
      const switched = prev.restaurantId !== offer.restaurantId
      return {
        ...prev,
        restaurantId: offer.restaurantId,
        batchSlot: offer.slotId || prev.batchSlot,
        appliedOfferId: offer.id,
        members: switched
          ? prev.members.map((m, idx) => ({
              ...m,
              items:
                m.id.startsWith('friend-') && prev.friendsSimulated
                  ? pickFriendItems(
                      restaurants.find((r) => r.id === offer.restaurantId),
                      idx
                    )
                  : [],
            }))
          : prev.members,
      }
    })
    showToast(
      `Applied "${offer.title}" to MegaBatch!`,
      onNavigateToMegaBatch
        ? { label: 'Open MegaBatch', onClick: onNavigateToMegaBatch }
        : null
    )
    return true
  }

  // Mathematically exact MegaBatch Bill calculation
  const bill = useMemo(() => {
    if (!squad) {
      return {
        itemsTotal: 0,
        deliveryFee: 40,
        memberCount: 0,
        splitDeliveryFee: 40,
        runnerPerk: 0,
        offerDiscount: 0,
        rewardDiscount: 0,
        appliedOffer: null,
        offerEligible: false,
        appliedReward: null,
        rewardEligible: false,
        perPersonAverage: 0,
        grandTotal: 0,
        soloFee: SOLO_FEE_ASSUMPTION,
        savingsPerPerson: 0,
        totalItemsCount: 0,
        memberShares: {},
      }
    }

    const memberCount = Math.max(1, squad.members.length)
    const itemsTotal = squad.members.reduce(
      (sum, m) =>
        sum + m.items.reduce((mSum, item) => mSum + item.price * item.qty, 0),
      0
    )
    const totalItemsCount = squad.members.reduce(
      (sum, m) => sum + m.items.reduce((mSum, item) => mSum + item.qty, 0),
      0
    )

    const batchFee = computeBatchFee(memberCount)
    const splitDeliveryFee = batchFee / memberCount

    const hasRunner =
      Boolean(squad.runnerMemberId) &&
      memberCount > 1 &&
      squad.members.some((m) => m.id === squad.runnerMemberId)
    const runnerPerk = hasRunner && itemsTotal > 0 ? RUNNER_INCENTIVE : 0

    const appliedOffer = squad.appliedOfferId
      ? campusOffers.find((o) => o.id === squad.appliedOfferId) || null
      : null
    const offerEligible = Boolean(
      appliedOffer &&
        !isOfferExpired(appliedOffer.expiresAt) &&
        appliedOffer.restaurantId === squad.restaurantId &&
        itemsTotal >= appliedOffer.minOrder
    )
    const offerDiscount = offerEligible ? appliedOffer.discountAmount : 0

    const appliedReward = squad.appliedRewardId
      ? LOYALTY_REWARDS.find((r) => r.id === squad.appliedRewardId) || null
      : null
    const rewardEligible = Boolean(
      appliedReward &&
        loyalty.points >= appliedReward.pointsCost &&
        itemsTotal >= appliedReward.minOrder &&
        memberCount >= (appliedReward.minMembers || 1)
    )
    const rewardDiscount = rewardEligible
      ? appliedReward.waivesBatchFee
        ? Math.min(appliedReward.discountAmount, batchFee)
        : appliedReward.discountAmount
      : 0

    const totalDiscount = runnerPerk + offerDiscount + rewardDiscount
    const rawTotal = itemsTotal > 0 ? itemsTotal + batchFee : 0
    const grandTotal = itemsTotal > 0 ? Math.max(0, rawTotal - totalDiscount) : 0
    const perPersonAverage = itemsTotal > 0 ? grandTotal / memberCount : 0
    const savingsPerPerson = Math.max(0, SOLO_FEE_ASSUMPTION - splitDeliveryFee)

    // Allocate shares proportionally so sum(memberShares) === grandTotal cleanly
    const memberShares = {}
    if (itemsTotal > 0) {
      const afterRunner = squad.members.map((m) => {
        const sub = m.items.reduce((s, i) => s + i.price * i.qty, 0)
        const isRunner = hasRunner && squad.runnerMemberId === m.id
        const gross = sub + splitDeliveryFee
        const runnerDed = isRunner ? Math.min(runnerPerk, gross) : 0
        return { id: m.id, grossAfterRunner: Math.max(0, gross - runnerDed) }
      })
      const sumAfterRunner = afterRunner.reduce(
        (s, x) => s + x.grossAfterRunner,
        0
      )
      const poolDiscount = Math.min(
        offerDiscount + rewardDiscount,
        sumAfterRunner
      )
      afterRunner.forEach((m) => {
        const ratio =
          sumAfterRunner > 0 ? m.grossAfterRunner / sumAfterRunner : 0
        memberShares[m.id] = Math.max(
          0,
          m.grossAfterRunner - poolDiscount * ratio
        )
      })
    } else {
      squad.members.forEach((m) => {
        memberShares[m.id] = 0
      })
    }

    return {
      itemsTotal,
      deliveryFee: batchFee,
      memberCount,
      splitDeliveryFee,
      runnerPerk,
      offerDiscount,
      rewardDiscount,
      appliedOffer,
      offerEligible,
      appliedReward,
      rewardEligible,
      perPersonAverage,
      grandTotal,
      soloFee: SOLO_FEE_ASSUMPTION,
      savingsPerPerson,
      totalItemsCount,
      memberShares,
    }
  }, [squad, campusOffers, loyalty.points])

  const placeSquadOrder = () => {
    if (!squad || !selectedRestaurant || bill.totalItemsCount === 0) return false
    const now = new Date()
    const hostMember = squad.members.find((m) => m.isHost) || squad.members[0]
    const slotObj =
      BATCH_SLOTS.find((b) => b.id === squad.batchSlot) || BATCH_SLOTS[2]
    const pickupPointObj = allPickupPoints.find(
      (p) => p.name === squad.dropPoint
    ) || {
      name: squad.dropPoint,
      instructions:
        'Meet at the designated campus pickup counter and verify the 4-digit OTP.',
    }

    const orderMembers = squad.members.map((m) => {
      const subtotal = m.items.reduce((s, i) => s + i.price * i.qty, 0)
      const isRunner =
        squad.runnerMemberId === m.id && squad.members.length > 1
      return {
        ...m,
        subtotal,
        isRunner,
        share: bill.memberShares[m.id] ?? subtotal + bill.splitDeliveryFee,
      }
    })

    const nextOrder = {
      id: `ORD-${squad.code}`,
      squadCode: squad.code,
      campusId: activeCampus.id,
      campusName: activeCampus.shortName,
      restaurant: selectedRestaurant,
      pickupPoint: pickupPointObj.name,
      pickupInstructions: pickupPointObj.instructions,
      batchSlot: slotObj.id,
      pickupSlot: `${slotObj.window} (${slotObj.label})`,
      placedAt: now.toLocaleTimeString([], {
        hour: 'numeric',
        minute: '2-digit',
      }),
      hostName: hostMember?.name || 'Squad Host',
      hostUpiId: squad.hostUpiId || 'campus.squad@okaxis',
      runnerMemberId: squad.runnerMemberId,
      paidMemberIds: hostMember ? [hostMember.id] : [],
      otp: generateDemoOtp(squad.code),
      pickupStatus: 'ready', // 'ready' | 'collected'
      otpAttempts: 0,
      lastOtpError: null,
      collectedAt: null,
      members: orderMembers,
      bill: { ...bill },
    }

    const placedCode = squad.code
    removeSquadSnapshot(placedCode)
    setOrder(nextOrder)
    setSquad(null)
    setActiveMemberId(null)

    pushNotification(
      `Order ${placedCode} ready for Smart Pickup`,
      `Demo OTP ${nextOrder.otp} generated for ${nextOrder.pickupPoint}.`
    )

    channelRef.current?.postMessage({
      type: 'ORDER_PLACED',
      senderId: TAB_ID,
      squadCode: placedCode,
      order: nextOrder,
    })
    showToast('MegaBatch placed! Proceed to Smart Pickup for OTP handover.')
    return true
  }

  const updateOrderPickupPoint = (pointName) => {
    const pointObj = allPickupPoints.find((p) => p.name === pointName) || {
      name: pointName,
      instructions: 'Verify 4-digit OTP at the selected campus point.',
    }
    setOrder((prev) => {
      if (!prev || prev.pickupStatus === 'collected') return prev
      const next = {
        ...prev,
        pickupPoint: pointObj.name,
        pickupInstructions: pointObj.instructions,
      }
      channelRef.current?.postMessage({
        type: 'ORDER_UPDATE',
        senderId: TAB_ID,
        order: next,
      })
      return next
    })
  }

  const toggleMemberPaid = (memberId) => {
    setOrder((prev) => {
      if (!prev) return prev
      const currentPaid = prev.paidMemberIds || []
      const alreadyPaid = currentPaid.includes(memberId)
      const nextPaid = alreadyPaid
        ? currentPaid.filter((id) => id !== memberId)
        : [...currentPaid, memberId]
      const next = { ...prev, paidMemberIds: nextPaid }
      channelRef.current?.postMessage({
        type: 'ORDER_UPDATE',
        senderId: TAB_ID,
        order: next,
      })
      return next
    })
  }

  const verifyPickupOtp = (enteredOtp) => {
    if (!order) return { ok: false, error: 'No active pickup order.' }
    const clean = String(enteredOtp || '').trim()

    setTelemetry((prev) => ({
      ...prev,
      otpAttemptsTotal: prev.otpAttemptsTotal + 1,
    }))

    if (!/^\d{4}$/.test(clean) || clean !== order.otp) {
      const errorMsg = `Incorrect OTP ("${clean || 'empty'}"). Collection rejected — please verify the 4-digit code.`
      setOrder((prev) =>
        prev
          ? {
              ...prev,
              otpAttempts: (prev.otpAttempts || 0) + 1,
              lastOtpError: errorMsg,
            }
          : prev
      )
      showToast('Incorrect OTP — handover blocked.')
      return { ok: false, error: errorMsg }
    }

    const collectedAt = new Date().toLocaleTimeString([], {
      hour: 'numeric',
      minute: '2-digit',
    })
    const completedOrder = {
      ...order,
      pickupStatus: 'collected',
      lastOtpError: null,
      collectedAt,
    }
    setOrder(completedOrder)

    // Update loyalty & telemetry
    const earnedPoints =
      15 +
      Math.floor(order.bill.grandTotal / 25) +
      (order.bill.runnerPerk > 0 ? 15 : 0)
    const spentRewardPoints =
      order.bill.rewardEligible && order.bill.appliedReward
        ? order.bill.appliedReward.pointsCost
        : 0
    const savingsThisOrder =
      order.bill.savingsPerPerson * order.bill.memberCount +
      order.bill.offerDiscount +
      order.bill.rewardDiscount +
      order.bill.runnerPerk

    setLoyalty((prev) => ({
      points: Math.max(0, prev.points - spentRewardPoints + earnedPoints),
      totalSavings: prev.totalSavings + savingsThisOrder,
      ordersCompleted: prev.ordersCompleted + 1,
      streak: prev.streak + 1,
      redeemedCount:
        prev.redeemedCount + (spentRewardPoints > 0 ? 1 : 0),
    }))

    setTelemetry((prev) => ({
      ...prev,
      otpSuccessTotal: prev.otpSuccessTotal + 1,
      completedOrders: [
        {
          id: order.id,
          restaurantName: order.restaurant.name,
          category: order.restaurant.category,
          memberCount: order.bill.memberCount,
          grandTotal: order.bill.grandTotal,
          savings: savingsThisOrder,
          batchSlot: order.batchSlot,
          collectedAt,
        },
        ...prev.completedOrders.slice(0, 19),
      ],
    }))

    pushNotification(
      `Pickup verified (+${earnedPoints} pts)`,
      `Order ${order.squadCode} collected at ${order.pickupPoint}.`
    )
    channelRef.current?.postMessage({
      type: 'ORDER_UPDATE',
      senderId: TAB_ID,
      order: completedOrder,
    })
    showToast(`OTP verified! Order collected (+${earnedPoints} loyalty pts).`)
    return { ok: true, earnedPoints }
  }

  const resetOrder = () => {
    setOrder(null)
  }

  const leaveSquad = () => {
    if (squad?.code) removeSquadSnapshot(squad.code)
    setSquad(null)
    setActiveMemberId(null)
  }

  const hasLiveSquad = (code) => Boolean(loadSquadSnapshot(code))

  // Demand Exchange actions
  const submitDemandSignal = ({
    category,
    slotId,
    studentCount = 1,
    note = '',
  }) => {
    const newSignal = {
      id: `sig-${Date.now()}`,
      category,
      slotId,
      studentCount: Math.max(1, Number(studentCount) || 1),
      note: String(note || '').trim(),
      campusId: activeCampus.id,
      timestamp: new Date().toISOString(),
      isDemoSeed: false,
    }
    const nextSignals = [newSignal, ...demandSignals]
    setDemandSignals(nextSignals)
    channelRef.current?.postMessage({
      type: 'DEMAND_SYNC',
      senderId: TAB_ID,
      demandSignals: nextSignals,
    })
    pushNotification(
      'Demand preference submitted',
      `${newSignal.studentCount} student(s) interested in ${category}.`
    )
    showToast(`Submitted demand for ${category}!`)
    return newSignal
  }

  const createCampusOffer = ({
    restaurantId,
    title,
    category,
    discountAmount,
    minOrder,
    slotId,
    durationMinutes = 120,
  }) => {
    const rest = restaurants.find((r) => r.id === restaurantId) || restaurants[0]
    const expiresAt = new Date(
      Date.now() + Math.max(15, Number(durationMinutes) || 120) * 60 * 1000
    ).toISOString()

    const newOffer = {
      id: `offer-${Date.now()}`,
      restaurantId: rest.id,
      restaurantName: rest.name,
      title: String(title || '').trim() || `₹${discountAmount} Off ${category}`,
      category: category || rest.category,
      discountAmount: Math.max(10, Number(discountAmount) || 25),
      minOrder: Math.max(50, Number(minOrder) || 150),
      slotId: slotId || 'dinner-batch',
      expiresAt,
      redemptions: 0,
      isDemoSeed: false,
    }
    const nextOffers = [newOffer, ...campusOffers]
    setCampusOffers(nextOffers)
    channelRef.current?.postMessage({
      type: 'DEMAND_SYNC',
      senderId: TAB_ID,
      campusOffers: nextOffers,
    })
    pushNotification(
      `New Campus Offer: ${rest.name}`,
      `${newOffer.title} (min ₹${newOffer.minOrder}).`
    )
    showToast(`Published offer "${newOffer.title}" to students!`)
    return newOffer
  }

  // Computed Demand Aggregates (real sums from demandSignals & campusOffers)
  const demandAggregates = useMemo(() => {
    const catTotals = {}
    DEMAND_CATEGORIES.forEach((c) => {
      catTotals[c] = 0
    })
    const slotTotals = {}
    BATCH_SLOTS.forEach((s) => {
      slotTotals[s.id] = 0
    })

    let totalInterestedStudents = 0
    for (const sig of demandSignals) {
      const count = Math.max(1, Number(sig.studentCount) || 1)
      totalInterestedStudents += count
      catTotals[sig.category] = (catTotals[sig.category] || 0) + count
      slotTotals[sig.slotId] = (slotTotals[sig.slotId] || 0) + count
    }

    const byCategory = Object.entries(catTotals)
      .map(([category, students]) => ({ category, students }))
      .sort((a, b) => b.students - a.students)

    const bySlot = BATCH_SLOTS.map((slot) => ({
      slotId: slot.id,
      label: slot.label,
      students: slotTotals[slot.id] || 0,
    })).sort((a, b) => b.students - a.students)

    const activeOffers = campusOffers.filter((o) => !isOfferExpired(o.expiresAt))
    const totalRedemptions = campusOffers.reduce(
      (sum, o) => sum + (o.redemptions || 0),
      0
    )

    return {
      totalSignals: demandSignals.length,
      totalInterestedStudents,
      byCategory,
      bySlot,
      topCategory: byCategory[0] || { category: DEMAND_CATEGORIES[0], students: 0 },
      topSlot: bySlot[0] || { label: BATCH_SLOTS[2].label, students: 0 },
      activeOffersCount: activeOffers.length,
      totalRedemptions,
    }
  }, [demandSignals, campusOffers])

  // Computed Prototype Analytics (honest live telemetry + current state)
  const analytics = useMemo(() => {
    const orders = telemetry.completedOrders || []
    const ordersCount = orders.length
    const avgGroupSize =
      ordersCount > 0
        ? Math.round(
            (orders.reduce((s, o) => s + o.memberCount, 0) / ordersCount) * 10
          ) / 10
        : squad
          ? squad.members.length
          : 0
    const avgBasketValue =
      ordersCount > 0
        ? Math.round(
            orders.reduce((s, o) => s + o.grandTotal, 0) / ordersCount
          )
        : Math.round(bill.grandTotal)
    const batchOrdersCount = orders.filter((o) => o.memberCount >= 3).length
    const batchParticipationPct =
      ordersCount > 0
        ? Math.round((batchOrdersCount / ordersCount) * 100)
        : squad && squad.members.length >= 3
          ? 100
          : 0
    const pickupSuccessRate =
      telemetry.otpAttemptsTotal > 0
        ? Math.round(
            (telemetry.otpSuccessTotal / telemetry.otpAttemptsTotal) * 100
          )
        : 0

    return {
      groupOrdersCreated: ordersCount + (order ? (order.pickupStatus === 'ready' ? 1 : 0) : 0),
      avgGroupSize,
      avgBasketValue,
      batchParticipationPct,
      estimatedFeeSavings: loyalty.totalSavings,
      aiToCartConversions: telemetry.aiConversions,
      popularCategory: demandAggregates.topCategory.category,
      offerEngagement: demandAggregates.totalRedemptions,
      pickupSuccessRate,
      otpAttemptsTotal: telemetry.otpAttemptsTotal,
      otpSuccessTotal: telemetry.otpSuccessTotal,
      repeatParticipationCount: loyalty.ordersCompleted,
      rewardsRedeemed: loyalty.redeemedCount,
    }
  }, [telemetry, squad, order, bill.grandTotal, loyalty, demandAggregates])

  const value = {
    // Catalog & MCP status
    restaurants,
    catalogSource,
    // Campus & Pickup points
    campuses: CAMPUSES,
    activeCampus,
    setCampusId,
    allPickupPoints,
    addCustomPickupPoint,
    // Notifications & Toast
    notifications,
    unreadNotifications: notifications.filter((n) => !n.read).length,
    markNotificationsRead,
    toast,
    dismissToast: () => setToast(null),
    showToast,
    // MegaBatch
    squad,
    selectedRestaurant,
    activeMemberId,
    setActiveMemberId,
    bill,
    startSquad,
    joinSquad,
    simulateFriendsJoin,
    fillMegaBatch,
    updateDropPoint,
    updateBatchSlot,
    assignGateRunner,
    updateHostUpi,
    changeRestaurant,
    addItem,
    updateItemQty,
    addBasketToMegaBatch,
    applyRewardToSquad,
    redeemOfferToSquad,
    placeSquadOrder,
    leaveSquad,
    hasLiveSquad,
    // Loyalty
    loyalty,
    // Demand Exchange
    demandSignals,
    campusOffers,
    demandAggregates,
    submitDemandSignal,
    createCampusOffer,
    // Smart Pickup & UPI Settle
    order,
    updateOrderPickupPoint,
    toggleMemberPaid,
    verifyPickupOtp,
    resetOrder,
    // Analytics
    analytics,
  }

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart() {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error('useCart must be used within CartProvider')
  return ctx
}
