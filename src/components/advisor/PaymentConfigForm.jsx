import { Building2, Users, Globe, UserCheck } from 'lucide-react'

const TRANS_TYPES = [
  { value: 'titular',  label: 'Titular declara pago',      icon: UserCheck, desc: 'El dueño del vehículo realiza la transferencia directamente.' },
  { value: 'tercero',  label: 'Tercero declara y autoriza', icon: Users,    desc: 'Otra persona efectúa el pago en nombre del titular.' },
]

const FIRMANTE_TYPES = [
  { value: 'venezolano-dom',   label: 'Venezolano Domiciliado' },
  { value: 'venezolano-nodom', label: 'Venezolano No Domiciliado' },
  { value: 'extranjero',       label: 'Extranjero' },
]

function RadioCard({ name, value, checked, onChange, icon: Icon, label, desc }) {
  return (
    <label className={`flex items-start gap-3 p-3.5 rounded-lg border cursor-pointer transition-all duration-150
                       ${checked ? 'border-brand-800 bg-brand-50/60 ring-1 ring-brand-800/20' : 'border-brand-100 hover:border-brand-300 hover:bg-brand-50/40'}`}>
      <input type="radio" name={name} value={value} checked={checked} onChange={() => onChange(value)}
             className="mt-0.5 accent-brand-800 w-4 h-4 shrink-0" />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5">
          {Icon && <Icon className="w-3.5 h-3.5 text-brand-700" />}
          <span className="text-sm font-semibold text-brand-900">{label}</span>
        </div>
        {desc && <p className="text-xs text-brand-600 mt-0.5 leading-snug">{desc}</p>}
      </div>
    </label>
  )
}

export default function PaymentConfigForm({ values, onChange, errors, bankAccounts = [] }) {
  const handle = (field) => (val) => onChange(field, val)

  return (
    <div className="card p-5 space-y-5">
      <h2 className="text-sm font-bold text-brand-800 uppercase tracking-widest flex items-center gap-2">
        <span className="w-1 h-4 bg-brand-800 rounded-full" />
        Configuración de Pago y Firma
      </h2>

      {/* Banco destino */}
      <div>
        <label className="label-base flex items-center gap-1.5">
          <Building2 className="w-3.5 h-3.5" />
          Banco Destino Asignado
        </label>
        <select
          className={`input-base ${errors?.bancoDest ? 'input-error' : ''}`}
          value={values.bancoDest}
          onChange={(e) => onChange('bancoDest', e.target.value)}
        >
          <option value="">Seleccionar banco...</option>
          {bankAccounts.map((b) => (
            <option key={b.id} value={b.id}>
              {b.bankName}  —  {b.accountType} {b.currency}  •  ****{b.lastFour}
            </option>
          ))}
        </select>
        {errors?.bancoDest && <p className="mt-1 text-xs text-accent-600">{errors.bancoDest}</p>}
      </div>

      {/* Tipo transacción */}
      <div>
        <p className="label-base">Tipo de Transacción</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {TRANS_TYPES.map((t) => (
            <RadioCard
              key={t.value}
              name="tipoTransaccion"
              value={t.value}
              checked={values.tipoTransaccion === t.value}
              onChange={handle('tipoTransaccion')}
              icon={t.icon}
              label={t.label}
              desc={t.desc}
            />
          ))}
        </div>
      </div>

      {/* Tipo firmante */}
      <div>
        <p className="label-base flex items-center gap-1.5">
          <Globe className="w-3.5 h-3.5" />
          Tipo de Firmante
        </p>
        <div className="flex flex-wrap gap-2">
          {FIRMANTE_TYPES.map((f) => (
            <label
              key={f.value}
              className={`flex items-center gap-2 px-3.5 py-2.5 rounded-lg border text-sm cursor-pointer transition-all duration-150
                          ${values.tipoFirmante === f.value
                            ? 'border-brand-800 bg-brand-900 text-white font-semibold'
                            : 'border-brand-100 hover:border-brand-300 text-brand-700'}`}
            >
              <input type="radio" name="tipoFirmante" value={f.value}
                     checked={values.tipoFirmante === f.value}
                     onChange={() => onChange('tipoFirmante', f.value)}
                     className="sr-only" />
              {f.label}
            </label>
          ))}
        </div>
      </div>

      {/* Email firmante */}
      <div>
        <label className="label-base">Correo Electrónico del Firmante</label>
        <input
          type="email"
          className={`input-base ${errors?.emailFirmante ? 'input-error' : ''}`}
          placeholder="cliente@correo.com"
          value={values.emailFirmante}
          onChange={(e) => onChange('emailFirmante', e.target.value)}
        />
        {errors?.emailFirmante && <p className="mt-1 text-xs text-accent-600">{errors.emailFirmante}</p>}
      </div>
    </div>
  )
}
