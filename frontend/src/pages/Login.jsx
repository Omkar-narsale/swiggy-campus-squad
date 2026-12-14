import { useState } from 'react'
import { KeyRound, User, UserPlus } from 'lucide-react'
import { useCart } from '../context/CartContext'

export default function Login() {
  const { login, register } = useCart()
  const [mode, setMode] = useState('login') // 'login' | 'register'
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState(null)
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      if (mode === 'login') await login(username, password)
      else await register(username, password)
    } catch (err) {
      setError(err.message || 'Something went wrong')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#F6F5F2] flex items-center justify-center px-4">
      <div className="w-full max-w-sm bg-white rounded-2xl border border-stone-200/80 shadow-sm p-6 space-y-5 animate-card">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#FC8019] flex items-center justify-center shrink-0">
            <span className="text-white font-extrabold text-xl leading-none">
              S
            </span>
          </div>
          <div>
            <h1 className="text-base font-extrabold text-[#1C1E26]">
              Swiggy Campus Squad
            </h1>
            <p className="text-[11px] text-stone-500">
              {mode === 'login' ? 'Sign in to continue' : 'Create your campus account'}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label
              htmlFor="login-username"
              className="block text-xs font-bold text-stone-700 mb-1"
            >
              Username
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="login-username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g., ananya"
                autoComplete="username"
                minLength={3}
                maxLength={30}
                required
                className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-stone-200 text-sm font-medium focus:outline-none focus:border-[#FC8019]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="block text-xs font-bold text-stone-700 mb-1"
            >
              Password
            </label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="login-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                minLength={6}
                required
                className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-stone-200 text-sm font-medium focus:outline-none focus:border-[#FC8019]"
              />
            </div>
          </div>

          {error && (
            <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-xl bg-[#FC8019] hover:bg-[#E26B09] disabled:opacity-70 text-white font-extrabold text-sm btn-press inline-flex items-center justify-center gap-2"
          >
            {mode === 'login' ? (
              <>
                <KeyRound className="w-4 h-4" />
                {submitting ? 'Signing in…' : 'Sign In'}
              </>
            ) : (
              <>
                <UserPlus className="w-4 h-4" />
                {submitting ? 'Creating account…' : 'Create Account'}
              </>
            )}
          </button>
        </form>

        <button
          type="button"
          onClick={() => {
            setMode(mode === 'login' ? 'register' : 'login')
            setError(null)
          }}
          className="w-full text-center text-xs font-bold text-[#FC8019] hover:underline"
        >
          {mode === 'login'
            ? 'New here? Create an account'
            : 'Already have an account? Sign in'}
        </button>
      </div>
    </div>
  )
}
