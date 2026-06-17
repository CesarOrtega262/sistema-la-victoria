import { useState } from 'react'
import { FileText, CheckCircle, ShieldCheck, Loader2, Download } from 'lucide-react'
import SignatureCanvas from './SignatureCanvas'
import { portal as portalApi } from '../../services/api'

function DocumentViewer({ sessionData, paymentData }) {
  const today = new Date().toLocaleDateString('es-VE', { day: '2-digit', month: 'long', year: 'numeric' })
  const isTercero = sessionData.tipoTransaccion === 'tercero'

  return (
    <div className="bg-white rounded-xl border border-brand-100 overflow-hidden">
      <div className="bg-brand-900 text-white px-4 py-3 flex items-center gap-2">
        <FileText className="w-4 h-4 text-brand-100/60" />
        <span className="text-xs font-semibold text-brand-100/80 uppercase tracking-wide">
          {isTercero ? 'Carta de Autorización de Tercero' : 'Ficha de Declaración de Abono'}
        </span>
      </div>
      <div className="p-5 text-sm text-brand-900 leading-relaxed space-y-4 font-serif max-h-64 overflow-y-auto">
        <p className="text-center font-bold text-base uppercase tracking-wide text-brand-900">
          MOTORES LA VICTORIA, C.A.
        </p>
        <p className="text-center text-xs text-brand-600">
          {isTercero ? 'CARTA DE AUTORIZACIÓN Y DECLARACIÓN DE TERCERO' : 'FICHA DE DECLARACIÓN DE ABONO'}
        </p>
        <hr className="border-brand-100" />

        <p>
          Yo, <strong>{sessionData.clientName}</strong>, titular de la Cédula de Identidad N°{' '}
          <strong>{sessionData.cedula}</strong>{isTercero ? ', en mi carácter de tercero autorizante,' : ','}{' '}
          por medio del presente documento declaro formalmente que he realizado o autorizado la
          transferencia bancaria correspondiente a la adquisición del vehículo{' '}
          <strong>{sessionData.vehiculo}</strong>.
        </p>

        <p>
          La referida transferencia fue realizada por la cantidad de{' '}
          <strong>USD {paymentData?.montoEnviado || sessionData.monto}</strong> con fecha{' '}
          <strong>{paymentData?.fechaPago || today}</strong>, mediante {paymentData?.bancoOrigen || 'banco de origen'},
          bajo el número de referencia <strong>{paymentData?.referencia || '—'}</strong>.
        </p>

        <p>
          El monto fue depositado en la cuenta <strong>{sessionData.cuentaTipo}</strong> N°{' '}
          <strong>{sessionData.cuentaNum}</strong> a nombre de{' '}
          <strong>{sessionData.beneficiario}</strong>, institución bancaria{' '}
          <strong>{sessionData.banco}</strong>.
        </p>

        {isTercero && (
          <p>
            Declaro igualmente que cuento con la plena autorización del titular para efectuar dicho
            pago, eximiendo a Motores La Victoria, C.A. de cualquier responsabilidad sobre el origen
            y propiedad de los fondos transferidos.
          </p>
        )}

        <p>
          Acepto que el presente documento tiene plena validez legal con firma electrónica, de
          conformidad con el Decreto Ley de Mensajes de Datos y Firmas Electrónicas vigente.
        </p>

        <div className="flex justify-between text-xs text-brand-500 pt-2 border-t border-brand-100">
          <span>Lugar y Fecha: Venezuela, {today}</span>
          <span>Token: {sessionData.token}</span>
        </div>
      </div>
    </div>
  )
}

export default function Step3Signature({ token, sessionData, paymentData, onComplete }) {
  const [signature, setSignature]   = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted]   = useState(false)
  const [error, setError]           = useState(false)
  const [apiError, setApiError]     = useState(null)
  const [signedPdfUrl, setSignedPdfUrl] = useState(null)

  const handleSubmit = async () => {
    if (!signature) { setError(true); return }
    setError(false)
    setApiError(null)
    setSubmitting(true)
    try {
      const res = await portalApi.signDocument(token, signature)
      setSignedPdfUrl(res?.data?.signedPdfUrl ?? null)
      setSubmitted(true)
      setTimeout(onComplete, 1500)
    } catch (err) {
      setApiError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  if (submitted) {
    return (
      <div className="flex flex-col items-center gap-5 py-10 animate-slide-up text-center">
        <div className="w-20 h-20 bg-emerald-100 rounded-full flex items-center justify-center animate-check-pop">
          <ShieldCheck className="w-10 h-10 text-emerald-600" />
        </div>
        <div className="space-y-1">
          <h3 className="text-lg font-bold text-brand-900">Firma Electrónica Registrada</h3>
          <p className="text-sm text-brand-600 max-w-xs mx-auto leading-relaxed">
            Tu declaración ha sido firmada y enviada con validación legal. Recibirás una copia en{' '}
            <strong>{sessionData.emailFirmante}</strong>.
          </p>
        </div>
        <div className="bg-brand-50 border border-brand-100 rounded-xl px-5 py-3 text-xs text-brand-600 font-mono text-center">
          Referencia: <strong className="text-brand-900">{sessionData.token}</strong>
        </div>
        {signedPdfUrl && (
          <a
            href={signedPdfUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-secondary inline-flex items-center gap-2"
          >
            <Download className="w-4 h-4" /> Descargar copia firmada
          </a>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-5 animate-slide-up">
      <DocumentViewer sessionData={sessionData} paymentData={paymentData} />

      <div>
        <p className="label-base mb-3">Dibuja tu firma en el recuadro:</p>
        <SignatureCanvas onSignatureChange={(sig) => { setSignature(sig); setError(false) }} />
        {error && (
          <p className="mt-2 text-xs text-accent-600 font-medium">
            Debes proporcionar tu firma antes de continuar.
          </p>
        )}
      </div>

      <div className="bg-brand-50 border border-brand-100 rounded-xl p-4 text-xs text-brand-600 leading-relaxed space-y-1">
        <p className="font-semibold text-brand-700">Aviso Legal</p>
        <p>
          Al presionar el botón confirmas que has leído y aceptas el documento anterior.
          Tu firma electrónica tiene la misma validez legal que una firma manuscrita según
          el Decreto-Ley de Mensajes de Datos y Firmas Electrónicas de Venezuela.
        </p>
      </div>

      {apiError && (
        <div className="bg-accent-50 border border-accent-200 rounded-xl px-4 py-3 text-sm text-accent-700">
          {apiError}
        </div>
      )}

      <button
        onClick={handleSubmit}
        disabled={submitting}
        className="btn-primary w-full py-4 text-sm flex items-center justify-center gap-2 rounded-xl"
      >
        {submitting ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            Registrando firma con sello temporal...
          </>
        ) : (
          <>
            <ShieldCheck className="w-5 h-5" />
            ENVIAR Y CONFIRMAR FIRMA ELECTRÓNICA CON VALIDACIÓN LEGAL
          </>
        )}
      </button>
    </div>
  )
}
