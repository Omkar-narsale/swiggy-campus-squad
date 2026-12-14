import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { api, getToken, openSquadSocket, setToken as persistToken } from '../lib/api'

const CartContext = createContext(null)

const CAMPUS_KEY = 'swiggy_campus_id_v2'

const EMPTY_BILL = {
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
  soloFee: 40,
  savingsPerPerson: 0,
  totalItemsCount: 0,
  memberShares: {},
}

const EMPTY_ANALYTICS = {
  groupOrdersCreated: 0,
  avgGroupSize: 0,
  avgBasketValue: 0,
  batchParticipationPct: 0,
  estimatedFeeSavings: 0,
  aiToCartConversions: 0,
  popularCategory: '',
  offerEngagement: 0,
  pickupSuccessRate: 0,
  otpAttemptsTotal: 0,
  otpSuccessTotal: 0,
  repeatParticipationCount: 0,
  rewardsRedeemed: 0,
}

const EMPTY_AGGREGATES = {
  totalSignals: 0,
  totalInterestedStudents: 0,
  byCategory: [],
  bySlot: [],
  topCategory: { category: '', students: 0 },
  topSlot: { slotId: '', label: '', students: 0 },
  activeOffersCount: 0,
  totalRedemptions: 0,
}

// ---------- API -> UI mappers (the UI keeps its original camelCase shapes) ----------

const mapBill = (bill) =>
  bill
    ? {
        itemsTotal: bill.items_total,
        deliveryFee: bill.delivery_fee,
        memberCount: bill.member_count,
        splitDeliveryFee: bill.split_delivery_fee,
        runnerPerk: bill.runner_perk,
        offerDiscount: bill.offer_discount,
        rewardDiscount: bill.reward_discount,
        appliedOffer: bill.applied_offer
          ? {
              id: bill.applied_offer.id,
              title: bill.applied_offer.title,
              minOrder: bill.applied_offer.min_order,
              discountAmount: bill.applied_offer.discount_amount,
            }
          : null,
        offerEligible: bill.offer_eligible,
        appliedReward: bill.applied_reward,
        rewardEligible: bill.reward_eligible,
        perPersonAverage: bill.per_person_average,
        grandTotal: bill.grand_total,
        soloFee: bill.solo_fee,
        savingsPerPerson: bill.savings_per_person,
        totalItemsCount: bill.total_items_count,
        memberShares: bill.member_shares,
      }
    : EMPTY_BILL

const mapMenuItem = (item) => ({
  id: item.id,
  name: item.name,
  price: item.price,
  isVeg: item.is_veg,
  tags: item.tags || [],
  allergens: item.allergens || [],
  spiceLevel: item.spice_level,
  proteinGrams: item.protein_grams,
  description: item.description,
})

const mapRestaurant = (rest) => ({
  id: rest.id,
  name: rest.name,
  cuisine: rest.cuisine,
  category: rest.category,
  rating: rest.rating,
  deliveryTime: rest.delivery_time,
  distance: rest.distance,
  badge: rest.badge,
  items: (rest.items || []).map(mapMenuItem),
})

const mapSquadMember = (member) => ({
  id: member.id,
  name: member.name,
  isHost: member.is_host,
  userId: member.user_id,
  subtotal: member.subtotal,
  items: (member.items || []).map((item) => ({
    id: item.id,
    menuItemId: item.menu_item_id,
    name: item.name,
    price: item.price,
    isVeg: item.is_veg,
    qty: item.qty,
  })),
})

const mapSquad = (squad) =>
  squad
    ? {
        code: squad.code,
        restaurantId: squad.restaurant_id,
        restaurantName: squad.restaurant_name,
        campusId: squad.campus_id,
        dropPoint: squad.drop_point,
        batchSlot: squad.batch_slot,
        hostUpiId: squad.host_upi_id,
        runnerMemberId: squad.runner_member_id,
        appliedOfferId: squad.applied_offer_id,
        appliedRewardId: squad.applied_reward_id,
        friendsSimulated: (squad.members || []).some((m) => m.user_id == null),
        members: (squad.members || []).map(mapSquadMember),
        bill: mapBill(squad.bill),
      }
    : null

