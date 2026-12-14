import {
  Award,
  Bell,
  KeyRound,
  LayoutDashboard,
  LogOut,
  MapPin,
  Sparkles,
  Store,
  User,
  Users,
} from 'lucide-react'
import { useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { useCart } from '../context/CartContext'
import { formatRupees } from '../lib/utils'
import Toast from './Toast'

export default function Layout() {
  const {
    campuses,
    activeCampus,
    setCampusId,
    catalogSource,
    squad,
    bill,
    order,
    loyalty,
    notifications,
    unreadNotifications,
    markNotificationsRead,
    user,
    logout,
    connectSwiggy,
    swiggyConnected,
  } = useCart()
  const location = useLocation()
  const [showNotifs, setShowNotifs] = useState(false)

  const navItems = [
    {
      to: '/',
      label: 'Dashboard',
      mobileLabel: 'Home',
      subtitle: 'Ecosystem & Impact',
      icon: LayoutDashboard,
      badge: null,
    },
    {
      to: '/megabatch',
      label: 'MegaBatch',
      mobileLabel: 'MegaBatch',
      subtitle: 'Group Cart & Loyalty',
      icon: Users,
      badge: bill.totalItemsCount > 0 ? bill.totalItemsCount : null,
    },
    {
      to: '/budget-basket',
      label: 'AI Budget Basket',
      mobileLabel: 'AI Basket',
      subtitle: 'Smart Meal Planner',
      icon: Sparkles,
      badge: null,
    },
    {
      to: '/demand-exchange',
      label: 'Demand Exchange',
      mobileLabel: 'Demand',
      subtitle: 'Deals & Partner BI',
      icon: Store,
      badge: null,
    },
    {
      to: '/pickup',
      label: 'Smart Pickup',
      mobileLabel: 'Pickup',
      subtitle: 'OTP Handover',
      icon: KeyRound,
      badge: order && order.pickupStatus === 'ready' ? 'OTP' : null,
    },
  ]

  const pageTitleMap = {
    '/': 'Ecosystem Dashboard',
    '/megabatch': 'Smart Campus MegaBatch',
    '/budget-basket': 'AI Budget Basket',
    '/demand-exchange': 'Campus Demand Exchange',
    '/pickup': 'Smart Campus Pickup',
  }
  const currentTitle = pageTitleMap[location.pathname] || 'Swiggy Campus Squad'

  const handleToggleNotifs = () => {
    setShowNotifs((prev) => {
      const next = !prev
      if (next && unreadNotifications > 0) {
        markNotificationsRead()
      }
      return next
    })
  }

  return (
    <div className="min-h-screen bg-[#F6F5F2] flex text-[#1C1E26]">
      {/* Desktop Left Sidebar */}
      <aside className="hidden md:flex md:w-64 lg:w-72 md:flex-col md:fixed md:inset-y-0 bg-white border-r border-stone-200/80 z-30">
        <div className="px-5 py-4 border-b border-stone-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#FC8019] flex items-center justify-center shadow-xs shrink-0">
              <span className="text-white font-extrabold text-xl leading-none">
                S
              </span>
            </div>
            <div className="min-w-0">
              <h1 className="text-sm font-extrabold tracking-tight text-[#1C1E26] truncate">
                Swiggy Campus Squad
              </h1>
              <p className="text-[11px] font-medium text-stone-500 truncate">
                Food for Thought 2.0
              </p>
            </div>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto" aria-label="Sidebar navigation">
          {navItems.map(({ to, label, subtitle, icon: Icon, badge }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `flex items-center justify-between px-3 py-2.5 rounded-xl transition-all btn-press ${
                  isActive
                    ? 'bg-[#FFF4EC] text-[#FC8019] border border-orange-200/70'
                    : 'text-stone-600 hover:bg-stone-50 hover:text-[#1C1E26]'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                        isActive
                          ? 'bg-[#FC8019] text-white'
                          : 'bg-stone-100 text-stone-600'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold leading-tight truncate">
                        {label}
                      </p>
                      <p className="text-[10px] text-stone-400 font-medium truncate">
                        {subtitle}
                      </p>
                    </div>
                  </div>
                  {badge && (
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold text-white shrink-0 ${
                        badge === 'OTP' ? 'bg-emerald-600' : 'bg-[#FC8019]'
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

        {/* Sidebar Footer: Active Squad + Loyalty + Honest Data Source */}
        <div className="p-3.5 space-y-2.5 border-t border-stone-100">
          {squad && (
            <div className="rounded-xl bg-[#1C1E26] text-white p-3 space-y-1">
              <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-orange-300">
                <span>Active MegaBatch</span>
                <span>{squad.code}</span>
              </div>
              <p className="text-xs font-bold truncate">{squad.dropPoint}</p>
              <p className="text-[11px] text-stone-300">
                {squad.members.length} members • ₹{formatRupees(bill.grandTotal)}
              </p>
            </div>
          )}

          <div className="rounded-xl bg-[#FAF9F7] border border-stone-200/80 p-3 flex items-center justify-between">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wide text-stone-500 flex items-center gap-1">
                <Award className="w-3 h-3 text-[#FC8019]" /> Campus Rewards
              </p>
              <p className="text-sm font-extrabold text-[#1C1E26] mt-0.5">
                {loyalty.points} pts
              </p>
            </div>
            <div className="text-right">
              <p className="text-[10px] font-bold uppercase text-stone-400">
                Saved
              </p>
              <p className="text-xs font-extrabold text-emerald-700">
                ₹{formatRupees(loyalty.totalSavings)}
              </p>
            </div>
          </div>

          <div className="px-2.5 py-1.5 rounded-lg bg-stone-100 text-[10px] font-semibold text-stone-600 flex items-center gap-1.5">
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                catalogSource.isLiveMcp ? 'bg-emerald-500' : 'bg-amber-500'
              }`}
            />
            <span className="truncate">{catalogSource.label}</span>
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 md:pl-64 lg:pl-72 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-md border-b border-stone-200/80 px-4 md:px-8 py-2.5">
          <div className="max-w-6xl mx-auto flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="md:hidden w-8 h-8 rounded-lg bg-[#FC8019] flex items-center justify-center shrink-0">
                <span className="text-white font-extrabold text-base leading-none">
                  S
                </span>
              </div>
              <div className="min-w-0">
                <h2 className="text-sm md:text-base font-extrabold tracking-tight text-[#1C1E26] truncate">
                  {currentTitle}
                </h2>
                <div className="flex items-center gap-1 text-[11px] text-stone-500 font-medium">
                  <MapPin className="w-3 h-3 text-[#FC8019] shrink-0" />
                  <select
                    aria-label="Select campus"
                    value={activeCampus.id}
                    onChange={(e) => setCampusId(e.target.value)}
                    className="bg-transparent font-semibold text-stone-700 focus:outline-none cursor-pointer truncate max-w-[170px] sm:max-w-none"
                  >
                    {campuses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Right Controls: MCP pill, Notifications, Profile */}
            <div className="flex items-center gap-2 shrink-0 relative">
              {catalogSource.isLiveMcp ? (
                <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border bg-emerald-50 text-emerald-700 border-emerald-200">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  Swiggy MCP Live
                </span>
              ) : (
                <button
                  type="button"
                  onClick={connectSwiggy}
                  title="Connect your Swiggy account to load live MCP data"
                  className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100 btn-press"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                  {swiggyConnected ? 'Demo • Sync Swiggy' : 'Demo • Connect Swiggy'}
                </button>
              )}

              <button
                type="button"
                onClick={handleToggleNotifs}
                aria-label="Toggle notifications"
                className="relative p-2 rounded-xl bg-stone-100 hover:bg-stone-200/70 text-stone-700 btn-press"
              >
                <Bell className="w-4 h-4" />
                {unreadNotifications > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#FC8019] text-white text-[9px] font-extrabold flex items-center justify-center">
                    {unreadNotifications}
                  </span>
                )}
              </button>

              <div className="hidden sm:flex items-center gap-1.5 pl-2 pr-1.5 py-1 rounded-xl bg-stone-100 text-xs font-bold text-[#1C1E26]">
                <User className="w-3.5 h-3.5 text-[#FC8019]" />
                <span className="max-w-[120px] truncate">
                  {user?.display_name || user?.username || 'Guest'}
                </span>
                <button
                  type="button"
                  onClick={logout}
                  aria-label="Log out"
                  title="Log out"
                  className="ml-0.5 p-1 rounded-lg text-stone-500 hover:text-red-600 hover:bg-stone-200/70 btn-press"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Notifications Popover */}
              {showNotifs && (
                <div className="absolute right-0 top-12 w-72 sm:w-80 bg-white rounded-2xl shadow-xl border border-stone-200 p-3 z-50 animate-pop space-y-2">
                  <div className="flex items-center justify-between pb-1.5 border-b border-stone-100">
                    <span className="text-xs font-extrabold text-[#1C1E26]">
                      Campus Notifications
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowNotifs(false)}
                      className="text-[11px] font-semibold text-stone-400 hover:text-stone-700"
                    >
                      Close
                    </button>
                  </div>
                  <div className="max-h-60 overflow-y-auto divide-y divide-stone-100">
                    {notifications.map((n) => (
                      <div key={n.id} className="py-2 first:pt-0 last:pb-0">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-bold text-[#1C1E26]">
                            {n.title}
                          </p>
                          <span className="text-[10px] text-stone-400 shrink-0">
                            {n.time}
                          </span>
                        </div>
                        <p className="text-[11px] text-stone-500 mt-0.5">
                          {n.detail}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Workspace */}
        <main className="flex-1 w-full max-w-6xl mx-auto px-3.5 sm:px-6 md:px-8 pt-4 md:pt-6 pb-24 md:pb-10">
          <Outlet />
        </main>

        <Toast />

        {/* Mobile Bottom Tab Bar (5 Clean Modules) */}
        <nav
          aria-label="Mobile navigation"
          className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-stone-200 px-1.5 py-1.5"
        >
          <div className="grid grid-cols-5 gap-0.5">
            {navItems.map(({ to, mobileLabel, icon: Icon, badge }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                className={({ isActive }) =>
                  `relative flex flex-col items-center justify-center py-1.5 rounded-xl transition-all btn-press ${
                    isActive
                      ? 'text-[#FC8019] bg-[#FFF4EC]'
                      : 'text-stone-500 hover:text-[#1C1E26]'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <div className="relative">
                      <Icon
                        className={`w-4 h-4 ${
                          isActive ? 'stroke-[2.4]' : 'stroke-[1.9]'
                        }`}
                      />
                      {badge && (
                        <span
                          className={`absolute -top-1.5 -right-2.5 px-1 min-w-[15px] h-[14px] rounded-full text-[8px] font-extrabold flex items-center justify-center text-white ${
                            badge === 'OTP' ? 'bg-emerald-600' : 'bg-[#FC8019]'
                          }`}
                        >
                          {badge}
                        </span>
                      )}
                    </div>
                    <span
                      className={`text-[10px] mt-0.5 truncate max-w-full px-0.5 ${
                        isActive ? 'font-bold' : 'font-medium'
                      }`}
                    >
                      {mobileLabel}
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
