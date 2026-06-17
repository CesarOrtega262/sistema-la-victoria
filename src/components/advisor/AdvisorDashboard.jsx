import { useState, useCallback, useEffect } from 'react'
import { Link2, CheckCircle2, Eye, LogOut } from 'lucide-react'
import StatsHeader    from './StatsHeader'
import OperationForm  from './OperationForm'
import PaymentConfigForm from './PaymentConfigForm'
import DocumentUploader  from './DocumentUploader'
import RecordsList    from './RecordsList'
import LoadingSpinner from '../shared/LoadingSpinner'
import Toast          from '../shared/Toast'
import { advisor as advisorApi } from '../../services/api'

const RESIDENCY_MAP = {
  'venezolano-dom':   'DOMICILIADO',
  'venezolano-nodom': 'NO_DOMICILIADO',
  'extranjero':       'EXTRANJERO',
}

const INITIAL = {
  clientName: '', cedula: '', fechaNacimiento: '', estadoCivil: '',
  fechaExpedicion: '', fechaVencimiento: '',
  vehiculo: '', monto: '',
  bancoDest: '', tipoTransaccion: 'titular', tipoFirmante: 'venezolano-dom', emailFirmante: '',
}

function validate(v) {
  const e = {}
  if (!v.clientName.trim())   e.clientName    = 'El nombre del titular es requerido.'
  if (!v.cedula.trim())       e.cedula        = 'La cédula o RIF es requerida.'
  if (!v.vehiculo)            e.vehiculo      = 'Seleccione un vehículo.'
  if (!v.monto.trim())        e.monto         = 'El monto pactado es requerido.'
  if (!v.bancoDest)           e.bancoDest     = 'Seleccione el banco destino.'
  if (!v.emailFirmante.trim() || !v.emailFirmante.includes('@'))
    e.emailFirmante = 'Ingrese un correo electrónico válido.'
  return e
}

