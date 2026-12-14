import { Check, CheckCircle2, Copy, ExternalLink, IndianRupee, X } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { useState } from 'react'
import { formatRupees } from '../lib/utils'

export default function UpiSettleModal({
  member,
  order,
  isPaid,
  onTogglePaid,
  onClose,
}) {
  const [copiedUpi, setCopiedUpi] = useState(false)

  if (!member || !order) return null

  const amount = formatRupees(member.share ?? member.subtotal)
  const upiId = order.hostUpiId || 'campus.squad@okaxis'
  const upiLink = `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(
    order.hostName || 'Squad Host'
  )}&am=${encodeURIComponent(amount)}&cu=INR&tn=${encodeURIComponent(
    `Swiggy Squad ${order.squadCode}`
  )}`

  const handleCopyUpi = () => {
    navigator.clipboard?.writeText(upiId).catch(() => {})
    setCopiedUpi(true)
    setTimeout(() => setCopiedUpi(false), 1800)
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[398px] bg-white rounded-3xl p-5 shadow-2xl border border-slate-100 space-y-4 animate-pop"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <IndianRupee className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">
                Settle {member.name}&apos;s Share
              </h3>
              <p className="text-[11px] text-slate-500">
                Pay {order.hostName} • Squad {order.squadCode}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close UPI modal"
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Amount & UPI QR */}
        <div className="bg-slate-50 rounded-2xl p-4 border border-slate-100 flex flex-col items-center text-center space-y-2.5">
          <div className="text-2xl font-extrabold text-slate-900">
            ₹{amount}
          </div>
          <div className="p-3 bg-white rounded-2xl shadow-xs border border-slate-200/70">
            <QRCodeSVG
              value={upiLink}
              size={148}
              bgColor="#ffffff"
              fgColor="#0f172a"
              level="M"
            />
          </div>
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
            <span>UPI: {upiId}</span>
            <button
              type="button"
              onClick={handleCopyUpi}
              className="p-1 rounded-lg hover:bg-slate-200/70 text-slate-500"
              title="Copy UPI ID"
            >
              {copiedUpi ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
          {member.isRunner && (
            <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
              Includes ₹10 Gate Runner Perk
            </span>
          )}
        </div>

        {/* Actions */}
        <div className="space-y-2">
          <a
            href={upiLink}
            className="w-full py-2.5 px-3 rounded-xl bg-[#FC8019] hover:bg-[#E26B09] text-white text-xs font-extrabold flex items-center justify-center gap-1.5 btn-press"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Open UPI App (GPay / PhonePe / Paytm)
          </a>

          <button
            type="button"
            onClick={() => {
              onTogglePaid(member.id)
              onClose()
            }}
            className={`w-full py-2.5 px-3 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 btn-press ${
              isPaid
                ? 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                : 'bg-emerald-600 hover:bg-emerald-700 text-white'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            {isPaid ? 'Mark as Pending' : 'Mark as Settled / Paid'}
          </button>
        </div>
      </div>
    </div>
  )
}
