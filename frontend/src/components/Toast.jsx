import { CheckCircle2, X } from 'lucide-react'
import { useCart } from '../context/CartContext'

export default function Toast() {
  const { toast, dismissToast } = useCart()
  if (!toast) return null

  return (
    <div className="fixed bottom-20 left-1/2 -translate-x-1/2 md:left-auto md:right-6 md:bottom-6 md:translate-x-0 w-[calc(100%-32px)] max-w-[398px] z-50 animate-pop">
      <div className="bg-slate-900 text-white rounded-2xl px-4 py-3 shadow-2xl flex items-center justify-between gap-2.5 border border-slate-800">
        <div className="flex items-center gap-2.5 min-w-0">
          <CheckCircle2 className="w-4 h-4 text-[#FC8019] shrink-0" />
          <p className="text-xs font-medium leading-snug truncate">
            {toast.message}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {toast.action && (
            <button
              type="button"
              onClick={() => {
                toast.action.onClick()
                dismissToast()
              }}
              className="text-xs font-bold text-[#FC8019] hover:text-orange-300 px-2 py-1 rounded-lg bg-white/10 btn-press"
            >
              {toast.action.label}
            </button>
          )}
          <button
            type="button"
            onClick={dismissToast}
            aria-label="Dismiss notification"
            className="text-slate-400 hover:text-white p-0.5"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  )
}
