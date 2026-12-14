import {
  Cpu,
  Flame,
  HeartPulse,
  Info,
  Minus,
  Moon,
  Plus,
  PlusCircle,
  ShieldAlert,
  Sparkles,
  UtensilsCrossed,
  Wand2,
} from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import VegBadge from '../components/VegBadge'
import { useCart } from '../context/CartContext'
import { getBudgetBasket, recommendBasketLocally } from '../lib/groq'
import { DEMAND_CATEGORIES, formatRupees } from '../lib/utils'

const FOOD_PREFS = [
  { label: 'Spicy', icon: Flame },
  { label: 'Healthy', icon: HeartPulse },
  { label: 'Late-night', icon: Moon },
  { label: 'Filling', icon: UtensilsCrossed },
  { label: 'Sweet', icon: Sparkles },
]

const DIETARY_RESTRICTIONS = [
  'No Dairy',
  'No Nuts',
  'No Egg',
  'No Gluten',
  'Low Spice',
  'High Protein',
]

export default function BudgetBasket() {
  const navigate = useNavigate()
  const {
    restaurants,
    catalogSource,
    activeCampus,
    addBasketToMegaBatch,
  } = useCart()

  const [studentCount, setStudentCount] = useState(2)
  const [budget, setBudget] = useState(320)
  const [vegPreference, setVegPreference] = useState('all') // 'all' | 'veg' | 'non-veg'
  const [cuisinePreference, setCuisinePreference] = useState('all')
  const [foodPreferences, setFoodPreferences] = useState(['Spicy', 'Filling'])
  const [dietaryRestrictions, setDietaryRestrictions] = useState([])
  const [cravingPrompt, setCravingPrompt] = useState('')
  const [loading, setLoading] = useState(false)

  const [baskets, setBaskets] = useState(() =>
    recommendBasketLocally({
      catalog: restaurants,
      budget: 320,
      studentCount: 2,
      vegPreference: 'all',
      cuisinePreference: 'all',
      foodPreferences: ['Spicy', 'Filling'],
      dietaryRestrictions: [],
      isDemoCatalog: !catalogSource.isLiveMcp,
    })
  )
  const [meta, setMeta] = useState(() => ({
    source: 'local',
    catalogLabel: catalogSource.label,
    note: import.meta.env.VITE_GROQ_API_KEY?.trim()
      ? 'Tap Generate AI Baskets to query Groq Llama 3.1'
      : 'Rule-based fallback active (no VITE_GROQ_API_KEY configured).',
  }))

  const toggleItem = (setter, value) => {
    setter((prev) =>
      prev.includes(value) ? prev.filter((x) => x !== value) : [...prev, value]
    )
  }

  const handleStudentCountChange = (nextCount) => {
    const clamped = Math.max(1, Math.min(8, nextCount))
    setStudentCount(clamped)
    if (clamped > 1 && budget < clamped * 80) {
      setBudget(Math.min(2000, clamped * 150))
    }
  }

  const handleGenerate = async () => {
    setLoading(true)
    const data = await getBudgetBasket({
      budget,
      studentCount,
      vegPreference,
      cuisinePreference,
      foodPreferences,
      dietaryRestrictions,
      cravingPrompt,
      campusName: activeCampus.name,
    })
    setBaskets(data.baskets)
    setMeta({
      source: data.source,
      catalogLabel: data.catalogLabel,
      note: data.note,
    })
    setLoading(false)
  }

  const minBudget = 80
  const maxBudget = 2000
  const sliderProgress =
    ((budget - minBudget) / (maxBudget - minBudget)) * 100

  return (
    <div className="space-y-5 animate-card">
      {/* Header Banner */}
      <div className="rounded-2xl bg-[#1C1E26] text-white p-5 border border-stone-800 shadow-xs">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#FC8019] text-white text-[11px] font-bold">
            <Wand2 className="w-3.5 h-3.5" /> AI Budget Basket
          </span>
          <span className="text-[11px] font-semibold text-stone-300">
            {meta.catalogLabel}
          </span>
        </div>
        <h2 className="text-lg md:text-xl font-extrabold mt-2 leading-snug">
          Smart meal combinations tailored to group size, budget, and dietary
          needs
        </h2>
        <p className="text-xs text-stone-300 mt-1 flex items-center gap-1.5">
          <Info className="w-3.5 h-3.5 text-[#FC8019] shrink-0" />
          Prices shown are from {meta.catalogLabel.toLowerCase()} — never
          fabricated live Swiggy pricing.
        </p>
      </div>

      {/* 2-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: 6 Student Inputs */}
        <div className="lg:col-span-5 lg:sticky lg:top-20 bg-white rounded-2xl p-4 md:p-5 border border-stone-200/80 shadow-xs space-y-4">
          {/* 1. Group Size & 2. Total Budget */}
          <div className="flex items-center justify-between p-3 rounded-xl bg-[#FAF9F7] border border-stone-200/70">
            <div>
              <p className="text-xs font-extrabold text-[#1C1E26]">
                Number of Students
              </p>
              <p className="text-[10px] text-stone-500">
                Est. target: ~₹{Math.round(budget / studentCount)}/person
              </p>
            </div>
            <div className="inline-flex items-center rounded-xl bg-white border border-stone-200 overflow-hidden">
              <button
                type="button"
                onClick={() => handleStudentCountChange(studentCount - 1)}
                aria-label="Decrease students"
                className="p-1.5 text-stone-700 hover:bg-stone-100 btn-press"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="px-3 text-xs font-extrabold text-[#FC8019]">
                {studentCount}
              </span>
              <button
                type="button"
                onClick={() => handleStudentCountChange(studentCount + 1)}
                aria-label="Increase students"
                className="p-1.5 text-stone-700 hover:bg-stone-100 btn-press"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="basket-budget"
                className="text-xs font-bold text-stone-700"
              >
                Total Budget
              </label>
              <span className="px-2.5 py-0.5 rounded-lg bg-[#FFF4EC] text-[#FC8019] text-sm font-extrabold">
                ₹{budget}
              </span>
            </div>
            <input
              id="basket-budget"
              type="range"
              min={minBudget}
              max={maxBudget}
              step={20}
              value={budget}
              onChange={(e) => setBudget(Number(e.target.value))}
              style={{
                background: `linear-gradient(to right, #FC8019 0%, #FC8019 ${sliderProgress}%, #E7E5E4 ${sliderProgress}%, #E7E5E4 100%)`,
              }}
              className="w-full swiggy-slider"
            />
            <div className="flex justify-between text-[10px] font-semibold text-stone-400 mt-1">
              <span>₹80</span>
              <span>₹1,000</span>
              <span>₹2,000</span>
            </div>
          </div>

          {/* 3. Veg / Non-Veg Preference */}
          <div>
            <p className="text-xs font-bold text-stone-700 mb-1.5">
              Dietary Preference
            </p>
            <div className="grid grid-cols-3 gap-1.5">
              {[
                { id: 'all', label: 'All Items' },
                { id: 'veg', label: 'Veg Only' },
                { id: 'non-veg', label: 'Non-Veg Focus' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setVegPreference(opt.id)}
                  className={`py-2 px-2 rounded-xl text-[11px] font-bold border transition-all btn-press ${
                    vegPreference === opt.id
                      ? 'bg-[#FC8019] border-[#FC8019] text-white'
                      : 'bg-[#FAF9F7] border-stone-200 text-stone-600'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* 4. Cuisine Preference */}
          <div>
            <label
              htmlFor="cuisine-select"
              className="block text-xs font-bold text-stone-700 mb-1"
            >
              Cuisine Preference
            </label>
            <select
              id="cuisine-select"
              value={cuisinePreference}
              onChange={(e) => setCuisinePreference(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs font-semibold bg-white focus:outline-none focus:border-[#FC8019]"
            >
              <option value="all">All Campus Cuisines</option>
              {DEMAND_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          {/* 5. Food Preferences */}
          <div>
            <p className="text-xs font-bold text-stone-700 mb-1.5">
              Food Preferences
            </p>
            <div className="flex flex-wrap gap-1.5">
              {FOOD_PREFS.map(({ label, icon: Icon }) => {
                const active = foodPreferences.includes(label)
                return (
                  <button
                    key={label}
                    type="button"
                    onClick={() => toggleItem(setFoodPreferences, label)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border transition-all btn-press ${
                      active
                        ? 'bg-[#1C1E26] border-[#1C1E26] text-white'
                        : 'bg-[#FAF9F7] border-stone-200 text-stone-600'
                    }`}
                  >
                    <Icon className="w-3 h-3" />
                    {label}
                  </button>
                )
              })}
            </div>
          </div>

          {/* 6. Dietary Restrictions */}
          <div>
            <p className="text-xs font-bold text-stone-700 mb-1.5 flex items-center gap-1">
              <ShieldAlert className="w-3.5 h-3.5 text-[#FC8019]" />
              Dietary Restrictions
            </p>
            <div className="flex flex-wrap gap-1.5">
              {DIETARY_RESTRICTIONS.map((restriction) => {
                const active = dietaryRestrictions.includes(restriction)
                return (
                  <button
                    key={restriction}
                    type="button"
                    onClick={() =>
                      toggleItem(setDietaryRestrictions, restriction)
                    }
                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-all btn-press ${
                      active
                        ? 'bg-emerald-600 border-emerald-600 text-white'
                        : 'bg-white border-stone-200 text-stone-600 hover:bg-stone-50'
                    }`}
                  >
                    {restriction}
                  </button>
                )
              })}
            </div>
          </div>

          <div>
            <label
              htmlFor="craving-input"
              className="block text-xs font-bold text-stone-700 mb-1"
            >
              Custom Note (Optional)
            </label>
            <input
              id="craving-input"
              type="text"
              value={cravingPrompt}
              onChange={(e) => setCravingPrompt(e.target.value)}
              placeholder="e.g., exam night chai & filling snacks"
              maxLength={80}
              className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs font-medium focus:outline-none focus:border-[#FC8019]"
            />
          </div>

          <button
            type="button"
            onClick={handleGenerate}
            disabled={loading}
            className="w-full py-3 rounded-xl bg-[#FC8019] hover:bg-[#E26B09] disabled:opacity-70 text-white font-extrabold text-sm flex items-center justify-center gap-2 btn-press"
          >
            <Sparkles className="w-4 h-4" />
            {loading
              ? 'Planning Baskets...'
              : `Generate AI Baskets (₹${budget} for ${studentCount})`}
          </button>
        </div>

        {/* Right: Results */}
        <div className="lg:col-span-7 space-y-3">
          {!loading && (
            <div className="flex items-center justify-between gap-2 px-1 flex-wrap">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-stone-600">
                <Cpu className="w-3.5 h-3.5 text-[#FC8019]" />
                {meta.note}
              </span>
              <span className="text-[11px] font-bold text-stone-400">
                {baskets.length} {baskets.length === 1 ? 'basket' : 'baskets'}
              </span>
            </div>
          )}

          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="bg-white rounded-2xl p-4 border border-stone-200 space-y-2.5"
                >
                  <div className="h-4 w-1/2 rounded shimmer-bg" />
                  <div className="h-3 w-4/5 rounded shimmer-bg" />
                  <div className="h-9 w-full rounded-xl shimmer-bg" />
                </div>
              ))}
            </div>
          ) : baskets.length === 0 ? (
            <div className="bg-white rounded-2xl p-6 text-center border border-stone-200">
              <p className="text-sm font-extrabold text-[#1C1E26]">
                No baskets match ₹{budget} with current dietary filters
              </p>
              <p className="text-xs text-stone-500 mt-1">
                Increase the budget, switch cuisine to All, or remove a strict
                restriction.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {baskets.map((basket, index) => (
                <div
                  key={basket.id || index}
                  className="bg-white rounded-2xl p-4 md:p-5 border border-stone-200/80 shadow-xs space-y-3 animate-card"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#FC8019]">
                          Basket #{index + 1}
                        </span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#FFF4EC] text-[#FC8019] border border-orange-200">
                          Est. ₹{formatRupees(basket.perPerson)} / person (
                          {basket.squadSize}{' '}
                          {basket.squadSize === 1 ? 'student' : 'students'})
                        </span>
                        {basket.isDemoCatalog && (
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-stone-100 text-stone-600">
                            Demo Menu
                          </span>
                        )}
                      </div>
                      <h3 className="text-sm md:text-base font-extrabold text-[#1C1E26] mt-0.5">
                        {basket.restaurant}
                      </h3>
                    </div>

                    <div className="text-right shrink-0">
                      <span className="inline-block px-2.5 py-1 rounded-xl bg-emerald-50 text-emerald-700 text-xs font-extrabold border border-emerald-200">
                        ₹{basket.total}
                      </span>
                      <p className="text-[10px] text-stone-400 mt-0.5">
                        Budget ≤ ₹{budget}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-1.5 bg-[#FAF9F7] rounded-xl p-3 border border-stone-200/70">
                    {basket.items.map((item, idx) => (
                      <div
                        key={`${item.id}-${idx}`}
                        className="flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          <VegBadge isVeg={item.isVeg} />
                          <span className="font-medium text-[#1C1E26] truncate">
                            {item.name}
                          </span>
                          {item.proteinGrams >= 15 && (
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 shrink-0">
                              {item.proteinGrams}g protein
                            </span>
                          )}
                        </div>
                        <span className="font-bold text-stone-700 shrink-0">
                          ₹{item.price}
                        </span>
                      </div>
                    ))}
                  </div>

                  <p className="text-xs text-stone-700 leading-relaxed bg-[#FFF4EC]/70 px-3 py-2 rounded-xl border border-orange-100">
                    <strong>AI Reasoning:</strong> {basket.reason}
                  </p>

                  <button
                    type="button"
                    onClick={() =>
                      addBasketToMegaBatch(basket, () => navigate('/megabatch'))
                    }
                    className="w-full py-2.5 rounded-xl bg-[#1C1E26] hover:bg-[#FC8019] text-white text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors btn-press"
                  >
                    <PlusCircle className="w-4 h-4" />
                    Add Basket to MegaBatch
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
