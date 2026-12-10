import { MapPin, Sparkles, Truck, Users } from 'lucide-react'
import { NavLink, Outlet } from 'react-router-dom'
import { useCart } from '../context/CartContext'
import Toast from './Toast'

export default function Layout() {
  const { squad, bill, order } = useCart()

  const navItems = [
    {
      to: '/squad',
      label: 'Squad',
      icon: Users,
      badge: bill.totalItemsCount > 0 ? bill.totalItemsCount : null,
    },
    {
      to: '/budget-ai',
      label: 'Budget AI',
      icon: Sparkles,
      badge: null,
    },
    {
      to: '/track',
      label: 'Track',
      icon: Truck,
      badge: order && !order.pickedUp ? 'LIVE' : null,
    },
  ]

  return (
    <div className="min-h-screen bg-slate-200/70 flex justify-center">
      {/* Mobile-first shell centered on desktop */}
      <div className="w-full max-w-[430px] min-h-screen bg-[#F8F8FA] shadow-2xl flex flex-col relative overflow-x-hidden">
        {/* Top Swiggy Campus Header */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-100 px-4 py-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-[#FC8019] flex items-center justify-center shadow-sm shadow-orange-200 shrink-0">
                <span className="text-white font-extrabold text-lg leading-none">
                  S
                </span>
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h1 className="text-sm font-extrabold tracking-tight text-slate-900 truncate">
                    Swiggy Campus Squad
                  </h1>
                </div>
                <div className="flex items-center gap-1 text-[11px] text-slate-500 font-medium truncate">
                  <MapPin className="w-3 h-3 text-[#FC8019] shrink-0" />
                  <span className="truncate">
                    {squad
                      ? `${squad.dropPoint} • Code ${squad.code}`
                      : 'Campus Hostel & Library Zone'}
                  </span>
                </div>
              </div>
            </div>

            {squad ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FFF3E8] text-[#FC8019] text-[11px] font-bold shrink-0 border border-orange-200/60">
                <Users className="w-3 h-3" />
                {squad.members.length}
              </span>
            ) : (
              <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold shrink-0">
                ₹40 Split Fee
              </span>
            )}
          </div>
        </header>

        {/* Scrollable page content */}
        <main className="flex-1 px-4 pt-4 pb-24">
          <Outlet />
        </main>

        <Toast />

        {/* Fixed Bottom Tab Bar */}
        <nav
          aria-label="Primary navigation"
          className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[430px] z-40 bg-white/95 backdrop-blur-md border-t border-slate-200/80 px-3 py-1.5"
        >
          <div className="grid grid-cols-3 gap-1">
            {navItems.map(({ to, label, icon: Icon, badge }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  `relative flex flex-col items-center justify-center py-1.5 rounded-xl transition-all btn-press ${
                    isActive
                      ? 'text-[#FC8019] bg-[#FFF3E8]'
                      : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <div className="relative">
                      <Icon
                        className={`w-5 h-5 transition-transform ${
                          isActive ? 'scale-105 stroke-[2.4]' : 'stroke-[1.9]'
                        }`}
                      />
                      {badge && (
                        <span
                          className={`absolute -top-1.5 -right-3 px-1.5 min-w-[18px] h-[16px] rounded-full text-[9px] font-extrabold flex items-center justify-center text-white shadow-sm ${
                            badge === 'LIVE'
                              ? 'bg-emerald-500 animate-pulse'
                              : 'bg-[#FC8019]'
                          }`}
                        >
                          {badge}
                        </span>
                      )}
                    </div>
                    <span
                      className={`text-[11px] mt-0.5 ${
                        isActive ? 'font-bold' : 'font-medium'
                      }`}
                    >
                      {label}
                    </span>
                  </>
                )}
              </NavLink>
            ))}
          </div>
        </nav>
      </div>
    </div>
  )
}
