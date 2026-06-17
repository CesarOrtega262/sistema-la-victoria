import { useState, useEffect } from 'react'
import { ArrowLeft, ShieldCheck, Banknote, PenLine, CheckCircle, Loader2, AlertTriangle } from 'lucide-react'
import Step1Identity from './Step1Identity'
import Step2Financial from './Step2Financial'
import Step3Signature from './Step3Signature'
import { portal as portalApi } from '../../services/api'

const STEPS = [
  { id: 1, label: 'Identidad', icon: ShieldCheck },
  { id: 2, label: 'Pago',      icon: Banknote },
  { id: 3, label: 'Firma',     icon: PenLine },
]

function initialStep(status) {
  if (status === 'PAYMENT_SUBMITTED') return 3
  if (status === 'BIOMETRIC_OK')      return 2
  return 1
}

function WizardProgress({ current, steps }) {
  return (
    <div className="flex items-center justify-center gap-0">
      {steps.map((s, i) => {
        const Icon   = s.icon
        const done   = current > s.id
        const active = current === s.id
        const isLast = i === steps.length - 1
        return (
          <div key={s.id} className="flex items-center">
            <div className="flex flex-col items-center gap-1.5">
              <div className={`w-9 h-9 rounded-full flex items-center justify-center transition-all duration-300
                              ${done   ? 'bg-emerald-500 text-white' :
                                active ? 'bg-brand-900 text-white ring-4 ring-brand-900/20' :
                                         'bg-brand-100 text-brand-400'}`}>
                {done ? <CheckCircle className="w-4 h-4" /> : <Icon className="w-4 h-4" />}
              </div>
              <span className={`text-[10px] font-semibold uppercase tracking-wide
                               ${active ? 'text-brand-900' : done ? 'text-emerald-600' : 'text-brand-400'}`}>
                {s.label}
              </span>
            </div>
            {!isLast && (
              <div className={`w-16 sm:w-24 h-0.5 mx-2 mb-4 transition-all duration-500
                              ${current > s.id ? 'bg-emerald-500' : 'bg-brand-100'}`} />
            )}
          </div>
        )
      })}
    </div>
  )
}

