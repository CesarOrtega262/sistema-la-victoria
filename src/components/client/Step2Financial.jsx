import { useState, useRef } from 'react'
import { Lock, Banknote, Paperclip, CheckCircle, X, AlertTriangle, Upload } from 'lucide-react'
import LoadingSpinner from '../shared/LoadingSpinner'
import { portal as portalApi } from '../../services/api'

const BANKS_ORIGEN = [
  'Banesco Venezuela', 'Banco de Venezuela', 'Mercantil', 'BBVA Provincial',
  'Banplus', 'Banesco Panamá', 'Mercantil Panamá', 'Bank of America',
  'Wells Fargo', 'Chase', 'Zelle', 'Otro',
]

function InfoBlock({ banco, cuentaTipo, cuentaNum, beneficiario, monto }) {
  return (
    <div className="rounded-xl border-2 border-amber-400 bg-amber-50 p-4 space-y-3">
      <div className="flex items-center gap-2">
        <Lock className="w-4 h-4 text-amber-600 shrink-0" />
        <p className="text-xs font-bold text-amber-800 uppercase tracking-widest">
          Realiza tu pago a la siguiente cuenta asignada
        </p>
      </div>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm bg-white rounded-lg p-3 border border-amber-200">
        {[['Banco',       banco],
          ['Tipo Cuenta', cuentaTipo],
          ['N° Cuenta',   cuentaNum],
          ['Beneficiario', beneficiario],
          ['Monto a pagar', `$ ${monto}`],
        ].map(([k, v]) => (
          <div key={k}>
            <dt className="text-xs text-amber-700 font-semibold">{k}</dt>
            <dd className="font-bold text-brand-900 break-all">{v}</dd>
          </div>
        ))}
      </dl>
      <p className="text-[11px] text-amber-700 flex items-start gap-1.5 leading-snug">
        <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
        Esta cuenta es asignada exclusivamente para tu operación. No transfieras a ninguna otra cuenta.
      </p>
    </div>
  )
}

function FileDropZone({ file, onFile, onRemove }) {
  const [dragging, setDragging] = useState(false)
  const inputRef = useRef(null)

  const handleDrop = (e) => {
    e.preventDefault()
    setDragging(false)
    const f = e.dataTransfer.files[0]
    if (f) onFile(f)
  }

  return file ? (
    <div className="flex items-center gap-3 p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl animate-slide-up">
      <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0" />
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-emerald-800 truncate">{file.name}</p>
        <p className="text-xs text-emerald-600">{(file.size / 1024).toFixed(1)} KB · Comprobante adjunto</p>
      </div>
      <button onClick={onRemove} className="text-emerald-600 hover:text-emerald-800 transition-colors cursor-pointer p-1" aria-label="Eliminar">
        <X className="w-4 h-4" />
      </button>
    </div>
  ) : (
    <div
      onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
      onClick={() => inputRef.current?.click()}
      className={`flex flex-col items-center gap-2 p-6 rounded-xl border-2 border-dashed cursor-pointer
                  transition-all duration-200 text-center
                  ${dragging ? 'border-brand-800 bg-brand-50 scale-[1.01]' : 'border-brand-200 hover:border-brand-400 hover:bg-brand-50/50'}`}
    >
      <Upload className="w-7 h-7 text-brand-500" />
      <div>
        <p className="text-sm font-semibold text-brand-800">Adjuntar comprobante de pago</p>
        <p className="text-xs text-brand-500 mt-0.5">Arrastra o toca para seleccionar · PNG, JPG, PDF</p>
      </div>
      <input ref={inputRef} type="file" accept="image/*,application/pdf" className="sr-only"
             onChange={(e) => e.target.files[0] && onFile(e.target.files[0])} />
    </div>
  )
}

