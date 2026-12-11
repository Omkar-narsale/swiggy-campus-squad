import {
  Award,
  Check,
  Clock,
  Copy,
  Footprints,
  IndianRupee,
  MapPin,
  Minus,
  Plus,
  QrCode,
  Radio,
  Sparkles,
  Star,
  Store,
  UserPlus,
  Users,
  Utensils,
} from 'lucide-react'
import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import InviteModal from '../components/InviteModal'
import VegBadge from '../components/VegBadge'
import { useCart } from '../context/CartContext'
import { BATCH_SLOTS, DROP_POINTS, formatRupees } from '../lib/utils'

const REST_ACCENTS = {
  'chai-point': 'from-amber-500 to-orange-500',
  'biryani-blues': 'from-orange-500 to-red-500',
  'burger-hub': 'from-rose-500 to-orange-500',
  'south-spice': 'from-emerald-500 to-teal-600',
  'maggi-junction': 'from-yellow-500 to-orange-500',
  'healthy-bowl': 'from-teal-500 to-emerald-600',
}

export default function Squad() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const urlCode = (searchParams.get('code') || '').trim().toUpperCase().slice(0, 6)

  const {
    restaurants,
    squad,
    selectedRestaurant,
    activeMemberId,
    setActiveMemberId,
    bill,
    startSquad,
    joinSquad,
    simulateFriendsJoin,
    updateDropPoint,
    updateBatchSlot,
    fillMegaBatch,
    changeRestaurant,
    addItem,
    updateItemQty,
    placeSquadOrder,
    leaveSquad,
    hasLiveSquad,
    assignGateRunner,
    updateHostUpi,
    showToast,
  } = useCart()

  // Setup state when no squad is active
  const [mode, setMode] = useState(() => (urlCode ? 'join' : 'start'))
  const [pickedRestId, setPickedRestId] = useState(restaurants[1].id)
  const [dropPoint, setDropPoint] = useState('Hostel Gate B')
  const [batchSlot, setBatchSlot] = useState('dinner-batch')
  const [hostName, setHostName] = useState('You')

  const [joinCode, setJoinCode] = useState(() => urlCode || 'SWG4K9')
  const [joinName, setJoinName] = useState('Ananya')
  const [joinWithFriends, setJoinWithFriends] = useState(() => !urlCode)

  // Active squad UI controls
  const [vegOnlyMenu, setVegOnlyMenu] = useState(false)
  const [copied, setCopied] = useState(false)
  const [showInviteModal, setShowInviteModal] = useState(false)
  const [showAddFriend, setShowAddFriend] = useState(false)
  const [extraFriendName, setExtraFriendName] = useState('')

  const liveSquadDetected = Boolean(joinCode && hasLiveSquad(joinCode))

  const handleCopyCode = () => {
    if (!squad) return
    navigator.clipboard?.writeText(squad.code).catch(() => {})
    setCopied(true)
    showToast(`Copied squad code ${squad.code}!`)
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

  const handleJoin = (e) => {
    e.preventDefault()
    joinSquad({
      code: joinCode,
      displayName: joinName,
      restaurantId: pickedRestId,
      dropPoint,
      withSimulatedFriends: joinWithFriends,
    })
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

  const handlePlaceOrder = () => {
    const ok = placeSquadOrder()
    if (ok) {
      navigate('/track')
    }
  }

  // ==================== NO ACTIVE SQUAD ====================
  if (!squad) {
    return (
      <div className="space-y-5 animate-card">
        {/* Hero Banner */}
        <div className="rounded-3xl bg-gradient-to-br from-[#FC8019] via-[#F2740F] to-[#D95D00] p-5 md:p-6 text-white shadow-lg shadow-orange-200/60">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div className="max-w-xl">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 text-[11px] font-bold backdrop-blur-sm">
                <Users className="w-3.5 h-3.5" /> Hostel Group Cart & UPI Split
              </span>
              <h2 className="text-xl md:text-2xl font-extrabold mt-2.5 leading-tight">
                Order together, split the ₹40 delivery fee & earn a ₹10 Gate
                Runner perk!
              </h2>
              <p className="text-xs md:text-sm text-orange-50 mt-1.5 leading-relaxed">
                Start a squad or join via QR/code. Everyone adds their own meal
                with live multi-tab sync, delivered to one campus drop point.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2.5 shrink-0">
              <div className="rounded-2xl bg-white/15 backdrop-blur-sm px-3.5 py-2.5 border border-white/20">
                <p className="text-[10px] font-bold uppercase text-orange-100">
                  4-Person Split
                </p>
                <p className="text-lg font-extrabold">₹10 / head</p>
              </div>
              <div className="rounded-2xl bg-white/15 backdrop-blur-sm px-3.5 py-2.5 border border-white/20">
                <p className="text-[10px] font-bold uppercase text-orange-100">
                  Runner Perk
                </p>
                <p className="text-lg font-extrabold">₹10 Off</p>
              </div>
            </div>
          </div>
        </div>

        {/* Mode Switcher */}
        <div className="bg-white rounded-2xl p-1.5 shadow-sm border border-slate-200/70 grid grid-cols-2 gap-1.5 max-w-md">
          <button
            type="button"
            onClick={() => setMode('start')}
            className={`py-2.5 rounded-xl text-xs font-bold transition-all btn-press ${
              mode === 'start'
                ? 'bg-[#FC8019] text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            Start Squad Order
          </button>
          <button
            type="button"
            onClick={() => setMode('join')}
            className={`py-2.5 rounded-xl text-xs font-bold transition-all btn-press ${
              mode === 'join'
                ? 'bg-[#FC8019] text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            Join Squad
          </button>
        </div>

        {mode === 'start' ? (
          <form
            onSubmit={handleStart}
            className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start animate-card"
          >
            {/* Left: Squad Details */}
            <div className="lg:col-span-5 bg-white rounded-2xl p-5 shadow-sm border border-slate-200/70 space-y-4">
              <h3 className="text-sm font-extrabold text-slate-900">
                1. Squad Setup
              </h3>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Your Display Name
                </label>
                <input
                  type="text"
                  value={hostName}
                  onChange={(e) => setHostName(e.target.value)}
                  placeholder="e.g., Omkar"
                  maxLength={20}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-medium focus:outline-none focus:border-[#FC8019] focus:ring-2 focus:ring-orange-100"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Campus Drop Point
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {DROP_POINTS.map((point) => (
                    <button
                      key={point}
                      type="button"
                      onClick={() => setDropPoint(point)}
                      className={`px-2 py-2.5 rounded-xl text-[11px] font-semibold border text-center transition-all btn-press ${
                        dropPoint === point
                          ? 'bg-[#FFF3E8] border-[#FC8019] text-[#FC8019]'
                          : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {point}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Delivery Batch Slot
                </label>
                <div className="space-y-1.5">
                  {BATCH_SLOTS.map((slot) => (
                    <button
                      key={slot.id}
                      type="button"
                      onClick={() => setBatchSlot(slot.id)}
                      className={`w-full px-3 py-2 rounded-xl border text-left flex items-center justify-between gap-2 transition-all btn-press ${
                        batchSlot === slot.id
                          ? 'bg-[#FFF3E8] border-[#FC8019] text-slate-900'
                          : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <div>
                        <p className="text-xs font-bold">{slot.label}</p>
                        <p className="text-[10px] text-slate-500">
                          {slot.window}
                        </p>
                      </div>
                      <span
                        className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                          slot.id === 'instant'
                            ? 'bg-slate-200/70 text-slate-700'
                            : 'bg-emerald-100 text-emerald-700'
                        }`}
                      >
                        {slot.tag}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-3.5 rounded-2xl bg-[#FC8019] hover:bg-[#E26B09] text-white font-extrabold text-sm shadow-lg shadow-orange-200/70 btn-press"
              >
                Start Squad Order & Generate Code
              </button>
            </div>

            {/* Right: Restaurant Grid */}
            <div className="lg:col-span-7 bg-white rounded-2xl p-5 shadow-sm border border-slate-200/70 space-y-3.5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-slate-900">
                  2. Pick a Campus Restaurant
                </h3>
                <button
                  type="button"
                  onClick={() => navigate('/budget-ai')}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#FC8019] hover:underline"
                >
                  <Sparkles className="w-3.5 h-3.5" /> Ask Budget AI
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {restaurants.map((rest) => {
                  const selected = pickedRestId === rest.id
                  const accent =
                    REST_ACCENTS[rest.id] || 'from-orange-500 to-amber-500'
                  return (
                    <button
                      key={rest.id}
                      type="button"
                      onClick={() => setPickedRestId(rest.id)}
                      className={`w-full text-left p-3.5 rounded-2xl border transition-all btn-press flex items-center justify-between gap-2.5 ${
                        selected
                          ? 'border-[#FC8019] bg-[#FFF3E8]/70 shadow-sm ring-2 ring-orange-100'
                          : 'border-slate-100 bg-slate-50/70 hover:bg-white hover:border-slate-200'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-10 h-10 rounded-xl bg-gradient-to-br ${accent} text-white font-extrabold text-sm flex items-center justify-center shrink-0 shadow-xs`}
                        >
                          {rest.name.charAt(0)}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-sm font-bold text-slate-900 truncate">
                              {rest.name}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 truncate">
                            {rest.deliveryTime} • {rest.distance}
                          </p>
                          <span className="inline-block mt-1 text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-white border border-slate-200 text-slate-600">
                            {rest.badge}
                          </span>
                        </div>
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
            className="max-w-lg bg-white rounded-2xl p-5 shadow-sm border border-slate-200/70 space-y-4 animate-card"
          >
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                6-Character Squad Code
              </label>
              <input
                type="text"
                value={joinCode}
                onChange={(e) =>
                  setJoinCode(e.target.value.toUpperCase().slice(0, 6))
                }
                placeholder="e.g., SWG4K9"
                maxLength={6}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-extrabold tracking-widest uppercase focus:outline-none focus:border-[#FC8019] focus:ring-2 focus:ring-orange-100"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Your Display Name
              </label>
              <input
                type="text"
                value={joinName}
                onChange={(e) => setJoinName(e.target.value)}
                placeholder="e.g., Ananya"
                maxLength={20}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-medium focus:outline-none focus:border-[#FC8019] focus:ring-2 focus:ring-orange-100"
              />
            </div>

            {liveSquadDetected ? (
              <div className="flex items-center gap-2 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
                <Radio className="w-4 h-4 text-emerald-600 animate-pulse shrink-0" />
                <span>
                  Live Squad <strong>{joinCode}</strong> found in another tab!
                  Joining syncs your carts in real time.
                </span>
              </div>
            ) : (
              <>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Squad Restaurant (Demo Preview)
                  </label>
                  <select
                    value={pickedRestId}
                    onChange={(e) => setPickedRestId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-medium bg-white focus:outline-none focus:border-[#FC8019]"
                  >
                    {restaurants.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name} — {r.cuisine}
                      </option>
                    ))}
                  </select>
                </div>

                <label className="flex items-start gap-2.5 p-3 rounded-xl bg-[#FFF3E8] border border-orange-200/70 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={joinWithFriends}
                    onChange={(e) => setJoinWithFriends(e.target.checked)}
                    className="mt-0.5 accent-[#FC8019] w-4 h-4 rounded"
                  />
                  <span className="text-xs text-slate-700 leading-snug">
                    <strong className="text-slate-900">
                      Simulate 3 pre-filled friends joining
                    </strong>{' '}
                    (Aarav, Priya & Rohan with items already in cart)
                  </span>
                </label>
              </>
            )}

            <button
              type="submit"
              className="w-full py-3.5 rounded-2xl bg-[#FC8019] hover:bg-[#E26B09] text-white font-extrabold text-sm shadow-lg shadow-orange-200/70 btn-press"
            >
              Join Squad & Open Cart
            </button>
          </form>
        )}
      </div>
    )
  }

  // ==================== ACTIVE SQUAD CART (WEB APP 2-COL) ====================
  const activeMember =
    squad.members.find((m) => m.id === activeMemberId) || squad.members[0]
  const visibleMenu = (selectedRestaurant?.items || []).filter(
    (item) => !vegOnlyMenu || item.isVeg
  )

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start animate-card">
      {/* LEFT COLUMN: Squad Header + Menu Browser */}
      <div className="lg:col-span-7 space-y-4">
        {/* Squad Info Card */}
        <div className="bg-white rounded-2xl p-4 md:p-5 shadow-sm border border-slate-200/70 space-y-3">
          <div className="flex items-start justify-between gap-2 flex-wrap">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <Store className="w-4 h-4 text-[#FC8019] shrink-0" />
                <select
                  aria-label="Change restaurant"
                  value={squad.restaurantId}
                  onChange={(e) => changeRestaurant(e.target.value)}
                  className="text-sm md:text-base font-extrabold text-slate-900 bg-transparent focus:outline-none cursor-pointer truncate"
                >
                  {restaurants.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {selectedRestaurant?.cuisine} • {selectedRestaurant?.deliveryTime}
              </p>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleCopyCode}
                title="Copy squad code"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-extrabold tracking-wider btn-press"
              >
                {squad.code}
                {copied ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5 text-slate-300" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setShowInviteModal(true)}
                aria-label="Open QR & WhatsApp invite"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#FFF3E8] text-[#FC8019] border border-orange-200 text-xs font-extrabold btn-press"
              >
                <QrCode className="w-3.5 h-3.5" />
                Invite
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200/70 px-2.5 py-1 rounded-lg">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Live Multi-Tab Sync Active
            </div>

            <button
              type="button"
              onClick={leaveSquad}
              className="py-1 px-2.5 rounded-lg text-[11px] font-semibold text-slate-400 hover:text-red-500 hover:bg-red-50 transition-colors"
            >
              Reset Squad
            </button>
          </div>

          {/* Drop Point selector */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 mr-1">
              <MapPin className="w-3 h-3 text-[#FC8019]" /> Drop:
            </span>
            {DROP_POINTS.map((point) => (
              <button
                key={point}
                type="button"
                onClick={() => updateDropPoint(point)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-all btn-press ${
                  squad.dropPoint === point
                    ? 'bg-[#FFF3E8] text-[#FC8019] border border-orange-200'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                }`}
              >
                {point}
              </button>
            ))}
          </div>

          {/* Batch Slot selector & Mega-Batch Fee Drop */}
          <div className="space-y-2 pt-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 mr-1">
                <Clock className="w-3 h-3 text-[#FC8019]" /> Slot:
              </span>
              {BATCH_SLOTS.map((slot) => (
                <button
                  key={slot.id}
                  type="button"
                  onClick={() => updateBatchSlot(slot.id)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-all btn-press ${
                    (squad.batchSlot || 'instant') === slot.id
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                  }`}
                >
                  {slot.label}
                </button>
              ))}
            </div>

            {squad.batchSlot && squad.batchSlot !== 'instant' && (
              <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200/80 space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-bold text-emerald-900">
                  <span>
                    Mega-Batch Fee Drop ({squad.members.length}/6 students)
                  </span>
                  <span>
                    {bill.deliveryFee === 0
                      ? 'FREE ₹0 Delivery!'
                      : `Current Fee: ₹${bill.deliveryFee}`}
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-emerald-200/70 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-emerald-600 transition-all duration-300"
                    style={{
                      width: `${Math.min(100, Math.round((squad.members.length / 6) * 100))}%`,
                    }}
                  />
                </div>
                <div className="flex items-center justify-between text-[10px] text-emerald-700 font-semibold">
                  <span>1–2: ₹40 → 3–5: ₹20 → 6+: ₹0 FREE</span>
                  {squad.members.length < 6 && (
                    <button
                      type="button"
                      onClick={fillMegaBatch}
                      className="text-emerald-800 underline font-extrabold hover:text-emerald-950"
                    >
                      Fill to 6 Students
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Friend Simulation / Add Friend Controls */}
          <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2 flex-wrap">
            {!squad.friendsSimulated ? (
              <button
                type="button"
                onClick={simulateFriendsJoin}
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-[#FFF3E8] hover:bg-orange-100 text-[#FC8019] text-xs font-bold border border-orange-200 btn-press"
              >
                <UserPlus className="w-3.5 h-3.5" />
                Simulate 3 Friends Joining
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setShowAddFriend((v) => !v)}
                className="inline-flex items-center gap-1.5 py-1.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200/70 text-slate-700 text-xs font-bold btn-press"
              >
                <UserPlus className="w-3.5 h-3.5" />
                + Add Friend
              </button>
            )}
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
                placeholder="Friend's name..."
                maxLength={20}
                className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium focus:outline-none focus:border-[#FC8019]"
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

        {/* Menu Section */}
        <div className="bg-white rounded-2xl p-4 md:p-5 shadow-sm border border-slate-200/70 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Utensils className="w-4 h-4 text-[#FC8019]" />
              <h3 className="text-sm font-extrabold text-slate-900">Menu</h3>
            </div>
            <button
              type="button"
              onClick={() => setVegOnlyMenu((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border transition-all btn-press ${
                vegOnlyMenu
                  ? 'bg-emerald-50 border-emerald-500 text-emerald-700'
                  : 'bg-slate-50 border-slate-200 text-slate-600'
              }`}
            >
              <VegBadge isVeg={true} />
              Veg Only
            </button>
          </div>

          {/* Active shopper selector */}
          <div>
            <p className="text-[11px] font-semibold text-slate-500 mb-1.5">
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
                        ? 'bg-[#FC8019] text-white shadow-sm'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200/70'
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

          {/* Menu Items */}
          <div className="divide-y divide-slate-100">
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
                      <h4 className="text-xs md:text-sm font-bold text-slate-900 leading-snug">
                        {item.name}
                      </h4>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-2">
                      {item.description}
                    </p>
                    <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                      <span className="text-xs font-extrabold text-slate-900">
                        ₹{item.price}
                      </span>
                      {item.tags.slice(0, 2).map((tag) => (
                        <span
                          key={tag}
                          className="text-[10px] font-medium px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-600 capitalize"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="shrink-0 self-center">
                    {currentInMemberCart ? (
                      <div className="inline-flex items-center rounded-xl border border-[#FC8019] bg-[#FFF3E8] text-[#FC8019] overflow-hidden">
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
                        className="px-3.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:border-[#FC8019] hover:text-[#FC8019] text-emerald-600 text-xs font-extrabold shadow-xs btn-press"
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

      {/* RIGHT COLUMN (Sticky on Desktop): Savings + Member Carts + Runner + Bill */}
      <div className="lg:col-span-5 space-y-4 lg:sticky lg:top-20">
        {/* Savings Highlight Card */}
        <div
          className={`rounded-2xl p-3.5 shadow-sm border animate-card ${
            bill.memberCount > 1
              ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white border-emerald-500'
              : 'bg-gradient-to-r from-amber-50 to-orange-50 text-slate-800 border-orange-200'
          }`}
        >
          {bill.memberCount > 1 ? (
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-extrabold leading-snug">
                  Each of you saved ₹{formatRupees(bill.savingsPerPerson)} vs
                  ordering solo
                </p>
                <p className="text-[11px] text-emerald-50 mt-0.5">
                  Solo fee ₹40/person → Split fee ₹
                  {formatRupees(bill.splitDeliveryFee)}/person (
                  {bill.memberCount} members)
                </p>
              </div>
              <div className="px-2.5 py-1.5 rounded-xl bg-white/20 backdrop-blur-sm text-center shrink-0">
                <div className="text-[10px] uppercase font-bold text-emerald-50">
                  Saved
                </div>
                <div className="text-sm font-extrabold">
                  ₹{formatRupees(bill.savingsPerPerson)}
                </div>
              </div>
            </div>
          ) : (
            <p className="text-xs font-semibold leading-snug">
              Ordering solo costs ₹40 delivery. Tap{' '}
              <span className="font-extrabold text-[#FC8019]">
                Simulate 3 Friends Joining
              </span>{' '}
              or invite via QR to save ₹30 each!
            </p>
          )}
        </div>

        {/* Cart Grouped by Member */}
        <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-200/70 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-slate-900">
              Squad Cart by Member
            </h3>
            <span className="text-[11px] font-bold text-slate-500">
              {bill.totalItemsCount}{' '}
              {bill.totalItemsCount === 1 ? 'item' : 'items'}
            </span>
          </div>

          <div className="space-y-2.5">
            {squad.members.map((member) => {
              const memberSubtotal = member.items.reduce(
                (s, i) => s + i.price * i.qty,
                0
              )
              const isRunner =
                squad.runnerMemberId === member.id && squad.members.length > 1
              const runnerDiscount = isRunner ? 10 : 0
              const memberWithFee =
                bill.totalItemsCount > 0
                  ? Math.max(
                      0,
                      memberSubtotal + bill.splitDeliveryFee - runnerDiscount
                    )
                  : 0
              return (
                <div
                  key={member.id}
                  className="rounded-xl bg-slate-50 border border-slate-100 p-3 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                      <div className="w-6 h-6 rounded-full bg-[#FC8019] text-white text-[11px] font-extrabold flex items-center justify-center shrink-0">
                        {member.name.charAt(0).toUpperCase()}
                      </div>
                      <span className="text-xs font-bold text-slate-900 truncate">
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
                          title="Toggle Gate Runner (₹10 pickup perk)"
                          className={`inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded transition-all btn-press ${
                            isRunner
                              ? 'bg-emerald-600 text-white'
                              : 'bg-white border border-slate-200 text-slate-500 hover:border-emerald-400 hover:text-emerald-700'
                          }`}
                        >
                          <Footprints className="w-2.5 h-2.5" />
                          {isRunner ? 'Runner (-₹10)' : 'Set Runner'}
                        </button>
                      )}
                    </div>
                    <div className="text-right shrink-0">
                      <span className="text-xs font-extrabold text-slate-900">
                        ₹{formatRupees(memberSubtotal)}
                      </span>
                      {bill.totalItemsCount > 0 && (
                        <p className="text-[10px] text-slate-500">
                          Net ₹{formatRupees(memberWithFee)}
                        </p>
                      )}
                    </div>
                  </div>

                  {member.items.length === 0 ? (
                    <p className="text-[11px] text-slate-400 italic">
                      No items added yet — select {member.name} to add!
                    </p>
                  ) : (
                    <div className="space-y-1.5 pt-1 border-t border-slate-200/60">
                      {member.items.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="flex items-center gap-1.5 min-w-0">
                            <VegBadge isVeg={item.isVeg} />
                            <span className="text-slate-700 truncate">
                              {item.name}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <div className="inline-flex items-center rounded-lg bg-white border border-slate-200">
                              <button
                                type="button"
                                onClick={() =>
                                  updateItemQty(member.id, item.id, -1)
                                }
                                className="px-1.5 py-0.5 text-slate-600 hover:text-[#FC8019]"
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
                                className="px-1.5 py-0.5 text-slate-600 hover:text-[#FC8019]"
                              >
                                +
                              </button>
                            </div>
                            <span className="font-bold text-slate-800 w-10 text-right">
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

        {/* Host UPI ID + Bill Summary */}
        <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-200/70 space-y-3">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
            <label
              htmlFor="host-upi-input"
              className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-600 shrink-0"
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
              className="flex-1 min-w-0 px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-semibold text-slate-800 focus:outline-none focus:border-[#FC8019]"
            />
          </div>

          <h3 className="text-sm font-extrabold text-slate-900">Bill Summary</h3>
          <div className="space-y-1.5 text-xs">
            <div className="flex justify-between text-slate-600">
              <span>Items Total</span>
              <span className="font-semibold text-slate-900">
                ₹{formatRupees(bill.itemsTotal)}
              </span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>
                Delivery Fee (₹{bill.deliveryFee} ÷ {bill.memberCount}{' '}
                {bill.memberCount === 1 ? 'member' : 'members'})
              </span>
              <span className="font-semibold text-slate-900">
                {bill.totalItemsCount > 0
                  ? bill.deliveryFee === 0
                    ? '₹0 FREE (Mega-Batch!)'
                    : `₹${bill.deliveryFee} (₹${formatRupees(bill.splitDeliveryFee)} each)`
                  : '₹0'}
              </span>
            </div>
            {bill.runnerPerk > 0 && (
              <div className="flex justify-between text-emerald-700 font-semibold">
                <span className="inline-flex items-center gap-1">
                  <Award className="w-3.5 h-3.5" /> Gate Runner Perk
                </span>
                <span>-₹{bill.runnerPerk}</span>
              </div>
            )}
            <div className="pt-2 border-t border-slate-100 flex justify-between text-sm font-extrabold text-slate-900">
              <span>Grand Total</span>
              <span>₹{formatRupees(bill.grandTotal)}</span>
            </div>
            {bill.totalItemsCount > 0 && (
              <div className="flex justify-between text-xs font-bold text-[#FC8019] bg-[#FFF3E8] px-3 py-2 rounded-xl">
                <span>Per-Person Average</span>
                <span>₹{formatRupees(bill.perPersonAverage)} / person</span>
              </div>
            )}
          </div>

          <button
            type="button"
            disabled={bill.totalItemsCount === 0}
            onClick={handlePlaceOrder}
            className={`w-full py-3.5 rounded-2xl font-extrabold text-sm transition-all btn-press ${
              bill.totalItemsCount > 0
                ? 'bg-[#FC8019] hover:bg-[#E26B09] text-white shadow-lg shadow-orange-200/70'
                : 'bg-slate-200 text-slate-400 cursor-not-allowed'
            }`}
          >
            {bill.totalItemsCount > 0
              ? `Place Squad Order • ₹${formatRupees(bill.grandTotal)}`
              : 'Add at least 1 item to Place Order'}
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