export default function ClientPortal({ token, onBack }) {
  const [sessionData, setSessionData] = useState(null)
  const [loadingPortal, setLoadingPortal] = useState(true)
  const [portalError, setPortalError]     = useState(null)
  const [step, setStep]                   = useState(1)
  const [paymentData, setPaymentData]     = useState(null)
  const [transitioning, setTransitioning] = useState(false)

  useEffect(() => {
    portalApi.getPortal(token)
      .then((res) => {
        const r  = res.data
        const sd = {
          token:           r.token,
          status:          r.status,
          clientName:      r.clientName            ?? r.client?.fullName ?? '',
          cedula:          r.cedula                ?? r.client?.cedula   ?? '',
          emailFirmante:   r.emailFirmante         ?? r.client?.email    ?? '',
          vehiculo:        r.vehicleModel          ?? '',
          monto:           r.agreedAmountUsd       ?? '',
          tipoTransaccion: r.transactionType === 'TERCERO' ? 'tercero' : 'titular',
          banco:           r.bankAccount?.bankName    ?? '',
          cuentaTipo:      r.bankAccount?.accountType ?? '',
          cuentaNum:       r.bankAccount?.lastFour ? `****${r.bankAccount.lastFour}` : '',
          beneficiario:    r.bankAccount?.beneficiary ?? '',
          signedPdfPath:   r.signedPdfPath            ?? null,
        }
        setSessionData(sd)
        setStep(initialStep(r.status))
      })
      .catch((err) => setPortalError(err.message))
      .finally(() => setLoadingPortal(false))
  }, [token])

  const goTo = (n) => {
    setTransitioning(true)
    setTimeout(() => { setStep(n); setTransitioning(false) }, 220)
  }

  const handleStep1Complete = () => goTo(2)
  const handleStep2Complete = (data) => { setPaymentData(data); goTo(3) }
  const handleStep3Complete = () => {}

  // ── Loading ───────────────────────────────────────────────────────────────
  if (loadingPortal) {
    return (
      <div className="min-h-dvh bg-gradient-to-b from-brand-900 to-brand-800 flex items-center justify-center">
        <div className="flex flex-col items-center gap-4 text-white">
          <Loader2 className="w-8 h-8 animate-spin" />
          <p className="text-sm font-semibold text-white/70">Cargando portal seguro...</p>
        </div>
      </div>
    )
  }

  // ── Error ─────────────────────────────────────────────────────────────────
  if (portalError || !sessionData) {
    return (
      <div className="min-h-dvh bg-gradient-to-b from-brand-900 to-brand-800 flex items-center justify-center p-6">
        <div className="bg-white rounded-2xl p-6 max-w-sm w-full text-center space-y-4">
          <div className="w-14 h-14 bg-accent-100 rounded-full flex items-center justify-center mx-auto">
            <AlertTriangle className="w-7 h-7 text-accent-600" />
          </div>
          <div>
            <h2 className="font-bold text-brand-900">Enlace no válido</h2>
            <p className="text-sm text-brand-600 mt-1">
              {portalError ?? 'Este enlace ha expirado o no existe.'}
            </p>
          </div>
          <button onClick={onBack} className="btn-secondary w-full">
            Volver al inicio
          </button>
        </div>
      </div>
    )
  }

  const sd = sessionData

  return (
    <div className="min-h-dvh bg-gradient-to-b from-brand-900 via-brand-800 to-brand-900 flex flex-col">
      {/* Header */}
      <header className="px-4 pt-safe pt-4 pb-3 flex items-center gap-3">
        <button
          onClick={onBack}
          className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center
                     text-white transition-colors cursor-pointer"
          aria-label="Volver al panel"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div className="flex-1">
          <p className="font-brand text-white text-xs font-bold tracking-widest">MOTORES LA VICTORIA</p>
          <p className="text-white/50 text-[10px] tracking-wide">Portal de Firma Electrónica Segura</p>
        </div>
        <div className="w-8 h-8 rounded-full bg-accent-600 flex items-center justify-center">
          <ShieldCheck className="w-4 h-4 text-white" />
        </div>
      </header>

      {/* Greeting */}
      <div className="px-4 pb-4">
        <div className="bg-white/10 backdrop-blur-sm border border-white/10 rounded-2xl px-4 py-4">
          <p className="text-white/70 text-xs font-semibold uppercase tracking-widest">Bienvenido</p>
          <h1 className="text-white text-lg font-bold mt-0.5">
            Hola, {sd.clientName || 'Cliente'}.
          </h1>
          <p className="text-white/70 text-sm mt-1 leading-snug">
            Para formalizar tu abono de{' '}
            <strong className="text-white">$ {sd.monto}</strong>{' '}
            por el <span className="text-white/90">{sd.vehiculo}</span>, completa los pasos:
          </p>
        </div>
      </div>

      {/* Wizard progress */}
      <div className="px-4 pb-5">
        <WizardProgress current={step} steps={STEPS} />
      </div>

      {/* Step content */}
      <div className="flex-1 bg-white rounded-t-3xl px-4 pt-6 pb-8 overflow-y-auto">
        <div className={`max-w-md mx-auto transition-all duration-220
                         ${transitioning ? 'opacity-0 translate-y-3' : 'opacity-100 translate-y-0'}`}>

          {step === 1 && (
            <Step1Identity
              token={token}
              clientName={sd.clientName}
              onComplete={handleStep1Complete}
            />
          )}
          {step === 2 && (
            <Step2Financial
              token={token}
              sessionData={sd}
              onComplete={handleStep2Complete}
            />
          )}
          {step === 3 && (
            <Step3Signature
              token={token}
              sessionData={sd}
              paymentData={paymentData}
              onComplete={handleStep3Complete}
            />
          )}
        </div>
      </div>
    </div>
  )
}
