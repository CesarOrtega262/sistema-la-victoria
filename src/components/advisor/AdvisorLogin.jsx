import { useState } from 'react'
import { LogIn, Eye, EyeOff, ShieldCheck } from 'lucide-react'
import { auth } from '../../services/api'
import LoadingSpinner from '../shared/LoadingSpinner'

export default function AdvisorLogin({ onLogin }) {
  const [form, setForm]       = useState({ email: 'juan.ramirez@motoreslavictoria.com', password: 'Motores2026!' })
  const [showPass, setShowPass] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError]     = useState(null)

  const handle = (k) => (e) => setForm((p) => ({ ...p, [k]: e.target.value }))

  const submit = async (e) => {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      const { token, advisor } = await auth.login(form.email, form.password)
      auth.setToken(token)
      onLogin(advisor)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-dvh bg-brand-900 flex items-center justify-center p-4">
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex w-14 h-14 bg-accent-600 rounded-2xl items-center justify-center mb-4 shadow-lg">
            <ShieldCheck className="w-7 h-7 text-white" />
          </div>
          <h1 className="font-brand text-white text-lg font-bold tracking-widest">MOTORES LA VICTORIA</h1>
          <p className="text-brand-100/50 text-xs mt-1">Panel de Gestión · Acceso Asesor</p>
        </div>

        <form onSubmit={submit} className="card p-6 space-y-4">
          <div>
            <label className="label-base">Correo institucional</label>
            <input
              type="email"
              value={form.email}
              onChange={handle('email')}
              className="input-base"
              placeholder="asesor@motoreslavictoria.com"
              required
            />
          </div>

          <div>
            <label className="label-base">Contraseña</label>
            <div className="relative">
              <input
                type={showPass ? 'text' : 'password'}
                value={form.password}
                onChange={handle('password')}
                className="input-base pr-10"
                placeholder="••••••••"
                required
              />
              <button
                type="button"
                onClick={() => setShowPass((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-brand-500 hover:text-brand-800 cursor-pointer"
                aria-label={showPass ? 'Ocultar' : 'Mostrar'}
              >
                {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {error && (
            <div className="bg-accent-50 border border-accent-200 rounded-lg px-3 py-2.5 text-sm text-accent-700 animate-slide-up">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="btn-primary w-full py-3 flex items-center justify-center gap-2 mt-2"
          >
            {loading
              ? <LoadingSpinner size="sm" color="white" label="Autenticando..." />
              : <><LogIn className="w-4 h-4" /> Ingresar al Panel</>}
          </button>
        </form>

        <p className="text-center text-brand-100/30 text-xs mt-6">
          © {new Date().getFullYear()} Motores La Victoria, C.A.
        </p>
      </div>
    </div>
  )
}
