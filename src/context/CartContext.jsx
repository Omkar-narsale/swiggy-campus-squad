import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import restaurants from '../data/restaurants.json'
import { BATCH_SLOTS, computeBatchDeliveryFee } from '../lib/utils'

const CartContext = createContext(null)

const SYNC_CHANNEL = 'swiggy-campus-squad-sync'
const STORAGE_PREFIX = 'swiggy_squad_'
const SAVINGS_KEY = 'swiggy_campus_total_savings'
const TAB_ID = Math.random().toString(36).slice(2, 10)
const RUNNER_PERK = 10
const FEAST_FRIEND_NAMES = ['Aarav', 'Priya', 'Rohan', 'Kabir', 'Meera']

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

function loadTotalSavings() {
  try {
    const raw = localStorage.getItem(SAVINGS_KEY)
    const parsed = raw ? Number(raw) : 0
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0
  } catch {
    return 0
  }
}

function saveTotalSavings(amount) {
  try {
    localStorage.setItem(SAVINGS_KEY, String(Math.round(amount)))
  } catch {
    // Ignore
  }
}

function saveSquadSnapshot(squadObj) {
  if (!squadObj?.code) return
  try {
    localStorage.setItem(
      `${STORAGE_PREFIX}${squadObj.code}`,
      JSON.stringify(squadObj)
    )
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

function loadSquadSnapshot(code) {
  if (!code) return null
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${code.toUpperCase()}`)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

function removeSquadSnapshot(code) {
  if (!code) return
  try {
    localStorage.removeItem(`${STORAGE_PREFIX}${code.toUpperCase()}`)
  } catch {
    // Ignore
  }
}

const SIMULATED_FRIENDS = ['Aarav', 'Priya', 'Rohan']

const DELIVERY_FEE = 40
const STAGE_DURATION_SEC = 5
const TOTAL_STAGES = 4 // 0: Placed, 1: Preparing, 2: Out for Delivery, 3: Arrived

function generateSquadCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let code = ''
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)]
  }
  return code
}

function formatPickupSlot(date) {
  const start = new Date(date.getTime() + 15 * 60 * 1000)
  const end = new Date(date.getTime() + 25 * 60 * 1000)
  const fmt = (d) =>
    d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
  return `${fmt(start)} – ${fmt(end)}`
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

export function CartProvider({ children }) {
  const [squad, setSquad] = useState(null)
  const [activeMemberId, setActiveMemberId] = useState(null)
  const [order, setOrder] = useState(null)
  const [toast, setToast] = useState(null)
  const [totalCampusSavings, setTotalCampusSavings] = useState(() =>
    loadTotalSavings()
  )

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

  const showToast = (message, action = null) => {
    setToast({ id: Date.now(), message, action })
  }

  // Subscribe to BroadcastChannel for zero-backend live multi-tab cart sync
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
          showToast('Squad order placed! Synced live tracking.')
        }
      } else if (msg.type === 'ORDER_UPDATE' && msg.order) {
        const currentOrder = orderRef.current
        if (currentOrder && currentOrder.id === msg.order.id) {
          setOrder(msg.order)
        }
      }
    }

    return () => {
      channel.close()
      channelRef.current = null
    }
  }, [])

  // Broadcast local squad updates to peer tabs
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

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), 3200)
    return () => clearTimeout(timer)
  }, [toast])

  const orderId = order?.id
  const orderPickedUp = order?.pickedUp
  const orderStageIndex = order?.stageIndex

  // Auto-advance active order every 5 seconds with 1s ETA countdown tick
  useEffect(() => {
    if (!orderId || orderPickedUp || orderStageIndex >= TOTAL_STAGES - 1) {
      return
    }

    const interval = setInterval(() => {
      setOrder((prev) => {
        if (!prev || prev.pickedUp) return prev
        const nextRemaining = Math.max(0, prev.secondsRemaining - 1)
        const totalDuration = STAGE_DURATION_SEC * (TOTAL_STAGES - 1)
        const elapsed = totalDuration - nextRemaining
        const nextStage = Math.min(
          TOTAL_STAGES - 1,
          Math.floor(elapsed / STAGE_DURATION_SEC)
        )
        return {
          ...prev,
          secondsRemaining: nextRemaining,
          stageIndex: nextStage,
        }
      })
    }, 1000)

    return () => clearInterval(interval)
  }, [orderId, orderPickedUp, orderStageIndex])

  const selectedRestaurant = useMemo(() => {
    if (!squad) return null
    return restaurants.find((r) => r.id === squad.restaurantId) || null
  }, [squad])

  const startSquad = ({
    restaurantId,
    dropPoint = 'Hostel Gate B',
    hostName = 'You',
    batchSlot = 'instant',
  }) => {
    const cleanName = hostName.trim() || 'You'
    const hostId = 'member-host'
    const code = generateSquadCode()

    setSquad({
      code,
      restaurantId,
      dropPoint,
      batchSlot,
      hostUpiId: 'campus.squad@okaxis',
      runnerMemberId: hostId,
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
    showToast(`Squad ${code} started! Share code or simulate friends.`)
    return code
  }

  const joinSquad = ({
    code,
    displayName,
    restaurantId = restaurants[1].id,
    dropPoint = 'Hostel Gate B',
    withSimulatedFriends = true,
  }) => {
    const cleanCode = (code || '').trim().toUpperCase() || generateSquadCode()
    const cleanName = (displayName || '').trim() || 'You'
    const rest =
      restaurants.find((r) => r.id === restaurantId) || restaurants[0]

    // If joining an already-active squad with the same code, add member to it
    if (squad && squad.code === cleanCode) {
      const existing = squad.members.find(
        (m) => m.name.toLowerCase() === cleanName.toLowerCase()
      )
      if (existing) {
        setActiveMemberId(existing.id)
        showToast(`Switched active shopper to ${existing.name}.`)
        return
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
      showToast(`${cleanName} joined Squad ${cleanCode}!`)
      return
    }

    // Joining an existing live squad from another tab via localStorage / BroadcastChannel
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
        showToast(`Synced live with Squad ${cleanCode} as ${existing.name}!`)
        return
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
      showToast(`Joined live Squad ${cleanCode} as ${cleanName}!`)
      return
    }

    // Joining a simulated existing squad (pre-filled with 3 friends)
    const userId = 'member-you'
    const friendMembers = withSimulatedFriends
      ? SIMULATED_FRIENDS.map((friendName, idx) => ({
          id: `friend-${idx}`,
          name: friendName,
          isHost: idx === 0,
          items: pickFriendItems(rest, idx),
        }))
      : []

    setSquad({
      code: cleanCode,
      restaurantId: rest.id,
      dropPoint,
      batchSlot: 'instant',
      hostUpiId: 'campus.squad@okaxis',
      runnerMemberId: withSimulatedFriends ? 'friend-0' : userId,
      friendsSimulated: withSimulatedFriends,
      members: [
        ...friendMembers,
        {
          id: userId,
          name: cleanName,
          isHost: !withSimulatedFriends,
          items: [],
        },
      ],
    })
    setActiveMemberId(userId)
    showToast(
      withSimulatedFriends
        ? `Joined ${cleanCode} with ${SIMULATED_FRIENDS.length} friends!`
        : `Joined Squad ${cleanCode}!`
    )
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
    showToast('Aarav, Priya & Rohan joined your squad!')
  }

  const updateDropPoint = (dropPoint) => {
    setSquad((prev) => (prev ? { ...prev, dropPoint } : prev))
  }

  const updateBatchSlot = (batchSlot) => {
    setSquad((prev) => {
      if (!prev) return prev
      const slotInfo = BATCH_SLOTS.find((b) => b.id === batchSlot)
      if (slotInfo) {
        showToast(`Switched slot to ${slotInfo.label}`)
      }
      return { ...prev, batchSlot }
    })
  }

  const fillMegaBatch = () => {
    if (!squad) return
    const rest = restaurants.find((r) => r.id === squad.restaurantId)
    if (!rest) return
    const batchPool = ['Aarav', 'Priya', 'Rohan', 'Kabir', 'Meera', 'Sneha']

    setSquad((prev) => {
      if (!prev) return prev
      const existingNames = new Set(
        prev.members.map((m) => m.name.toLowerCase())
      )
      const needed = Math.max(0, 6 - prev.members.length)
      const extras = batchPool
        .filter((name) => !existingNames.has(name.toLowerCase()))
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
    showToast('6+ students joined Mega-Batch — ₹0 FREE Delivery unlocked!')
  }

  const assignGateRunner = (memberId) => {
    setSquad((prev) => {
      if (!prev) return prev
      const nextRunner = prev.runnerMemberId === memberId ? null : memberId
      const member = prev.members.find((m) => m.id === memberId)
      if (nextRunner && member) {
        showToast(`${member.name} is Gate Runner (₹${RUNNER_PERK} perk unlocked!)`)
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
          const existing = member.items.find((i) => i.id === item.id)
          if (existing) {
            return {
              ...member,
              items: member.items.map((i) =>
                i.id === item.id ? { ...i, qty: i.qty + 1 } : i
              ),
            }
          }
          return {
            ...member,
            items: [
              ...member.items,
              {
                id: item.id,
                name: item.name,
                price: item.price,
                isVeg: item.isVeg,
                qty: 1,
              },
            ],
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

  const addComboToSquad = (combo, onNavigateToSquad) => {
    const rest = restaurants.find((r) => r.id === combo.restaurantId)
    if (!rest) return

    const flatItems = combo.items.map((i) => ({
      id: i.id,
      name: i.name,
      price: i.price,
      isVeg: i.isVeg,
      qty: 1,
    }))

    // Collapse repeated items when putting into a single member's cart
    const collapsedItems = flatItems.reduce(
      (acc, item) => mergeItemIntoList(acc, item),
      []
    )

    if (!squad) {
      const code = generateSquadCode()
      const hostId = 'member-host'
      const isFeast = Boolean(combo.isSquadFeast) && (combo.squadSize || 1) > 1
      const extraFriendsCount = isFeast
        ? Math.min(FEAST_FRIEND_NAMES.length, (combo.squadSize || 2) - 1)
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

      const populatedMembers = isFeast
        ? distributeItemsAcrossMembers(baseMembers, flatItems)
        : baseMembers.map((m, idx) =>
            idx === 0 ? { ...m, items: collapsedItems } : m
          )

      setSquad({
        code,
        restaurantId: rest.id,
        dropPoint: 'Hostel Gate B',
        batchSlot: 'instant',
        hostUpiId: 'campus.squad@okaxis',
        runnerMemberId: hostId,
        friendsSimulated: isFeast,
        members: populatedMembers,
      })
      setActiveMemberId(hostId)
      showToast(
        isFeast
          ? `Loaded ${combo.squadSize}-person Feast into Squad ${code} at ${rest.name}!`
          : `Started Squad ${code} at ${rest.name} with your combo!`,
        onNavigateToSquad
          ? { label: 'Open Squad', onClick: onNavigateToSquad }
          : null
      )
      return
    }

    const targetId = activeMemberId || squad.members[0]?.id

    if (squad.restaurantId !== rest.id) {
      setSquad((prev) => {
        if (!prev) return prev
        if (combo.isSquadFeast && prev.members.length > 1) {
          const cleared = prev.members.map((m) => ({ ...m, items: [] }))
          return {
            ...prev,
            restaurantId: rest.id,
            members: distributeItemsAcrossMembers(cleared, flatItems),
          }
        }
        return {
          ...prev,
          restaurantId: rest.id,
          members: prev.members.map((m, idx) => {
            if (m.id === targetId) {
              return { ...m, items: collapsedItems }
            }
            if (m.id.startsWith('friend-') && prev.friendsSimulated) {
              return { ...m, items: pickFriendItems(rest, idx) }
            }
            return { ...m, items: [] }
          }),
        }
      })
      showToast(
        `Switched Squad to ${rest.name} & added ${combo.isSquadFeast ? 'feast' : 'combo'}!`,
        onNavigateToSquad
          ? { label: 'View Cart', onClick: onNavigateToSquad }
          : null
      )
      return
    }

    // Same restaurant
    setSquad((prev) => {
      if (!prev) return prev
      if (combo.isSquadFeast && prev.members.length > 1) {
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
      `Added ${rest.name} ${combo.isSquadFeast ? 'feast' : 'combo'} to Squad Cart!`,
      onNavigateToSquad
        ? { label: 'View Cart', onClick: onNavigateToSquad }
        : null
    )
  }

  const bill = useMemo(() => {
    if (!squad) {
      return {
        itemsTotal: 0,
        deliveryFee: DELIVERY_FEE,
        memberCount: 0,
        splitDeliveryFee: DELIVERY_FEE,
        runnerPerk: 0,
        perPersonAverage: 0,
        grandTotal: 0,
        soloFee: DELIVERY_FEE,
        savingsPerPerson: 0,
        totalItemsCount: 0,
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
    const effectiveFee = computeBatchDeliveryFee(squad.batchSlot, memberCount)
    const splitDeliveryFee = effectiveFee / memberCount
    const hasRunner =
      Boolean(squad.runnerMemberId) &&
      memberCount > 1 &&
      squad.members.some((m) => m.id === squad.runnerMemberId)
    const runnerPerk = hasRunner && itemsTotal > 0 ? RUNNER_PERK : 0
    const grandTotal =
      itemsTotal > 0 ? Math.max(0, itemsTotal + effectiveFee - runnerPerk) : 0
    const perPersonAverage = itemsTotal > 0 ? grandTotal / memberCount : 0
    const savingsPerPerson = DELIVERY_FEE - splitDeliveryFee

    return {
      itemsTotal,
      deliveryFee: effectiveFee,
      memberCount,
      splitDeliveryFee,
      runnerPerk,
      perPersonAverage,
      grandTotal,
      soloFee: DELIVERY_FEE,
      savingsPerPerson,
      totalItemsCount,
    }
  }, [squad])

  const placeSquadOrder = () => {
    if (!squad || !selectedRestaurant || bill.totalItemsCount === 0) return false
    const now = new Date()
    const totalDuration = STAGE_DURATION_SEC * (TOTAL_STAGES - 1)
    const hostMember = squad.members.find((m) => m.isHost) || squad.members[0]

    const orderMembers = squad.members.map((m) => {
      const subtotal = m.items.reduce((s, i) => s + i.price * i.qty, 0)
      const isRunner =
        squad.runnerMemberId === m.id && squad.members.length > 1
      const runnerDiscount = isRunner ? RUNNER_PERK : 0
      const share = Math.max(
        0,
        subtotal + bill.splitDeliveryFee - runnerDiscount
      )
      return {
        ...m,
        subtotal,
        isRunner,
        runnerDiscount,
        share,
      }
    })

    const slotObj = BATCH_SLOTS.find((b) => b.id === squad.batchSlot)
    const pickupSlotLabel =
      slotObj && slotObj.id !== 'instant'
        ? `${slotObj.window} (${slotObj.label})`
        : formatPickupSlot(now)

    const nextOrder = {
      id: `ORD-${squad.code}`,
      squadCode: squad.code,
      restaurant: selectedRestaurant,
      dropPoint: squad.dropPoint,
      batchSlot: squad.batchSlot || 'instant',
      hostName: hostMember?.name || 'Squad Host',
      hostUpiId: squad.hostUpiId || 'campus.squad@okaxis',
      runnerMemberId: squad.runnerMemberId,
      paidMemberIds: hostMember ? [hostMember.id] : [],
      pickupSlot: pickupSlotLabel,
      placedAt: now.toLocaleTimeString([], {
        hour: 'numeric',
        minute: '2-digit',
      }),
      members: orderMembers,
      bill: { ...bill },
      stageIndex: 0,
      secondsRemaining: totalDuration,
      totalDuration,
      pickedUp: false,
    }

    const totalSavedThisOrder =
      bill.savingsPerPerson * bill.memberCount + bill.runnerPerk
    const updatedSavings = totalCampusSavings + totalSavedThisOrder
    setTotalCampusSavings(updatedSavings)
    saveTotalSavings(updatedSavings)

    const placedCode = squad.code
    removeSquadSnapshot(placedCode)
    setOrder(nextOrder)
    setSquad(null)
    setActiveMemberId(null)
    channelRef.current?.postMessage({
      type: 'ORDER_PLACED',
      senderId: TAB_ID,
      squadCode: placedCode,
      order: nextOrder,
    })
    showToast('Squad order placed! Live tracking & UPI split ready.')
    return true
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

  const markPickedUp = () => {
    setOrder((prev) => {
      if (!prev) return prev
      const next = {
        ...prev,
        pickedUp: true,
        stageIndex: TOTAL_STAGES - 1,
        secondsRemaining: 0,
      }
      channelRef.current?.postMessage({
        type: 'ORDER_UPDATE',
        senderId: TAB_ID,
        order: next,
      })
      return next
    })
    showToast('Order picked up! Enjoy your meal with the squad.')
  }

  const resetOrder = () => {
    setOrder(null)
  }

  const leaveSquad = () => {
    if (squad?.code) {
      removeSquadSnapshot(squad.code)
    }
    setSquad(null)
    setActiveMemberId(null)
  }

  const hasLiveSquad = (code) => Boolean(loadSquadSnapshot(code))

  const value = {
    restaurants,
    squad,
    selectedRestaurant,
    activeMemberId,
    setActiveMemberId,
    bill,
    order,
    toast,
    dismissToast: () => setToast(null),
    showToast,
    startSquad,
    joinSquad,
    simulateFriendsJoin,
    updateDropPoint,
    updateBatchSlot,
    fillMegaBatch,
    changeRestaurant,
    addItem,
    updateItemQty,
    addComboToSquad,
    placeSquadOrder,
    markPickedUp,
    resetOrder,
    leaveSquad,
    hasLiveSquad,
    assignGateRunner,
    updateHostUpi,
    toggleMemberPaid,
    totalCampusSavings,
  }

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart() {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error('useCart must be used within CartProvider')
  return ctx
}
