import {
  ArrowRight,
  Award,
  BarChart3,
  Clock,
  Info,
  KeyRound,
  Sparkles,
  Tag,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useCart } from '../context/CartContext'
import {
  formatRupees,
  formatTimeRemaining,
  isOfferExpired,
} from '../lib/utils'

export default function Dashboard() {
  const navigate = useNavigate()
  const {
    activeCampus,
    batchSlots,
    catalogSource,
    squad,
    bill,
    order,
    loyalty,
    campusOffers,
    demandAggregates,
    analytics,
    addBasketToMegaBatch,
    redeemOfferToSquad,
    getBudgetBaskets,
  } = useCart()

  const activeDeals = useMemo(
    () => campusOffers.filter((o) => !isOfferExpired(o.expiresAt)).slice(0, 3),
    [campusOffers]
  )

  // Recommended baskets come from the backend (same engine as the AI page).
  const [recommendedMeals, setRecommendedMeals] = useState([])
  useEffect(() => {
    let active = true
    getBudgetBaskets({
      budget: 180,
      studentCount: 1,
      foodPreferences: ['Spicy', 'Filling'],
    })
      .then((data) => {
        if (active) setRecommendedMeals(data.baskets.slice(0, 3))
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [getBudgetBaskets])

  return (
    <div className="space-y-6 animate-card">
      {/* Ecosystem Hero Banner */}
      <section className="rounded-2xl bg-[#1C1E26] text-white p-5 md:p-6 shadow-sm border border-stone-800">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="max-w-2xl space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-full bg-[#FC8019] text-white text-[11px] font-bold">
                Swiggy Campus Squad
              </span>
              <span className="text-[11px] font-medium text-stone-300">
                {activeCampus.name}
              </span>
            </div>
            <h1 className="text-xl md:text-2xl font-extrabold tracking-tight leading-snug">
              Welcome to Swiggy Campus Squad
            </h1>
            <p className="text-xs md:text-sm text-stone-300 leading-relaxed">
              An AI-powered campus food ecosystem making group ordering
              affordable for hostel students while helping partner restaurants
              capture organised batch demand.
            </p>
          </div>

          <div className="flex flex-wrap gap-2 shrink-0">
            <button
              type="button"
              onClick={() => navigate('/megabatch')}
              className="px-4 py-2.5 rounded-xl bg-[#FC8019] hover:bg-[#E26B09] text-white text-xs font-extrabold inline-flex items-center gap-1.5 btn-press"
            >
              <Users className="w-4 h-4" />
              {squad ? `Resume MegaBatch (${squad.code})` : 'Start MegaBatch'}
            </button>
            <button
              type="button"
              onClick={() => navigate('/budget-basket')}
              className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-bold inline-flex items-center gap-1.5 border border-white/15 btn-press"
            >
              <Sparkles className="w-4 h-4 text-[#FC8019]" />
              Build AI Basket
            </button>
          </div>
        </div>
      </section>

      {/* Top KPI Strip: Personal Savings, Rewards, Active Squad, Pickup */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl p-4 border border-stone-200/80 shadow-xs">
          <div className="flex items-center justify-between text-stone-500">
            <span className="text-[11px] font-bold uppercase">
              Personal Savings
            </span>
            <Wallet className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-xl font-extrabold text-[#1C1E26] mt-1">
            ₹{formatRupees(loyalty.totalSavings)}
          </p>
          <p className="text-[11px] text-stone-500 mt-0.5">
            {loyalty.ordersCompleted} completed{' '}
            {loyalty.ordersCompleted === 1 ? 'order' : 'orders'}
          </p>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-stone-200/80 shadow-xs">
          <div className="flex items-center justify-between text-stone-500">
            <span className="text-[11px] font-bold uppercase">
              Reward Points
            </span>
            <Award className="w-4 h-4 text-[#FC8019]" />
          </div>
          <p className="text-xl font-extrabold text-[#1C1E26] mt-1">
            {loyalty.points} pts
          </p>
          <p className="text-[11px] text-stone-500 mt-0.5">
            {loyalty.points >= 40
              ? 'Reward ready in MegaBatch'
              : `${40 - loyalty.points} pts to Chai Credit`}
          </p>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-stone-200/80 shadow-xs">
          <div className="flex items-center justify-between text-stone-500">
            <span className="text-[11px] font-bold uppercase">
              Active MegaBatch
            </span>
            <Users className="w-4 h-4 text-[#FC8019]" />
          </div>
          <p className="text-xl font-extrabold text-[#1C1E26] mt-1">
            {squad ? squad.code : 'None'}
          </p>
          <p className="text-[11px] text-stone-500 mt-0.5">
            {squad
              ? `${squad.members.length} members • ₹${formatRupees(bill.grandTotal)}`
              : 'Create or join a squad'}
          </p>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-stone-200/80 shadow-xs">
          <div className="flex items-center justify-between text-stone-500">
            <span className="text-[11px] font-bold uppercase">
              Smart Pickup
            </span>
            <KeyRound className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-xl font-extrabold text-[#1C1E26] mt-1">
            {order
              ? order.pickupStatus === 'collected'
                ? 'Collected'
                : 'OTP Ready'
              : 'Idle'}
          </p>
          <p className="text-[11px] text-stone-500 mt-0.5 truncate">
            {order ? order.pickupPoint : 'No pending handover'}
          </p>
        </div>
      </section>

      {/* Main 2-Col Ecosystem Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left 7 cols: Active Status + Upcoming Batch Slots + AI Picks */}
        <div className="lg:col-span-7 space-y-5">
          {/* Active Squad or Smart Pickup Card */}
          {(squad || order) && (
            <div className="bg-white rounded-2xl p-4 md:p-5 border border-stone-200/80 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-extrabold text-[#1C1E26]">
                  Live Ecosystem Activity
                </h2>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                  Synced
                </span>
              </div>

              {squad && (
                <div className="p-3.5 rounded-xl bg-[#FFF4EC] border border-orange-200/70 flex items-center justify-between gap-3 flex-wrap">
                  <div>
                    <p className="text-xs font-extrabold text-[#1C1E26]">
                      MegaBatch {squad.code} • {squad.members.length} members
                    </p>
                    <p className="text-[11px] text-stone-600 mt-0.5">
                      Pickup at {squad.dropPoint} • Batch fee ₹{bill.deliveryFee}{' '}
                      (₹{formatRupees(bill.splitDeliveryFee)}/person)
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('/megabatch')}
                    className="px-3 py-1.5 rounded-lg bg-[#FC8019] text-white text-xs font-bold inline-flex items-center gap-1 btn-press"
                  >
                    Open Cart <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {order && (
                <div className="p-3.5 rounded-xl bg-stone-50 border border-stone-200 flex items-center justify-between gap-3 flex-wrap">
                  <div>
                    <p className="text-xs font-extrabold text-[#1C1E26]">
                      Order {order.squadCode} —{' '}
                      {order.pickupStatus === 'collected'
                        ? 'Collected & Verified'
                        : 'Awaiting OTP Verification'}
                    </p>
                    <p className="text-[11px] text-stone-600 mt-0.5">
                      {order.pickupPoint} • {order.pickupSlot}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('/pickup')}
                    className="px-3 py-1.5 rounded-lg bg-[#1C1E26] text-white text-xs font-bold inline-flex items-center gap-1 btn-press"
                  >
                    Smart Pickup <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Upcoming Batch Slots */}
          <div className="bg-white rounded-2xl p-4 md:p-5 border border-stone-200/80 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-extrabold text-[#1C1E26] flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-[#FC8019]" />
                Upcoming Campus Batch Slots
              </h2>
              <button
                type="button"
                onClick={() => navigate('/megabatch')}
                className="text-xs font-bold text-[#FC8019] hover:underline"
              >
                Join Slot
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {batchSlots.map((slot) => {
                const demandCount =
                  demandAggregates.bySlot.find((s) => s.slotId === slot.id)
                    ?.students || 0
                return (
                  <button
                    key={slot.id}
                    type="button"
                    onClick={() => navigate('/megabatch')}
                    className="text-left p-3 rounded-xl bg-[#FAF9F7] hover:bg-[#FFF4EC] border border-stone-200/80 hover:border-orange-200 transition-all btn-press"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-[#1C1E26]">
                        {slot.label}
                      </span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white border border-stone-200 text-stone-600">
                        {demandCount} interested
                      </span>
                    </div>
                    <p className="text-[11px] text-stone-500 mt-1">
                      {slot.window} • {slot.tag}
                    </p>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Recommended Budget Meals */}
          <div className="bg-white rounded-2xl p-4 md:p-5 border border-stone-200/80 shadow-xs space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h2 className="text-sm font-extrabold text-[#1C1E26] flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-[#FC8019]" />
                Recommended Budget Baskets (≤ ₹180)
              </h2>
              <span className="text-[10px] font-semibold text-stone-500">
                {catalogSource.label}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {recommendedMeals.map((basket) => (
                <div
                  key={basket.id}
                  className="p-3 rounded-xl bg-[#FAF9F7] border border-stone-200/80 flex flex-col justify-between gap-2.5"
                >
                  <div>
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-extrabold text-[#1C1E26] truncate">
                        {basket.restaurant}
                      </span>
                      <span className="text-xs font-extrabold text-emerald-700 shrink-0">
                        ₹{basket.total}
                      </span>
                    </div>
                    <p className="text-[11px] text-stone-500 mt-1 line-clamp-2">
                      {basket.items.map((i) => i.name).join(' + ')}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      addBasketToMegaBatch(basket, () => navigate('/megabatch'))
                    }
                    className="w-full py-1.5 rounded-lg bg-[#1C1E26] hover:bg-[#FC8019] text-white text-[11px] font-bold transition-colors btn-press"
                  >
                    + Add to MegaBatch
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right 5 cols: Active Campus Deals + Business Impact Analytics */}
        <div className="lg:col-span-5 space-y-5">
          {/* Active Campus Deals */}
          <div className="bg-white rounded-2xl p-4 md:p-5 border border-stone-200/80 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-extrabold text-[#1C1E26] flex items-center gap-1.5">
                <Tag className="w-4 h-4 text-[#FC8019]" />
                Active Campus Deals
              </h2>
              <button
                type="button"
                onClick={() => navigate('/demand-exchange')}
                className="text-xs font-bold text-[#FC8019] hover:underline"
              >
                Demand Exchange
              </button>
            </div>

            <div className="space-y-2">
              {activeDeals.map((offer) => (
                <div
                  key={offer.id}
                  className="p-3 rounded-xl bg-[#FAF9F7] border border-stone-200/80 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-[#1C1E26] truncate">
                      {offer.title}
                    </p>
                    <p className="text-[11px] text-stone-500">
                      {offer.restaurantName} • Min ₹{offer.minOrder} •{' '}
                      {formatTimeRemaining(offer.expiresAt)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      redeemOfferToSquad(offer.id, () => navigate('/megabatch'))
                    }
                    className="px-2.5 py-1.5 rounded-lg bg-[#FFF4EC] hover:bg-[#FC8019] text-[#FC8019] hover:text-white border border-orange-200 text-[11px] font-extrabold shrink-0 transition-colors btn-press"
                  >
                    Redeem
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Prototype Business Impact & Analytics */}
          <div className="bg-white rounded-2xl p-4 md:p-5 border border-stone-200/80 shadow-xs space-y-3.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-sm font-extrabold text-[#1C1E26] flex items-center gap-1.5">
                  <BarChart3 className="w-4 h-4 text-[#FC8019]" />
                  Prototype Analytics & Impact
                </h2>
                <p className="text-[10px] text-stone-500 mt-0.5 flex items-center gap-1">
                  <Info className="w-3 h-3 shrink-0" />
                  Calculated from live demo actions (not Swiggy production data)
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="p-2.5 rounded-xl bg-[#FAF9F7] border border-stone-200/70">
                <p className="text-[10px] font-bold text-stone-500">
                  Group Orders
                </p>
                <p className="text-base font-extrabold text-[#1C1E26]">
                  {analytics.groupOrdersCreated}
                </p>
              </div>
              <div className="p-2.5 rounded-xl bg-[#FAF9F7] border border-stone-200/70">
                <p className="text-[10px] font-bold text-stone-500">
                  Avg Group / Basket
                </p>
                <p className="text-base font-extrabold text-[#1C1E26]">
                  {analytics.avgGroupSize} • ₹{analytics.avgBasketValue}
                </p>
              </div>
              <div className="p-2.5 rounded-xl bg-[#FAF9F7] border border-stone-200/70">
                <p className="text-[10px] font-bold text-stone-500">
                  AI → Cart / Offers
                </p>
                <p className="text-base font-extrabold text-[#1C1E26]">
                  {analytics.aiToCartConversions} / {analytics.offerEngagement}
                </p>
              </div>
              <div className="p-2.5 rounded-xl bg-[#FAF9F7] border border-stone-200/70">
                <p className="text-[10px] font-bold text-stone-500">
                  OTP Pickup Rate
                </p>
                <p className="text-base font-extrabold text-emerald-700">
                  {analytics.otpAttemptsTotal > 0
                    ? `${analytics.pickupSuccessRate}% (${analytics.otpSuccessTotal}/${analytics.otpAttemptsTotal})`
                    : 'No attempts yet'}
                </p>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-[#FAF9F7] border border-stone-200/70 space-y-1.5">
              <p className="text-[11px] font-extrabold text-[#1C1E26] flex items-center gap-1">
                <TrendingUp className="w-3.5 h-3.5 text-[#FC8019]" />
                Ecosystem Value Hypotheses
              </p>
              <ul className="text-[11px] text-stone-600 space-y-1">
                <li>
                  <strong className="text-[#1C1E26]">Students:</strong> Lower
                  per-person fees, AI meal discovery, organised gate handover.
                </li>
                <li>
                  <strong className="text-[#1C1E26]">Restaurants:</strong>{' '}
                  Visibility into top demand ({analytics.popularCategory}) &
                  targeted batch offers.
                </li>
                <li>
                  <strong className="text-[#1C1E26]">Swiggy:</strong> Larger
                  grouped baskets, repeat slot retention, stronger partner ROI.
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
