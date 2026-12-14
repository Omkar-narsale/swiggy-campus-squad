import {
  BarChart3,
  CheckCircle2,
  Clock,
  Info,
  Plus,
  Send,
  Store,
  Tag,
  TrendingUp,
  Users,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useCart } from '../context/CartContext'
import { formatTimeRemaining, isOfferExpired } from '../lib/utils'

export default function DemandExchange() {
  const navigate = useNavigate()
  const {
    restaurants,
    activeCampus,
    batchSlots,
    demandCategories,
    demandSignals,
    campusOffers,
    demandAggregates,
    submitDemandSignal,
    createCampusOffer,
    redeemOfferToSquad,
  } = useCart()

  const [roleView, setRoleView] = useState('student') // 'student' | 'restaurant'

  // Student demand form
  const [selectedCategories, setSelectedCategories] = useState([
    'Biryani & Bowls',
  ])
  const [slotId, setSlotId] = useState('dinner-batch')
  const [studentCount, setStudentCount] = useState(4)
  const [note, setNote] = useState('')
  const [submittedNotice, setSubmittedNotice] = useState(null)

  // Restaurant offer creator form
  const [offerRestId, setOfferRestId] = useState('')
  const [offerTitle, setOfferTitle] = useState('')
  const [offerCategory, setOfferCategory] = useState('Biryani & Bowls')
  const [offerDiscount, setOfferDiscount] = useState(35)
  const [offerMinOrder, setOfferMinOrder] = useState(220)
  const [offerSlotId, setOfferSlotId] = useState('dinner-batch')
  const [offerDuration, setOfferDuration] = useState(120)

  useEffect(() => {
    if (!offerRestId && restaurants.length > 0) {
      setOfferRestId(restaurants[1]?.id || restaurants[0].id)
    }
  }, [restaurants, offerRestId])

  const toggleCategory = (cat) => {
    setSelectedCategories((prev) =>
      prev.includes(cat)
        ? prev.length > 1
          ? prev.filter((c) => c !== cat)
          : prev
        : [...prev, cat]
    )
  }

  const handleSubmitDemand = (e) => {
    e.preventDefault()
    selectedCategories.forEach((cat) => {
      submitDemandSignal({
        category: cat,
        slotId,
        studentCount,
        note,
      })
    })
    setSubmittedNotice(
      `Recorded demand from ${studentCount} student(s) for ${selectedCategories.join(
        ', '
      )}.`
    )
    setNote('')
  }

  const handleCreateOffer = (e) => {
    e.preventDefault()
    createCampusOffer({
      restaurantId: offerRestId,
      title: offerTitle,
      category: offerCategory,
      discountAmount: offerDiscount,
      minOrder: offerMinOrder,
      slotId: offerSlotId,
      durationMinutes: offerDuration,
    })
    setOfferTitle('')
  }

  const maxCategoryDemand = Math.max(
    1,
    ...demandAggregates.byCategory.map((c) => c.students)
  )
  const maxSlotDemand = Math.max(
    1,
    ...demandAggregates.bySlot.map((s) => s.students)
  )

  return (
    <div className="space-y-5 animate-card">
      {/* Header + Student / Restaurant Switch */}
      <div className="rounded-2xl bg-[#1C1E26] text-white p-5 border border-stone-800 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="max-w-xl">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#FC8019] text-white text-[11px] font-bold">
            <Store className="w-3.5 h-3.5" /> Campus Demand Exchange
          </span>
          <h2 className="text-lg md:text-xl font-extrabold mt-2 leading-snug">
            Connect hostel food demand directly with targeted restaurant offers
          </h2>
          <p className="text-xs text-stone-300 mt-1 flex items-center gap-1.5">
            <Info className="w-3.5 h-3.5 text-[#FC8019] shrink-0" />
            Aggregates update live from submitted demo inputs & illustrative
            seed signals ({activeCampus.shortName}).
          </p>
        </div>

        <div className="bg-white/10 rounded-xl p-1 grid grid-cols-2 gap-1 shrink-0 border border-white/10">
          <button
            type="button"
            onClick={() => setRoleView('student')}
            className={`px-3.5 py-2 rounded-lg text-xs font-extrabold transition-all btn-press ${
              roleView === 'student'
                ? 'bg-[#FC8019] text-white'
                : 'text-stone-300 hover:text-white'
            }`}
          >
            Student View
          </button>
          <button
            type="button"
            onClick={() => setRoleView('restaurant')}
            className={`px-3.5 py-2 rounded-lg text-xs font-extrabold transition-all btn-press ${
              roleView === 'restaurant'
                ? 'bg-[#FC8019] text-white'
                : 'text-stone-300 hover:text-white'
            }`}
          >
            Restaurant Dashboard
          </button>
        </div>
      </div>

      {roleView === 'student' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Student Demand Form */}
          <form
            onSubmit={handleSubmitDemand}
            className="lg:col-span-5 bg-white rounded-2xl p-5 border border-stone-200/80 shadow-xs space-y-4"
          >
            <div>
              <h3 className="text-sm font-extrabold text-[#1C1E26]">
                Submit Food Preferences
              </h3>
              <p className="text-[11px] text-stone-500 mt-0.5">
                Tell campus partner restaurants what your hostel wing wants
                next.
              </p>
            </div>

            <div>
              <p className="text-xs font-bold text-stone-700 mb-1.5">
                Interested Categories
              </p>
              <div className="flex flex-wrap gap-1.5">
                {demandCategories.map((cat) => {
                  const active = selectedCategories.includes(cat)
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => toggleCategory(cat)}
                      className={`px-2.5 py-1.5 rounded-full text-[11px] font-bold border transition-all btn-press ${
                        active
                          ? 'bg-[#FC8019] border-[#FC8019] text-white'
                          : 'bg-[#FAF9F7] border-stone-200 text-stone-600'
                      }`}
                    >
                      {cat}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  Preferred Slot
                </label>
                <select
                  value={slotId}
                  onChange={(e) => setSlotId(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl border border-stone-200 text-xs font-semibold bg-white focus:outline-none focus:border-[#FC8019]"
                >
                  {batchSlots.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  Interested Students
                </label>
                <input
                  type="number"
                  min={1}
                  max={25}
                  value={studentCount}
                  onChange={(e) => setStudentCount(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs font-bold focus:outline-none focus:border-[#FC8019]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Preference Note (Optional)
              </label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g., Need combo deals for Hostel 12 dinner"
                maxLength={70}
                className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs font-medium focus:outline-none focus:border-[#FC8019]"
              />
            </div>

            {submittedNotice && (
              <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{submittedNotice}</span>
              </div>
            )}

            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-[#FC8019] hover:bg-[#E26B09] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 btn-press"
            >
              <Send className="w-3.5 h-3.5" />
              Submit Demand Signal
            </button>
          </form>

          {/* Student Offers List */}
          <div className="lg:col-span-7 space-y-3">
            <div className="flex items-center justify-between px-1">
              <h3 className="text-sm font-extrabold text-[#1C1E26]">
                Campus Deals & Limited-Time Offers ({campusOffers.length})
              </h3>
              <span className="text-[11px] font-semibold text-stone-500">
                Top demand: {demandAggregates.topCategory.category}
              </span>
            </div>

            <div className="space-y-3">
              {campusOffers.map((offer) => {
                const expired = isOfferExpired(offer.expiresAt)
                const slotObj = batchSlots.find((s) => s.id === offer.slotId)
                return (
                  <div
                    key={offer.id}
                    className="bg-white rounded-2xl p-4 border border-stone-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="px-2 py-0.5 rounded-full bg-[#FFF4EC] text-[#FC8019] text-[10px] font-extrabold border border-orange-200">
                          {offer.restaurantName}
                        </span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-stone-100 text-stone-600">
                          {offer.category}
                        </span>
                        {offer.isDemoSeed && (
                          <span className="text-[10px] font-medium text-stone-400">
                            Demo Seed Offer
                          </span>
                        )}
                      </div>
                      <h4 className="text-sm font-extrabold text-[#1C1E26]">
                        {offer.title}
                      </h4>
                      <p className="text-[11px] text-stone-600 flex items-center gap-2 flex-wrap">
                        <span>Min order ₹{offer.minOrder}</span>
                        <span>•</span>
                        <span>Slot: {slotObj?.label || 'Any slot'}</span>
                        <span>•</span>
                        <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                          <Clock className="w-3 h-3" />
                          {formatTimeRemaining(offer.expiresAt)}
                        </span>
                      </p>
                    </div>

                    <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                      <span className="text-xs font-bold text-stone-500">
                        {offer.redemptions || 0} redeemed
                      </span>
                      <button
                        type="button"
                        disabled={expired}
                        onClick={() =>
                          redeemOfferToSquad(offer.id, () =>
                            navigate('/megabatch')
                          )
                        }
                        className={`px-3.5 py-2 rounded-xl text-xs font-extrabold btn-press ${
                          expired
                            ? 'bg-stone-200 text-stone-400 cursor-not-allowed'
                            : 'bg-[#1C1E26] hover:bg-[#FC8019] text-white'
                        }`}
                      >
                        {expired ? 'Expired' : 'Redeem in MegaBatch'}
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      ) : (
        /* ==================== RESTAURANT PARTNER DASHBOARD ==================== */
        <div className="space-y-5 animate-card">
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold flex items-center gap-2">
            <Info className="w-4 h-4 shrink-0" />
            <span>
              Simulated Restaurant Partner Dashboard — Insights below are
              calculated directly from submitted student demand signals and demo
              baseline entries (not live Swiggy merchant analytics).
            </span>
          </div>

          {/* BI KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-white rounded-2xl p-4 border border-stone-200/80 shadow-xs">
              <p className="text-[10px] font-bold uppercase text-stone-500">
                Most Demanded Category
              </p>
              <p className="text-sm font-extrabold text-[#1C1E26] mt-1 truncate">
                {demandAggregates.topCategory.category}
              </p>
              <p className="text-[11px] text-[#FC8019] font-bold mt-0.5">
                {demandAggregates.topCategory.students} interested students
              </p>
            </div>

            <div className="bg-white rounded-2xl p-4 border border-stone-200/80 shadow-xs">
              <p className="text-[10px] font-bold uppercase text-stone-500">
                Popular Time Slot
              </p>
              <p className="text-sm font-extrabold text-[#1C1E26] mt-1 truncate">
                {demandAggregates.topSlot.label}
              </p>
              <p className="text-[11px] text-emerald-700 font-bold mt-0.5">
                {demandAggregates.topSlot.students} students queued
              </p>
            </div>

            <div className="bg-white rounded-2xl p-4 border border-stone-200/80 shadow-xs">
              <p className="text-[10px] font-bold uppercase text-stone-500">
                Total Interested Students
              </p>
              <p className="text-xl font-extrabold text-[#1C1E26] mt-1">
                {demandAggregates.totalInterestedStudents}
              </p>
              <p className="text-[11px] text-stone-500 mt-0.5">
                Across {demandAggregates.totalSignals} demand signals
              </p>
            </div>

            <div className="bg-white rounded-2xl p-4 border border-stone-200/80 shadow-xs">
              <p className="text-[10px] font-bold uppercase text-stone-500">
                Offer Engagement
              </p>
              <p className="text-xl font-extrabold text-emerald-700 mt-1">
                {demandAggregates.totalRedemptions} redeemed
              </p>
              <p className="text-[11px] text-stone-500 mt-0.5">
                {demandAggregates.activeOffersCount} active campus offers
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left 7 cols: Aggregated Demand Charts */}
            <div className="lg:col-span-7 space-y-4">
              {/* Demand by Category */}
              <div className="bg-white rounded-2xl p-5 border border-stone-200/80 shadow-xs space-y-3">
                <h3 className="text-sm font-extrabold text-[#1C1E26] flex items-center gap-1.5">
                  <BarChart3 className="w-4 h-4 text-[#FC8019]" />
                  Estimated Demand by Food Category
                </h3>
                <div className="space-y-2.5">
                  {demandAggregates.byCategory.map((row) => {
                    const pct = Math.round(
                      (row.students / maxCategoryDemand) * 100
                    )
                    return (
                      <div key={row.category} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="font-bold text-[#1C1E26]">
                            {row.category}
                          </span>
                          <span className="font-extrabold text-stone-600">
                            {row.students} students
                          </span>
                        </div>
                        <div className="h-2.5 w-full rounded-full bg-stone-100 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#FC8019] transition-all duration-300"
                            style={{ width: `${Math.max(4, pct)}%` }}
                          />
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* Demand by Time Slot */}
              <div className="bg-white rounded-2xl p-5 border border-stone-200/80 shadow-xs space-y-3">
                <h3 className="text-sm font-extrabold text-[#1C1E26] flex items-center gap-1.5">
                  <TrendingUp className="w-4 h-4 text-[#FC8019]" />
                  Demand by Scheduled Time Slot
                </h3>
                <div className="space-y-2.5">
                  {demandAggregates.bySlot.map((row) => {
                    const pct = Math.round((row.students / maxSlotDemand) * 100)
                    return (
                      <div key={row.slotId} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="font-bold text-[#1C1E26]">
                            {row.label}
                          </span>
                          <span className="font-extrabold text-stone-600">
                            {row.students} students
                          </span>
                        </div>
                        <div className="h-2.5 w-full rounded-full bg-stone-100 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#1C1E26] transition-all duration-300"
                            style={{ width: `${Math.max(4, pct)}%` }}
                          />
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* Recent Student Demand Feed */}
              <div className="bg-white rounded-2xl p-4 border border-stone-200/80 shadow-xs space-y-2">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-stone-500 flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-[#FC8019]" />
                  Recent Demand Signals ({demandSignals.length})
                </h3>
                <div className="divide-y divide-stone-100 max-h-48 overflow-y-auto">
                  {demandSignals.slice(0, 8).map((sig) => (
                    <div
                      key={sig.id}
                      className="py-2 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-[#1C1E26] truncate">
                          {sig.category} ({sig.studentCount} students)
                        </p>
                        {sig.note && (
                          <p className="text-[11px] text-stone-500 truncate">
                            “{sig.note}”
                          </p>
                        )}
                      </div>
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-stone-100 text-stone-600 shrink-0">
                        {sig.isDemoSeed ? 'Baseline' : 'Live Input'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Right 5 cols: Create Limited-Time Campus Offer */}
            <form
              onSubmit={handleCreateOffer}
              className="lg:col-span-5 bg-white rounded-2xl p-5 border border-stone-200/80 shadow-xs space-y-3.5"
            >
              <div className="flex items-center gap-2">
                <Tag className="w-4 h-4 text-[#FC8019]" />
                <h3 className="text-sm font-extrabold text-[#1C1E26]">
                  Create Limited-Time Campus Offer
                </h3>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  Partner Restaurant
                </label>
                <select
                  value={offerRestId}
                  onChange={(e) => {
                    const nextId = e.target.value
                    setOfferRestId(nextId)
                    const rest = restaurants.find((r) => r.id === nextId)
                    if (rest?.category) setOfferCategory(rest.category)
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs font-semibold bg-white focus:outline-none focus:border-[#FC8019]"
                >
                  {restaurants.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  Offer Headline
                </label>
                <input
                  type="text"
                  value={offerTitle}
                  onChange={(e) => setOfferTitle(e.target.value)}
                  placeholder="e.g., ₹40 Off Hostel 12 Biryani Batch"
                  maxLength={60}
                  className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs font-medium focus:outline-none focus:border-[#FC8019]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">
                    Discount (₹)
                  </label>
                  <input
                    type="number"
                    min={10}
                    max={200}
                    value={offerDiscount}
                    onChange={(e) => setOfferDiscount(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs font-bold focus:outline-none focus:border-[#FC8019]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">
                    Min Basket (₹)
                  </label>
                  <input
                    type="number"
                    min={50}
                    max={1000}
                    value={offerMinOrder}
                    onChange={(e) => setOfferMinOrder(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs font-bold focus:outline-none focus:border-[#FC8019]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">
                    Target Slot
                  </label>
                  <select
                    value={offerSlotId}
                    onChange={(e) => setOfferSlotId(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl border border-stone-200 text-xs font-semibold bg-white focus:outline-none focus:border-[#FC8019]"
                  >
                    {batchSlots.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">
                    Expires In
                  </label>
                  <select
                    value={offerDuration}
                    onChange={(e) => setOfferDuration(Number(e.target.value))}
                    className="w-full px-2.5 py-2 rounded-xl border border-stone-200 text-xs font-semibold bg-white focus:outline-none focus:border-[#FC8019]"
                  >
                    <option value={30}>30 minutes</option>
                    <option value={120}>2 hours</option>
                    <option value={360}>6 hours</option>
                  </select>
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-[#FC8019] hover:bg-[#E26B09] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 btn-press"
              >
                <Plus className="w-4 h-4" />
                Publish Offer to Student Deals
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
