import {
  Flame,
  MapPin,
  Sparkles,
  Truck,
  Users,
  Wallet,
} from 'lucide-react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { useCart } from '../context/CartContext'
import { formatRupees } from '../lib/utils'
import Toast from './Toast'

export default function Layout() {
  const { squad, bill, order, totalCampusSavings } = useCart()
  const location = useLocation()

  const navItems = [
    {
      to: '/squad',
      label: 'Squad',
      subtitle: 'Group Cart & Split',
      icon: Users,
      badge: bill.totalItemsCount > 0 ? bill.totalItemsCount : null,
    },
    {
      to: '/budget-ai',
      label: 'Budget AI',
      subtitle: 'Groq Meal Finder',
      icon: Sparkles,
      badge: null,
    },
    {
      to: '/track',
      label: 'Track',
      subtitle: 'Live Gate Drop',
      icon: Truck,
      badge: order && !order.pickedUp ? 'LIVE' : null,
    },
  ]

  const pageTitleMap = {
    '/squad': 'Hostel Group Cart',
    '/budget-ai': 'AI Budget Meal Finder',
    '/track': 'Campus Drop Point Tracker',
  }
  const currentTitle = pageTitleMap[location.pathname] || 'Swiggy Campus Squad'

  return (
    <div className="min-h-screen bg-[#F4F5F7] flex">
      {/* Desktop Left Sidebar Navigation (hidden on mobile < md) */}
      <aside className="hidden md:flex md:w-64 lg:w-72 md:flex-col md:fixed md:inset-y-0 bg-white border-r border-slate-200/80 z-30">
        <div className="p-5 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#FC8019] to-[#E26B09] flex items-center justify-center shadow-md shadow-orange-200/80 shrink-0">
              <span className="text-white font-extrabold text-xl leading-none">
                S
              </span>
            </div>
            <div className="min-w-0">
              <h1 className="text-base font-extrabold tracking-tight text-slate-900 truncate">
                Swiggy Campus
              </h1>
              <p className="text-[11px] font-semibold text-[#FC8019] flex items-center gap-1">
                <Flame className="w-3 h-3" /> Squad Web App
              </p>
            </div>
          </div>
        </div>

        {/* Nav Links */}
        <nav className="flex-1 p-3.5 space-y-1.5" aria-label="Sidebar navigation">
          {navItems.map(({ to, label, subtitle, icon: Icon, badge }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex items-center justify-between px-3.5 py-3 rounded-2xl transition-all btn-press ${
                  isActive
                    ? 'bg-[#FFF3E8] text-[#FC8019] shadow-xs border border-orange-200/70'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        isActive
                          ? 'bg-[#FC8019] text-white'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold leading-tight truncate">
                        {label}
                      </p>
                      <p className="text-[11px] text-slate-400 font-medium truncate">
                        {subtitle}
                      </p>
                    </div>
                  </div>

                  {badge && (
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold text-white shrink-0 ${
                        badge === 'LIVE'
                          ? 'bg-emerald-500 animate-pulse'
                          : 'bg-[#FC8019]'
                      }`}
                    >
                      {badge}
                    </span>
                  )}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        {/* Sidebar Widgets */}
        <div className="p-4 space-y-3 border-t border-slate-100">
          {squad && (
            <div className="rounded-2xl bg-slate-900 text-white p-3.5 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-orange-300">
                  Active Squad
                </span>
                <span className="text-xs font-extrabold tracking-widest bg-white/10 px-2 py-0.5 rounded-lg">
                  {squad.code}
                </span>
              </div>
              <p className="text-xs font-bold truncate">{squad.dropPoint}</p>
              <p className="text-[11px] text-slate-300">
                {squad.members.length}{' '}
                {squad.members.length === 1 ? 'member' : 'members'} • ₹
                {formatRupees(bill.grandTotal)}
              </p>
            </div>
          )}

          <div className="rounded-2xl bg-gradient-to-br from-emerald-50 to-teal-50 border border-emerald-200/70 p-3.5">
            <div className="flex items-center gap-2 text-emerald-700">
              <Wallet className="w-4 h-4 shrink-0" />
              <span className="text-[11px] font-extrabold uppercase tracking-wide">
                Campus Savings Vault
              </span>
            </div>
            <p className="text-lg font-extrabold text-emerald-900 mt-1">
              ₹{formatRupees(totalCampusSavings)}
            </p>
            <p className="text-[11px] text-emerald-700/90">
              Saved across campus squad orders
            </p>
          </div>
        </div>
      </aside>

      {/* Main Content Wrapper */}
      <div className="flex-1 md:pl-64 lg:pl-72 flex flex-col min-w-0">
        {/* Top Bar (Mobile + Desktop) */}
        <header className="sticky top-0 z-20 bg-white/90 backdrop-blur-md border-b border-slate-200/70 px-4 md:px-8 py-3">
          <div className="max-w-5xl mx-auto flex items-center justify-between gap-3">
            {/* Mobile Logo + Title */}
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="md:hidden w-9 h-9 rounded-xl bg-gradient-to-br from-[#FC8019] to-[#E26B09] flex items-center justify-center shadow-sm shadow-orange-200 shrink-0">
                <span className="text-white font-extrabold text-lg leading-none">
                  S
                </span>
              </div>
              <div className="min-w-0">
                <h2 className="text-sm md:text-base font-extrabold tracking-tight text-slate-900 truncate">
                  <span className="md:hidden">Swiggy Campus Squad</span>
                  <span className="hidden md:inline">{currentTitle}</span>
                </h2>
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

            {/* Right Status Pills */}
            <div className="flex items-center gap-2 shrink-0">
              {totalCampusSavings > 0 && (
                <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold border border-emerald-200/70">
                  Saved ₹{formatRupees(totalCampusSavings)}
                </span>
              )}
              {squad ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FFF3E8] text-[#FC8019] text-[11px] font-bold border border-orange-200/60">
                  <Users className="w-3 h-3" />
                  {squad.members.length} in Squad
                </span>
              ) : (
                <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold">
                  ₹40 Split Fee
                </span>
              )}
            </div>
          </div>
        </header>

        {/* Scrollable Workspace */}
        <main className="flex-1 w-full max-w-5xl mx-auto px-4 md:px-8 pt-4 md:pt-6 pb-24 md:pb-10">
          <Outlet />
        </main>

        <Toast />

        {/* Mobile Bottom Tab Bar (hidden on md+ where sidebar is shown) */}
        <nav
          aria-label="Mobile navigation"
          className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200/80 px-3 py-1.5"
        >
          <div className="max-w-[430px] mx-auto grid grid-cols-3 gap-1">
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
