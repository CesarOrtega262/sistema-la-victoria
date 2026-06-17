export default function LoadingSpinner({ size = 'md', color = 'white', label }) {
  const sizes = { sm: 'w-4 h-4', md: 'w-5 h-5', lg: 'w-8 h-8', xl: 'w-12 h-12' }
  const colors = { white: 'border-white/30 border-t-white', brand: 'border-brand-200 border-t-brand-800', accent: 'border-accent-200 border-t-accent-600' }

  return (
    <span className="inline-flex items-center gap-2" role="status" aria-label={label ?? 'Cargando...'}>
      <span className={`${sizes[size]} rounded-full border-2 ${colors[color]} animate-spin`} />
      {label && <span className="text-sm">{label}</span>}
    </span>
  )
}
