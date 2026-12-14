import { Check, Copy, ExternalLink, MessageCircle, QrCode, X } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { useState } from 'react'

export default function InviteModal({
  isOpen,
  onClose,
  squad,
  restaurantName,
  onCopied,
}) {
  const [copiedLink, setCopiedLink] = useState(false)

  if (!isOpen || !squad) return null

  const baseUrl = `${window.location.origin}${import.meta.env.BASE_URL}`
  const normalizedBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`
  const inviteUrl = `${normalizedBase}megabatch?code=${encodeURIComponent(squad.code)}`

  const whatsappText = `Join my Swiggy Campus Squad from ${restaurantName || 'Campus'}! Drop: ${squad.dropPoint}. Code: ${squad.code} — split the ₹40 delivery fee! ${inviteUrl}`
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(whatsappText)}`

  const handleCopyLink = () => {
    navigator.clipboard?.writeText(inviteUrl).catch(() => {})
    setCopiedLink(true)
    onCopied?.('Invite link copied!')
    setTimeout(() => setCopiedLink(false), 1800)
  }

  const handleOpenSecondTab = () => {
    window.open(inviteUrl, '_blank', 'noopener')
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
            <div className="w-8 h-8 rounded-xl bg-[#FFF3E8] text-[#FC8019] flex items-center justify-center">
              <QrCode className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">
                Invite Hostel Friends
              </h3>
              <p className="text-[11px] text-slate-500">
                Scan QR or share link to sync carts live
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close invite modal"
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* QR Code Card */}
        <div className="bg-slate-50 rounded-2xl p-4 border border-slate-100 flex flex-col items-center text-center space-y-2.5">
          <div className="p-3 bg-white rounded-2xl shadow-xs border border-slate-200/70">
            <QRCodeSVG
              value={inviteUrl}
              size={148}
              bgColor="#ffffff"
              fgColor="#0f172a"
              level="M"
            />
          </div>
          <div>
            <span className="inline-block px-3 py-1 rounded-full bg-slate-900 text-white text-xs font-extrabold tracking-widest">
              CODE: {squad.code}
            </span>
            <p className="text-[11px] text-slate-500 mt-1">
              {restaurantName} • Drop at {squad.dropPoint}
            </p>
          </div>
        </div>

        {/* Share Actions */}
        <div className="space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleCopyLink}
              className="py-2.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200/80 text-slate-800 text-xs font-extrabold flex items-center justify-center gap-1.5 btn-press"
            >
              {copiedLink ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  Copied!
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  Copy Link
                </>
              )}
            </button>

            <a
              href={whatsappUrl}
              target="_blank"
              rel="noreferrer"
              className="py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 btn-press"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              WhatsApp
            </a>
          </div>

          <button
            type="button"
            onClick={handleOpenSecondTab}
            className="w-full py-2.5 px-3 rounded-xl bg-[#FFF3E8] hover:bg-orange-100 text-[#FC8019] border border-orange-200 text-xs font-extrabold flex items-center justify-center gap-1.5 btn-press"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Open 2nd Tab (Live Multi-Tab Sync Demo)
          </button>
        </div>
      </div>
    </div>
  )
}
