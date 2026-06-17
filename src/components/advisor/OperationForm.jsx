import { Sparkles } from 'lucide-react'

const VEHICLES = [
  'Toyota Corolla 2026', 'Toyota Camry 2026', 'Toyota Yaris 2025',
  'Toyota RAV4 2026', 'Toyota Land Cruiser 2026', 'Toyota Fortuner 2025',
  'Toyota Hilux 2026',
]

const CIVIL_STATUS = ['SOLTERO', 'CASADO', 'DIVORCIADO', 'VIUDO']

function Field({ label, error, autoFilled, children }) {
  return (
    <div>
      <label className="label-base flex items-center gap-1.5">
        {label}
        {autoFilled && (
          <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-amber-600 bg-amber-50
                           border border-amber-200 rounded-full px-1.5 py-0.5 uppercase tracking-wide">
            <Sparkles className="w-2.5 h-2.5" /> OCR
          </span>
        )}
      </label>
      {children}
      {error && <p className="mt-1 text-xs text-accent-600" role="alert">{error}</p>}
    </div>
  )
}

export default function OperationForm({ values, onChange, errors, autoFilled }) {
  const af = autoFilled ?? {}
  const handle = (field) => (e) => onChange(field, e.target.value)

  return (
    <div className="card p-5">
      <h2 className="text-sm font-bold text-brand-800 uppercase tracking-widest mb-4 flex items-center gap-2">
        <span className="w-1 h-4 bg-accent-600 rounded-full" />
        Datos de la Operación
      </h2>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Nombre completo */}
        <Field label="Cliente Titular" error={errors?.clientName} autoFilled={af.clientName}>
          <input
            type="text"
            className={`input-base ${errors?.clientName ? 'input-error' : ''} ${af.clientName ? 'input-success' : ''}`}
            placeholder="Nombre completo del titular"
            value={values.clientName}
            onChange={handle('clientName')}
          />
        </Field>

        {/* Cédula */}
        <Field label="Cédula / RIF" error={errors?.cedula} autoFilled={af.cedula}>
          <input
            type="text"
            className={`input-base ${errors?.cedula ? 'input-error' : ''} ${af.cedula ? 'input-success' : ''}`}
            placeholder="V-31.065.210"
            value={values.cedula}
            onChange={handle('cedula')}
          />
        </Field>

        {/* Fecha de nacimiento */}
        <Field label="Fecha de Nacimiento" autoFilled={af.fechaNacimiento}>
          <input
            type="text"
            className={`input-base font-mono ${af.fechaNacimiento ? 'input-success' : ''}`}
            placeholder="DD/MM/AAAA"
            value={values.fechaNacimiento}
            onChange={handle('fechaNacimiento')}
          />
        </Field>

        {/* Estado civil */}
        <Field label="Estado Civil" autoFilled={af.estadoCivil}>
          <select
            className={`input-base ${af.estadoCivil ? 'input-success' : ''}`}
            value={values.estadoCivil}
            onChange={handle('estadoCivil')}
          >
            <option value="">Seleccionar...</option>
            {CIVIL_STATUS.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </Field>

        {/* Fecha de expedición */}
        <Field label="Fecha de Expedición" autoFilled={af.fechaExpedicion}>
          <input
            type="text"
            className={`input-base font-mono ${af.fechaExpedicion ? 'input-success' : ''}`}
            placeholder="DD/MM/AAAA"
            value={values.fechaExpedicion}
            onChange={handle('fechaExpedicion')}
          />
        </Field>

        {/* Fecha de vencimiento */}
        <Field label="Fecha de Vencimiento" autoFilled={af.fechaVencimiento}>
          <input
            type="text"
            className={`input-base font-mono ${af.fechaVencimiento ? 'input-success' : ''}`}
            placeholder="MM/AAAA"
            value={values.fechaVencimiento}
            onChange={handle('fechaVencimiento')}
          />
        </Field>

        {/* Vehículo */}
        <Field label="Vehículo" error={errors?.vehiculo}>
          <select
            className={`input-base ${errors?.vehiculo ? 'input-error' : ''}`}
            value={values.vehiculo}
            onChange={handle('vehiculo')}
          >
            <option value="">Seleccionar vehículo...</option>
            {VEHICLES.map((v) => <option key={v} value={v}>{v}</option>)}
          </select>
        </Field>

        {/* Monto */}
        <Field label="Monto Pactado (USD)" error={errors?.monto}>
          <div className="relative">
            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-brand-600 text-sm font-semibold">$</span>
            <input
              type="text"
              className={`input-base pl-7 font-mono tabular-nums ${errors?.monto ? 'input-error' : ''}`}
              placeholder="0.00"
              value={values.monto}
              onChange={handle('monto')}
            />
          </div>
        </Field>
      </div>
    </div>
  )
}