export default function Step2Financial({ token, sessionData, onComplete }) {
  const [form, setForm] = useState({
    bancoOrigen: '', referencia: '', fechaPago: '', montoEnviado: '',
  })
  const [errors, setErrors]         = useState({})
  const [comprobante, setComprobante] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [apiError, setApiError]     = useState(null)

  const handle = (field) => (e) => {
    setForm((p) => ({ ...p, [field]: e.target.value }))
    setErrors((p) => { const n = { ...p }; delete n[field]; return n })
  }

  const handleSubmit = async () => {
    const e = {}
    if (!form.bancoOrigen)         e.bancoOrigen   = 'Selecciona tu banco de origen.'
    if (!form.referencia.trim())   e.referencia    = 'El número de referencia es requerido.'
    if (!form.fechaPago)           e.fechaPago     = 'La fecha del pago es requerida.'
    if (!form.montoEnviado.trim()) e.montoEnviado  = 'El monto enviado es requerido.'
    if (!comprobante)              e.comprobante   = 'Debes adjuntar el comprobante de pago.'

    if (Object.keys(e).length > 0) { setErrors(e); return }

    setSubmitting(true)
    setApiError(null)
    try {
      const fd = new FormData()
      fd.append('bankOrigin',       form.bancoOrigen)
      fd.append('referenceNumber',  form.referencia)
      fd.append('transactionDate',  form.fechaPago)
      fd.append('declaredAmount',   form.montoEnviado.replace(/,/g, ''))
      fd.append('voucher',          comprobante)

      await portalApi.submitPayment(token, fd)
      onComplete({ ...form, comprobante: comprobante?.name })
    } catch (err) {
      setApiError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-5 animate-slide-up">
      <InfoBlock
        banco={sessionData.banco}
        cuentaTipo={sessionData.cuentaTipo}
        cuentaNum={sessionData.cuentaNum}
        beneficiario={sessionData.beneficiario}
        monto={sessionData.monto}
      />

      <div className="space-y-1">
        <p className="text-xs font-bold text-brand-700 uppercase tracking-widest flex items-center gap-1.5">
          <Banknote className="w-3.5 h-3.5" />
          Registra los datos de tu transferencia
        </p>
      </div>

      <div className="space-y-3.5">
        {/* Banco origen */}
        <div>
          <label className="label-base">Banco de Origen (el tuyo)</label>
          <select className={`input-base ${errors.bancoOrigen ? 'input-error' : ''}`}
                  value={form.bancoOrigen} onChange={handle('bancoOrigen')}>
            <option value="">Seleccionar banco...</option>
            {BANKS_ORIGEN.map((b) => <option key={b} value={b}>{b}</option>)}
          </select>
          {errors.bancoOrigen && <p className="mt-1 text-xs text-accent-600">{errors.bancoOrigen}</p>}
        </div>

        {/* Referencia */}
        <div>
          <label className="label-base">N° de Referencia / Transacción</label>
          <input type="text" className={`input-base font-mono ${errors.referencia ? 'input-error' : ''}`}
                 placeholder="Ej: 2026052098765432"
                 value={form.referencia} onChange={handle('referencia')} />
          {errors.referencia && <p className="mt-1 text-xs text-accent-600">{errors.referencia}</p>}
        </div>

        {/* Fecha */}
        <div>
          <label className="label-base">Fecha del Pago</label>
          <input type="date" className={`input-base ${errors.fechaPago ? 'input-error' : ''}`}
                 value={form.fechaPago} onChange={handle('fechaPago')} />
          {errors.fechaPago && <p className="mt-1 text-xs text-accent-600">{errors.fechaPago}</p>}
        </div>

        {/* Monto enviado */}
        <div>
          <label className="label-base">Monto Enviado (USD)</label>
          <div className="relative">
            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-brand-600 text-sm font-semibold">$</span>
            <input type="text" className={`input-base pl-7 font-mono tabular-nums ${errors.montoEnviado ? 'input-error' : ''}`}
                   placeholder="0.00" value={form.montoEnviado} onChange={handle('montoEnviado')} />
          </div>
          {errors.montoEnviado && <p className="mt-1 text-xs text-accent-600">{errors.montoEnviado}</p>}
        </div>
      </div>

      {/* Comprobante */}
      <div>
        <label className="label-base flex items-center gap-1.5">
          <Paperclip className="w-3.5 h-3.5" />
          Soporte o Comprobante de Pago
          <span className="text-accent-600">*</span>
        </label>
        <FileDropZone
          file={comprobante}
          onFile={setComprobante}
          onRemove={() => { setComprobante(null); setErrors((p) => ({ ...p, comprobante: 'Debes adjuntar el comprobante de pago.' })) }}
        />
        {errors.comprobante && (
          <p className="mt-1.5 text-xs text-accent-600 flex items-center gap-1">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" /> {errors.comprobante}
          </p>
        )}
      </div>

      {apiError && (
        <div className="bg-accent-50 border border-accent-200 rounded-xl px-4 py-3 text-sm text-accent-700 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          {apiError}
        </div>
      )}

      <button
        onClick={handleSubmit}
        disabled={submitting}
        className="btn-primary w-full py-3.5 flex items-center justify-center gap-2"
      >
        {submitting
          ? <LoadingSpinner size="md" color="white" label="Enviando..." />
          : 'Siguiente — Revisar y Firmar'}
      </button>
    </div>
  )
}
