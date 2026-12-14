import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Footprints,
  IndianRupee,
  Info,
  KeyRound,
  MapPin,
  MessageCircle,
  PackageCheck,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import UpiSettleModal from '../components/UpiSettleModal'
import { useCart } from '../context/CartContext'
import { formatRupees } from '../lib/utils'

export default function SmartPickup() {
  const navigate = useNavigate()
  const {
    activeCampus,
    allPickupPoints,
    addCustomPickupPoint,
    order,
    updateOrderPickupPoint,
    toggleMemberPaid,
    verifyPickupOtp,
    resetOrder,
  } = useCart()

  const [otpInput, setOtpInput] = useState('')
  const [revealDemoOtp, setRevealDemoOtp] = useState(true)
  const [settleMember, setSettleMember] = useState(null)

  // Custom pickup point config
  const [showAddPoint, setShowAddPoint] = useState(false)
  const [customPointName, setCustomPointName] = useState('')
  const [customPointInstr, setCustomPointInstr] = useState('')

  const handleAddPoint = async (e) => {
    e.preventDefault()
    const created = await addCustomPickupPoint({
      name: customPointName,
      instructions: customPointInstr,
    })
    if (created) {
      if (order && order.pickupStatus === 'ready') {
        await updateOrderPickupPoint(created.name)
      }
      setCustomPointName('')
      setCustomPointInstr('')
      setShowAddPoint(false)
    }
  }

  const handleVerifyOtp = async (e) => {
    e.preventDefault()
    const res = await verifyPickupOtp(otpInput)
    if (res.ok) {
      setOtpInput('')
    }
  }

  // ==================== NO ACTIVE PICKUP ORDER ====================
  if (!order) {
    return (
      <div className="space-y-5 animate-card">
        <div className="max-w-xl mx-auto bg-white rounded-2xl p-6 text-center border border-stone-200/80 shadow-xs space-y-4">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-[#FFF4EC] flex items-center justify-center text-[#FC8019]">
            <KeyRound className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-[#1C1E26]">
              No Active Campus Handover Yet
            </h2>
            <p className="text-xs text-stone-500 mt-1 leading-relaxed">
              Place an order from <strong>MegaBatch</strong> to generate a
              4-digit demo pickup OTP and coordinate handover at an approved{' '}
              {activeCampus.shortName} pickup point.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => navigate('/megabatch')}
              className="py-2.5 rounded-xl bg-[#FC8019] text-white text-xs font-extrabold btn-press"
            >
              Open MegaBatch
            </button>
            <button
              type="button"
              onClick={() => navigate('/budget-basket')}
              className="py-2.5 rounded-xl bg-stone-100 text-[#1C1E26] text-xs font-extrabold btn-press inline-flex items-center justify-center gap-1"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#FC8019]" />
              AI Budget Basket
            </button>
          </div>
        </div>

        {/* Approved & Configurable Campus Pickup Points Directory */}
        <div className="max-w-3xl mx-auto bg-white rounded-2xl p-5 border border-stone-200/80 shadow-xs space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div>
              <h3 className="text-sm font-extrabold text-[#1C1E26]">
                Approved Pickup Points — {activeCampus.name}
              </h3>
              <p className="text-[11px] text-stone-500">
                Standardised campus drop counters with clear handover
                instructions.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAddPoint((v) => !v)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#FFF4EC] text-[#FC8019] border border-orange-200 text-xs font-extrabold btn-press"
            >
              <Plus className="w-3.5 h-3.5" />
              Configure Point
            </button>
          </div>

          {showAddPoint && (
            <form
              onSubmit={handleAddPoint}
              className="p-3.5 rounded-xl bg-[#FAF9F7] border border-stone-200 space-y-2.5 animate-pop"
            >
              <input
                type="text"
                value={customPointName}
                onChange={(e) => setCustomPointName(e.target.value)}
                placeholder="Pickup point name (e.g., Hostel 8 Quad)"
                maxLength={40}
                className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs font-semibold bg-white focus:outline-none focus:border-[#FC8019]"
              />
              <input
                type="text"
                value={customPointInstr}
                onChange={(e) => setCustomPointInstr(e.target.value)}
                placeholder="Collection instructions..."
                maxLength={100}
                className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs font-medium bg-white focus:outline-none focus:border-[#FC8019]"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#1C1E26] text-white text-xs font-extrabold btn-press"
              >
                Save Pickup Point
              </button>
            </form>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {allPickupPoints.map((pt) => (
              <div
                key={pt.id}
                className="p-3.5 rounded-xl bg-[#FAF9F7] border border-stone-200/70 space-y-1"
              >
                <p className="text-xs font-extrabold text-[#1C1E26] flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-[#FC8019] shrink-0" />
                  {pt.name}
                </p>
                <p className="text-[11px] text-stone-500 leading-relaxed">
                  {pt.instructions}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  // ==================== ACTIVE PICKUP & OTP HANDOVER ====================
  const isCollected = order.pickupStatus === 'collected'
  const paidIds = order.paidMemberIds || []
  const settledCount = order.members.filter((m) => paidIds.includes(m.id)).length
  const runnerMember = order.members.find((m) => m.isRunner)

  const pendingMembers = order.members.filter((m) => !paidIds.includes(m.id))
  const reminderText =
    pendingMembers.length > 0
      ? `Swiggy Campus Squad (${order.squadCode}) from ${order.restaurant.name} at ${order.pickupPoint}. Pending shares to ${order.hostUpiId}: ${pendingMembers
          .map((m) => `${m.name}: ₹${formatRupees(m.share ?? m.subtotal)}`)
          .join(', ')}`
      : `Squad ${order.squadCode} collected at ${order.pickupPoint}! All shares settled.`
  const whatsappReminderUrl = `https://wa.me/?text=${encodeURIComponent(
    reminderText
  )}`

  const activeSettleMember = settleMember
    ? order.members.find((m) => m.id === settleMember.id) || settleMember
    : null

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start animate-card">
      {/* LEFT COLUMN: Status + Pickup Point Selector + OTP Verification Gate */}
      <div className="lg:col-span-7 space-y-4">
        {/* Handover Status Banner */}
        <div
          className={`rounded-2xl p-5 text-white border shadow-xs ${
            isCollected
              ? 'bg-emerald-700 border-emerald-600'
              : 'bg-[#1C1E26] border-stone-800'
          }`}
        >
          <div className="flex items-start justify-between gap-3 flex-wrap">
            <div>
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider ${
                  isCollected
                    ? 'bg-white/20 text-white'
                    : 'bg-[#FC8019] text-white'
                }`}
              >
                {isCollected ? 'Handover Complete' : 'Ready for OTP Verification'}
              </span>
              <h2 className="text-lg md:text-xl font-extrabold mt-2">
                {isCollected
                  ? `Collected at ${order.pickupPoint}`
                  : `Pickup at ${order.pickupPoint}`}
              </h2>
              <p className="text-xs text-white/85 mt-0.5">
                {order.restaurant.name} • Squad {order.squadCode} •{' '}
                {order.pickupSlot}
              </p>
            </div>

            <div className="px-3 py-2 rounded-xl bg-white/10 border border-white/15 text-right shrink-0">
              <p className="text-[10px] uppercase font-bold text-white/75">
                Status
              </p>
              <p className="text-sm font-extrabold">
                {isCollected ? `Collected (${order.collectedAt})` : 'Step 1 of 2'}
              </p>
            </div>
          </div>

          <p className="text-[11px] text-white/75 mt-3 flex items-center gap-1.5">
            <Info className="w-3.5 h-3.5 shrink-0 text-[#FC8019]" />
            Organised campus pickup workflow (no simulated live GPS rider
            claims).
          </p>
        </div>

        {/* Select / Configure Pickup Location & Collection Instructions */}
        <div className="bg-white rounded-2xl p-4 md:p-5 border border-stone-200/80 shadow-xs space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h3 className="text-sm font-extrabold text-[#1C1E26] flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-[#FC8019]" />
              Campus Pickup Location & Instructions
            </h3>
            {!isCollected && (
              <button
                type="button"
                onClick={() => setShowAddPoint((v) => !v)}
                className="text-xs font-bold text-[#FC8019] hover:underline inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Add Point
              </button>
            )}
          </div>

          {!isCollected && (
            <div className="flex flex-wrap gap-1.5">
              {allPickupPoints.map((pt) => (
                <button
                  key={pt.id}
                  type="button"
                  onClick={() => updateOrderPickupPoint(pt.name)}
                  className={`px-3 py-1.5 rounded-full text-[11px] font-bold border transition-all btn-press ${
                    order.pickupPoint === pt.name
                      ? 'bg-[#FFF4EC] border-[#FC8019] text-[#FC8019]'
                      : 'bg-[#FAF9F7] border-stone-200 text-stone-600 hover:bg-stone-100'
                  }`}
                >
                  {pt.name}
                </button>
              ))}
            </div>
          )}

          {showAddPoint && !isCollected && (
            <form
              onSubmit={handleAddPoint}
              className="p-3 rounded-xl bg-[#FAF9F7] border border-stone-200 space-y-2 animate-pop"
            >
              <input
                type="text"
                value={customPointName}
                onChange={(e) => setCustomPointName(e.target.value)}
                placeholder="Custom campus gate name..."
                maxLength={40}
                className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs font-semibold bg-white focus:outline-none focus:border-[#FC8019]"
              />
              <input
                type="text"
                value={customPointInstr}
                onChange={(e) => setCustomPointInstr(e.target.value)}
                placeholder="Handover instructions..."
                maxLength={100}
                className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs font-medium bg-white focus:outline-none focus:border-[#FC8019]"
              />
              <button
                type="submit"
                className="px-3 py-1.5 rounded-lg bg-[#1C1E26] text-white text-xs font-bold"
              >
                Save & Select
              </button>
            </form>
          )}

          <div className="p-3.5 rounded-xl bg-[#FAF9F7] border border-stone-200/70 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-[#1C1E26]">
                Collection Instructions
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-stone-500">
                <Clock className="w-3 h-3 text-[#FC8019]" />
                {order.pickupSlot}
              </span>
            </div>
            <p className="text-xs text-stone-600 leading-relaxed">
              {order.pickupInstructions}
            </p>
            {runnerMember && (
              <div className="pt-1.5 border-t border-stone-200/70 flex items-center gap-1.5 text-xs font-bold text-emerald-700">
                <Footprints className="w-3.5 h-3.5" />
                Gate Runner assigned: {runnerMember.name}
              </div>
            )}
          </div>
        </div>

        {/* 4-Digit Demo OTP Verification Gate */}
        <div className="bg-white rounded-2xl p-4 md:p-5 border border-stone-200/80 shadow-xs space-y-3.5">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h3 className="text-sm font-extrabold text-[#1C1E26] flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#FC8019]" />
              Pickup OTP Verification
            </h3>
            <button
              type="button"
              onClick={() => setRevealDemoOtp((v) => !v)}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-stone-500 hover:text-[#1C1E26]"
            >
              {revealDemoOtp ? (
                <>
                  <EyeOff className="w-3.5 h-3.5" /> Hide Demo OTP
                </>
              ) : (
                <>
                  <Eye className="w-3.5 h-3.5" /> Reveal Demo OTP
                </>
              )}
            </button>
          </div>

          {revealDemoOtp && order.demoOtp && (
            <div className="p-3 rounded-xl bg-[#FFF4EC] border border-orange-200/80 flex items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-bold text-[#1C1E26]">
                  Generated Demo 4-Digit Pickup OTP
                </p>
                <p className="text-[10px] text-stone-600">
                  Try an incorrect OTP first to test rejection, then enter{' '}
                  <strong>{order.demoOtp}</strong> to complete pickup.
                </p>
              </div>
              <span className="px-3 py-1.5 rounded-xl bg-[#1C1E26] text-white text-sm font-extrabold tracking-widest shrink-0">
                {order.demoOtp}
              </span>
            </div>
          )}

          {!isCollected ? (
            <form onSubmit={handleVerifyOtp} className="space-y-3">
              <div className="flex gap-2">
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={4}
                  value={otpInput}
                  onChange={(e) =>
                    setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 4))
                  }
                  placeholder="Enter 4-digit OTP"
                  aria-label="Enter 4-digit pickup OTP"
                  className="flex-1 px-4 py-2.5 rounded-xl border border-stone-300 text-sm font-extrabold tracking-widest text-center focus:outline-none focus:border-[#FC8019]"
                />
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-[#FC8019] hover:bg-[#E26B09] text-white text-xs font-extrabold btn-press shrink-0"
                >
                  Verify & Collect
                </button>
              </div>

              {order.lastOtpError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-start gap-2 animate-pop">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <p>{order.lastOtpError}</p>
                    <p className="text-[10px] text-red-500 mt-0.5">
                      Failed verification attempts: {order.otpAttempts}
                    </p>
                  </div>
                </div>
              )}
            </form>
          ) : (
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-3 animate-pop">
              <div className="flex items-center gap-2 text-emerald-800">
                <CheckCircle2 className="w-5 h-5 shrink-0" />
                <div>
                  <p className="text-sm font-extrabold">
                    OTP Verified — Order Marked as Collected!
                  </p>
                  <p className="text-xs text-emerald-700">
                    Handed over at {order.pickupPoint} at {order.collectedAt}.
                    Loyalty points & campus savings updated.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  resetOrder()
                  navigate('/megabatch')
                }}
                className="w-full py-2.5 rounded-xl bg-[#1C1E26] hover:bg-[#FC8019] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors btn-press"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Start Another MegaBatch Order
              </button>
            </div>
          )}
        </div>
      </div>

      {/* RIGHT COLUMN: UPI Settle-Up Interface */}
      <div className="lg:col-span-5 space-y-4 lg:sticky lg:top-20">
        <div className="bg-white rounded-2xl p-4 md:p-5 border border-stone-200/80 shadow-xs space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold text-[#1C1E26] inline-flex items-center gap-1.5">
              <Users className="w-4 h-4 text-[#FC8019]" />
              UPI Settle-Up ({settledCount}/{order.members.length} paid)
            </h3>
            <span className="text-xs font-extrabold text-[#1C1E26]">
              ₹{formatRupees(order.bill.grandTotal)}
            </span>
          </div>

          <p className="text-[11px] text-stone-500">
            Demo payment-status tracker & UPI QR generator for splitting the
            group bill with the host.
          </p>

          <div className="h-1.5 w-full rounded-full bg-stone-100 overflow-hidden">
            <div
              className="h-full rounded-full bg-emerald-600 transition-all duration-300"
              style={{
                width: `${Math.round(
                  (settledCount / Math.max(1, order.members.length)) * 100
                )}%`,
              }}
            />
          </div>

          <div className="space-y-2">
            {order.members.map((m) => {
              const isPaid = paidIds.includes(m.id)
              const shareAmount =
                m.share ?? m.subtotal + order.bill.splitDeliveryFee
              return (
                <div
                  key={m.id}
                  className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-[#FAF9F7] border border-stone-200/70 text-xs"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="w-5 h-5 rounded-full bg-[#FC8019] text-white text-[10px] font-extrabold flex items-center justify-center shrink-0">
                        {m.name.charAt(0).toUpperCase()}
                      </span>
                      <span className="font-bold text-[#1C1E26] truncate">
                        {m.name}
                      </span>
                      {m.isRunner && (
                        <span className="inline-flex items-center gap-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700">
                          <Footprints className="w-2.5 h-2.5" /> Runner
                        </span>
                      )}
                    </div>
                    <p className="text-[10px] text-stone-500 mt-0.5 pl-6">
                      Share: <strong>₹{formatRupees(shareAmount)}</strong>
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSettleMember(m)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold inline-flex items-center gap-1 shrink-0 btn-press ${
                      isPaid
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-[#FFF4EC] text-[#FC8019] border border-orange-200'
                    }`}
                  >
                    <IndianRupee className="w-3 h-3" />
                    {isPaid ? 'Paid' : 'Pending'}
                  </button>
                </div>
              )
            })}
          </div>

          <a
            href={whatsappReminderUrl}
            target="_blank"
            rel="noreferrer"
            className="w-full py-2.5 px-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-extrabold flex items-center justify-center gap-1.5 btn-press"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            Send WhatsApp Settle Reminder
          </a>
        </div>

        {/* Order Summary Breakdown */}
        <div className="bg-white rounded-2xl p-4 border border-stone-200/80 shadow-xs space-y-1.5 text-xs">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-stone-500 mb-2 flex items-center gap-1.5">
            <PackageCheck className="w-3.5 h-3.5 text-[#FC8019]" />
            Order Summary ({order.bill.totalItemsCount} items)
          </h3>
          <div className="flex justify-between text-stone-600">
            <span>Items Total</span>
            <span className="font-semibold text-[#1C1E26]">
              ₹{formatRupees(order.bill.itemsTotal)}
            </span>
          </div>
          <div className="flex justify-between text-stone-600">
            <span>Batch Delivery Fee</span>
            <span className="font-semibold text-[#1C1E26]">
              ₹{formatRupees(order.bill.deliveryFee)}
            </span>
          </div>
          {order.bill.offerDiscount > 0 && (
            <div className="flex justify-between text-emerald-700 font-semibold">
              <span>Campus Offer</span>
              <span>-₹{formatRupees(order.bill.offerDiscount)}</span>
            </div>
          )}
          {order.bill.rewardDiscount > 0 && (
            <div className="flex justify-between text-emerald-700 font-semibold">
              <span>Loyalty Reward</span>
              <span>-₹{formatRupees(order.bill.rewardDiscount)}</span>
            </div>
          )}
          {order.bill.runnerPerk > 0 && (
            <div className="flex justify-between text-emerald-700 font-semibold">
              <span>Gate Runner Perk</span>
              <span>-₹{order.bill.runnerPerk}</span>
            </div>
          )}
          <div className="pt-2 border-t border-stone-100 flex justify-between font-extrabold text-sm text-[#1C1E26]">
            <span>Total</span>
            <span>₹{formatRupees(order.bill.grandTotal)}</span>
          </div>
        </div>
      </div>

      <UpiSettleModal
        member={activeSettleMember}
        order={order}
        isPaid={
          activeSettleMember ? paidIds.includes(activeSettleMember.id) : false
        }
        onTogglePaid={toggleMemberPaid}
        onClose={() => setSettleMember(null)}
      />
    </div>
  )
}