export default function AdvisorDashboard({ advisor, onLogout, onPreviewClient }) {
  const [form, setForm]         = useState(INITIAL)
  const [errors, setErrors]     = useState({})
  const [autoFilled, setAutoFilled] = useState({})
  const [idFile, setIdFile]     = useState(null)
  const [generating, setGenerating] = useState(false)
  const [toast, setToast]       = useState(null)
  const [generated, setGenerated] = useState(null)
  const [bankAccounts, setBankAccounts] = useState([])
  const [records, setRecords]   = useState([])
  const [loadingRecords, setLoadingRecords] = useState(true)

  // ── Cargar cuentas bancarias y registros desde la API ─────────────────────
  useEffect(() => {
    advisorApi.getBankAccounts()
      .then((r) => setBankAccounts(r.data ?? []))
      .catch(() => {})

    advisorApi.listRequests('?limit=20')
      .then((r) => setRecords(r.data ?? []))
      .catch(() => {})
      .finally(() => setLoadingRecords(false))
  }, [])

  const refreshRecords = () => {
    advisorApi.listRequests('?limit=20')
      .then((r) => setRecords(r.data ?? []))
      .catch(() => {})
  }

  const handleChange = useCallback((field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }))
    setErrors((prev) => { const e = { ...prev }; delete e[field]; return e })
  }, [])

  const handleOCRComplete = useCallback((data) => {
    const raw = data.raw ?? {}

    // Normaliza ISO YYYY-MM-DD → DD/MM/YYYY
    const toDisplayDate = (v) => {
      if (!v) return null
      const m = String(v).match(/^(\d{4})-(\d{2})-(\d{2})$/)
      return m ? `${m[3]}/${m[2]}/${m[1]}` : v
    }
    // Normaliza cédula: "V31065210" → "V-31.065.210"
    const normCedula = (v) => {
      if (!v) return null
      const s = String(v).replace(/\s/g, '').toUpperCase()
      const m = s.match(/^([VEve])-?(\d+)$/)
      if (!m) return v
      const num = m[2].replace(/\./g, '')
      return `${m[1]}-${parseInt(num, 10).toLocaleString('es-VE').replace(/,/g, '.')}`
    }

    const clientName      = data.clientName      || null
    const cedula          = normCedula(data.cedula)
    const fechaNacimiento = toDisplayDate(raw.birthDate)      || raw.birthDate      || null
    const estadoCivil     = raw.civilStatus      || null
    const fechaExpedicion = toDisplayDate(raw.expeditionDate) || raw.expeditionDate || null
    const fechaVencimiento= raw.expiryDate       || null

    setForm((prev) => ({
      ...prev,
      ...(clientName       && { clientName }),
      ...(cedula           && { cedula }),
      ...(fechaNacimiento  && { fechaNacimiento }),
      ...(estadoCivil      && { estadoCivil }),
      ...(fechaExpedicion  && { fechaExpedicion }),
      ...(fechaVencimiento && { fechaVencimiento }),
    }))

    setAutoFilled({
      ...(clientName       && { clientName: true }),
      ...(cedula           && { cedula: true }),
      ...(fechaNacimiento  && { fechaNacimiento: true }),
      ...(estadoCivil      && { estadoCivil: true }),
      ...(fechaExpedicion  && { fechaExpedicion: true }),
      ...(fechaVencimiento && { fechaVencimiento: true }),
    })

    setErrors((prev) => {
      const e = { ...prev }
      delete e.clientName; delete e.cedula
      return e
    })
  }, [])

  const handleGenerate = async () => {
    const errs = validate(form)
    if (Object.keys(errs).length > 0) {
      setErrors(errs)
      setToast({ message: 'Completa todos los campos antes de generar el enlace.', type: 'error' })
      return
    }

    setGenerating(true)
    try {
      const fd = new FormData()
      fd.append('clientName',       form.clientName)
      fd.append('cedula',           form.cedula)
      fd.append('email',            form.emailFirmante)
      fd.append('residencyType',    RESIDENCY_MAP[form.tipoFirmante])
      fd.append('vehicleModel',     form.vehiculo)
      fd.append('vehicleDetails',   '')
      fd.append('agreedAmountUsd',  form.monto.replace(/,/g, ''))
      fd.append('bankAccountId',    form.bancoDest)
      fd.append('transactionType',  form.tipoTransaccion === 'titular' ? 'TITULAR' : 'TERCERO')
      if (form.fechaNacimiento)  fd.append('birthDate',       form.fechaNacimiento)
      if (form.estadoCivil)      fd.append('civilStatus',     form.estadoCivil)
      if (form.fechaExpedicion)  fd.append('expeditionDate',  form.fechaExpedicion)
      if (form.fechaVencimiento) fd.append('expiryDate',      form.fechaVencimiento)
      if (idFile) fd.append('idDocument', idFile)

      const result = await advisorApi.createRequest(fd)

      setGenerated(result.data)
      setToast({ message: `✓ Enlace enviado a ${form.emailFirmante}`, type: 'success' })
      refreshRecords()
    } catch (err) {
      setToast({ message: err.message, type: 'error' })
    } finally {
      setGenerating(false)
    }
  }

  const handleNewRecord = () => {
    setForm(INITIAL)
    setAutoFilled({})
    setErrors({})
    setGenerated(null)
    setIdFile(null)
  }

  return (
    <div className="min-h-dvh bg-brand-50">
      <StatsHeader
        advisorName={advisor?.name ?? 'Asesor'}
        records={records}
        onNewRecord={handleNewRecord}
        onPreviewClient={() => generated && onPreviewClient(generated.token)}
        extra={
          <button onClick={onLogout}
                  className="inline-flex items-center gap-1.5 text-brand-100/60 hover:text-white text-xs px-3 py-2 cursor-pointer transition-colors">
            <LogOut className="w-3.5 h-3.5" /> Salir
          </button>
        }
      />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Banner */}
        <div className="bg-brand-900 text-white rounded-xl px-5 py-4 flex items-center justify-between gap-4 flex-wrap">
          <div>
            <p className="text-xs text-brand-100/60 uppercase tracking-widest font-semibold mb-0.5">Sistema activo</p>
            <p className="font-semibold">Registro de Abono · Firma Electrónica con Validación Legal</p>
          </div>
          <span className="text-xs bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 px-3 py-1.5 rounded-full font-semibold">
            ● API conectada
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-6">
            <OperationForm values={form} onChange={handleChange} errors={errors} autoFilled={autoFilled} />
            <PaymentConfigForm values={form} onChange={handleChange} errors={errors} bankAccounts={bankAccounts} />
          </div>
          <div className="space-y-6">
            <DocumentUploader onOCRComplete={handleOCRComplete} onFileSelected={setIdFile} />

            {(form.clientName || form.monto) && (
              <div className="card p-5 animate-slide-up">
                <h3 className="text-xs font-bold text-brand-700 uppercase tracking-widest mb-3">Vista Previa</h3>
                <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                  {[
                    ['Cliente',   form.clientName || '—'],
                    ['Cédula',    form.cedula     || '—'],
                    ['Vehículo',  form.vehiculo   || '—'],
                    ['Monto',     form.monto ? `$ ${form.monto}` : '—'],
                    ['Correo',    form.emailFirmante || '—'],
                    ['Tipo',      form.tipoTransaccion === 'titular' ? 'Titular' : 'Tercero'],
                  ].map(([k, v]) => (
                    <div key={k}>
                      <dt className="text-xs text-brand-600 font-medium">{k}</dt>
                      <dd className="font-semibold text-brand-900 truncate">{v}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
          </div>
        </div>

        {/* Acción principal */}
        <div className="card p-5">
          {generated ? (
            <div className="flex flex-col sm:flex-row items-center gap-4 animate-slide-up">
              <div className="w-10 h-10 bg-emerald-100 rounded-full flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-brand-900">Enlace generado y enviado correctamente</p>
                <p className="text-xs text-brand-600 mt-0.5 font-mono truncate">
                  Token: {generated.token}
                </p>
                <a
                  href={`#/client/${generated.token}`}
                  className="text-xs text-brand-600 underline underline-offset-2 break-all mt-0.5 block"
                >
                  {window.location.origin}/#/client/{generated.token}
                </a>
              </div>
              <button
                onClick={() => onPreviewClient(generated.token)}
                className="inline-flex items-center gap-2 btn-secondary text-sm shrink-0"
              >
                <Eye className="w-4 h-4" /> Vista Cliente
              </button>
            </div>
          ) : (
            <button
              onClick={handleGenerate}
              disabled={generating}
              className="btn-primary w-full flex items-center justify-center gap-3 py-4 text-base rounded-xl"
            >
              {generating
                ? <LoadingSpinner size="md" color="white" label="Generando enlace seguro..." />
                : <><Link2 className="w-5 h-5" /> GENERAR ENLACE DE ADHESIÓN Y ENVIAR</>}
            </button>
          )}
        </div>

        <RecordsList records={records} loading={loadingRecords} onRefresh={refreshRecords} />
      </main>

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  )
}
