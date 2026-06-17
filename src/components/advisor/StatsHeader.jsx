import { Plus, Clock, CheckCircle, Archive, Monitor } from 'lucide-react'

const STAT_DEFS = [
  {
    key:   'pending',
    label: 'Pendientes',
    icon:  Clock,
    cls:   'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100',
    match: (s) => ['PENDING', 'BIOMETRIC_OK', 'PAYMENT_SUBMITTED'].includes(s),
  },
  {
    key:   'signed',
    label: 'Firmados',
    icon:  CheckCircle,
    cls:   'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100',
    match: (s) => ['SIGNED', 'RECONCILED'].includes(s),
  },
  {
    key:   'history',
    label: 'Historial',
    icon:  Archive,
    cls:   'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100',
    match: () => true,
  },
]

export default function StatsHeader({ advisorName, onNewRecord, onPreviewClient, extra, records = [] }) {
  const stats = STAT_DEFS.map((def) => ({
    ...def,
    count: records.filter((r) => def.match(r.status)).length,
  }))

  return (
    <header className="bg-brand-900 text-white">
      <div className="max-w-7xl mx-auto px-6 py-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="font-brand text-lg font-bold tracking-wider text-white leading-tight">
              MOTORES LA VICTORIA
            </h1>
            <p className="text-brand-100/70 text-xs mt-0.5 tracking-wide">
              Panel de Gestión de Firmas y Pagos
            </p>
          </div>
          <div className="flex items-center gap-2 text-sm text-brand-100/60">
            <span className="w-7 h-7 rounded-full bg-accent-600 flex items-center justify-center text-white text-xs font-bold">
              {advisorName?.charAt(0) ?? 'A'}
            </span>
            <span>{advisorName}</span>
          </div>
        </div>

        <nav className="flex flex-wrap items-center gap-2 mt-4 pb-1">
          <button
            onClick={onNewRecord}
            className="inline-flex items-center gap-1.5 bg-accent-600 hover:bg-accent-700 text-white text-xs font-semibold
                       px-3.5 py-2 rounded-lg transition-colors duration-150 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Nuevo Registro
          </button>

          {stats.map(({ key, label, count, icon: Icon, cls }) => (
            <button
              key={key}
              className={`inline-flex items-center gap-1.5 text-xs font-semibold px-3.5 py-2 rounded-lg
                          border transition-colors duration-150 cursor-pointer ${cls}`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
              <span className="bg-white/60 rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none">
                {count}
              </span>
            </button>
          ))}

          <button
            onClick={onPreviewClient}
            className="ml-auto inline-flex items-center gap-1.5 bg-brand-800 hover:bg-brand-700 text-brand-100/80
                       hover:text-white text-xs font-semibold px-3.5 py-2 rounded-lg border border-brand-700
                       transition-colors duration-150 cursor-pointer"
          >
            <Monitor className="w-3.5 h-3.5" />
            Vista Cliente
          </button>

          {extra}
        </nav>
      </div>
    </header>
  )
}
