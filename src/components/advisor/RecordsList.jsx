import { Clock, CheckCircle, Send, ExternalLink, ShieldCheck, Loader2, RefreshCw } from 'lucide-react'

const STATUS_MAP = {
  PENDING:           { label: 'Pendiente',    icon: Clock,        cls: 'status-pending' },
  BIOMETRIC_OK:      { label: 'KYC OK',       icon: ShieldCheck,  cls: 'status-sent' },
  PAYMENT_SUBMITTED: { label: 'Pago enviado', icon: Send,         cls: 'status-sent' },
  SIGNED:            { label: 'Firmado',       icon: CheckCircle,  cls: 'status-signed' },
  RECONCILED:        { label: 'Conciliado',    icon: CheckCircle,  cls: 'status-signed' },
}

function formatDate(iso) {
  if (!iso) return '—'
  try {
    return new Date(iso).toLocaleDateString('es-VE', { day: '2-digit', month: '2-digit', year: 'numeric' })
  } catch { return '—' }
}

function formatAmount(val) {
  if (!val) return '—'
  const num = parseFloat(val)
  return isNaN(num) ? val : `$ ${num.toLocaleString('en-US', { minimumFractionDigits: 0 })}`
}

export default function RecordsList({ records = [], loading = false, onRefresh }) {
  return (
    <div className="card overflow-hidden">
      <div className="px-5 py-4 border-b border-brand-100 flex items-center justify-between">
        <h2 className="text-sm font-bold text-brand-800 uppercase tracking-widest flex items-center gap-2">
          <span className="w-1 h-4 bg-slate-400 rounded-full" />
          Registros Recientes
        </h2>
        <div className="flex items-center gap-3">
          {!loading && (
            <span className="text-xs text-brand-600">{records.length} registros</span>
          )}
          <button
            onClick={onRefresh}
            disabled={loading}
            className="text-brand-500 hover:text-brand-800 transition-colors cursor-pointer p-1 rounded-md hover:bg-brand-100 disabled:opacity-40"
            aria-label="Actualizar"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-10 text-brand-500 text-sm">
            <Loader2 className="w-4 h-4 animate-spin" />
            Cargando registros...
          </div>
        ) : records.length === 0 ? (
          <div className="text-center py-10 text-brand-500 text-sm">
            No hay registros aún.
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-brand-50 border-b border-brand-100">
                {['Token', 'Cliente', 'Cédula', 'Vehículo', 'Monto', 'Estado', 'Fecha', ''].map((h) => (
                  <th key={h} className="px-4 py-2.5 text-left text-xs font-semibold text-brand-600 uppercase tracking-wide whitespace-nowrap">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-50">
              {records.map((r) => {
                const s    = STATUS_MAP[r.status] ?? STATUS_MAP.PENDING
                const Icon = s.icon
                return (
                  <tr key={r.id} className="hover:bg-brand-50/50 transition-colors duration-100">
                    <td className="px-4 py-3 font-mono text-xs text-brand-600 whitespace-nowrap">
                      {r.token?.slice(0, 8)}…
                    </td>
                    <td className="px-4 py-3 font-semibold text-brand-900 whitespace-nowrap">
                      {r.client?.fullName ?? '—'}
                    </td>
                    <td className="px-4 py-3 text-brand-600 whitespace-nowrap">
                      {r.client?.cedula ?? '—'}
                    </td>
                    <td className="px-4 py-3 text-brand-700 whitespace-nowrap">
                      {r.vehicleModel ?? '—'}
                    </td>
                    <td className="px-4 py-3 font-mono font-semibold text-brand-900 whitespace-nowrap">
                      {formatAmount(r.agreedAmountUsd)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-1 rounded-full ${s.cls}`}>
                        <Icon className="w-3 h-3" /> {s.label}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-brand-600 whitespace-nowrap">
                      {formatDate(r.createdAt)}
                    </td>
                    <td className="px-4 py-3">
                      <a
                        href={`#/client/${r.token}`}
                        className="text-brand-400 hover:text-brand-800 transition-colors cursor-pointer p-1 rounded-md hover:bg-brand-100 inline-flex"
                        aria-label="Ver portal"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
