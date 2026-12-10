import {
  CheckCircle2,
  Clock,
  MapPin,
  PackageCheck,
  RotateCcw,
  ShoppingBag,
  Sparkles,
  Timer,
  Truck,
  Users,
  Utensils,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useCart } from '../context/CartContext'
import { formatRupees } from '../lib/utils'

export default function Track() {
  const navigate = useNavigate()
  const { order, markPickedUp, resetOrder } = useCart()

  if (!order) {
    return (
      <div className="bg-white rounded-2xl p-6 text-center shadow-sm border border-slate-100 space-y-4 animate-card mt-4">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-[#FFF3E8] flex items-center justify-center text-[#FC8019]">
          <Truck className="w-7 h-7" />
        </div>
        <div>
          <h2 className="text-base font-extrabold text-slate-900">
            No Active Squad Order Yet
          </h2>
          <p className="text-xs text-slate-500 mt-1 leading-relaxed">
            Start a Hostel Group Cart or pick a combo from Budget AI, then tap{' '}
            <span className="font-bold text-slate-700">Place Squad Order</span>{' '}
            to watch live campus drop tracking.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2 pt-1">
          <button
            type="button"
            onClick={() => navigate('/squad')}
            className="py-2.5 rounded-xl bg-[#FC8019] text-white text-xs font-extrabold btn-press"
          >
            Go to Squad
          </button>
          <button
            type="button"
            onClick={() => navigate('/budget-ai')}
            className="py-2.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-extrabold btn-press inline-flex items-center justify-center gap-1"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#FC8019]" />
            Budget AI
          </button>
        </div>
      </div>
    )
  }

  const stages = [
    {
      label: 'Placed',
      desc: `Squad order ${order.squadCode} confirmed at ${order.placedAt}`,
      icon: ShoppingBag,
    },
    {
      label: 'Preparing',
      desc: `${order.restaurant.name} is packing ${order.bill.totalItemsCount} items`,
      icon: Utensils,
    },
    {
      label: 'Out for Delivery',
      desc: `Rider heading to ${order.dropPoint}`,
      icon: Truck,
    },
    {
      label: `Arrived at ${order.dropPoint}`,
      desc: 'Squad order is waiting at the campus drop point!',
      icon: PackageCheck,
    },
  ]

  const isArrived = order.stageIndex >= stages.length - 1
  const progressPercent = order.pickedUp
    ? 100
    : Math.min(
        100,
        Math.round(
          ((order.totalDuration - order.secondsRemaining) /
            order.totalDuration) *
            100
        )
      )

  return (
    <div className="space-y-4 animate-card">
      {/* Live Status Hero + Animated Progress Bar */}
      <div
        className={`rounded-2xl p-4 text-white shadow-md transition-colors duration-500 ${
          order.pickedUp
            ? 'bg-gradient-to-br from-emerald-600 to-teal-600'
            : isArrived
              ? 'bg-gradient-to-br from-emerald-500 to-emerald-700'
              : 'bg-gradient-to-br from-[#FC8019] to-[#E26B09]'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/20 text-[10px] font-bold uppercase tracking-wider">
              {order.pickedUp
                ? 'Completed'
                : isArrived
                  ? 'Ready for Pickup'
                  : 'Live Demo Tracker'}
            </span>
            <h2 className="text-lg font-extrabold mt-1.5 leading-snug">
              {order.pickedUp
                ? 'Order Picked Up!'
                : stages[order.stageIndex].label}
            </h2>
            <p className="text-xs text-white/90 mt-0.5">
              {order.pickedUp
                ? `Collected at ${order.dropPoint}. Enjoy with the squad!`
                : stages[order.stageIndex].desc}
            </p>
          </div>

          <div className="px-3 py-2 rounded-xl bg-white/20 backdrop-blur-sm text-center shrink-0">
            <div className="flex items-center justify-center gap-1 text-[10px] font-bold uppercase text-white/85">
              <Timer className="w-3 h-3" /> ETA
            </div>
            <div className="text-base font-extrabold tabular-nums">
              {order.pickedUp
                ? 'Done'
                : order.secondsRemaining > 0
                  ? `${order.secondsRemaining}s`
                  : 'Here!'}
            </div>
          </div>
        </div>

        {/* Animated Progress Bar */}
        <div className="mt-4 space-y-1.5">
          <div className="h-2.5 w-full rounded-full bg-white/25 overflow-hidden">
            <div
              className="h-full rounded-full bg-white transition-all duration-700 ease-out"
              style={{ width: `${Math.max(8, progressPercent)}%` }}
            />
          </div>
          <div className="flex justify-between text-[10px] font-semibold text-white/85">
            <span>{order.restaurant.name}</span>
            <span>{progressPercent}%</span>
            <span>{order.dropPoint}</span>
          </div>
        </div>
      </div>

      {/* Drop Point & Pickup Slot Card */}
      <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 grid grid-cols-2 gap-3">
        <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500">
            <MapPin className="w-3.5 h-3.5 text-[#FC8019]" />
            Drop Point
          </div>
          <p className="text-xs font-extrabold text-slate-900 mt-1">
            {order.dropPoint}
          </p>
        </div>

        <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500">
            <Clock className="w-3.5 h-3.5 text-[#FC8019]" />
            Pickup Slot
          </div>
          <p className="text-xs font-extrabold text-slate-900 mt-1">
            {order.pickupSlot}
          </p>
        </div>
      </div>

      {/* Vertical 4-Step Timeline */}
      <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-extrabold text-slate-900">
            Order Timeline
          </h3>
          <span className="text-[10px] font-semibold text-slate-400">
            Auto-updates every 5s
          </span>
        </div>

        <div className="space-y-0">
          {stages.map((stage, idx) => {
            const Icon = stage.icon
            const done = order.pickedUp || idx < order.stageIndex
            const current = !order.pickedUp && idx === order.stageIndex
            const isLast = idx === stages.length - 1

            return (
              <div key={stage.label} className="flex gap-3">
                <div className="flex flex-col items-center">
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center border-2 transition-all duration-300 shrink-0 ${
                      done
                        ? 'bg-emerald-500 border-emerald-500 text-white'
                        : current
                          ? 'bg-[#FFF3E8] border-[#FC8019] text-[#FC8019] ring-4 ring-orange-100'
                          : 'bg-slate-50 border-slate-200 text-slate-400'
                    }`}
                  >
                    {done ? (
                      <CheckCircle2 className="w-4 h-4" />
                    ) : (
                      <Icon className="w-4 h-4" />
                    )}
                  </div>
                  {!isLast && (
                    <div
                      className={`w-0.5 flex-1 min-h-[24px] my-1 transition-colors duration-300 ${
                        done ? 'bg-emerald-400' : 'bg-slate-200'
                      }`}
                    />
                  )}
                </div>

                <div className="pb-4 pt-1 min-w-0">
                  <p
                    className={`text-xs font-extrabold leading-tight ${
                      done || current ? 'text-slate-900' : 'text-slate-400'
                    }`}
                  >
                    {stage.label}
                  </p>
                  <p
                    className={`text-[11px] mt-0.5 ${
                      current ? 'text-[#FC8019] font-semibold' : 'text-slate-500'
                    }`}
                  >
                    {stage.desc}
                  </p>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Squad Members Summary */}
      <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-extrabold text-slate-900 inline-flex items-center gap-1.5">
            <Users className="w-4 h-4 text-[#FC8019]" />
            Squad Members ({order.members.length})
          </h3>
          <span className="text-xs font-extrabold text-slate-900">
            Total ₹{formatRupees(order.bill.grandTotal)}
          </span>
        </div>

        <div className="space-y-1.5">
          {order.members.map((m) => (
            <div
              key={m.id}
              className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 text-xs"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-5 h-5 rounded-full bg-[#FC8019] text-white text-[10px] font-extrabold flex items-center justify-center shrink-0">
                  {m.name.charAt(0).toUpperCase()}
                </span>
                <span className="font-bold text-slate-800 truncate">
                  {m.name}
                </span>
                <span className="text-[11px] text-slate-400">
                  ({m.items.reduce((s, i) => s + i.qty, 0)} items)
                </span>
              </div>
              <span className="font-bold text-slate-700 shrink-0">
                ₹{formatRupees(m.subtotal + order.bill.splitDeliveryFee)}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Picked Up / New Order CTA */}
      {!order.pickedUp ? (
        <button
          type="button"
          disabled={!isArrived}
          onClick={markPickedUp}
          className={`w-full py-3.5 rounded-2xl font-extrabold text-sm transition-all btn-press flex items-center justify-center gap-2 ${
            isArrived
              ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg shadow-emerald-200/80 animate-pop'
              : 'bg-slate-200 text-slate-500 cursor-not-allowed'
          }`}
        >
          <PackageCheck className="w-4 h-4" />
          {isArrived
            ? `Picked up at ${order.dropPoint}`
            : `Arriving in ${order.secondsRemaining}s...`}
        </button>
      ) : (
        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 text-center space-y-3 animate-pop">
          <p className="text-sm font-extrabold text-emerald-800">
            Squad Order Completed! Each member saved ₹
            {formatRupees(order.bill.savingsPerPerson)}.
          </p>
          <button
            type="button"
            onClick={() => {
              resetOrder()
              navigate('/squad')
            }}
            className="w-full py-3 rounded-xl bg-[#FC8019] hover:bg-[#E26B09] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 btn-press"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Start Another Squad Order
          </button>
        </div>
      )}
    </div>
  )
}
