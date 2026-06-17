import { useRef, useState, useCallback, useEffect } from 'react'
import { Trash2, Upload, QrCode } from 'lucide-react'

export default function SignatureCanvas({ onSignatureChange }) {
  const canvasRef     = useRef(null)
  const isDrawing     = useRef(false)
  const [hasSignature, setHasSignature] = useState(false)
  const [mode, setMode]   = useState('draw') // draw | upload | qr
  const fileInputRef  = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const dpr = window.devicePixelRatio || 1
    const rect = canvas.getBoundingClientRect()
    if (rect.width === 0) return
    canvas.width  = rect.width  * dpr
    canvas.height = rect.height * dpr
    const ctx = canvas.getContext('2d')
    ctx.scale(dpr, dpr)
    ctx.lineCap  = 'round'
    ctx.lineJoin = 'round'
    ctx.strokeStyle = '#1E293B'
    ctx.lineWidth = 2.5
  }, [mode])

  const getPos = (e) => {
    const canvas = canvasRef.current
    const rect   = canvas.getBoundingClientRect()
    const dpr    = window.devicePixelRatio || 1
    if (e.touches) {
      return {
        x: (e.touches[0].clientX - rect.left),
        y: (e.touches[0].clientY - rect.top),
      }
    }
    return { x: e.clientX - rect.left, y: e.clientY - rect.top }
  }

  const startDraw = useCallback((e) => {
    e.preventDefault()
    isDrawing.current = true
    const ctx = canvasRef.current.getContext('2d')
    const { x, y } = getPos(e)
    ctx.beginPath()
    ctx.moveTo(x, y)
  }, [])

  const draw = useCallback((e) => {
    e.preventDefault()
    if (!isDrawing.current) return
    const ctx = canvasRef.current.getContext('2d')
    const { x, y } = getPos(e)
    ctx.lineTo(x, y)
    ctx.stroke()
  }, [])

  const stopDraw = useCallback(() => {
    if (!isDrawing.current) return
    isDrawing.current = false
    setHasSignature(true)
    onSignatureChange(canvasRef.current.toDataURL('image/png'))
  }, [onSignatureChange])

  const clear = () => {
    const canvas = canvasRef.current
    const ctx    = canvas.getContext('2d')
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    setHasSignature(false)
    onSignatureChange(null)
  }

  const handleUpload = (e) => {
    const file = e.target.files[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = (ev) => {
      onSignatureChange(ev.target.result)
      setHasSignature(true)
    }
    reader.readAsDataURL(file)
  }

  const tabs = [
    { key: 'draw',   icon: <span className="text-base">✏️</span>, label: 'Dibujar' },
    { key: 'upload', icon: <Upload className="w-4 h-4" />,         label: 'Cargar firma' },
    { key: 'qr',     icon: <QrCode className="w-4 h-4" />,         label: 'QR Code' },
  ]

  return (
    <div className="space-y-3">
      {/* Mode tabs */}
      <div className="flex gap-1 bg-brand-50 p-1 rounded-lg border border-brand-100">
        {tabs.map(({ key, icon, label }) => (
          <button
            key={key}
            onClick={() => { setMode(key); setHasSignature(false); onSignatureChange(null) }}
            className={`flex-1 flex items-center justify-center gap-1.5 px-2 py-2 rounded-md text-xs font-semibold
                        transition-all duration-150 cursor-pointer
                        ${mode === key ? 'bg-white shadow-sm text-brand-900' : 'text-brand-600 hover:text-brand-800'}`}
          >
            {icon} {label}
          </button>
        ))}
      </div>

      {mode === 'draw' && (
        <div className="relative">
          <canvas
            ref={canvasRef}
            style={{ width: '100%', height: '180px', touchAction: 'none' }}
            className={`block w-full rounded-xl border-2 bg-white cursor-crosshair
                        ${hasSignature ? 'border-brand-800' : 'border-dashed border-brand-200'}`}
            onMouseDown={startDraw}
            onMouseMove={draw}
            onMouseUp={stopDraw}
            onMouseLeave={stopDraw}
            onTouchStart={startDraw}
            onTouchMove={draw}
            onTouchEnd={stopDraw}
          />
          {!hasSignature && (
            <p className="absolute inset-0 flex items-center justify-center text-sm text-brand-300 pointer-events-none select-none">
              Dibuja tu firma aquí con el dedo o cursor
            </p>
          )}
          {hasSignature && (
            <button
              onClick={clear}
              className="absolute top-2 right-2 bg-white border border-brand-100 rounded-lg p-1.5 text-brand-500
                         hover:text-accent-600 hover:border-accent-200 transition-colors cursor-pointer shadow-sm"
              aria-label="Limpiar firma"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      {mode === 'upload' && (
        <div
          onClick={() => fileInputRef.current?.click()}
          className={`flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed
                      cursor-pointer transition-all duration-150 py-10 text-center
                      ${hasSignature ? 'border-brand-800 bg-brand-50' : 'border-brand-200 hover:border-brand-400 hover:bg-brand-50'}`}
        >
          <Upload className="w-7 h-7 text-brand-500" />
          <p className="text-sm font-semibold text-brand-800">
            {hasSignature ? '✓ Firma cargada' : 'Seleccionar imagen de firma'}
          </p>
          <p className="text-xs text-brand-500">PNG, JPG — fondo transparente o blanco</p>
          <input ref={fileInputRef} type="file" accept="image/*" className="sr-only" onChange={handleUpload} />
        </div>
      )}

      {mode === 'qr' && (
        <div className="flex flex-col items-center gap-4 py-8 bg-brand-50 rounded-xl border border-brand-100">
          <div className="w-32 h-32 bg-white border-2 border-brand-200 rounded-xl flex items-center justify-center relative overflow-hidden">
            <QrCode className="w-20 h-20 text-brand-800" />
            <div className="absolute inset-0 bg-gradient-to-b from-transparent to-brand-50/50" />
          </div>
          <div className="text-center space-y-1">
            <p className="text-sm font-semibold text-brand-800">Escanea desde tu dispositivo firmante</p>
            <p className="text-xs text-brand-500 max-w-xs mx-auto leading-relaxed">
              Abre la cámara de tu teléfono, apunta al QR y sigue las instrucciones para firmar desde otra app o dispositivo.
            </p>
          </div>
          <button
            onClick={() => { setHasSignature(true); onSignatureChange('qr-validated') }}
            className="btn-secondary text-sm"
          >
            Validar firma por QR
          </button>
        </div>
      )}
    </div>
  )
}
