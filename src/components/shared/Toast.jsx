import { useEffect, useState } from 'react'
import { CheckCircle, XCircle, AlertCircle, X } from 'lucide-react'

const ICONS = {
  success: <CheckCircle className="w-5 h-5 text-emerald-500 shrink-0" />,
  error:   <XCircle    className="w-5 h-5 text-accent-600 shrink-0" />,
  info:    <AlertCircle className="w-5 h-5 text-blue-500 shrink-0" />,
}

const BORDERS = { success: 'border-l-emerald-500', error: 'border-l-accent-600', info: 'border-l-blue-500' }

export default function Toast({ message, type = 'success', onClose, duration = 4500 }) {
  const [visible, setVisible] = useState(true)

  useEffect(() => {
    const t = setTimeout(() => { setVisible(false); setTimeout(onClose, 250) }, duration)
    return () => clearTimeout(t)
  }, [duration, onClose])

  return (
    <div
      className={`fixed bottom-6 right-6 z-50 flex items-start gap-3 bg-white border border-brand-100 border-l-4
                  ${BORDERS[type]} rounded-xl shadow-lg px-4 py-3.5 max-w-sm
                  transition-all duration-250 ${visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2'}`}
    >
      {ICONS[type]}
      <p className="text-sm text-brand-800 font-medium leading-snug flex-1">{message}</p>
      <button onClick={() => { setVisible(false); setTimeout(onClose, 250) }}
              className="text-brand-600 hover:text-brand-800 transition-colors cursor-pointer" aria-label="Cerrar">
        <X className="w-4 h-4" />
      </button>
    </div>
  )
}