const mapOrder = (order) =>
  order
    ? {
        id: order.id,
        code: order.code,
        squadCode: order.squad_code,
        campusId: order.campus_id,
        restaurant: { id: order.restaurant_id, name: order.restaurant_name },
        pickupPoint: order.pickup_point,
        pickupInstructions: order.pickup_instructions,
        batchSlot: order.batch_slot,
        pickupSlot: order.pickup_slot_label,
        hostName: order.host_name,
        hostUpiId: order.host_upi_id,
        status: order.status,
        pickupStatus: order.status,
        collectedAt: order.collected_at,
        createdAt: order.created_at,
        lastOtpError: order.last_otp_error,
        otpAttempts: order.otp_attempts,
        demoOtp: order.demo_otp,
        paidMemberIds: (order.members || [])
          .filter((m) => m.is_paid)
          .map((m) => m.id),
        bill: mapBill(order.bill),
        members: (order.members || []).map((m) => ({
          id: m.id,
          name: m.name,
          userId: m.user_id,
          subtotal: m.subtotal,
          share: m.share,
          isRunner: m.is_runner,
          isPaid: m.is_paid,
        })),
      }
    : null

const mapOffer = (offer) => ({
  id: offer.id,
  restaurantId: offer.restaurant_id,
  restaurantName: offer.restaurant_name,
  title: offer.title,
  category: offer.category,
  discountAmount: offer.discount_amount,
  minOrder: offer.min_order,
  slotId: offer.slot_id,
  expiresAt: offer.expires_at,
  expired: offer.expired,
  redemptions: offer.redemptions,
  isDemoSeed: offer.is_demo_seed,
})

const mapDemandSignal = (signal) => ({
  id: signal.id,
  category: signal.category,
  slotId: signal.slot_id,
  studentCount: signal.student_count,
  note: signal.note,
  campusId: signal.campus_id,
  createdAt: signal.created_at,
  isDemoSeed: signal.is_demo_seed,
})

const mapAggregates = (data) => ({
  totalSignals: data.total_signals,
  totalInterestedStudents: data.total_interested_students,
  byCategory: data.by_category,
  bySlot: (data.by_slot || []).map((slot) => ({
    slotId: slot.slot_id,
    label: slot.label,
    students: slot.students,
  })),
  topCategory: data.top_category,
  topSlot: data.top_slot,
  activeOffersCount: data.active_offers_count,
  totalRedemptions: data.total_redemptions,
})

const mapBasket = (basket) => ({
  id: basket.id,
  restaurantId: basket.restaurant_id,
  restaurant: basket.restaurant,
  category: basket.category,
  items: (basket.items || []).map((item) => ({
    id: item.id,
    name: item.name,
    price: item.price,
    isVeg: item.is_veg,
    tags: item.tags || [],
    proteinGrams: item.protein_grams,
  })),
  total: basket.total,
  isSquadFeast: basket.is_squad_feast,
  squadSize: basket.squad_size,
  perPerson: basket.per_person,
  isDemoCatalog: basket.is_demo_catalog,
  reason: basket.reason,
})

const mapAnalytics = (data) => ({
  groupOrdersCreated: data.group_orders_created,
  avgGroupSize: data.avg_group_size,
  avgBasketValue: data.avg_basket_value,
  batchParticipationPct: data.batch_participation_pct,
  estimatedFeeSavings: data.estimated_fee_savings,
  aiToCartConversions: 0, // tracked only in the browser, not persisted
  popularCategory: data.popular_category,
  offerEngagement: data.offer_engagement,
  pickupSuccessRate: data.pickup_success_rate,
  otpAttemptsTotal: data.otp_attempts_total,
  otpSuccessTotal: data.otp_success_total,
  repeatParticipationCount: data.repeat_participation_count,
  rewardsRedeemed: data.rewards_redeemed,
})

function readCampusId() {
  try {
    return localStorage.getItem(CAMPUS_KEY) || ''
  } catch {
    return ''
  }
}

