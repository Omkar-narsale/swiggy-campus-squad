import {
  Cpu,
  Flame,
  HeartPulse,
  MessageSquareText,
  Minus,
  Moon,
  Plus,
  PlusCircle,
  Sparkles,
  User,
  Users,
  UtensilsCrossed,
  Wand2,
} from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import VegBadge from '../components/VegBadge'
import { useCart } from '../context/CartContext'
import { getBudgetCombos, recommendLocally } from '../lib/groq'

const MOODS = [
  { label: 'Spicy', icon: Flame },
  { label: 'Healthy', icon: HeartPulse },
  { label: 'Late-night', icon: Moon },
  { label: 'Filling', icon: UtensilsCrossed },
  { label: 'Sweet', icon: Sparkles },
]

const QUICK_CRAVINGS = [
  'Exam all-nighter chai + spicy snacks',
  'Post-gym high protein dinner',
  'Hostel party biryani & shakes',
]

export default function BudgetAI() {
  const navigate = useNavigate()
  const { addComboToSquad } = useCart()

  const [squadMode, setSquadMode] = useState(false)
  const [squadSize, setSquadSize] = useState(4)
  const [budget, setBudget] = useState(200)
  const [selectedMoods, setSelectedMoods] = useState(['Spicy', 'Filling'])
  const [cravingPrompt, setCravingPrompt] = useState('')
  const [vegOnly, setVegOnly] = useState(false)
  const [loading, setLoading] = useState(false)
  const [results, setResults] = useState(() =>
    recommendLocally({ budget: 200, moods: ['Spicy', 'Filling'], vegOnly: false })
  )
  const [meta, setMeta] = useState(() => ({
    source: 'local',
    note: import.meta.env.VITE_GROQ_API_KEY?.trim()
      ? 'Tap Find 3 Combos to query Groq Llama 3.1'
      : 'Using smart local recommender (no VITE_GROQ_API_KEY set).',
  }))

  const minBudget = squadMode ? 250 : 80
  const maxBudget = squadMode ? 1500 : 400
  const stepBudget = squadMode ? 50 : 10

  const handleModeSwitch = (isSquad) => {
    setSquadMode(isSquad)
    const nextBudget = isSquad ? 600 : 200
    setBudget(nextBudget)
    setResults(
      recommendLocally({
        budget: nextBudget,
        moods: selectedMoods,
        vegOnly,
        cravingPrompt,
        squadMode: isSquad,
        squadSize,
      })
    )
  }

  const toggleMood = (mood) => {
    setSelectedMoods((prev) =>
      prev.includes(mood) ? prev.filter((m) => m !== mood) : [...prev, mood]
    )
  }

  const handleFindCombos = async () => {
    setLoading(true)
    const data = await getBudgetCombos({
      budget,
      moods: selectedMoods,
      vegOnly,
      cravingPrompt,
      squadMode,
      squadSize,
    })
    setResults(data.combos)
    setMeta({ source: data.source, note: data.note })
    setLoading(false)
  }

  const sliderProgress =
    ((budget - minBudget) / Math.max(1, maxBudget - minBudget)) * 100

  return (
    <div className="space-y-5 animate-card">
      {/* Header Banner */}
      <div className="rounded-3xl bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 p-5 text-white shadow-md">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FC8019]/20 text-[#FC8019] text-[11px] font-bold border border-[#FC8019]/30">
            <Wand2 className="w-3.5 h-3.5" /> AI Budget Meal Finder
          </span>
          <span className="text-[11px] font-semibold text-slate-300">
            Llama 3.1 • {squadMode ? 'Group Feast ₹250–₹1500' : 'Solo ₹80–₹400'}
          </span>
        </div>
        <h2 className="text-lg md:text-xl font-extrabold mt-2.5 leading-snug">
          {squadMode
            ? `Build a ${squadSize}-friend Squad Feast & auto-fill everyone’s cart.`
            : 'Describe your craving & budget — get 3 instant combos.'}
        </h2>
      </div>

      {/* Responsive 2-col Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Controls Card */}
        <div className="lg:col-span-5 lg:sticky lg:top-20 bg-white rounded-2xl p-4 md:p-5 shadow-sm border border-slate-200/70 space-y-4">
          {/* Solo vs Squad Feast Switch */}
          <div className="bg-slate-100 rounded-xl p-1 grid grid-cols-2 gap-1">
            <button
              type="button"
              onClick={() => handleModeSwitch(false)}
              className={`py-2 rounded-lg text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-all btn-press ${
                !squadMode
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <User className="w-3.5 h-3.5 text-[#FC8019]" />
              Solo Meal
            </button>
            <button
              type="button"
              onClick={() => handleModeSwitch(true)}
              className={`py-2 rounded-lg text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-all btn-press ${
                squadMode
                  ? 'bg-[#FC8019] text-white shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              Squad Feast
            </button>
          </div>

          {/* Squad Size Stepper (when Squad Feast is active) */}
          {squadMode && (
            <div className="flex items-center justify-between p-3 rounded-xl bg-[#FFF3E8] border border-orange-200/70 animate-pop">
              <div>
                <p className="text-xs font-extrabold text-slate-900">
                  Squad Size
                </p>
                <p className="text-[10px] text-slate-600">
                  Distributes feast items across members
                </p>
              </div>
              <div className="inline-flex items-center rounded-xl bg-white border border-orange-200 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setSquadSize((s) => Math.max(2, s - 1))}
                  aria-label="Decrease squad size"
                  className="p-1.5 text-slate-700 hover:bg-orange-50 btn-press"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="px-2.5 text-xs font-extrabold text-[#FC8019]">
                  {squadSize}
                </span>
                <button
                  type="button"
                  onClick={() => setSquadSize((s) => Math.min(6, s + 1))}
                  aria-label="Increase squad size"
                  className="p-1.5 text-slate-700 hover:bg-orange-50 btn-press"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* Budget Slider */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label
                htmlFor="budget-slider"
                className="text-xs font-bold text-slate-700"
              >
                {squadMode ? 'Total Squad Budget' : 'Max Budget'}
              </label>
              <span className="px-2.5 py-1 rounded-xl bg-[#FFF3E8] text-[#FC8019] text-sm font-extrabold">
                ₹{budget}
              </span>
            </div>
            <input
              id="budget-slider"
              type="range"
              min={minBudget}
              max={maxBudget}
              step={stepBudget}
              value={budget}
              onChange={(e) => setBudget(Number(e.target.value))}
              style={{
                background: `linear-gradient(to right, #FC8019 0%, #FC8019 ${sliderProgress}%, #E2E8F0 ${sliderProgress}%, #E2E8F0 100%)`,
              }}
              className="w-full swiggy-slider"
            />
            <div className="flex justify-between text-[10px] font-semibold text-slate-400 mt-1">
              <span>₹{minBudget}</span>
              <span>₹{Math.round((minBudget + maxBudget) / 2)}</span>
              <span>₹{maxBudget}</span>
            </div>
          </div>

          {/* Mood Chips */}
          <div>
            <p className="text-xs font-bold text-slate-700 mb-2">
              Pick Your Mood
            </p>
            <div className="flex flex-wrap gap-1.5">
              {MOODS.map(({ label, icon: Icon }) => {
                const active = selectedMoods.includes(label)
                return (
                  <button
                    key={label}
                    type="button"
                    onClick={() => toggleMood(label)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border transition-all btn-press ${
                      active
                        ? 'bg-[#FC8019] border-[#FC8019] text-white shadow-xs'
                        : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {label}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Natural Language Craving Prompt */}
          <div>
            <label
              htmlFor="craving-prompt"
              className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-1.5"
            >
              <MessageSquareText className="w-3.5 h-3.5 text-[#FC8019]" />
              Craving Note (Optional)
            </label>
            <input
              id="craving-prompt"
              type="text"
              value={cravingPrompt}
              onChange={(e) => setCravingPrompt(e.target.value)}
              placeholder="e.g., exam all-nighter, need chai + spicy snacks"
              maxLength={80}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium focus:outline-none focus:border-[#FC8019] focus:ring-2 focus:ring-orange-100"
            />
            <div className="flex flex-wrap gap-1 mt-1.5">
              {QUICK_CRAVINGS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setCravingPrompt(preset)}
                  className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 hover:bg-orange-50 hover:text-[#FC8019] text-slate-600 transition-colors"
                >
                  + {preset}
                </button>
              ))}
            </div>
          </div>

          {/* Veg Only Toggle */}
          <div className="flex items-center justify-between pt-2 border-t border-slate-100">
            <div className="flex items-center gap-2">
              <VegBadge isVeg={true} size="md" />
              <div>
                <p className="text-xs font-bold text-slate-800">Veg-Only Mode</p>
                <p className="text-[10px] text-slate-500">
                  Filter out egg & meat dishes before AI search
                </p>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={vegOnly}
              aria-label="Veg-only toggle"
              onClick={() => setVegOnly((v) => !v)}
              className={`relative w-11 h-6 rounded-full transition-colors btn-press ${
                vegOnly ? 'bg-emerald-600' : 'bg-slate-300'
              }`}
            >
              <span
                className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${
                  vegOnly ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Submit CTA */}
          <button
            type="button"
            onClick={handleFindCombos}
            disabled={loading}
            className="w-full py-3 rounded-2xl bg-[#FC8019] hover:bg-[#E26B09] disabled:opacity-70 text-white font-extrabold text-sm shadow-md shadow-orange-200/70 flex items-center justify-center gap-2 btn-press"
          >
            <Sparkles className="w-4 h-4" />
            {loading
              ? 'Finding Best Combos...'
              : squadMode
                ? `Build 3 Squad Feasts Under ₹${budget}`
                : `Find 3 Combos Under ₹${budget}`}
          </button>
        </div>

        {/* Right Results Column */}
        <div className="lg:col-span-7 space-y-3">
          {meta && !loading && (
            <div className="flex items-center justify-between px-1">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                <Cpu className="w-3.5 h-3.5 text-[#FC8019]" />
                {meta.note}
              </span>
              <span className="text-[11px] font-bold text-slate-400">
                {results.length} {results.length === 1 ? 'combo' : 'combos'}
              </span>
            </div>
          )}

          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 space-y-2.5"
                >
                  <div className="h-4 w-1/2 rounded-lg shimmer-bg" />
                  <div className="h-3 w-4/5 rounded-lg shimmer-bg" />
                  <div className="h-3 w-2/3 rounded-lg shimmer-bg" />
                  <div className="h-9 w-full rounded-xl shimmer-bg mt-2" />
                </div>
              ))}
            </div>
          ) : results.length === 0 ? (
            <div className="bg-white rounded-2xl p-6 text-center shadow-sm border border-slate-100">
              <p className="text-sm font-bold text-slate-800">
                No combos fit ₹{budget} with these filters
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Try sliding your budget up or toggling Veg-Only off.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {results.map((combo, index) => (
                <div
                  key={combo.id || index}
                  style={{ animationDelay: `${index * 60}ms` }}
                  className="bg-white rounded-2xl p-4 md:p-5 shadow-sm hover:shadow-md transition-shadow border border-slate-200/70 space-y-3 animate-card"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#FC8019]">
                          {combo.isSquadFeast
                            ? `Squad Feast #${index + 1}`
                            : `Combo #${index + 1}`}
                        </span>
                        {combo.isSquadFeast && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#FFF3E8] text-[#FC8019] border border-orange-200">
                            ~₹{combo.perPerson}/person ({combo.squadSize} friends)
                          </span>
                        )}
                      </div>
                      <h3 className="text-sm md:text-base font-extrabold text-slate-900 mt-0.5">
                        {combo.restaurant}
                      </h3>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="inline-block px-2.5 py-1 rounded-xl bg-emerald-50 text-emerald-700 text-xs font-extrabold border border-emerald-200/70">
                        ₹{combo.total}
                      </span>
                      <p className="text-[10px] text-slate-400 mt-0.5">
                        Within ₹{budget}
                      </p>
                    </div>
                  </div>

                  {/* Items List */}
                  <div className="space-y-1.5 bg-slate-50 rounded-xl p-3 border border-slate-100">
                    {combo.items.map((item, idx) => (
                      <div
                        key={`${item.id}-${idx}`}
                        className="flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          <VegBadge isVeg={item.isVeg} />
                          <span className="font-medium text-slate-800 truncate">
                            {item.name}
                          </span>
                        </div>
                        <span className="font-bold text-slate-700 shrink-0">
                          ₹{item.price}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* One-line Reason */}
                  <p className="text-xs text-slate-600 leading-relaxed bg-[#FFF3E8]/60 px-3 py-2 rounded-xl border border-orange-100">
                    “{combo.reason}”
                  </p>

                  <button
                    type="button"
                    onClick={() =>
                      addComboToSquad(combo, () => navigate('/squad'))
                    }
                    className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-[#FC8019] text-white text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors btn-press"
                  >
                    <PlusCircle className="w-4 h-4" />
                    {combo.isSquadFeast
                      ? `Load Feast into ${combo.squadSize}-Person Squad Cart`
                      : 'Add to Squad Cart'}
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
