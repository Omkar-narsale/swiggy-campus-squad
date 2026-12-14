import {
  AlertCircle,
  Award,
  Check,
  Clock,
  Copy,
  Footprints,
  Gift,
  IndianRupee,
  Info,
  MapPin,
  Minus,
  Plus,
  QrCode,
  Radio,
  Sparkles,
  Star,
  Store,
  Tag,
  UserPlus,
  Users,
  Utensils,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import InviteModal from '../components/InviteModal'
import VegBadge from '../components/VegBadge'
import { useCart } from '../context/CartContext'
import { formatRupees } from '../lib/utils'

export default function MegaBatch() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const urlCode = (searchParams.get('code') || '').trim().toUpperCase().slice(0, 6)

  const {
    restaurants,
    catalogSource,
    batchSlots,
    batchPricingTiers,
    loyaltyRewards,
    allPickupPoints,
    squad,
    selectedRestaurant,
    activeMemberId,
    setActiveMemberId,
    bill,
    loyalty,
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
    applyRewardToSquad,
    placeSquadOrder,
    leaveSquad,
    hasLiveSquad,
    showToast,
  } = useCart()

  const [mode, setMode] = useState(() => (urlCode ? 'join' : 'start'))
  const [pickedRestId, setPickedRestId] = useState('')
  const [dropPoint, setDropPoint] = useState(
    () => allPickupPoints[0]?.name || 'Hostel Gate A'
  )
  const [batchSlot, setBatchSlot] = useState('dinner-batch')
  const [hostName, setHostName] = useState('You')

  const [joinCode, setJoinCode] = useState(() => urlCode || 'SWG4K9')
  const [joinName, setJoinName] = useState('Ananya')
  const [joinWithFriends, setJoinWithFriends] = useState(() => !urlCode)
  const [joinError, setJoinError] = useState(null)

  const [vegOnlyMenu, setVegOnlyMenu] = useState(false)
  const [copied, setCopied] = useState(false)
  const [showInviteModal, setShowInviteModal] = useState(false)
  const [showAddFriend, setShowAddFriend] = useState(false)
  const [extraFriendName, setExtraFriendName] = useState('')

  // Default selections once the API catalog and pickup points have loaded.
  useEffect(() => {
    if (!pickedRestId && restaurants.length > 0) {
      setPickedRestId(restaurants[1]?.id || restaurants[0].id)
    }
  }, [restaurants, pickedRestId])

  useEffect(() => {
    if (
      allPickupPoints.length > 0 &&
      !allPickupPoints.some((p) => p.name === dropPoint)
    ) {
      setDropPoint(allPickupPoints[0].name)
    }
  }, [allPickupPoints, dropPoint])

  const liveSquadDetected = Boolean(
    joinCode && /^[A-Z0-9]{6}$/.test(joinCode) && hasLiveSquad(joinCode)
  )

  const handleCopyCode = () => {
    if (!squad) return
    navigator.clipboard?.writeText(squad.code).catch(() => {})
    setCopied(true)
    showToast(`Copied MegaBatch code ${squad.code}!`)
    setTimeout(() => setCopied(false), 1800)
  }

  const handleStart = (e) => {
    e.preventDefault()
    startSquad({
      restaurantId: pickedRestId,
      dropPoint,
      hostName,
      batchSlot,
    })
  }

  const handleJoin = async (e) => {
    e.preventDefault()
    setJoinError(null)
    const result = await joinSquad({
      code: joinCode,
      displayName: joinName,
      restaurantId: pickedRestId,
      dropPoint,
      withSimulatedFriends: joinWithFriends,
    })
    if (!result?.ok) {
      setJoinError(result?.error || 'Unable to join squad.')
      return
    }
    if (urlCode) {
      setSearchParams({}, { replace: true })
    }
  }

  const handleAddExtraFriend = (e) => {
    e.preventDefault()
    if (!extraFriendName.trim() || !squad) return
    joinSquad({
      code: squad.code,
      displayName: extraFriendName,
    })
    setExtraFriendName('')
    setShowAddFriend(false)
  }

  const handlePlaceOrder = async () => {
    const ok = await placeSquadOrder()
    if (ok) {
      navigate('/pickup')
    }
  }

  // ==================== NO ACTIVE MEGABATCH ====================
  if (!squad) {
    return (
      <div className="space-y-5 animate-card">
        {/* Top Summary + Integrated Loyalty Strip */}
        <div className="rounded-2xl bg-[#1C1E26] text-white p-5 shadow-sm border border-stone-800 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="max-w-xl">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#FC8019] text-white text-[11px] font-bold">
              <Users className="w-3.5 h-3.5" /> Smart Campus MegaBatch
            </span>
            <h2 className="text-lg md:text-xl font-extrabold mt-2">
              Batch hostel orders, split delivery fees, and earn campus rewards
            </h2>
            <p className="text-xs text-stone-300 mt-1">
              {batchPricingTiers.map((t) => t.label).join(' • ')}{' '}
              <span className="text-stone-400">(illustrative demo pricing)</span>
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2.5 shrink-0">
            <div className="rounded-xl bg-white/10 px-3.5 py-2.5 border border-white/10">
              <p className="text-[10px] font-bold uppercase text-stone-300">
                Your Points
              </p>
              <p className="text-base font-extrabold text-[#FC8019]">
                {loyalty.points} pts
              </p>
            </div>
            <div className="rounded-xl bg-white/10 px-3.5 py-2.5 border border-white/10">
              <p className="text-[10px] font-bold uppercase text-stone-300">
                Total Saved
              </p>
              <p className="text-base font-extrabold text-emerald-400">
                ₹{formatRupees(loyalty.totalSavings)}
              </p>
            </div>
          </div>
        </div>

        {/* Mode Switcher */}
        <div className="bg-white rounded-xl p-1 border border-stone-200 grid grid-cols-2 gap-1 max-w-md">
          <button
            type="button"
            onClick={() => {
              setMode('start')
              setJoinError(null)
            }}
            className={`py-2 rounded-lg text-xs font-extrabold transition-all btn-press ${
              mode === 'start'
                ? 'bg-[#FC8019] text-white'
                : 'text-stone-600 hover:bg-stone-50'
            }`}
          >
            Create MegaBatch
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('join')
              setJoinError(null)
            }}
            className={`py-2 rounded-lg text-xs font-extrabold transition-all btn-press ${
              mode === 'join'
                ? 'bg-[#FC8019] text-white'
                : 'text-stone-600 hover:bg-stone-50'
            }`}
          >
            Join by Code
          </button>
        </div>

        {mode === 'start' ? (
          <form
            onSubmit={handleStart}
            className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start animate-card"
          >
            {/* Left Setup */}
            <div className="lg:col-span-5 bg-white rounded-2xl p-5 border border-stone-200/80 shadow-xs space-y-4">
              <h3 className="text-sm font-extrabold text-[#1C1E26]">
                1. Squad & Slot Configuration
              </h3>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  Your Display Name
                </label>
                <input
                  type="text"
                  value={hostName}
                  onChange={(e) => setHostName(e.target.value)}
                  placeholder="e.g., Omkar"
                  maxLength={20}
                  className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm font-medium focus:outline-none focus:border-[#FC8019]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  Approved Campus Pickup Point
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {allPickupPoints.map((point) => (
                    <button
                      key={point.id}
                      type="button"
                      onClick={() => setDropPoint(point.name)}
                      className={`px-2.5 py-2 rounded-xl text-[11px] font-semibold border text-left transition-all btn-press ${
                        dropPoint === point.name
                          ? 'bg-[#FFF4EC] border-[#FC8019] text-[#FC8019]'
                          : 'bg-[#FAF9F7] border-stone-200 text-stone-600 hover:bg-stone-100'
                      }`}
                    >
                      {point.name}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  Scheduled Ordering Slot
                </label>
                <div className="space-y-1.5">
                  {batchSlots.map((slot) => (
                    <button
                      key={slot.id}
                      type="button"
                      onClick={() => setBatchSlot(slot.id)}
                      className={`w-full px-3 py-2 rounded-xl border text-left flex items-center justify-between gap-2 transition-all btn-press ${
                        batchSlot === slot.id
                          ? 'bg-[#FFF4EC] border-[#FC8019] text-[#1C1E26]'
                          : 'bg-[#FAF9F7] border-stone-200 text-stone-600'
                      }`}
                    >
                      <div>
                        <p className="text-xs font-bold">{slot.label}</p>
                        <p className="text-[10px] text-stone-500">
                          {slot.window}
                        </p>
                      </div>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white border border-stone-200 text-stone-600">
                        {slot.tag}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-[#FC8019] hover:bg-[#E26B09] text-white font-extrabold text-sm btn-press"
              >
                Create MegaBatch & Generate Code
              </button>
            </div>

            {/* Right Restaurant Catalog */}
            <div className="lg:col-span-7 bg-white rounded-2xl p-5 border border-stone-200/80 shadow-xs space-y-3.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div>
                  <h3 className="text-sm font-extrabold text-[#1C1E26]">
                    2. Choose Partner Restaurant
                  </h3>
                  <p className="text-[11px] text-stone-500">
                    {catalogSource.label}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/budget-basket')}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#FC8019] hover:underline"
                >
                  <Sparkles className="w-3.5 h-3.5" /> Use AI Budget Basket
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {restaurants.map((rest) => {
                  const selected = pickedRestId === rest.id
                  return (
                    <button
                      key={rest.id}
                      type="button"
                      onClick={() => setPickedRestId(rest.id)}
                      className={`w-full text-left p-3.5 rounded-xl border transition-all btn-press flex items-center justify-between gap-2 ${
                        selected
                          ? 'border-[#FC8019] bg-[#FFF4EC] ring-1 ring-[#FC8019]'
                          : 'border-stone-200/80 bg-[#FAF9F7] hover:bg-white'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#1C1E26] truncate">
                          {rest.name}
                        </p>
                        <p className="text-[11px] text-stone-500 truncate">
                          {rest.category} • {rest.deliveryTime}
                        </p>
                        <span className="inline-block mt-1 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-white border border-stone-200 text-stone-600">
                          {rest.badge}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold shrink-0">
                        <Star className="w-3 h-3 fill-white" />
                        {rest.rating}
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>
          </form>
        ) : (
          <form
            onSubmit={handleJoin}
            className="max-w-lg bg-white rounded-2xl p-5 border border-stone-200/80 shadow-xs space-y-4 animate-card"
          >
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                6-Character Squad Code
              </label>
              <input
                type="text"
                value={joinCode}
                onChange={(e) => {
                  setJoinCode(e.target.value.toUpperCase().slice(0, 6))
                  setJoinError(null)
                }}
                placeholder="e.g., SWG4K9"
                maxLength={6}
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-sm font-extrabold tracking-widest uppercase focus:outline-none focus:border-[#FC8019]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Your Display Name
              </label>
              <input
                type="text"
                value={joinName}
                onChange={(e) => setJoinName(e.target.value)}
                placeholder="e.g., Ananya"
                maxLength={20}
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-sm font-medium focus:outline-none focus:border-[#FC8019]"
              />
            </div>

            {liveSquadDetected ? (
              <div className="flex items-center gap-2 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
                <Radio className="w-4 h-4 text-emerald-600 animate-pulse shrink-0" />
                <span>
                  Live MegaBatch <strong>{joinCode}</strong> detected in another
                  tab! Joining syncs carts in real time.
                </span>
              </div>
            ) : (
              <>
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">
                    Demo Restaurant (when simulating)
                  </label>
                  <select
                    value={pickedRestId}
                    onChange={(e) => setPickedRestId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-sm font-medium bg-white focus:outline-none focus:border-[#FC8019]"
                  >
                    {restaurants.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name} — {r.category}
                      </option>
                    ))}
                  </select>
                </div>

                <label className="flex items-start gap-2.5 p-3 rounded-xl bg-[#FFF4EC] border border-orange-200/70 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={joinWithFriends}
                    onChange={(e) => setJoinWithFriends(e.target.checked)}
                    className="mt-0.5 accent-[#FC8019] w-4 h-4 rounded"
                  />
                  <span className="text-xs text-stone-700 leading-snug">
                    <strong className="text-[#1C1E26]">
                      Simulate 3 pre-filled friends (Demo Mode)
                    </strong>{' '}
                    — uncheck to require an existing live squad code.
                  </span>
                </label>
              </>
            )}

            {joinError && (
              <div className="flex items-start gap-2 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{joinError}</span>
              </div>
            )}

            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-[#FC8019] hover:bg-[#E26B09] text-white font-extrabold text-sm btn-press"
            >
              Validate Code & Join MegaBatch
            </button>
          </form>
        )}
      </div>
    )
  }

  // ==================== ACTIVE MEGABATCH ====================
  const activeMember =
    squad.members.find((m) => m.id === activeMemberId) || squad.members[0]
  const visibleMenu = (selectedRestaurant?.items || []).filter(
    (item) => !vegOnlyMenu || item.isVeg
  )

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start animate-card">
      {/* LEFT COLUMN: Squad Config + Menu Browser */}
      <div className="lg:col-span-7 space-y-4">
        {/* Squad Header & Smart Batch Tier Progress */}
        <div className="bg-white rounded-2xl p-4 md:p-5 border border-stone-200/80 shadow-xs space-y-3.5">
          <div className="flex items-start justify-between gap-2 flex-wrap">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <Store className="w-4 h-4 text-[#FC8019] shrink-0" />
                <select
                  aria-label="Change restaurant"
                  value={squad.restaurantId}
                  onChange={(e) => changeRestaurant(e.target.value)}
                  className="text-sm md:text-base font-extrabold text-[#1C1E26] bg-transparent focus:outline-none cursor-pointer truncate"
                >
                  {restaurants.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>
              <p className="text-[11px] text-stone-500 mt-0.5">
                {selectedRestaurant?.cuisine} • {catalogSource.label}
              </p>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleCopyCode}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#1C1E26] text-white text-xs font-extrabold tracking-wider btn-press"
              >
                {squad.code}
                {copied ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5 text-stone-300" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setShowInviteModal(true)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#FFF4EC] text-[#FC8019] border border-orange-200 text-xs font-extrabold btn-press"
              >
                <QrCode className="w-3.5 h-3.5" />
                Invite
              </button>
            </div>
          </div>

          {/* Pickup Point & Slot */}
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-stone-500 mr-1">
                <MapPin className="w-3 h-3 text-[#FC8019]" /> Pickup:
              </span>
              {allPickupPoints.map((point) => (
                <button
                  key={point.id}
                  type="button"
                  onClick={() => updateDropPoint(point.name)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-all btn-press ${
                    squad.dropPoint === point.name
                      ? 'bg-[#FFF4EC] text-[#FC8019] border border-orange-200'
                      : 'bg-stone-100 text-stone-600 hover:bg-stone-200/70'
                  }`}
                >
                  {point.name}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-stone-500 mr-1">
                <Clock className="w-3 h-3 text-[#FC8019]" /> Slot:
              </span>
              {batchSlots.map((slot) => (
                <button
                  key={slot.id}
                  type="button"
                  onClick={() => updateBatchSlot(slot.id)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-all btn-press ${
                    squad.batchSlot === slot.id
                      ? 'bg-[#1C1E26] text-white'
                      : 'bg-stone-100 text-stone-600 hover:bg-stone-200/70'
                  }`}
                >
                  {slot.label}
                </button>
              ))}
            </div>
          </div>

          {/* Configurable Smart Batch Pricing Meter */}
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200/80 space-y-1.5">
            <div className="flex items-center justify-between text-xs font-bold text-emerald-900">
              <span>
                Smart Batch Fee Tier ({squad.members.length}/6 members)
              </span>
              <span>
                {bill.deliveryFee === 0
                  ? '₹0 Batch Fee Unlocked!'
                  : `Current Fee: ₹${bill.deliveryFee} (₹${formatRupees(
                      bill.splitDeliveryFee
                    )}/person)`}
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-emerald-200/80 overflow-hidden">
              <div
                className="h-full rounded-full bg-emerald-600 transition-all duration-300"
                style={{
                  width: `${Math.min(
                    100,
                    Math.round((squad.members.length / 6) * 100)
                  )}%`,
                }}
              />
            </div>
            <div className="flex items-center justify-between text-[10px] text-emerald-800 font-medium flex-wrap gap-1">
              <span className="inline-flex items-center gap-1">
                <Info className="w-3 h-3" />
                Demo rules: 1–2: ₹40 • 3–5: ₹20 • 6+: ₹0
              </span>
              {squad.members.length < 6 && (
                <button
                  type="button"
                  onClick={fillMegaBatch}
                  className="font-extrabold underline hover:text-emerald-950"
                >
                  Demo: Fill to 6 Members (₹0 Fee)
                </button>
              )}
            </div>
          </div>

          {/* Member Actions */}
          <div className="pt-2 border-t border-stone-100 flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 flex-wrap">
              {!squad.friendsSimulated && (
                <button
                  type="button"
                  onClick={simulateFriendsJoin}
                  className="inline-flex items-center gap-1.5 py-1.5 px-3 rounded-xl bg-[#FFF4EC] hover:bg-orange-100 text-[#FC8019] text-xs font-bold border border-orange-200 btn-press"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  Simulate 3 Friends
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowAddFriend((v) => !v)}
                className="inline-flex items-center gap-1.5 py-1.5 px-3 rounded-xl bg-stone-100 hover:bg-stone-200/70 text-stone-700 text-xs font-bold btn-press"
              >
                <UserPlus className="w-3.5 h-3.5" />+ Add Member
              </button>
            </div>

            <button
              type="button"
              onClick={leaveSquad}
              className="py-1 px-2.5 rounded-lg text-[11px] font-semibold text-stone-400 hover:text-red-600 hover:bg-red-50 transition-colors"
            >
              Reset
            </button>
          </div>

          {showAddFriend && (
            <form
              onSubmit={handleAddExtraFriend}
              className="flex items-center gap-2 pt-1 animate-pop"
            >
              <input
                type="text"
                value={extraFriendName}
                onChange={(e) => setExtraFriendName(e.target.value)}
                placeholder="Member display name..."
                maxLength={20}
                className="flex-1 px-3 py-2 rounded-xl border border-stone-200 text-xs font-medium focus:outline-none focus:border-[#FC8019]"
              />
              <button
                type="submit"
                className="px-3 py-2 rounded-xl bg-[#FC8019] text-white text-xs font-bold btn-press"
              >
                Add
              </button>
            </form>
          )}
        </div>

        {/* Menu Browser */}
        <div className="bg-white rounded-2xl p-4 md:p-5 border border-stone-200/80 shadow-xs space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Utensils className="w-4 h-4 text-[#FC8019]" />
              <h3 className="text-sm font-extrabold text-[#1C1E26]">
                Restaurant Menu
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setVegOnlyMenu((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border transition-all btn-press ${
                vegOnlyMenu
                  ? 'bg-emerald-50 border-emerald-500 text-emerald-700'
                  : 'bg-stone-50 border-stone-200 text-stone-600'
              }`}
            >
              <VegBadge isVeg={true} />
              Veg Only
            </button>
          </div>

          <div>
            <p className="text-[11px] font-semibold text-stone-500 mb-1.5">
              Adding items for:
            </p>
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {squad.members.map((member) => {
                const isSelected = activeMember?.id === member.id
                return (
                  <button
                    key={member.id}
                    type="button"
                    onClick={() => setActiveMemberId(member.id)}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all btn-press shrink-0 ${
                      isSelected
                        ? 'bg-[#FC8019] text-white'
                        : 'bg-stone-100 text-stone-700 hover:bg-stone-200/70'
                    }`}
                  >
                    {member.name}
                    {member.items.length > 0 &&
                      ` (${member.items.reduce((s, i) => s + i.qty, 0)})`}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="divide-y divide-stone-100">
            {visibleMenu.map((item) => {
              const currentInMemberCart = activeMember?.items.find(
                (i) => i.id === item.id
              )
              return (
                <div
                  key={item.id}
                  className="py-3 first:pt-1 last:pb-1 flex items-start justify-between gap-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <VegBadge isVeg={item.isVeg} />
                      <h4 className="text-xs md:text-sm font-bold text-[#1C1E26] leading-snug">
                        {item.name}
                      </h4>
                    </div>
                    <p className="text-[11px] text-stone-500 mt-0.5">
                      {item.description}
                    </p>
                    <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                      <span className="text-xs font-extrabold text-[#1C1E26]">
                        ₹{item.price}
                      </span>
                      {item.tags.slice(0, 2).map((tag) => (
                        <span
                          key={tag}
                          className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-stone-100 text-stone-600 capitalize"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="shrink-0 self-center">
                    {currentInMemberCart ? (
                      <div className="inline-flex items-center rounded-xl border border-[#FC8019] bg-[#FFF4EC] text-[#FC8019] overflow-hidden">
                        <button
                          type="button"
                          onClick={() =>
                            updateItemQty(activeMember.id, item.id, -1)
                          }
                          aria-label={`Remove one ${item.name}`}
                          className="p-1.5 hover:bg-orange-100 btn-press"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="px-2 text-xs font-extrabold">
                          {currentInMemberCart.qty}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateItemQty(activeMember.id, item.id, 1)
                          }
                          aria-label={`Add one ${item.name}`}
                          className="p-1.5 hover:bg-orange-100 btn-press"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => addItem(item)}
                        className="px-3.5 py-1.5 rounded-xl border border-stone-200 bg-white hover:border-[#FC8019] hover:text-[#FC8019] text-emerald-700 text-xs font-extrabold btn-press"
                      >
                        + ADD
                      </button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {/* RIGHT COLUMN: Member Cart + Integrated Loyalty + Bill Summary */}
      <div className="lg:col-span-5 space-y-4 lg:sticky lg:top-20">
        {/* Member Cart Breakdown */}
        <div className="bg-white rounded-2xl p-4 border border-stone-200/80 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-[#1C1E26]">
              Member Contributions ({squad.members.length})
            </h3>
            <span className="text-[11px] font-bold text-stone-500">
              {bill.totalItemsCount}{' '}
              {bill.totalItemsCount === 1 ? 'item' : 'items'}
            </span>
          </div>

          <div className="space-y-2">
            {squad.members.map((member) => {
              const memberSubtotal = member.items.reduce(
                (s, i) => s + i.price * i.qty,
                0
              )
              const isRunner =
                squad.runnerMemberId === member.id && squad.members.length > 1
              const netShare = bill.memberShares[member.id] ?? 0
              return (
                <div
                  key={member.id}
                  className="rounded-xl bg-[#FAF9F7] border border-stone-200/70 p-3 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                      <span className="w-6 h-6 rounded-full bg-[#FC8019] text-white text-[11px] font-extrabold flex items-center justify-center shrink-0">
                        {member.name.charAt(0).toUpperCase()}
                      </span>
                      <span className="text-xs font-bold text-[#1C1E26] truncate">
                        {member.name}
                      </span>
                      {member.isHost && (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-orange-100 text-[#FC8019]">
                          Host
                        </span>
                      )}
                      {squad.members.length > 1 && (
                        <button
                          type="button"
                          onClick={() => assignGateRunner(member.id)}
                          className={`inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded transition-all btn-press ${
                            isRunner
                              ? 'bg-emerald-600 text-white'
                              : 'bg-white border border-stone-200 text-stone-500 hover:border-emerald-500'
                          }`}
                        >
                          <Footprints className="w-2.5 h-2.5" />
                          {isRunner ? 'Runner (-₹10)' : 'Set Runner'}
                        </button>
                      )}
                    </div>
                    <div className="text-right shrink-0">
                      <span className="text-xs font-extrabold text-[#1C1E26]">
                        ₹{formatRupees(memberSubtotal)}
                      </span>
                      {bill.totalItemsCount > 0 && (
                        <p className="text-[10px] text-stone-500">
                          Net share ₹{formatRupees(netShare)}
                        </p>
                      )}
                    </div>
                  </div>

                  {member.items.length === 0 ? (
                    <p className="text-[11px] text-stone-400 italic">
                      No items yet — select {member.name} in the menu above.
                    </p>
                  ) : (
                    <div className="space-y-1.5 pt-1 border-t border-stone-200/70">
                      {member.items.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="flex items-center gap-1.5 min-w-0">
                            <VegBadge isVeg={item.isVeg} />
                            <span className="text-stone-700 truncate">
                              {item.name}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <div className="inline-flex items-center rounded-lg bg-white border border-stone-200">
                              <button
                                type="button"
                                onClick={() =>
                                  updateItemQty(member.id, item.id, -1)
                                }
                                className="px-1.5 py-0.5 text-stone-600 hover:text-[#FC8019]"
                              >
                                -
                              </button>
                              <span className="px-1.5 text-[11px] font-bold">
                                {item.qty}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  updateItemQty(member.id, item.id, 1)
                                }
                                className="px-1.5 py-0.5 text-stone-600 hover:text-[#FC8019]"
                              >
                                +
                              </button>
                            </div>
                            <span className="font-bold text-[#1C1E26] w-10 text-right">
                              ₹{item.price * item.qty}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>

        {/* Integrated Loyalty & Rewards Panel */}
        <div className="bg-white rounded-2xl p-4 border border-stone-200/80 shadow-xs space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-stone-600 flex items-center gap-1.5">
              <Gift className="w-3.5 h-3.5 text-[#FC8019]" />
              Campus Loyalty & Rewards
            </h3>
            <span className="text-xs font-extrabold text-[#FC8019]">
              {loyalty.points} pts • ₹{formatRupees(loyalty.totalSavings)} saved
            </span>
          </div>

          <div className="space-y-1.5">
            {loyaltyRewards.map((reward) => {
              const unlocked = loyalty.points >= reward.pointsCost
              const selected = squad.appliedRewardId === reward.id
              const meetsMin =
                bill.itemsTotal >= reward.minOrder &&
                bill.memberCount >= (reward.minMembers || 1)
              return (
                <div
                  key={reward.id}
                  className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 ${
                    selected
                      ? 'bg-[#FFF4EC] border-[#FC8019]'
                      : 'bg-[#FAF9F7] border-stone-200/70'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#1C1E26]">
                      {reward.title}{' '}
                      <span className="text-[10px] font-semibold text-stone-500">
                        ({reward.pointsCost} pts)
                      </span>
                    </p>
                    <p className="text-[10px] text-stone-500">
                      {reward.description}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={!unlocked}
                    onClick={() => applyRewardToSquad(reward.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold shrink-0 btn-press ${
                      !unlocked
                        ? 'bg-stone-200 text-stone-400 cursor-not-allowed'
                        : selected
                          ? 'bg-[#FC8019] text-white'
                          : meetsMin
                            ? 'bg-[#1C1E26] text-white hover:bg-[#FC8019]'
                            : 'bg-white border border-stone-200 text-stone-600'
                    }`}
                  >
                    {!unlocked
                      ? `Need ${reward.pointsCost - loyalty.points} pts`
                      : selected
                        ? 'Applied'
                        : 'Apply'}
                  </button>
                </div>
              )
            })}
          </div>
        </div>

        {/* Applied Demand Exchange Offer (if any) */}
        {bill.appliedOffer && (
          <div
            className={`p-3 rounded-2xl border text-xs flex items-center justify-between gap-2 ${
              bill.offerEligible
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-amber-50 border-amber-200 text-amber-900'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <Tag className="w-4 h-4 shrink-0" />
              <div className="min-w-0">
                <p className="font-extrabold truncate">
                  {bill.appliedOffer.title}
                </p>
                <p className="text-[11px]">
                  {bill.offerEligible
                    ? `Active! Saving ₹${bill.offerDiscount} on this order.`
                    : `Add ₹${Math.max(
                        0,
                        bill.appliedOffer.minOrder - bill.itemsTotal
                      )} more to unlock ₹${bill.appliedOffer.discountAmount} off.`}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Host UPI & Bill Summary */}
        <div className="bg-white rounded-2xl p-4 border border-stone-200/80 shadow-xs space-y-3">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-stone-100">
            <label
              htmlFor="host-upi-input"
              className="inline-flex items-center gap-1 text-[11px] font-bold text-stone-600 shrink-0"
            >
              <IndianRupee className="w-3.5 h-3.5 text-[#FC8019]" />
              Host UPI:
            </label>
            <input
              id="host-upi-input"
              type="text"
              value={squad.hostUpiId || ''}
              onChange={(e) => updateHostUpi(e.target.value)}
              placeholder="yourname@okaxis"
              className="flex-1 min-w-0 px-2.5 py-1 rounded-lg border border-stone-200 text-xs font-semibold text-[#1C1E26] focus:outline-none focus:border-[#FC8019]"
            />
          </div>

          <h3 className="text-sm font-extrabold text-[#1C1E26]">
            MegaBatch Bill Summary
          </h3>
          <div className="space-y-1.5 text-xs">
            <div className="flex justify-between text-stone-600">
              <span>Combined Items Total</span>
              <span className="font-semibold text-[#1C1E26]">
                ₹{formatRupees(bill.itemsTotal)}
              </span>
            </div>
            <div className="flex justify-between text-stone-600">
              <span>
                Batch Fee (₹{bill.deliveryFee} ÷ {bill.memberCount}{' '}
                {bill.memberCount === 1 ? 'member' : 'members'})
              </span>
              <span className="font-semibold text-[#1C1E26]">
                {bill.totalItemsCount > 0
                  ? bill.deliveryFee === 0
                    ? '₹0 (6+ tier)'
                    : `₹${bill.deliveryFee} (₹${formatRupees(
                        bill.splitDeliveryFee
                      )} each)`
                  : '₹0'}
              </span>
            </div>
            {bill.offerDiscount > 0 && (
              <div className="flex justify-between text-emerald-700 font-semibold">
                <span>Campus Offer Discount</span>
                <span>-₹{formatRupees(bill.offerDiscount)}</span>
              </div>
            )}
            {bill.rewardDiscount > 0 && (
              <div className="flex justify-between text-emerald-700 font-semibold">
                <span>Loyalty Reward ({bill.appliedReward?.title})</span>
                <span>-₹{formatRupees(bill.rewardDiscount)}</span>
              </div>
            )}
            {bill.runnerPerk > 0 && (
              <div className="flex justify-between text-emerald-700 font-semibold">
                <span className="inline-flex items-center gap-1">
                  <Award className="w-3.5 h-3.5" /> Gate Runner Incentive
                </span>
                <span>-₹{bill.runnerPerk}</span>
              </div>
            )}
            <div className="pt-2 border-t border-stone-100 flex justify-between text-sm font-extrabold text-[#1C1E26]">
              <span>Grand Total</span>
              <span>₹{formatRupees(bill.grandTotal)}</span>
            </div>
            {bill.totalItemsCount > 0 && (
              <div className="flex justify-between text-xs font-bold text-[#FC8019] bg-[#FFF4EC] px-3 py-2 rounded-xl">
                <span>Per-Person Average (Est. Savings ₹{formatRupees(bill.savingsPerPerson)}/head)</span>
                <span>₹{formatRupees(bill.perPersonAverage)}</span>
              </div>
            )}
          </div>

          <button
            type="button"
            disabled={bill.totalItemsCount === 0}
            onClick={handlePlaceOrder}
            className={`w-full py-3.5 rounded-xl font-extrabold text-sm transition-all btn-press ${
              bill.totalItemsCount > 0
                ? 'bg-[#FC8019] hover:bg-[#E26B09] text-white'
                : 'bg-stone-200 text-stone-400 cursor-not-allowed'
            }`}
          >
            {bill.totalItemsCount > 0
              ? `Place MegaBatch Order • ₹${formatRupees(bill.grandTotal)}`
              : 'Add at least 1 item to continue'}
          </button>
        </div>
      </div>

      <InviteModal
        isOpen={showInviteModal}
        onClose={() => setShowInviteModal(false)}
        squad={squad}
        restaurantName={selectedRestaurant?.name}
        onCopied={(msg) => showToast(msg)}
      />
    </div>
  )
}