export function CartProvider({ children }) {
  const [authReady, setAuthReady] = useState(false)
  const [user, setUser] = useState(null)
  const [swiggyConnected, setSwiggyConnected] = useState(false)

  const [campusId, setCampusIdState] = useState(readCampusId)
  const [config, setConfig] = useState({
    campuses: [],
    batchSlots: [],
    demandCategories: [],
    loyaltyRewards: [],
    batchPricingTiers: [],
  })
  const [restaurants, setRestaurants] = useState([])
  const [catalogSource, setCatalogSource] = useState({
    isLiveMcp: false,
    label: 'Loading catalog…',
  })
  const [pickupPoints, setPickupPoints] = useState([])

  const [squad, setSquad] = useState(null)
  const [activeMemberId, setActiveMemberId] = useState(null)
  const [order, setOrder] = useState(null)

  const [campusOffers, setCampusOffers] = useState([])
  const [demandSignals, setDemandSignals] = useState([])
  const [demandAggregates, setDemandAggregates] = useState(EMPTY_AGGREGATES)
  const [analytics, setAnalytics] = useState(EMPTY_ANALYTICS)

  const [notifications, setNotifications] = useState([
    {
      id: 'welcome-notif',
      title: 'Welcome to Swiggy Campus Squad',
      detail: 'Start a MegaBatch or check Demand Exchange for campus deals.',
      time: 'Just now',
      read: false,
    },
  ])
  const [toast, setToast] = useState(null)

  const squadRef = useRef(null)
  const upiTimer = useRef(null)

  useEffect(() => {
    squadRef.current = squad
  }, [squad])

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), 3500)
    return () => clearTimeout(timer)
  }, [toast])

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

  // ---------- refreshers ----------

  const loadCatalog = useCallback(async () => {
    try {
      const data = await api.get('/restaurants')
      setRestaurants((data.restaurants || []).map(mapRestaurant))
      setCatalogSource({ isLiveMcp: data.is_live_mcp, label: data.label })
    } catch (err) {
      showToast(err.message)
    }
  }, [])

  const loadConfig = useCallback(async () => {
    try {
      const data = await api.get('/config')
      setConfig({
        campuses: data.campuses || [],
        batchSlots: data.batch_slots || [],
        demandCategories: data.demand_categories || [],
        loyaltyRewards: (data.loyalty_rewards || []).map((reward) => ({
          id: reward.id,
          title: reward.title,
          description: reward.description,
          pointsCost: reward.points_cost,
          discountAmount: reward.discount_amount,
          minOrder: reward.min_order,
          minMembers: reward.min_members,
          waivesBatchFee: reward.waives_batch_fee,
        })),
        batchPricingTiers: (data.batch_pricing_tiers || []).map((tier) => ({
          minMembers: tier.min_members,
          maxMembers: tier.max_members,
          fee: tier.fee,
          label: tier.label,
        })),
      })
    } catch {
      // non-fatal: UI falls back to empty lists
    }
  }, [])

  // Handle the redirect back from Swiggy OAuth.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const swiggy = params.get('swiggy')
    if (!swiggy) return
    if (swiggy === 'connected') {
      setSwiggyConnected(true)
      showToast('Swiggy connected! Syncing live catalog…')
      api
        .post('/catalog/sync')
        .then(() => loadCatalog())
        .catch((err) => showToast(err.message))
    } else {
      showToast('Swiggy connection failed or was cancelled.')
    }
    const url = new URL(window.location.href)
    url.searchParams.delete('swiggy')
    window.history.replaceState({}, '', url.pathname + url.search + url.hash)
  }, [loadCatalog])

  const connectSwiggy = async () => {
    try {
      if (swiggyConnected) {
        // Already authorized: just refresh the live catalog.
        showToast('Syncing Swiggy catalog…')
        const result = await api.post('/catalog/sync')
        await loadCatalog()
        showToast(result?.note || 'Swiggy catalog synced.')
        return
      }
      const data = await api.post('/swiggy/auth/start')
      if (data?.authorize_url) window.location.assign(data.authorize_url)
    } catch (err) {
      showToast(err.message)
    }
  }

  const getBudgetBaskets = useCallback(async (params = {}) => {
    const data = await api.post('/baskets/recommend', {
      budget: params.budget ?? 320,
      student_count: params.studentCount ?? 1,
      veg_preference: params.vegPreference ?? 'all',
      cuisine_preference: params.cuisinePreference ?? 'all',
      food_preferences: params.foodPreferences ?? [],
      dietary_restrictions: params.dietaryRestrictions ?? [],
      craving_prompt: params.cravingPrompt ?? '',
    })
    return {
      baskets: (data.baskets || []).map(mapBasket),
      source: data.source,
      isDemoCatalog: data.is_demo_catalog,
      catalogLabel: data.catalog_label,
      note: data.note,
    }
  }, [])

  const refreshOffers = useCallback(async () => {
    try {
      setCampusOffers((await api.get('/offers')).map(mapOffer))
    } catch {
      // non-fatal
    }
  }, [])

  const refreshDemand = useCallback(async () => {
    try {
      const [signals, aggregates] = await Promise.all([
        api.get('/demand-signals'),
        api.get('/demand/aggregates'),
      ])
      setDemandSignals(signals.map(mapDemandSignal))
      setDemandAggregates(mapAggregates(aggregates))
    } catch {
      // non-fatal
    }
  }, [])

  const refreshAnalytics = useCallback(async () => {
    try {
      setAnalytics(mapAnalytics(await api.get('/analytics')))
    } catch {
      // non-fatal
    }
  }, [])

  const refreshSquad = useCallback(async () => {
    try {
      setSquad(mapSquad(await api.get('/squads/active')))
    } catch (err) {
      if (err.status === 404) setSquad(null)
    }
  }, [])

  const refreshOrder = useCallback(async () => {
    try {
      setOrder(mapOrder(await api.get('/orders/current')))
    } catch (err) {
      if (err.status === 404) setOrder(null)
    }
  }, [])

  const refreshSwiggyStatus = useCallback(async () => {
    try {
      const data = await api.get('/swiggy/auth/status')
      setSwiggyConnected(Boolean(data.connected))
    } catch {
      // non-fatal
    }
  }, [])

  const afterAuth = useCallback(async () => {
    await Promise.all([
      loadCatalog(),
      loadConfig(),
      refreshOffers(),
      refreshDemand(),
      refreshAnalytics(),
      refreshSquad(),
      refreshOrder(),
      refreshSwiggyStatus(),
    ])
  }, [
    loadCatalog,
    loadConfig,
    refreshOffers,
    refreshDemand,
    refreshAnalytics,
    refreshSquad,
    refreshOrder,
    refreshSwiggyStatus,
  ])

  // ---------- bootstrap ----------

  useEffect(() => {
    let active = true
    const boot = async () => {
      if (!getToken()) {
        setAuthReady(true)
        return
      }
      try {
        const me = await api.get('/auth/me')
        if (!active) return
        setUser(me)
        await afterAuth()
      } catch (err) {
        if (err.status === 401) {
          persistToken(null)
          setUser(null)
        }
      } finally {
        if (active) setAuthReady(true)
      }
    }
    boot()
    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Pickup points follow the selected campus.
  useEffect(() => {
    if (!user) return
    let active = true
    api
      .get(`/pickup-points?campus_id=${campusId}`)
      .then((points) => {
        if (active) setPickupPoints(points)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [campusId, user])

  // Live squad sync over WebSocket.
  useEffect(() => {
    if (!squad?.code) return undefined
    const close = openSquadSocket(squad.code, (message) => {
      if (message.type === 'ORDER_PLACED') {
        setSquad(null)
        setActiveMemberId(null)
        refreshOrder()
        showToast('MegaBatch order placed! Ready for Smart Pickup.')
      } else if (message.type === 'ORDER_UPDATED') {
        refreshOrder()
      } else if (message.type === 'SQUAD_UPDATED') {
        refreshSquad()
      }
    })
    return close
  }, [squad?.code, refreshOrder, refreshSquad])

  // ---------- auth actions ----------

  const login = async (username, password) => {
    const data = await api.post('/auth/login', { username, password })
    persistToken(data.access_token)
    setUser(data.user)
    await afterAuth()
  }

  const register = async (username, password) => {
    const data = await api.post('/auth/register', { username, password })
    persistToken(data.access_token)
    setUser(data.user)
    await afterAuth()
  }

  const logout = () => {
    persistToken(null)
    setUser(null)
    setSquad(null)
    setOrder(null)
    setActiveMemberId(null)
    setCampusOffers([])
    setDemandSignals([])
    setDemandAggregates(EMPTY_AGGREGATES)
    setAnalytics(EMPTY_ANALYTICS)
  }

  // ---------- campus ----------

  const activeCampus = useMemo(() => {
    const found = config.campuses.find((c) => c.id === campusId)
    return (
      found ||
      config.campuses[0] || { id: campusId, name: 'Campus', shortName: 'Campus' }
    )
  }, [config.campuses, campusId])

  // Adopt the first campus once config arrives.
  useEffect(() => {
    if (!campusId && config.campuses.length > 0) {
      setCampusIdState(config.campuses[0].id)
    }
  }, [campusId, config.campuses])

  const setCampusId = (nextId) => {
    setCampusIdState(nextId)
    try {
      localStorage.setItem(CAMPUS_KEY, nextId)
    } catch {
      // ignore storage failures
    }
    const nextCampus = config.campuses.find((c) => c.id === nextId)
    showToast(`Switched campus to ${nextCampus?.shortName || nextId}`)
  }

  const allPickupPoints = useMemo(
    () =>
      pickupPoints.map((point) => ({
        id: point.id,
        name: point.name,
        instructions: point.instructions,
        isCustom: point.is_custom,
      })),
    [pickupPoints]
  )

  const addCustomPickupPoint = async ({ name, instructions }) => {
    const cleanName = String(name || '').trim()
    if (!cleanName) return false
    try {
      const point = await api.post('/pickup-points', {
        campus_id: campusId,
        name: cleanName,
        instructions: String(instructions || '').trim(),
      })
      setPickupPoints((prev) => [...prev, point])
      showToast(`Added pickup point: ${cleanName}`)
      return point
    } catch (err) {
      showToast(err.message)
      return null
    }
  }

  // ---------- MegaBatch actions ----------

  const selectedRestaurant = useMemo(() => {
    if (!squad) return null
    return restaurants.find((r) => r.id === squad.restaurantId) || null
  }, [squad, restaurants])

  const startSquad = async ({
    restaurantId,
    dropPoint,
    batchSlot = 'dinner-batch',
  }) => {
    try {
      const data = await api.post('/squads', {
        restaurant_id: restaurantId,
        pickup_point_name: dropPoint,
        batch_slot: batchSlot,
      })
      setSquad(mapSquad(data))
      setActiveMemberId(data.members?.[0]?.id ?? null)
      pushNotification(
        `MegaBatch ${data.code} created`,
        `Share the code or QR to split fees with friends.`
      )
      showToast(`MegaBatch ${data.code} created!`)
      return data.code
    } catch (err) {
      showToast(err.message)
      return null
    }
  }

  const joinSquad = async ({
    code,
    displayName,
    withSimulatedFriends = true,
  }) => {
    const cleanCode = String(code || '').trim().toUpperCase()
    if (!/^[A-Z0-9]{6}$/.test(cleanCode)) {
      const error = 'Enter a valid 6-character squad code (letters & numbers).'
      showToast(error)
      return { ok: false, error }
    }
    try {
      const data = await api.post(`/squads/${cleanCode}/join`, {
        display_name: String(displayName || '').trim() || 'You',
      })
      setSquad(mapSquad(data))
      const me = (data.members || []).find((m) => m.user_id === user?.id)
      setActiveMemberId(me?.id ?? data.members?.[0]?.id ?? null)
      showToast(`Joined MegaBatch ${cleanCode}!`)
      return { ok: true }
    } catch (err) {
      const error =
        err.status === 404 && withSimulatedFriends
          ? `No active MegaBatch found for code ${cleanCode}. Start a new MegaBatch first.`
          : err.message
      showToast(error)
      return { ok: false, error }
    }
  }

  const squadAction = async (path, options = {}) => {
    if (!squadRef.current) return null
    const code = squadRef.current.code
    try {
      const data = await api.post(`/squads/${code}${path}`, options.body)
      setSquad(mapSquad(data))
      return data
    } catch (err) {
      showToast(err.message)
      return null
    }
  }

  const simulateFriendsJoin = () => squadAction('/simulate-friends')
  const fillMegaBatch = () => squadAction('/fill')

  const patchSquad = async (payload, successMessage) => {
    if (!squadRef.current) return null
    try {
      const data = await api.patch(`/squads/${squadRef.current.code}`, payload)
      setSquad(mapSquad(data))
      if (successMessage) showToast(successMessage)
      return data
    } catch (err) {
      showToast(err.message)
      return null
    }
  }

  const updateDropPoint = (dropPoint) =>
    patchSquad({ pickup_point_name: dropPoint })

  const updateBatchSlot = (batchSlot) =>
    patchSquad({ batch_slot: batchSlot }, 'Batch slot updated')

  const assignGateRunner = (memberId) =>
    patchSquad({
      runner_member_id:
        squadRef.current?.runnerMemberId === memberId ? null : memberId,
    })

  const changeRestaurant = (restaurantId) =>
    patchSquad({ restaurant_id: restaurantId }, 'Restaurant switched')

  const updateHostUpi = (value) => {
    setSquad((prev) => (prev ? { ...prev, hostUpiId: value } : prev))
    clearTimeout(upiTimer.current)
    upiTimer.current = setTimeout(() => {
      if (!squadRef.current) return
      api
        .patch(`/squads/${squadRef.current.code}`, { host_upi_id: value })
        .catch(() => {})
    }, 600)
  }

  const addItem = async (item, targetMemberId = activeMemberId) => {
    if (!squadRef.current) return
    try {
      const data = await api.post(`/squads/${squadRef.current.code}/items`, {
        menu_item_id: item.id,
        member_id: targetMemberId || undefined,
        qty: 1,
      })
      setSquad(mapSquad(data))
    } catch (err) {
      showToast(err.message)
    }
  }

  const updateItemQty = async (memberId, itemId, delta) => {
    const current = squadRef.current
    if (!current) return
    const member = current.members.find((m) => m.id === memberId)
    const target = member?.items.find(
      (i) => i.id === itemId || i.menuItemId === itemId
    )
    if (!target) return
    try {
      const data = await api.patch(
        `/squads/${current.code}/items/${target.id}`,
        { delta }
      )
      setSquad(mapSquad(data))
    } catch (err) {
      showToast(err.message)
    }
  }

  const applyRewardToSquad = (rewardId) =>
    patchSquad({
      applied_reward_id:
        squadRef.current?.appliedRewardId === rewardId ? null : rewardId,
    })

  const addBasketToMegaBatch = async (basket, onNavigateToMegaBatch) => {
    try {
      let current = squadRef.current
      if (!current) {
        current = mapSquad(
          await api.post('/squads', {
            restaurant_id: basket.restaurantId,
            batch_slot: 'dinner-batch',
          })
        )
      } else if (current.restaurantId !== basket.restaurantId) {
        current = mapSquad(
          await api.patch(`/squads/${current.code}`, {
            restaurant_id: basket.restaurantId,
          })
        )
      }
      const data = await api.post(`/squads/${current.code}/basket`, {
        items: (basket.items || []).map((item) => ({
          menu_item_id: item.id,
          qty: 1,
        })),
        distribute: Boolean(basket.isSquadFeast),
      })
      setSquad(mapSquad(data))
      setActiveMemberId(data.members?.[0]?.id ?? null)
      showToast(
        `Added AI Basket from ${basket.restaurant} to MegaBatch!`,
        onNavigateToMegaBatch
          ? { label: 'Open MegaBatch', onClick: onNavigateToMegaBatch }
          : null
      )
    } catch (err) {
      showToast(err.message)
    }
  }

  const redeemOfferToSquad = async (offerId, onNavigateToMegaBatch) => {
    try {
      const data = await api.post(`/offers/${offerId}/redeem`)
      setSquad(mapSquad(data))
      refreshOffers()
      showToast(
        'Campus offer applied to MegaBatch!',
        onNavigateToMegaBatch
          ? { label: 'Open MegaBatch', onClick: onNavigateToMegaBatch }
          : null
      )
      return true
    } catch (err) {
      showToast(err.message)
      return false
    }
  }

  const leaveSquad = async () => {
    if (!squadRef.current) return
    try {
      await api.post(`/squads/${squadRef.current.code}/leave`)
    } catch (err) {
      if (err.status !== 404) showToast(err.message)
    }
    setSquad(null)
    setActiveMemberId(null)
  }

  const hasLiveSquad = (code) =>
    Boolean(squad && squad.code === String(code || '').toUpperCase())

  // ---------- Order / pickup ----------

  const placeSquadOrder = async () => {
    if (!squadRef.current) return false
    try {
      const data = await api.post(`/squads/${squadRef.current.code}/order`)
      setOrder(mapOrder(data))
      setSquad(null)
      setActiveMemberId(null)
      pushNotification(
        `Order ${data.squad_code} ready for Smart Pickup`,
        data.demo_otp
          ? `Demo OTP ${data.demo_otp} generated for ${data.pickup_point}.`
          : `Order ready for pickup at ${data.pickup_point}.`
      )
      showToast('MegaBatch placed! Proceed to Smart Pickup for OTP handover.')
      refreshAnalytics()
      return true
    } catch (err) {
      showToast(err.message)
      return false
    }
  }

  const updateOrderPickupPoint = async (pointName) => {
    if (!order) return
    try {
      setOrder(
        mapOrder(
          await api.patch(`/orders/${order.id}/pickup-point`, {
            pickup_point: pointName,
          })
        )
      )
    } catch (err) {
      showToast(err.message)
    }
  }

  const toggleMemberPaid = async (memberId) => {
    if (!order) return
    try {
      setOrder(
        mapOrder(
          await api.patch(`/orders/${order.id}/members/${memberId}/paid`)
        )
      )
    } catch (err) {
      showToast(err.message)
    }
  }

  const verifyPickupOtp = async (enteredOtp) => {
    if (!order) return { ok: false, error: 'No active pickup order.' }
    try {
      const data = await api.post(`/orders/${order.id}/otp`, {
        otp: String(enteredOtp || '').trim(),
      })
      setOrder(mapOrder(data.order))
      setUser((prev) =>
        prev
          ? { ...prev, loyalty_points: prev.loyalty_points + data.earned_points }
          : prev
      )
      refreshAnalytics()
      showToast(
        `OTP verified! Order collected (+${data.earned_points} loyalty pts).`
      )
      return { ok: true, earnedPoints: data.earned_points }
    } catch (err) {
      refreshOrder()
      showToast(err.message)
      return { ok: false, error: err.message }
    }
  }

  const resetOrder = () => setOrder(null)

  // ---------- Demand Exchange ----------

  const submitDemandSignal = async ({
    category,
    slotId,
    studentCount = 1,
    note = '',
  }) => {
    try {
      const signal = await api.post('/demand-signals', {
        category,
        slot_id: slotId,
        student_count: Math.max(1, Number(studentCount) || 1),
        note,
      })
      await refreshDemand()
      showToast(`Submitted demand for ${category}!`)
      return signal
    } catch (err) {
      showToast(err.message)
      return null
    }
  }

  const createCampusOffer = async ({
    restaurantId,
    title,
    category,
    discountAmount,
    minOrder,
    slotId,
    durationMinutes = 120,
  }) => {
    try {
      const offer = await api.post('/offers', {
        restaurant_id: restaurantId,
        title: title || `₹${discountAmount} Off Campus Deal`,
        category,
        discount_amount: Number(discountAmount),
        min_order: Number(minOrder),
        slot_id: slotId,
        duration_minutes: Number(durationMinutes) || 120,
      })
      await refreshOffers()
      showToast(`Published offer "${offer.title}" to students!`)
      return offer
    } catch (err) {
      showToast(err.message)
      return null
    }
  }

  // ---------- Derived view data ----------

  const bill = squad?.bill || EMPTY_BILL

  const loyalty = useMemo(
    () => ({
      points: user?.loyalty_points ?? 0,
      totalSavings: analytics.estimatedFeeSavings,
      ordersCompleted: analytics.otpSuccessTotal,
      streak: 0,
      redeemedCount: analytics.rewardsRedeemed,
    }),
    [user, analytics]
  )

  const value = {
    // auth
    authReady,
    isAuthenticated: Boolean(user),
    user,
    login,
    register,
    logout,
    connectSwiggy,
    swiggyConnected,
    getBudgetBaskets,
    // catalog & MCP status
    restaurants,
    catalogSource,
    // campus & pickup points
    campuses: config.campuses,
    activeCampus,
    setCampusId,
    allPickupPoints,
    addCustomPickupPoint,
    // static config (served by the backend)
    batchSlots: config.batchSlots,
    demandCategories: config.demandCategories,
    loyaltyRewards: config.loyaltyRewards,
    batchPricingTiers: config.batchPricingTiers,
    // notifications & toast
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
    // loyalty
    loyalty,
    // demand exchange
    demandSignals,
    campusOffers,
    demandAggregates,
    submitDemandSignal,
    createCampusOffer,
    // pickup
    order,
    updateOrderPickupPoint,
    toggleMemberPaid,
    verifyPickupOtp,
    resetOrder,
    // analytics
    analytics,
  }

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart() {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error('useCart must be used within CartProvider')
  return ctx
}
